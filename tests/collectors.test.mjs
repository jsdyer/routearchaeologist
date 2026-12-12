import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {timeline,ranking,firstMeeting,nearest,describe,csv} from '../web/samples.mjs';
const data={observations:{
  '2025-04-01':{z:[50],a:[30],newcomer:[200]},
  '2024-01-01':{z:[0],a:[27]},
  '2025-01-01':{z:[80]},
}};
const points=timeline(data,0,'z','a');

test('differentiate omitted dates from reported zero',()=>{
  assert.deepEqual(points.map(p=>p.a),[0,80,50]);
  assert.deepEqual(points.map(p=>p.b),[27,null,30]);
  assert.match(describe(points,1,'b'),/Missing/);
  assert.match(describe(points,2,'b'),/\+3 since 2024-01-01/);
  assert.equal(firstMeeting(points,'a',60),1);
  assert.equal(firstMeeting(points,'b',60),-1);
  assert.equal(firstMeeting(points,'b',30),2);
});

test('choose the nearest calendar time despite unequal sample spacing',()=>{
  assert.equal(nearest(points,Date.parse('2025-02-01')),1);
  assert.equal(nearest(points,Date.parse('2025-03-05')),2);
  assert.equal(nearest(points,Date.parse('2020-01-01')),0);
});

test('a new collector enters ranking only when present',()=>{
  assert.deepEqual(ranking(data,'2025-04-01',0).map(x=>x.name),['newcomer','z','a']);
  assert.deepEqual(ranking(data,'2024-01-01',0).map(x=>x.count),[27,0]);
  assert.equal(ranking(data,'2025-01-01',0).length,1);
});

test('download leaves missing values empty and preserves zero',()=>{
  assert.match(csv(points,'z','a',0),/^utc_date,measure,z,a\r\n2024-01-01,v4,0,27\r\n2025-01-01,v4,80,\r\n/);
});

test('saved edition dates agree with status, all observations are aggregate counts',()=>{
  const saved=JSON.parse(readFileSync('web/collectors/history.json'));
  const report=JSON.parse(readFileSync('web/collectors/status.json'));
  const dates=Object.keys(saved.observations).sort();
  assert.equal(report.first,dates[0]);
  assert.equal(report.latest,dates.at(-1));
  assert.equal(report.samples,dates.length);
  assert.equal(report.stations,Object.keys(saved.observations[report.latest]).length);
  for(const row of Object.values(saved.observations)){
    for(const [name,counts] of Object.entries(row)) {
      assert.match(name,/^[A-Za-z0-9][\w.-]*$/);
      assert.equal(counts.length,4);
      assert.ok(counts.every(v=>v===null || (Number.isInteger(v) && v>=0)));
    }
  }
});
