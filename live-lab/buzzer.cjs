'use strict';
const {randomBytes} = require('node:crypto');
const boardOrigin = 'https://dragasakisn-beep.github.io';

module.exports = function createBuzzer({respond,readBody,fail,token,publicOrigin,QRCode}) {
  const games = new Map();
  const lifetime = 3 * 60 * 60 * 1000;

  function snapshot(game,player) {
    return {teams:game.teams,joined:game.players.size,open:game.open,round:game.round,
      winner:game.winner,question:game.question,team:game.players.get(player) ?? null};
  }

  function setTeams(teams) {
    if (!Array.isArray(teams) || teams.length !== 4 || teams.some(team =>
      typeof team !== 'string' || !team.trim() || team.length > 40)) fail(400,'Provide four team names.');
    return teams.map(team => team.trim());
  }

  return async function buzzer(req,res,path) {
    const origin = req.headers.origin;
    if (origin === boardOrigin) {
      res.setHeader('Access-Control-Allow-Origin',boardOrigin);
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
      res.setHeader('Vary','Origin');
    }
    if (req.method === 'OPTIONS') return respond(res,204,{});
    for (const [code,game] of games) if (game.expires <= Date.now()) games.delete(code);
    if (path === '/api/buzzer' && req.method === 'POST') {
      const {teams} = await readBody(req);
      if (games.size >= 60) fail(503,'All buzzer rooms are in use. Try later.');
      const names = setTeams(teams);
      let code;
      do { code = randomBytes(4).toString('hex').toUpperCase(); } while (games.has(code));
      const host = token();
      const game = {host,teams:names,players:new Map(),open:false,round:0,winner:null,
        question:'',expires:Date.now()+lifetime};
      games.set(code,game);
      return respond(res,201,{code,host,state:snapshot(game)});
    }

    const match = /^\/api\/buzzer\/([0-9A-F]{8})(?:\/(join|buzz|control|qr))?$/.exec(path);
    if (!match) fail(404,'Buzzer route not found.');
    const [,code,action] = match;
    const game = games.get(code);
    if (!game) fail(404,'Game room unavailable. Ask your instructor for a new code.');
    const bearer = (req.headers.authorization || '').replace(/^Bearer /,'');
    if (req.method === 'GET' && !action) return respond(res,200,snapshot(game,bearer));
    if (req.method === 'GET' && action === 'qr') {
      const url = new URL('/jeopardy?room='+code,publicOrigin);
      const svg = await QRCode.toString(url.href,{type:'svg',errorCorrectionLevel:'M',margin:3});
      return respond(res,200,svg,'image/svg+xml');
    }
    if (req.method !== 'POST') fail(405,'Method not allowed.');
    const body = await readBody(req);
    if (games.get(code) !== game || game.expires <= Date.now()) fail(404,'This game room expired.');

    if (action === 'join') {
      if (!Number.isInteger(body.team) || body.team < 0 || body.team > 3) fail(400,'Select one of the four teams.');
      if (game.players.has(bearer)) {
        if (game.open && game.players.get(bearer) !== body.team) fail(409,'Wait until the question closes to switch teams.');
        game.players.set(bearer,body.team);
        return respond(res,200,{player:bearer,state:snapshot(game,bearer)});
      }
      if (game.players.size >= 120) fail(409,'The room is full.');
      const player = token();
      game.players.set(player,body.team);
      return respond(res,201,{player,state:snapshot(game,player)});
    }

    if (action === 'buzz') {
      if (!game.players.has(bearer)) fail(403,'Join a team first.');
      if (body.round !== game.round) fail(409,'The question changed. Wait for the next buzzer.');
      if (!game.open) fail(409,game.winner === null ? 'The buzzer is closed.' : 'Another player buzzed first.');
      game.open = false;
      game.winner = game.players.get(bearer);
      return respond(res,200,snapshot(game,bearer));
    }

    if (action === 'control') {
      if (bearer !== game.host) fail(403,'Instructor access is required.');
      if (body.command === 'arm') {
        if (typeof body.question !== 'string' || !body.question.trim() || body.question.length > 150) fail(400,'Provide a question label.');
        game.teams = setTeams(body.teams);
        game.round++;
        game.question = body.question;
        game.winner = null;
        game.open = true;
      } else if (body.command === 'close') {
        game.open = false;
      } else fail(400,'Unknown buzzer control.');
      return respond(res,200,snapshot(game));
    }
    fail(404,'Buzzer route not found.');
  };
};
