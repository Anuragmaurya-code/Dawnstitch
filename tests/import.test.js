const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const read=n=>fs.readFileSync('app/src/main/assets/'+n+'.js','utf8');
const app=read('app');
function tools(){
 const ctx=vm.createContext({crypto:require('crypto').webcrypto});
 return vm.runInContext([read('model'),app.slice(app.indexOf('const uid='),app.indexOf('function load(')),app.slice(app.indexOf('const hm='),app.indexOf('function toast')),app.slice(app.indexOf('const kinds='),app.indexOf('function editor(')),read('import'),
  'const db={version:1,settings:defaults,items:[]};let day=today();({calendar,db,due,done})'].join('\n'),ctx);
}
test('Tasks JSON preserves lists, text, dates, subtasks and completion without duplicate IDs',()=>{
 const {calendar,db,done,due}=tools();
 const json=JSON.stringify({items:[{title:'Home',items:[{id:'a',title:'Laundry',notes:'Use cold water'},{id:'b',parent:'a',title:'Sort',due:'2027-03-04T00:00:00Z',status:'completed'}]}]});
 const rows=calendar(json);
 assert.equal(rows.length,2);assert.equal(rows[0].group,'Home');assert.equal(rows[0].details,'Use cold water');
 assert.equal(rows[0].steps[0],'Sort');assert(!due(rows[0],rows[0].start));assert(done(rows[1],'2027-03-04'));
 db.items=rows;assert.equal(calendar(json).length,0);
});
test('ICS recurrence, descriptions, durations, alarms, duplicate and exception dates',()=>{
 const {calendar,db,due}=tools();
 const ics='BEGIN:VEVENT\nUID:event42\nDTSTART:20270101T090000\nDTEND:20270101T094500\nSUMMARY:Read\nDESCRIPTION:Line one\\nLine two\nRRULE:FREQ=DAILY;COUNT=4\nEXDATE:20270102\nBEGIN:VALARM\nTRIGGER:-PT10M\nEND:VALARM\nEND:VEVENT';
 const [x]=calendar(ics);assert.equal(x.details,'Line one\nLine two');assert.equal(x.duration,45);assert.equal(x.alarms[0],'08:50');assert.equal(x.end,'2027-01-04');
 assert(!due(x,'2027-01-02'));assert(due(x,'2027-01-03'));db.items.push(x);assert.equal(calendar(ics).length,0);
});
test('VTODO and yearly dates retain their calendar date',()=>{
 const {calendar,due}=tools();
 const [x]=calendar('BEGIN:VTODO\nDUE;VALUE=DATE:20261231\nSUMMARY:Review\nRRULE:FREQ=YEARLY\nEND:VTODO');
 assert(due(x,'2027-12-31'));assert(!due(x,'2027-12-30'));
});
