'use strict';
const {createServer} = require('node:http');
const {randomBytes} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const QRCode = require('qrcode');
const createBuzzer = require('./buzzer.cjs');
const normalizeScenario = require('./scenario-schema.js');
const ccocHandler = require('./ccoc-live.cjs');

const port = Number(process.env.PORT || 10000);
const publicOrigin = process.env.RENDER_EXTERNAL_URL || 'http://localhost:' + port;
const lifetime = 3 * 60 * 60 * 1000;
const rooms = new Map();
const assets = new Map([
  ['/', ['text/html; charset=utf-8', 'index.html']],
  ['/app.js', ['text/javascript; charset=utf-8', 'app.js']],
  ['/style.css', ['text/css; charset=utf-8', 'style.css']],
  ['/jeopardy', ['text/html; charset=utf-8', 'jeopardy.html']],
  ['/jeopardy.js', ['text/javascript; charset=utf-8', 'jeopardy.js']],
  ['/scenario-builder', ['text/html; charset=utf-8', 'scenario-builder.html']],
  ['/scenario-builder.js', ['text/javascript; charset=utf-8', 'scenario-builder.js']],
  ['/scenario-schema.js', ['text/javascript; charset=utf-8', 'scenario-schema.js']]
].map(([route,[type,file]]) => [route,[type,readFileSync(join(__dirname,file))]]));
const judgments = ['Justified','Conditional','Unjustified'];
const fields = ['reason','norm','code','law'];
const token = () => randomBytes(24).toString('hex');

function respond(res, status, value, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type, 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
  });
  res.end(type.startsWith('application/json') ? JSON.stringify(value) : value);
}

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

async function readBody(req,maxBytes = 12000) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    fail(415, 'Send JSON.');
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) fail(413, 'Response is too long.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { fail(400, 'Invalid request.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Invalid request.');
  return body;
}

function publicState(room, student) {
  const votes = room.rounds[room.round];
  const state = {
    round: room.round, phase: room.phase, joined: room.students.size,
    received: votes.size, expires: room.expires
  };
  if (room.phase === 'revealed' || room.phase === 'finished') {
    state.actions = [0,0,0];
    state.judgments = [0,0,0];
    for (const ballot of votes.values()) {
      state.actions[ballot.action]++;
      state.judgments[judgments.indexOf(ballot.judgment)]++;
    }
  }
  if (room.scenario) {
    state.scenario = {...room.scenario,rounds:room.scenario.rounds.slice(0,['lobby','briefing'].includes(room.phase) ? 0 : room.round + 1)};
  }
  if (room.students.has(student)) state.mine = room.rounds.map(round => round.get(student) || null);
  return state;
}

const buzzer = createBuzzer({respond,readBody,fail,token,publicOrigin,QRCode});

async function route(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (req.method === 'GET' && path.startsWith('/ccoc/api/rooms/') && /^\/ccoc\/api\/rooms\/[0-9A-F]{8}\/qr$/.test(path)) {
    const roomCode=path.split('/')[4];
    const link='https://dragasakisn-beep.github.io/cis3205-cyber-compliance-lab/classroom/live-hub.html?room='+roomCode;
    const svg=await QRCode.toString(link,{type:'svg',errorCorrectionLevel:'M',margin:3,width:240});
    return respond(res,200,svg,'image/svg+xml');
  }
  if (path === '/ccoc' || path.startsWith('/ccoc/')) return ccocHandler(req,res);
  const method = req.method;
  if (path === '/api/buzzer' || path.startsWith('/api/buzzer/')) return buzzer(req,res,path);
  const asset = assets.get(path);
  if (asset && method === 'GET') return respond(res, 200, asset[1], asset[0]);
  if (path === '/health' && method === 'GET') return respond(res, 200, {ok:true});

  for (const [code,room] of rooms) {
    if (room.expires <= Date.now()) rooms.delete(code);
  }

  if (method === 'POST' && path === '/api/rooms') {
    const draft = await readBody(req,30000);
    let scenario;
    if (draft.scenario !== undefined) {
      try { scenario = normalizeScenario(draft.scenario); }
      catch (error) { fail(400,error.message); }
    }
    if (rooms.size >= 60) fail(503, 'All rehearsal rooms are in use. Try later.');
    let code;
    do { code = randomBytes(5).toString('hex').toUpperCase().slice(0,8); }
    while (rooms.has(code));
    const host = token();
    const room = {
      host, scenario, expires: Date.now() + lifetime, round: 0, phase: 'lobby',
      students: new Set(), rounds: [new Map(),new Map(),new Map()]
    };
    rooms.set(code,room);
    return respond(res,201,{code,host});
  }

  const match = /^\/api\/rooms\/([0-9A-F]{8})(?:\/(join|vote|control|qr))?$/.exec(path);
  if (!match) fail(404, 'Page not found.');
  const [,code,action] = match;
  const room = rooms.get(code);
  if (!room) fail(404, 'Room unavailable or expired. Ask your instructor for a new code.');
  const bearer = (req.headers.authorization || '').replace(/^Bearer /,'');
  if (method === 'GET' && !action) return respond(res,200,publicState(room,bearer));
  if (method === 'GET' && action === 'qr') {
    const url = new URL('/?room=' + code, publicOrigin);
    const svg = await QRCode.toString(url.href,{type:'svg',errorCorrectionLevel:'M',margin:3});
    return respond(res,200,svg,'image/svg+xml');
  }
  if (method !== 'POST') fail(405,'Method not allowed.');
  const data = await readBody(req);
  if (rooms.get(code) !== room || room.expires <= Date.now()) fail(404,'Room expired.');

  if (action === 'join') {
    if (room.phase === 'finished') fail(409,'This session has ended.');
    if (room.students.size >= 120) fail(409,'This session is full.');
    const student = token();
    room.students.add(student);
    return respond(res,201,{student,state:publicState(room,student)});
  }

  if (action === 'control') {
    if (bearer !== room.host) fail(403,'Instructor access is required.');
    const {command} = data;
    if (command === 'brief' && room.phase === 'lobby') room.phase = 'briefing';
    else if (command === 'open' && room.phase === 'briefing') room.phase = 'open';
    else if (command === 'lock' && room.phase === 'open') room.phase = 'locked';
    else if (command === 'reveal' && room.phase === 'locked') room.phase = 'revealed';
    else if (command === 'next' && room.phase === 'revealed' && room.round < room.rounds.length - 1) {
      room.round++;
      room.phase = 'open';
    } else if (command === 'finish' && room.phase === 'revealed' && room.round === room.rounds.length - 1) {
      room.phase = 'finished';
    } else fail(409,'This control is unavailable in the current phase.');
    return respond(res,200,publicState(room));
  }

  if (action === 'vote') {
    if (!room.students.has(bearer)) fail(403,'Join the session first.');
    if (data.round !== room.round) fail(409,'The instructor has moved to a different round.');
    const votes = room.rounds[room.round];
    if (votes.has(bearer)) return respond(res,200,publicState(room,bearer));
    if (room.phase !== 'open') fail(409,'Voting is closed.');
    if (![0,1,2].includes(data.action) || !judgments.includes(data.judgment)) fail(400,'Choose an action and an ethical judgment.');
    const ballot = {action:data.action,judgment:data.judgment};
    for (const field of room.round ? [...fields,'revision'] : fields) {
      if (typeof data[field] !== 'string' || !data[field].trim() || data[field].length > 700) {
        fail(400,'Complete each response field in 700 characters or fewer.');
      }
      ballot[field] = data[field].trim();
    }
    votes.set(bearer,ballot);
    return respond(res,201,publicState(room,bearer));
  }
  fail(404,'Page not found.');
}

const server = createServer((req,res) => {
  route(req,res).catch(error => {
    if (!error.status) console.error(error.message);
    if (!res.headersSent) respond(res,error.status || 500,{error:error.status ? error.message : 'The service could not complete your request.'});
  });
});
server.requestTimeout = 15000;
server.listen(port,'0.0.0.0');
