'use strict';
(function () {
  function object(value,label) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(label + ' must be an object.');
    return value;
  }
  function string(value,label,max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must contain 1–' + max + ' characters.');
    return value.trim();
  }
  function sourceUrl(value,label) {
    const input = string(value,label,400);
    let url;
    try { url = new URL(input); } catch { throw new Error(label + ' must be a full HTTPS link.'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error(label + ' must be a full HTTPS link.');
    return url.href;
  }
  function normalizeScenario(value) {
    const draft = object(value,'Scenario');
    if (!Array.isArray(draft.rounds) || draft.rounds.length !== 3) throw new Error('A scenario needs exactly three rounds.');
    return {
      title:string(draft.title,'Scenario title',80),
      briefing:string(draft.briefing || 'Review the case title and assigned decision references. You are an ethics adviser responsible for evaluating the consequences of each action, identifying stakeholders, and distinguishing legal obligations from ethical responsibilities. New evidence will be released during each round.','Initial scenario briefing',1800),
      norm:string(draft.norm,'Professional practice',220),
      codeReference:string(draft.codeReference,'Code provision',180),
      codeUrl:sourceUrl(draft.codeUrl,'Code source'),
      lawReference:string(draft.lawReference,'Legal reference',180),
      lawUrl:sourceUrl(draft.lawUrl,'Legal source'),
      rounds:draft.rounds.map((value,index) => {
        const label = 'Round ' + (index+1);
        const round = object(value,label);
        if (!Array.isArray(round.choices) || round.choices.length !== 3) throw new Error(label + ' needs exactly three choices.');
        return {
          time:string(round.time,label+' time or phase',35),
          title:string(round.title,label+' decision question',100),
          brief:string(round.brief,label+' briefing',550),
          evidence:string(round.evidence,label+' new evidence',550),
          choices:round.choices.map((choice,i) => string(choice,label+' choice '+(i+1),200)),
          law:string(round.law,label+' legal analysis prompt',220),
          discussion:string(round.discussion,label+' discussion question',220)
        };
      })
    };
  }
  if (typeof module === 'object' && module.exports) module.exports = normalizeScenario;
  else globalThis.normalizeScenario = normalizeScenario;
})();
