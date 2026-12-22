const {test}=require('node:test');
const assert=require('node:assert/strict');
const {add,weekStart,checkStep,due,done,change,stats,weekly,validate,validDate}=require('../app/src/main/assets/model.js');
const base=()=>({kind:'build',start:'2026-12-21',repeat:'daily',goal:1,logs:{},steps:[]});
test('local calendar arithmetic across DST, leap day and year',()=>{
  assert.equal(add('2024-02-28',1),'2024-02-29');
  assert.equal(add('2026-12-31',1),'2027-01-01');
  assert.equal(add('2026-03-08',1),'2026-03-09');
  assert.equal(validDate('2026-02-29'),false);
  assert.equal(weekStart('2027-01-01',0),'2026-12-27');
});
test('month-end recurrence clamps to last day',()=>{
  const x={...base(),repeat:'monthly',start:'2026-01-31'};
  assert(due(x,'2026-02-28'));assert(!due(x,'2026-03-30'));
});
test('rest days and an unfinished today preserve streak, a miss breaks it',()=>{
  const x=base();change(x,x.start,1);x.logs['2026-12-22']={skip:true};
  change(x,'2026-12-23',1);
  assert.equal(stats(x,'2026-12-24').current,2);
  const s=stats(x,'2026-12-25');assert.equal(s.best,2);assert.equal(s.current,0);
});
test('weekly goals count days, not amounts',()=>{
  const x={...base(),kind:'week',goal:2};
  change(x,x.start,8);change(x,'2026-12-22',1);
  assert.equal(weekly(x,'2026-12-23',1),2);
  assert.equal(stats(x,'2026-12-28').current,1);
  assert.equal(stats(x,'2027-01-04').current,0);
});
test('subtasks complete and reopen independently on each date',()=>{
  const x={...base(),kind:'task',steps:['water','shoes']};
  checkStep(x,x.start,'water');assert(!done(x,x.start));
  checkStep(x,x.start,'shoes');assert(done(x,x.start));
  checkStep(x,x.start,'water');assert(!done(x,x.start));
  assert(!done(x,'2026-12-22'));
});
test('reject unknown backup format',()=>assert.throws(()=>validate({version:2,items:[]})));
test('custom weekdays with a stop date',()=>{
  const x={...base(),repeat:'custom',days:[1,3],end:'2026-12-24'};
  assert(due(x,x.start));assert(!due(x,'2026-12-22'));assert(!due(x,'2026-12-28'));
});
test('fractional quantities do not drift across increments',()=>{
  const x={...base(),kind:'measure'};
  for(let i=0;i<10;i++)change(x,x.start,(x.logs[x.start]?.v||0)+.1);
  assert.equal(x.logs[x.start].v,1);
});
test('missed weekdays do not penalize weekends off',()=>{
  const x={...base(),repeat:'custom',days:[1,2,3,4,5]};
  for(let i=0;i<5;i++)change(x,add(x.start,i),1);
  assert.equal(stats(x,'2026-12-28').current,5);
  assert.equal(stats(x,'2026-12-29').current,0);
});
test('backfill before creation preserves recurrence and supports undo',()=>{
  const x=base(),y=add(x.start,-1);
  change(x,y,1);change(x,x.start,1);
  assert.equal(stats(x,x.start).current,2);assert.equal(stats(x,x.start).hits,2);
  assert(!due(x,add(y,-1)));change(x,y,0);
  assert.equal(stats(x,x.start).current,1);assert(!due(x,y));
});
test('earlier recurring task does not affect today',()=>{
  const x={...base(),kind:'task',steps:['one','two']},k=add(x.start,2);
  change(x,k,1);assert(done(x,k));assert(!done(x,add(k,1)));
  checkStep(x,k,'two');assert(!done(x,k));
});
test('daily backfill counts consecutive days, not isolated older hits',()=>{
 const x={...base(),start:'2026-12-22'};
 for(const d of [10,19,21,22])change(x,'2026-12-'+d,1);
 const s=stats(x,x.start);
 assert.deepEqual([s.current,s.best,s.hits],[2,2,4]);
 assert.deepEqual(s.runs.map(r=>r.run),[1,1,2]);
 assert.equal(x.start,'2026-12-22');
 change(x,'2026-12-20',1);
 assert.equal(stats(x,x.start).current,4);
 change(x,'2026-12-20',0);
 assert.equal(stats(x,x.start).current,2);
 x.logs['2026-12-20'].skip=true;
 assert.equal(stats(x,x.start).current,3);
});
test('backfilled custom schedules respect excluded weekdays',()=>{
 const x={...base(),repeat:'custom',days:[1,2,3,4,5]};
 for(const d of [18,21])change(x,'2026-12-'+d,1);
 assert.equal(stats(x,x.start).current,2);
 change(x,'2026-12-16',1);
 assert.equal(stats(x,x.start).current,2);
});
