import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {timeline,ranking,firstMeeting,nearest,describe,csv,julyOverlap} from '../web/samples.mjs';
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

test('the separately supplied July overlap matches the saved observations and milestones',()=>{
  const saved = JSON.parse(readFileSync('web/collectors/history.json'));
  const a = 'route-views.linx', b = 'route-views.sg';
  const samples = timeline(saved,0,a,b);
  const linx = samples[firstMeeting(samples,'a',1000000)];
  const singapore = samples[firstMeeting(samples,'b',1000000)];
  assert.equal(linx.day,'2024-07-01');
  assert.equal(singapore.day,'2024-10-01');
  assert.equal(singapore.b,1000721);
  const original=csv(samples,a,b,0);
  const example = julyOverlap(linx,0,a,b);
  assert.equal(example.common+example.onlyLinx,1003388);
  assert.equal(example.common+example.onlySG,991945);
  assert.equal(example.singlePeer,7952);
  assert.ok(example.singlePeer < example.onlyLinx);
  assert.equal(example.adjusted,995436);
  assert.equal(1000000-example.adjusted,4564);
  assert.deepEqual(julyOverlap({...linx,a:linx.b,b:linx.a},0,b,a),example);
  assert.equal(csv(samples,a,b,0),original);
});

test('never apply the July example to other collectors, metrics, dates or revised counts',()=>{
  const a = 'route-views.linx', b = 'route-views.sg';
  const point = {day:'2024-07-01',a:1003388,b:991945};
  assert.equal(julyOverlap(point,0,a,'other'),null);
  assert.equal(julyOverlap(point,1,a,b),null);
  assert.equal(julyOverlap({...point,day:'2024-10-01'},0,a,b),null);
  assert.equal(julyOverlap({...point,b:null},0,a,b),null);
  assert.equal(julyOverlap({...point,a:1003387},0,a,b),null);
});
