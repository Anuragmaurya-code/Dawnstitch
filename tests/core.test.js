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
