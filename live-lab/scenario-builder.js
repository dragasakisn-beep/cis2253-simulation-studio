'use strict';
const byId = id => document.getElementById(id);
const editor = byId('editor');
const message = byId('message');
const saved = byId('drafts');
const storageKey = 'cis2253-scenario-drafts-v1';
const general = [
  ['title','Case title',80],['briefing','Initial scenario briefing: situation, role, stakeholders and mission',1800,'textarea'],['norm','Professional practice',220],
  ['codeReference','Professional code and section',180],['codeUrl','Link to the primary code source',400,'url'],
  ['lawReference','Law or regulation and section',180],['lawUrl','Link to the primary legal source',400,'url']
];
const roundFields = [
  ['time','Time or phase',35],['title','Decision question',100],
  ['brief','Briefing',550,'textarea'],['evidence','Evidence revealed this round',550,'textarea'],
  ['choice0','Action A',200],['choice1','Action B',200],['choice2','Action C',200],
  ['law','Legal analysis prompt',220,'textarea'],['discussion','Debrief question',220,'textarea']
];
let selected = '';
let drafts;
try { drafts=JSON.parse(localStorage.getItem(storageKey) || '[]'); }
catch { drafts=[]; }
if (!Array.isArray(drafts)) drafts=[];

function notify(text) {
  message.textContent = text;
  message.hidden = !text;
  if (text) message.scrollIntoView({block:'nearest'});
}
function field(prefix,[key,label,max,type='text']) {
  const name = prefix + key;
  const control = type === 'textarea' ? '<textarea rows="2" name="' + name + '" maxlength="' + max + '" required></textarea>' :
    '<input name="' + name + '" type="' + type + '" maxlength="' + max + '" required>';
  return '<label class="field">' + label + control + '</label>';
}
byId('editorFields').innerHTML = general.map(spec => field('',spec)).join('') +
  Array.from({length:3},(_,i) => '<fieldset class="panel scenario-round"><legend>Round ' + (i+1) + '</legend>' + roundFields.map(spec => field('r'+i+'-',spec)).join('') + '</fieldset>').join('');

function takeDraft() {
  const values = new FormData(editor);
  const draft = Object.fromEntries(general.map(([key]) => [key,values.get(key) || '']));
  draft.rounds = Array.from({length:3},(_,i) => {
    const prefix = 'r'+i+'-';
    const out = Object.fromEntries(roundFields.filter(([key]) => !key.startsWith('choice')).map(([key]) => [key,values.get(prefix+key) || '']));
    out.choices = [0,1,2].map(j => values.get(prefix+'choice'+j) || '');
    return out;
  });
  return draft;
}
function setDraft(draft={}) {
  editor.reset();
  for (const [key] of general) editor.elements.namedItem(key).value = draft[key] || (key === 'briefing' && draft.title ? 'Review the case title and assigned decision references. You are an ethics adviser responsible for evaluating the consequences of each action, identifying stakeholders, and distinguishing legal obligations from ethical responsibilities. New evidence will be released during each round.' : '');
  (draft.rounds || []).slice(0,3).forEach((round,i) => {
    for (const [key] of roundFields) {
      editor.elements.namedItem('r'+i+'-'+key).value = key.startsWith('choice') ? round.choices?.[Number(key.at(-1))] || '' : round[key] || '';
    }
  });
}
function updateList() {
  saved.replaceChildren(new Option('New draft',''),...drafts.map(entry => new Option(entry.draft.title || 'Untitled draft',entry.id)));
  saved.value = selected;
}
function persistDraft() {
  const draft = takeDraft();
  if (!draft.title.trim()) throw new Error('Give your draft a title before saving.');
  const id = selected || crypto.randomUUID();
  const entry = {id,draft};
  const next = [entry,...drafts.filter(item => item.id !== id)];
  localStorage.setItem(storageKey,JSON.stringify(next));
  drafts = next;
  selected = id;
  updateList();
}
function importDraft(raw) {
  if (raw.length > 30000) throw new Error('The draft is too large.');
  const fence = String.fromCharCode(96).repeat(3);
  let input = raw.trim();
  if (input.startsWith(fence) && input.endsWith(fence)) input = input.slice(input.indexOf('\n')+1,-fence.length).trim();
  const draft = JSON.parse(input);
  if (!draft || typeof draft !== 'object' || Array.isArray(draft) || !Array.isArray(draft.rounds) || draft.rounds.length !== 3 || draft.rounds.some(round => !round || typeof round !== 'object' || !Array.isArray(round.choices) || round.choices.length !== 3)) {
    throw new Error('Use a scenario JSON object with three rounds and three choices in each.');
  }
  selected = '';
  setDraft(draft);
  updateList();
  try { normalizeScenario(draft); notify('Draft loaded. Review the content and verify both source links before publishing.'); }
  catch (error) { notify('Draft loaded for editing. ' + error.message); }
}

function createPrompt(topic) {
  const schema = Object.fromEntries(general.map(([key]) => [key,'']));
  schema.rounds = Array.from({length:3},() => ({time:'',title:'',brief:'',evidence:'',choices:['','',''],law:'',discussion:''}));
  return [
    'Draft an instructor-reviewed live scenario for Keiser University CIS2253 Cyber Ethics using entirely fictional organizations, people and data.',
    'Topic: ' + topic,
    'Create a separate initial scenario briefing (maximum 1800 characters) describing the situation, student role, stakeholders, constraints and mission without revealing later evidence. Create three decision rounds for a 55-minute class. Release new evidence in each round. Offer three plausible actions. Ask students to defend their independent judgment using a professional norm, a professional code provision and a legal authority.',
    'Use authorities relevant to the case. Verify primary-source URLs and provision identifiers. Leave unverifiable URLs blank for instructor review. Distinguish legal permissibility from ethical justification. Exclude technical instructions for exploiting systems.',
    'Keep the case title under 80 characters, round time or phase under 35, decision questions under 100, each briefing and evidence section under 550, each choice under 200, discussion and legal prompts under 220, and citation labels under 180. Return only JSON using these exact keys and structure:',
    JSON.stringify(schema,null,2)
  ].join('\n\n');
}
byId('makePrompt').onclick = () => {
  const topic = byId('topic').value.trim();
  if (!topic) { byId('topic').focus(); notify('Enter a scenario topic first.'); return; }
  byId('prompt').value = createPrompt(topic);
  byId('promptActions').hidden = false;
  notify('');
};
byId('copyPrompt').onclick = async () => {
  try { await navigator.clipboard.writeText(byId('prompt').value); notify('Prompt copied. Paste it into ChatGPT.'); }
  catch { byId('prompt').focus(); byId('prompt').select(); notify('The prompt is selected. Use your browser’s Copy command.'); }
};
byId('import').onclick = () => {
  try { importDraft(byId('importDraft').value); } catch (error) { notify(error.message); }
};
byId('importFile').onclick = () => byId('upload').click();
byId('upload').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 30000) throw new Error('The draft is too large.');
    importDraft(await file.text());
  } catch (error) { notify(error.message); }
  finally { event.target.value = ''; }
};
byId('newDraft').onclick = () => { selected = ''; setDraft(); updateList(); notify(''); };
saved.onchange = () => {
  selected = saved.value;
  setDraft(drafts.find(entry => entry.id === selected)?.draft);
  notify('');
};
byId('saveDraft').onclick = () => {
  try { persistDraft(); notify('Draft saved in this browser.'); } catch (error) { notify(error.message); }
};
byId('export').onclick = () => {
  const draft = takeDraft();
  const url = URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = (draft.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'cis2253-scenario') + '.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
editor.addEventListener('input',event => {
  if (event.target.id !== 'reviewed') byId('reviewed').checked = false;
});
editor.addEventListener('submit',async event => {
  event.preventDefault();
  const button = byId('publish');
  if (!byId('reviewed').checked) { notify('Complete the instructor review before creating a live room.'); return; }
  button.disabled = true;
  try {
    const scenario = normalizeScenario(takeDraft());
    const response = await fetch('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario}),signal:AbortSignal.timeout(15000)});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'The room could not be created.');
    sessionStorage.setItem('cis2253-incident:host:' + result.code,result.host);
    location.href = '/?screen=host&room=' + result.code;
  } catch (error) { notify(error.message); }
  finally { button.disabled = false; }
});
updateList();
