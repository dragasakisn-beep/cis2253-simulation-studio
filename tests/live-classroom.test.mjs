import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {test} from 'node:test';
import {chromium, devices} from 'playwright';

const origin = 'http://127.0.0.1:4192';
const fixture = {
  title:'The Proctoring Appeal',
  briefing:'You are reviewing a disputed proctoring decision. Protect student interests and evaluate the evidence.',
  norm:'Check evidence before sanctioning a student.',
  codeReference:'ACM Code § 1.3',
  codeUrl:'https://www.acm.org/code-of-ethics',
  lawReference:'FERPA classroom reference',
  lawUrl:'https://studentprivacy.ed.gov/',
  rounds:Array.from({length:3},(_,i) => ({
    time:'Phase '+(i+1),title:'Decision '+(i+1),brief:'Briefing '+(i+1),
    evidence:'Evidence '+(i+1),choices:['Pause the sanction','Proceed with review','Request further data'],
    law:'Which additional fact matters?',discussion:'Which student interests bear the risk?'
  }))
};

async function boot() {
  const child = spawn(process.execPath,['live-lab/server.cjs'],{
    env:{...process.env,PORT:'4192',RENDER_EXTERNAL_URL:origin},
    stdio:'inherit'
  });
  try {
    for (let i=0; i<50; i++) {
      if (child.exitCode !== null) throw Error('Live lab server exited.');
      try { if ((await fetch(origin+'/health')).ok) return child; } catch {}
      await new Promise(resolve => setTimeout(resolve,100));
    }
    throw Error('Live lab server did not start.');
  } catch (error) { child.kill(); throw error; }
}

test('custom scenario and browser buzzer work across independent sessions',async () => {
  const server = await boot();
  let browser;
  try {
    browser = await chromium.launch();
    const teacher = await browser.newPage();
    const student = await browser.newPage(devices['iPhone 13']);
    const studentTwo = await browser.newPage(devices['Pixel 7']);
    await teacher.goto(origin+'/scenario-builder');
    await teacher.locator('#importDraft').fill(JSON.stringify(fixture));
    await teacher.getByRole('button',{name:'Load draft into editor'}).click();
    await teacher.getByRole('checkbox',{name:/I reviewed/}).check();
    await teacher.getByRole('button',{name:'Create live room'}).click();
    await teacher.getByRole('heading',{name:fixture.title}).waitFor();
    const room = new URL(teacher.url()).searchParams.get('room');
    const lobby = await (await fetch(origin+'/api/rooms/'+room)).json();
    assert.equal(lobby.scenario.rounds.length,0);
    await student.goto(origin+'/?room='+room);
    await student.getByRole('button',{name:'Join session'}).click();
    await student.getByRole('heading',{name:fixture.title}).waitFor();
    await teacher.getByRole('button',{name:'Present scenario briefing'}).click();
    await student.getByText(fixture.briefing,{exact:true}).waitFor();
    assert.equal(await student.locator('#vote').count(),0);
    const briefing = await (await fetch(origin+'/api/rooms/'+room)).json();
    assert.equal(briefing.phase,'briefing');
    assert.equal(briefing.scenario.rounds.length,0);
    await teacher.getByRole('button',{name:'Start round 1'}).click();
    await student.getByRole('radio',{name:fixture.rounds[0].choices[0]}).check();
    await student.locator('select[name=judgment]').selectOption('Conditional');
    for (const field of ['reason','norm','code','law']) await student.locator('textarea[name='+field+']').fill('Private reasoning for '+field);
    await student.getByRole('button',{name:'Submit decision'}).click();
    await student.getByRole('heading',{name:'Decision recorded'}).waitFor();
    const open = await (await fetch(origin+'/api/rooms/'+room)).json();
    assert.equal(open.scenario.rounds.length,1);
    assert.equal(open.received,1);
    assert.equal(open.actions,undefined);
    assert.equal(open.mine,undefined);
    await teacher.getByRole('button',{name:'Lock voting'}).click();
    await teacher.getByRole('button',{name:'Reveal results'}).click();
    await teacher.getByRole('heading',{name:'Anonymous class results'}).waitFor();
    await teacher.getByRole('button',{name:'Release next evidence'}).click();
    await student.getByRole('heading',{name:'Decision 2'}).waitFor();
    assert.equal(await student.locator('textarea[name=revision]').count(),1);
    await student.getByRole('button',{name:'Participation report'}).click();
    await student.getByText('Private reasoning for reason',{exact:false}).waitFor();

    const post = async (path,payload,token) => {
      const headers = {'Content-Type':'application/json'};
      if (token) headers.Authorization='Bearer '+token;
      const result = await fetch(origin+'/api/buzzer'+path,{method:'POST',headers,body:JSON.stringify(payload)});
      assert.equal(result.ok,true);
      return result.json();
    };
    const teams = ['Blue','Green','Gold','Red'];
    const game = await post('',{teams});
    await student.goto(origin+'/jeopardy?room='+game.code);
    await studentTwo.goto(origin+'/jeopardy?room='+game.code);
    await student.getByLabel('Your team').selectOption({label:'Blue'});
    await studentTwo.getByLabel('Your team').selectOption({label:'Green'});
    await student.getByRole('button',{name:'Join team'}).click();
    await studentTwo.getByRole('button',{name:'Join team'}).click();
    await student.getByRole('heading',{name:'Blue'}).waitFor();
    await studentTwo.getByRole('heading',{name:'Green'}).waitFor();
    await post('/'+game.code+'/control',{command:'arm',question:'Privacy',teams},game.host);
    await student.getByRole('button',{name:'BUZZ IN'}).click();
    await studentTwo.getByText('Blue buzzed first',{exact:true}).waitFor();
    const buzzer=await (await fetch(origin+'/api/buzzer/'+game.code)).json();
    assert.equal(buzzer.winner,0);
    assert.equal(buzzer.open,false);
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) {
      const exited = once(server,'exit');
      server.kill();
      await exited;
    }
  }
});
