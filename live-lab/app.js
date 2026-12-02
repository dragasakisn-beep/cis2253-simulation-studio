'use strict';
const defaultRounds = [
  {time:'6:32 p.m.',title:'What will you tell students?',brief:'A vendor confirms that university records were publicly accessible. The student newspaper has a screenshot and plans to publish at 7:00 p.m.',evidence:'The vendor removed public access. The access logs are incomplete. Investigators are still determining which records were exposed and whether anyone downloaded them.',
    choices:['Issue a preliminary notice now and give a time for the next update.','Contact students whose records are verified as exposed first, then issue the campuswide notice.','Wait briefly for verification, with a firm deadline and a named decision owner.'],
    discussion:'Who bears the risk if the university waits? Who bears the risk if it speaks too soon?',law:'What facts and sources would you need to determine whether notice is required, when, and to whom?'},
  {time:'6:44 p.m.',title:'Who should hear first?',brief:'One file contained disability accommodation records. The university can reach an initial group of affected students securely. The full contact list is still being verified.',evidence:'The student advocate asks for private outreach. Communications proposes naming the record category in a public update to convey the seriousness of the exposure.',
    choices:['Notify verified students privately and issue an update without naming the record category.','Notify verified students privately and name the category publicly without naming individuals.','Issue a general campus update now and hold direct notices until the contact list is verified.'],
    discussion:'How much context helps students act? Could disclosing the record category identify anyone?',law:'Could the release of particular details disclose identifiable information from an education record? Consider the audience and other facts it might already know.'},
  {time:'6:55 p.m.',title:'What will you put in writing?',brief:'The vendor proposes saying “no evidence of misuse.” Security says logging gaps prevent the team from determining whether anyone downloaded the files.',evidence:'The university can staff a hotline tonight and give another update tomorrow. The vendor has yet to provide a complete account of who controlled access to the records.',
    choices:['Explain what was exposed and what remains unknown, and give student support details.','Give affected students the known facts and publish a short holding statement with an update deadline.','Use the vendor wording and explain the logging limits if reporters ask.'],
    discussion:'How would an affected student interpret “no evidence of misuse”?',law:'If the university relies on the school-official exception for the vendor, what would help establish direct control over the use and maintenance of the records?'}
];
const activeRounds = () => state.scenario?.rounds || defaultRounds;
const judgments = ['Justified','Conditional','Unjustified'];
const fields = [
  ['reason','Ethical rationale','Who bears the risk, and what duty or consequence shapes your judgment?'],
  ['norm','Professional norm','Identify an expected professional practice and connect it to the action.'],
  ['code','Code of conduct','Cite a provision from the assigned code and explain how it applies.'],
  ['law','Legal authority','Identify a relevant provision or legal issue and a fact you need to assess it.'],
  ['revision','Response to new evidence','Explain which new fact changed your reasoning or why your earlier reasoning still holds.']
];
const phases = {lobby:'Waiting to begin',briefing:'Briefing — voting closed',open:'Voting open',locked:'Voting locked',revealed:'Results visible',finished:'Session finished'};
const controls = {lobby:['brief','Present scenario briefing'],briefing:['open','Start round 1'],open:['lock','Lock voting'],locked:['reveal','Reveal results']};
const root = document.querySelector('#content');
const status = document.querySelector('#message');
const query = new URLSearchParams(location.search);
const screen = query.get('screen');
const role = ['host','project'].includes(screen) ? screen : 'student';
let room = (query.get('room') || '').toUpperCase();
const validRoom = () => /^[A-F0-9]{8}$/.test(room);
const storageKey = () => 'cis2253-incident:' + role + ':' + room;
let credential = sessionStorage.getItem(storageKey()) || '';
let state, renderedKey = '', busy = false, pollId, viewingReport = false, changes = 0;
document.body.classList.toggle('projector',role === 'project');

function escaped(value) {
  return String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function notify(message) {
  status.textContent = message;
  status.hidden = !message;
  status.classList.toggle('alert',Boolean(message));
}
function pageUrl(code,mode) {
  const url = new URL('/',location.origin);
  url.searchParams.set('room',code);
  if (mode) url.searchParams.set('screen',mode);
  return url;
}
async function api(path,body) {
  const headers = credential ? {Authorization:'Bearer ' + credential} : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api/rooms' + path,{
    method:body === undefined ? 'GET' : 'POST',headers,
    body:body === undefined ? undefined : JSON.stringify(body),
    signal:AbortSignal.timeout(12000)
  });
  let data;
  try { data = await res.json(); }
  catch { throw new Error('The service is starting or temporarily unavailable. Try again.'); }
  if (!res.ok) throw Object.assign(new Error(data.error),{status:res.status});
  return data;
}
function buttons(command,label) {
  return '<button type="button" data-command="' + command + '">' + label + '</button>';
}
function intro() {
  if (role === 'host') {
    return '<section class="panel"><h1>Instructor console</h1><p>Start a room on your computer, then open its projector view and share the code with students.</p>' + '<div class="row">' + buttons('create','Create Incident Room session') + '<a class="button secondary" href="/scenario-builder">Scenario Builder</a></div></section>';
  }
  return '<section class="panel hero"><p class="kicker">Live lab simulation</p><h1>The Incident Room</h1><p>A university must decide when and how to communicate a student records exposure. Join your instructor’s session to examine the evidence and cast your own decision.</p></section>' +
    '<section class="panel"><h2>Join a session</h2><form id="join"><label class="field">Room code<input name="code" value="' + (validRoom() ? room : '') + '" required pattern="[A-Fa-f0-9]{8}" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="8 characters"></label><button>Join session</button></form><p class="field"><a href="/?screen=host">Instructor console</a></p></section>';
}
function joinDetails() {
  const link = pageUrl(room).href;
  return '<section class="panel join"><img class="qr" src="/api/rooms/' + room + '/qr" alt="Scan to join the room"><div><p class="kicker">Join on a phone or computer</p><p class="key">' + room + '</p><a class="wordbreak" href="' + link + '">' + link + '</a></div></section>';
}
function scenarioBriefing(compact=false) {
  const draft = state.scenario;
  const body = draft ? '<p>' + escaped(draft.briefing) + '</p>' : '<h3>Situation</h3><p>A third-party technology vendor supporting a fictional university has inadvertently exposed university records to the public internet. The scope of the exposure and whether information was accessed remain uncertain. University leadership must balance privacy, transparency, institutional reputation and legal responsibilities.</p><h3>Your role and mission</h3><p>You serve on the university Cybersecurity and Ethics Advisory Committee. Recommend and defend an ethically justified course of action as new evidence becomes available.</p><h3>Key stakeholders</h3><p>Students, university leadership, cybersecurity personnel, legal counsel, the vendor and the student newspaper.</p>';
  const framework = '<h3>Decision framework</h3><p>Consider professional norms, the assigned code of conduct, applicable laws, ethical duties, consequences, fairness, privacy and accountability. Distinguish verified facts from uncertainty and legal permissibility from ethical justification.</p>';
  return compact ? '<details class="panel"><summary>Review initial scenario briefing</summary>' + body + framework + '</details>' : '<p class="kicker">Phase 0 · Initial scenario briefing</p><h1>' + escaped(draft?.title || 'The Incident Room') + '</h1>' + body + framework + '<p class="evidence"><strong>Suggested briefing period: 3 minutes</strong> · Voting is closed until the instructor starts Round 1.</p>';
}
function references(round) {
  const draft = state.scenario;
  if (draft) {
    return '<aside class="panel"><h2>Decision references</h2><h3>Professional norms</h3><p>' + escaped(draft.norm) + '</p>' +
      '<h3>Code of conduct</h3><p><a href="' + escaped(draft.codeUrl) + '" target="_blank" rel="noopener">' + escaped(draft.codeReference) + '</a></p>' +
      '<h3>Legal authority</h3><p>' + escaped(round.law) + ' <a href="' + escaped(draft.lawUrl) + '" target="_blank" rel="noopener">' + escaped(draft.lawReference) + '</a></p></aside>';
  }
  return '<aside class="panel"><h2>Decision references</h2><h3>Professional norms</h3><p>Escalate promptly, verify facts, and limit unnecessary disclosure.</p>' +
    '<h3>Code of conduct</h3><p>Consider § 1.2 on avoiding harm and § 1.3 on honesty. <a href="https://acm.org/binaries/content/assets/about/acm-code-of-ethics-and-professional-conduct.pdf" target="_blank" rel="noopener">ACM Code</a></p>' +
    '<h3>Legal authority</h3><p>' + round.law + ' <a href="https://www.govinfo.gov/content/pkg/CFR-2025-title34-vol1/xhtml/CFR-2025-title34-vol1-sec99-31.html" target="_blank" rel="noopener">34 CFR § 99.31</a></p></aside>';
}
function ballotForm(round) {
  if (state.mine?.[state.round]) return '<section class="panel"><h2>Decision recorded</h2><p>Your response is saved in this room. Wait for the instructor to release the next round.</p></section>';
  if (state.phase !== 'open') return '<section class="panel"><h2>' + phases[state.phase] + '</h2><p>' + (state.phase === 'finished' ? 'Open your participation report to keep a copy.' : 'Your instructor controls when voting opens.') + '</p></section>';
  return '<section class="panel"><h2>Cast your decision</h2><form id="vote"><fieldset><legend>Which action will you evaluate?</legend>' +
    round.choices.map((choice,i) => '<label class="choice"><input type="radio" name="action" value="' + i + '" required><span>' + escaped(choice) + '</span></label>').join('') +
    '</fieldset><label class="field">Ethical judgment<select name="judgment" required><option value="">Choose a judgment</option>' + judgments.map(j => '<option>' + j + '</option>').join('') + '</select></label>' +
    fields.slice(0,state.round ? 5 : 4).map(([name,label,hint]) => '<label class="field">' + label + '<small>' + hint + '</small><textarea required rows="2" maxlength="700" name="' + name + '"></textarea></label>').join('') +
    '<button>Submit decision</button></form></section>';
}
function resultList(labels,counts) {
  return '<ul class="results">' + labels.map((label,i) => '<li><div class="tally"><span>' + escaped(label) + '</span><strong>' + counts[i] + '</strong></div><progress max="' + Math.max(state.received,1) + '" value="' + counts[i] + '" aria-label="' + counts[i] + ' responses"></progress></li>').join('') + '</ul>';
}
function results(round) {
  if (!state.actions) return '';
  return '<section class="panel"><h2>Anonymous class results</h2><h3>Actions evaluated</h3>' + resultList(round.choices,state.actions) +
    '<h3>Ethical judgments</h3>' + resultList(judgments,state.judgments) + '<h3>Discuss</h3><p>' + escaped(round.discussion) + '</p></section>';
}
function report() {
  const rounds = activeRounds();
  return '<section class="panel print"><div class="row screen-only">' + buttons('back','Back to the case') + buttons('print','Print or save PDF') + '</div><h1>Participation report</h1><p>CIS2253 · ' + escaped(state.scenario?.title || 'The Incident Room') + ' · Room ' + room + '</p>' +
    state.mine.map((vote,i) => vote ? '<article><h2>Round ' + (i+1) + ' · ' + escaped(rounds[i].title) + '</h2><p><strong>Action evaluated</strong> ' + escaped(rounds[i].choices[vote.action]) + '</p><p><strong>Ethical judgment</strong> ' + escaped(vote.judgment) + '</p>' + fields.filter(([key]) => vote[key]).map(([key,label]) => '<p><strong>' + label + '</strong> ' + escaped(vote[key]) + '</p>').join('') + '</article>' : '').join('') + '</section>';
}
function updateCounters() {
  const count = document.querySelector('#liveCount');
  if (count) count.textContent = ['lobby','briefing'].includes(state.phase) ? state.joined + ' joined' : state.received + ' of ' + state.joined + ' joined submitted';
}
function render() {
  if (viewingReport && state?.mine) { root.innerHTML = report(); return; }
  if (!state || (role === 'student' && !credential)) { root.innerHTML = intro(); return; }
  const signature = [state.round,state.phase,Boolean(state.mine?.[state.round]),state.actions?.join(),state.judgments?.join()].join('|');
  if (signature === renderedKey) { updateCounters(); return; }
  renderedKey = signature;
  const round = activeRounds()[state.round];
  const prompt = state.phase === 'lobby' ? '<h1>' + escaped(state.scenario?.title || 'The Incident Room') + '</h1><p>Join now. The instructor will present the initial briefing before Round 1.</p>' : state.phase === 'briefing' ? scenarioBriefing() :
    '<p class="kicker">Round ' + (state.round + 1) + ' of 3 · ' + escaped(round.time) + '</p><h1>' + escaped(round.title) + '</h1><p>' + escaped(round.brief) + '</p><p class="evidence"><strong>Evidence released</strong><br>' + escaped(round.evidence) + '</p>';
  const hero = '<section class="panel hero">' + prompt + '<p><strong>' + phases[state.phase] + '</strong> · <span id="liveCount"></span></p></section>';
  if (role === 'student') {
    root.innerHTML = hero + (['lobby','briefing'].includes(state.phase) ? '' : scenarioBriefing(true) + '<div class="grid">' + ballotForm(round) + references(round) + '</div>') +
      (state.mine?.some(Boolean) ? '<div class="screen-only">' + buttons('report','Participation report') + '</div>' : '');
  } else {
    const control = controls[state.phase] || (state.phase === 'revealed' ? state.round < 2 ? ['next','Release next evidence'] : ['finish','End session'] : null);
    const instructor = '<section class="panel"><h2>Instructor controls</h2><div class="row">' +
      (control ? buttons(control[0],control[1]) : '<a class="button" href="/?screen=host">Create another session</a>') +
      '<a class="button secondary" href="' + pageUrl(room,'project') + '" target="_blank" rel="noopener">Open projector</a></div></section>';
    const options = state.phase === 'open' || state.phase === 'locked' ? '<section class="panel"><h2>Options under consideration</h2><ol>' + round.choices.map(choice => '<li>' + escaped(choice) + '</li>').join('') + '</ol></section>' : '';
    root.innerHTML = (role === 'host' ? instructor : '') + (state.phase === 'lobby' ? joinDetails() + hero : hero) + (['lobby','briefing'].includes(state.phase) ? '' : scenarioBriefing(true)) + options + results(round) +
      (role === 'host' && state.phase !== 'lobby' && state.phase !== 'finished' ? joinDetails() : '');
  }
  updateCounters();
}
async function refresh() {
  if (busy) return;
  const generation = changes;
  try {
    const fresh = await api('/' + room);
    if (generation !== changes || busy) return;
    state = fresh;
    if (role === 'student' && !state.mine) throw new Error('Your participant session is unavailable. Return to the join page.');
    if (!viewingReport) render();
  } catch (error) {
    if (generation !== changes) return;
    notify(error.message);
    if (error.status === 404) {
      clearInterval(pollId);
      root.innerHTML = '<section class="panel"><h1>Room unavailable</h1><p><a href="/">Return to the join page</a></p></section>';
    }
  }
}
async function run(button, operation) {
  if (busy) return;
  changes++;
  busy = true;
  if (button) button.disabled = true;
  notify('');
  try { await operation(); }
  catch (error) { notify(error.message); }
  finally {
    busy = false;
    changes++;
    if (button?.isConnected) button.disabled = false;
  }
}
function connect() {
  clearInterval(pollId);
  pollId = setInterval(refresh,1800);
}

root.addEventListener('submit',event => {
  const form = event.target;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  if (form.id === 'join') {
    const code = values.code.toUpperCase();
    if (code !== room) {
      room = code;
      history.replaceState(null,'',pageUrl(code));
      credential = sessionStorage.getItem(storageKey()) || '';
    }
    if (credential) { refresh(); connect(); return; }
    run(event.submitter,async () => {
      const joined = await api('/' + code + '/join',{});
      credential = joined.student;
      sessionStorage.setItem(storageKey(),credential);
      state = joined.state;
      render();
      connect();
    });
  }
  if (form.id === 'vote') {
    run(event.submitter,async () => {
      state = await api('/' + room + '/vote',{...values,action:Number(values.action),round:state.round});
      render();
    });
  }
});
root.addEventListener('click',event => {
  const button = event.target.closest('[data-command]');
  if (!button) return;
  const command = button.dataset.command;
  if (command === 'print') { window.print(); return; }
  if (command === 'report' || command === 'back') {
    viewingReport = command === 'report';
    renderedKey = '';
    render();
    return;
  }
  run(button,async () => {
    if (command === 'create') {
      const created = await api('',{});
      sessionStorage.setItem('cis2253-incident:host:' + created.code,created.host);
      location.href = pageUrl(created.code,'host');
      return;
    }
    state = await api('/' + room + '/control',{command});
    render();
  });
});

if (validRoom() && (role === 'project' || credential)) {
  refresh();
  connect();
} else render();
