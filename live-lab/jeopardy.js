'use strict';
const content = document.querySelector('#content');
const message = document.querySelector('#message');
const query = new URLSearchParams(location.search);
let code = (query.get('room') || '').toUpperCase();
let token = /^[0-9A-F]{8}$/.test(code) ? sessionStorage.getItem('jeopardy-player:' + code) || '' : '';
let state, poll, busy = false, version = 0, display = '';

function announce(text) {
  message.textContent = text;
  message.hidden = !text;
  message.classList.toggle('alert',Boolean(text));
}
function escapeText(value) {
  return String(value).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
async function request(path='',data) {
  const headers = token ? {Authorization:'Bearer ' + token} : {};
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/buzzer/' + code + path,{
    method:data === undefined ? 'GET' : 'POST',
    headers,body:data === undefined ? undefined : JSON.stringify(data),
    signal:AbortSignal.timeout(10000)
  });
  let json;
  try { json = await response.json(); }
  catch { throw new Error('The buzzer is starting or temporarily unavailable. Try again.'); }
  if (!response.ok) throw Object.assign(new Error(json.error),{status:response.status});
  return json;
}
function render() {
  if (!state) {
    content.innerHTML = '<h2>Enter the game room</h2><form id="lookup"><label class="field">Room code<input name="code" value="' + (/^[0-9A-F]{8}$/.test(code) ? code : '') + '" required pattern="[0-9A-Fa-f]{8}" maxlength="8" autocomplete="off" autocapitalize="characters"></label><button>Find room</button></form>';
    return;
  }
  const signature = JSON.stringify([state.round,state.open,state.winner,state.team,state.teams,state.question]);
  if (signature === display) return;
  display = signature;
  const select = '<form id="team"><label class="field">Your team<select name="team" required><option value="">Select a team</option>' +
    state.teams.map((team,i) => '<option value="' + i + '"' + (i === state.team ? ' selected' : '') + '>' + escapeText(team) + '</option>').join('') +
    '</select></label><button>' + (state.team === null ? 'Join team' : 'Change team') + '</button></form>';
  if (state.team === null) {
    content.innerHTML = '<p class="kicker">Room ' + code + '</p><h2>Select your team</h2>' + select;
    return;
  }
  const note = state.open ? 'Buzzer open' : state.winner !== null ? escapeText(state.teams[state.winner]) + ' buzzed first' : 'Wait for the instructor to open the buzzer';
  content.innerHTML = '<p class="kicker">Room ' + code + '</p><h2>' + escapeText(state.teams[state.team]) + '</h2><p>' + escapeText(state.question) + '</p><p><strong>' +
    note + '</strong></p><button type="button" id="buzz" class="buzz-button" ' + (state.open ? '' : 'disabled') + '>BUZZ IN</button>' + (state.open ? '' : '<details class="field"><summary>Change team</summary>' + select + '</details>');
}
function connect() {
  clearInterval(poll);
  poll = setInterval(async () => {
    if (busy) return;
    const previous = version;
    try {
      const next = await request();
      if (previous !== version || busy) return;
      const roundChanged = next.round !== state?.round;
      state = next;
      if (roundChanged) announce('');
      render();
    } catch (error) {
      if (previous !== version) return;
      if (error.status === 404) { clearInterval(poll); state = null; display = ''; render(); }
      announce(error.message);
    }
  },1100);
}
async function perform(button,task) {
  if (busy) return;
  busy = true; version++;
  if (button) button.disabled = true;
  announce('');
  try { await task(); render(); }
  catch (error) { announce(error.message); }
  finally {
    busy = false; version++;
    if (button?.isConnected) button.disabled = button.id === 'buzz' && !state?.open;
  }
}
content.addEventListener('submit',event => {
  event.preventDefault();
  const values = new FormData(event.target);
  perform(event.submitter,async () => {
    if (event.target.id === 'lookup') {
      code = String(values.get('code')).toUpperCase();
      token = sessionStorage.getItem('jeopardy-player:' + code) || '';
      const url = new URL(location.href);
      url.searchParams.set('room',code);
      history.replaceState(null,'',url);
      state = await request();
      connect();
    } else {
      const joined = await request('/join',{team:Number(values.get('team'))});
      token = joined.player;
      sessionStorage.setItem('jeopardy-player:' + code,token);
      state = joined.state;
    }
  });
});
content.addEventListener('click',event => {
  if (event.target.id !== 'buzz') return;
  perform(event.target,async () => { state = await request('/buzz',{round:state.round}); });
});
render();
if (/^[0-9A-F]{8}$/.test(code)) {
  perform(null,async () => { state = await request(); connect(); });
}
