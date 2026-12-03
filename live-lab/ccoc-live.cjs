'use strict';
const http=require('node:http');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {rounds,categories}=require('./ccoc-data.cjs');
const quizBank=require('./ccoc-quiz-sets.json');
const PORT=Number(process.env.PORT||10000);
const ORIGIN='https://dragasakisn-beep.github.io';
const QUIZ_SETS=new Map(quizBank.sets.map(set=>[set.id,set]));
const TTL=3*60*60*1000;
const rooms=new Map();
const token=()=>randomBytes(24).toString('hex');
const code=()=>randomBytes(4).toString('hex').toUpperCase();
const safe=(a,b)=>a&&b&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
function output(res,status,obj,extra={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Origin',...extra});res.end(JSON.stringify(obj))}
function error(status,message){throw Object.assign(new Error(message),{status})}
function param(value,max=80){return typeof value==='string'?value.trim().slice(0,max):''}
async function body(req){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))error(415,'JSON is required');let chunks=[],bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>8192)error(413,'Too much data');chunks.push(chunk)}try{const obj=JSON.parse(Buffer.concat(chunks).toString());if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error();return obj}catch{error(400,'Invalid JSON object')}}
function expires(){const now=Date.now();for(const [id,r] of rooms)if(r.expires<now)rooms.delete(id)}
function role(room,bearer){if(safe(room.host,bearer))return {kind:'host'};const p=room.participants.get(bearer);return p?{kind:'student',participant:p}:null}
function quizSnapshot(room,who){
const q=room.quiz,host=who?.kind==='host',student=who?.participant;
const question=q?.set?.questions[q.index];
if(!q||!question)return {set:q?.set?.id||null,index:q?.index||0,total:20,phase:q?.phase||'lobby',leaderboard:[]};
const votes=q.votes[q.index],tally=[0,0,0,0];for(const v of votes.values())tally[v.choice]++;
const revealed=['revealed','finished'].includes(q.phase), allowDetails=host||revealed;
const leaderboard=[...room.participants.values()].map(p=>({name:p.name,score:q.scores.get(p.id)||0})).sort((a,b)=>b.score-a.score);
return {set:q.set.id,label:q.set.label,index:q.index,total:20,phase:q.phase,openedAt:q.openedAt,
question:question.q,options:question.options,correct:allowDetails?question.correct:null,submitted:votes.size,
tally:allowDetails?tally:null,mine:student?votes.get(student.id)?.choice??null:null,points:student?q.scores.get(student.id)||0:null,
leaderboard:allowDetails?leaderboard:null};
}
function state(room,who){const current=room.rounds[room.round],tally=[0,0,0],participants=[...room.participants.values()];for(const x of current.votes.values())tally[x.choice]++;const host=who?.kind==='host',student=who?.participant;const out={code:room.code,ended:!!room.ended,mode:room.mode,phase:room.phase,round:room.round,rounds:rounds.length,minutes:12,expires:room.expires,startedAt:room.startedAt,joined:participants.length,voted:current.votes.size,teams:room.teams,score:room.score,question:room.question,used:room.used,buzzOpen:room.buzzOpen,buzzWinner:room.buzzWinner?{team:room.buzzWinner.team,name:room.buzzWinner.name}:null,roundData:rounds[room.round],scenarioTitle:'Incident, Assurance & the Board',categoryCount:categories.length,canVote:room.mode==='scenario'&&room.phase==='open'&&!!student&&!current.votes.has(student.id),mine:student?{name:student.name,team:student.team,choice:current.votes.get(student.id)?.choice??null}:null};
if(room.mode==='scenario'&&(host||room.phase==='revealed'||room.phase==='finished'))out.tally=tally;
if(room.mode==='quiz')out.quiz=quizSnapshot(room,who);
if(room.mode==='jeopardy'){const m=/^(\d+)-(\d+)$/.exec(room.question||'');out.clue=m?categories[+m[1]]?.items[+m[2]]?.q||'':null;if(host||room.phase==='revealed')out.answer=m?categories[+m[1]]?.items[+m[2]]?.a:null;out.categories=categories.map(c=>({name:c.name,values:c.items.map(q=>q.value)}))}
if(host){out.participants=participants.map(p=>({name:p.name,team:p.team,joinedAt:p.joinedAt}));out.responses=[...current.votes.values()].map(v=>({choice:v.choice,rationale:v.rationale}));}
return out}
async function route(req,res){const origin=req.headers.origin;if(origin&&origin!==ORIGIN)error(403,'Origin not permitted');if(req.method==='OPTIONS')return output(res,204,{});
const path=new URL(req.url,'http://localhost').pathname.replace(/^\/ccoc(?=\/)/,'');
if(path==='/health'&&req.method==='GET')return output(res,200,{ok:true,service:'CCOC live classroom',rooms:rooms.size});
expires();
if(path==='/api/rooms'&&req.method==='POST'){
if(rooms.size>=35)error(503,'Room capacity reached');let id;do{id=code()}while(rooms.has(id));const host=token();
rooms.set(id,{code:id,host,expires:Date.now()+TTL,ended:false,mode:'scenario',phase:'lobby',round:0,startedAt:null,rounds:rounds.map(()=>({votes:new Map()})),participants:new Map(),teams:['Team 1','Team 2','Team 3','Team 4'],score:[0,0,0,0],question:null,used:[],buzzOpen:false,buzzWinner:null,quiz:null});return output(res,201,{code:id,host,joinUrl:ORIGIN+'/cis3205-cyber-compliance-lab/classroom/live-hub.html?room='+id})}
const match=/^\/api\/rooms\/([A-F0-9]{8})(?:\/(join|control|vote|buzz|quiz-vote))?$/.exec(path);if(!match)error(404,'Unknown route');
const room=rooms.get(match[1]);if(!room)error(404,'Room expired or not found');const bearer=(req.headers.authorization||'').replace(/^Bearer /,'');const who=role(room,bearer);const action=match[2];
if(req.method==='GET'&&!action)return output(res,200,state(room,who));
if(req.method!=='POST')error(405,'Method not allowed');
const v=await body(req);
if(action==='join'){
if(room.ended||room.phase==='finished')error(409,'Session ended. Ask the instructor for a new code.');if(room.participants.size>=120)error(409,'Classroom capacity reached');
const name=param(v.name,55);if(name.length<2)error(400,'Enter a name or assigned identifier');
const team=Number.isInteger(v.team)&&v.team>=0&&v.team<=3?v.team:null;const id=token();room.participants.set(id,{id,name,team,joinedAt:Date.now()});return output(res,201,{student:id,state:state(room,role(room,id))})}
if(!who)error(403,'Join the class first');
if(room.ended && action!=='control')error(409,'Session ended. Ask the instructor for a new code.');
if(action==='vote'){if(who.kind!=='student')error(403,'Student access required');if(room.mode!=='scenario'||room.phase!=='open')error(409,'Voting closed');if(Number(v.round)!==room.round||![0,1,2].includes(v.choice))error(400,'Select an active-round option');const rationale=param(v.rationale,900);if(rationale.length<15)error(400,'Explain your reasoning (15 characters minimum)');const votes=room.rounds[room.round].votes;if(votes.has(who.participant.id))error(409,'Decision already submitted');votes.set(who.participant.id,{choice:v.choice,rationale});return output(res,201,state(room,who))}
if(action==='quiz-vote'){
if(who.kind!=='student')error(403,'Student check-in required');
if(room.mode!=='quiz'||!room.quiz||room.quiz.phase!=='open')error(409,'Question is not open');
const q=room.quiz;if(v.set!==q.set.id||v.index!==q.index||!Number.isInteger(v.choice)||v.choice<0||v.choice>3)error(400,'Invalid answer or outdated question');
const votes=q.votes[q.index];if(votes.has(who.participant.id))error(409,'Already answered this question');
votes.set(who.participant.id,{choice:v.choice,at:Date.now()});return output(res,201,state(room,who))
}
if(action==='buzz'){if(who.kind!=='student'||who.participant.team===null)error(403,'Join a team first');if(room.mode!=='jeopardy'||!room.buzzOpen||room.buzzWinner)error(409,'Buzzer is closed');room.buzzWinner={team:who.participant.team,name:who.participant.name,at:Date.now()};room.buzzOpen=false;return output(res,200,state(room,who))}
if(action==='control'){if(who.kind!=='host')error(403,'Instructor token required');
if(room.ended && v.command!=='finish')error(409,'Session has ended. Create a new room.');
switch(v.command){
case 'quiz-reset':{
if(room.mode!=='quiz'||!room.quiz)error(409,'No quiz to reset');
const set=room.quiz.set;
room.quiz={set,index:0,phase:'open',openedAt:Date.now(),votes:set.questions.map(()=>new Map()),scores:new Map()};
break
}
case 'quiz-start':{
const set=QUIZ_SETS.get(v.set);if(!set)error(400,'Unknown quiz set');
room.mode='quiz';room.phase='lobby';room.quiz={set,index:0,phase:'open',openedAt:Date.now(),votes:set.questions.map(()=>new Map()),scores:new Map()};break
}
case 'quiz-lock':if(room.mode!=='quiz'||room.quiz?.phase!=='open')error(409,'Quiz voting is not open');room.quiz.phase='locked';break;
case 'quiz-reveal':{
if(room.mode!=='quiz'||!['locked','open'].includes(room.quiz?.phase))error(409,'Quiz question is not ready for reveal');
const q=room.quiz;const correct=q.set.questions[q.index].correct;
for(const [id,response] of q.votes[q.index])if(response.choice===correct)q.scores.set(id,(q.scores.get(id)||0)+5);
q.phase='revealed';break
}
case 'quiz-next':{
const q=room.quiz;if(room.mode!=='quiz'||!q||!['open','locked','revealed'].includes(q.phase)||q.index>=19)error(409,'Cannot advance question');
if(q.phase!=='revealed'){
 const correct=q.set.questions[q.index].correct;
 for(const [id,response] of q.votes[q.index])if(response.choice===correct)q.scores.set(id,(q.scores.get(id)||0)+5);
}
q.index++;q.phase='open';q.openedAt=Date.now();break
}
case 'quiz-finish':if(room.mode!=='quiz'||room.quiz?.phase!=='revealed'||room.quiz.index!==19)error(409,'Finish after the twentieth reveal');room.quiz.phase='finished';break;
case 'scenario':room.mode='scenario';room.phase='lobby';room.round=0;room.startedAt=null;break;
case 'jeopardy':room.mode='jeopardy';room.phase='lobby';room.question=null;room.buzzOpen=false;room.buzzWinner=null;break;
case 'open':if(room.mode!=='scenario'||!['lobby','briefing','locked','revealed'].includes(room.phase))error(409,'Cannot open round');room.phase='open';room.startedAt=Date.now();break;
case 'lock':if(room.mode!=='scenario'||room.phase!=='open')error(409,'Voting not open');room.phase='locked';break;
case 'reveal':if(room.mode!=='scenario'||!['locked','open'].includes(room.phase))error(409,'No results to reveal');room.phase='revealed';break;
case 'next':if(room.mode!=='scenario'||room.phase!=='revealed'||room.round>=2)error(409,'Finish this round first');room.round++;room.phase='briefing';room.startedAt=null;break;
case 'question':{if(room.mode!=='jeopardy')error(409,'Choose Jeopardy first');const m=/^(\d+)-(\d+)$/.exec(v.question||'');if(!m||!categories[+m[1]]?.items[+m[2]])error(400,'Unknown question');if(room.used.includes(v.question))error(409,'Already used');room.question=v.question;room.phase='open';room.buzzOpen=true;room.buzzWinner=null;break}
case 'buzz-reset':if(room.mode!=='jeopardy'||!room.question)error(409,'Choose question first');room.buzzOpen=true;room.buzzWinner=null;break;
case 'answer':if(room.mode!=='jeopardy'||!room.question)error(409,'Choose question first');room.phase='revealed';room.buzzOpen=false;break;
case 'score':{if(room.mode!=='jeopardy'||!room.question)error(409,'Choose question first');const team=Number(v.team);if(!Number.isInteger(team)||team<0||team>3||![-1,0,1].includes(v.multiplier))error(400,'Invalid score');const m=room.question.split('-').map(Number);const pts=categories[m[0]].items[m[1]].value;room.score[team]+=v.multiplier*pts;if(!room.used.includes(room.question))room.used.push(room.question);room.question=null;room.phase='lobby';room.buzzOpen=false;room.buzzWinner=null;break}
case 'team-name':{const team=Number(v.team),name=param(v.name,30);if(!Number.isInteger(team)||team<0||team>3||!name)error(400,'Invalid team');room.teams[team]=name;break}
case 'finish':room.ended=true;room.phase='finished';room.buzzOpen=false;if(room.quiz)room.quiz.phase='finished';break;
default:error(400,'Unknown instructor action')}
return output(res,200,state(room,who))}
error(404,'Unknown action')}
module.exports=(req,res)=>route(req,res).catch(e=>{if(!e.status)console.error(e);if(!res.headersSent)output(res,e.status||500,{error:e.status?e.message:'Server error'})});
