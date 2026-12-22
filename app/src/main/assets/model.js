'use strict';
const dayKey = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const pad = n => String(n).padStart(2,'0');
const date = k => new Date(k+'T12:00:00');
const today = () => dayKey(new Date());
function add(k,n){const d=date(k); d.setDate(d.getDate()+n); return dayKey(d)}
const weekday = k => date(k).getDay();
const weekStart = (k,first=1) => add(k,-((weekday(k)-first+7)%7));
const range = (start,n) => Array.from({length:n},(_,i)=>add(start,i));
const habit = x => !['note','task'].includes(x.kind);
const log = (x,k) => x.logs[k] || {};
const value = (x,k) => log(x,k).v || 0;
function due(x,k){
  if(x.undated||x.excluded?.includes(k))return false;
  if(habit(x)&&value(x,k)>0)return true;
  return k>=x.start && (!x.end || k<=x.end) && scheduled(x,k);
}
// Repeat pattern independent of the visible calendar's start date.
function scheduled(x,k){
  switch(x.repeat){
    case 'once':return k===x.start;
    case 'custom':return x.days.includes(weekday(k));
    case 'weekly':return weekday(x.start)===weekday(k);
    case 'yearly':return k.slice(5)===x.start.slice(5);
    case 'monthly':return +k.slice(-2)===Math.min(+x.start.slice(-2),new Date(date(k).getFullYear(),date(k).getMonth()+1,0).getDate());
    default:return true;
  }
}
const target=x=>x.kind==='week'?1:x.goal;
const done=(x,k)=>value(x,k)>=target(x);
const weekly=(x,k,first)=>range(weekStart(k,first),7).filter(d=>due(x,d)&&done(x,d)).length;
function change(x,k,v){
  const l=x.logs[k] ||= {};
  l.v=Math.round(Math.max(0,v)*1000)/1000;
  l.skip=false;
  if(x.steps.length) l.checks=done(x,k)?x.steps.slice():[];
}
function checkStep(x,k,s){
  const l=x.logs[k] ||= {};
  l.skip=false;
  let checks=new Set(l.checks);
  checks.has(s)?checks.delete(s):checks.add(s);
  l.checks=[...checks]; l.v=+x.steps.every(t=>checks.has(t)); l.skip=false;
}
function stats(x,end,first=1){
  let runs=[],run=0,start,last,hits=0,total=0,amount=0;
  const history={},days=Array.from({length:7},()=>[0,0]);
  function summarize(k,hit,pending){
    if(hit){if(!run)start=k;last=k;run++}
    else if(!pending){if(run)runs.push({start,last,run});run=0}
  }
  const recorded=Object.keys(x.logs).filter(k=>value(x,k)>0&&k<=end).sort();
  const since=recorded.length&&recorded[0]<x.start?recorded[0]:x.start;
  const limit=x.end&&x.end<end?x.end:end;
  const until=recorded.length&&recorded.at(-1)>limit?recorded.at(-1):limit;
  for(let k=since;k<=until;k=add(k,1)){
    if(log(x,k).skip)continue;
    if(!due(x,k)){
      // Backfilled dates can span missed days. Break runs without adding phantom tasks.
      if(x.kind!=='week' && scheduled(x,k))summarize(k,false,k===end);
      continue;
    }
    const hit=done(x,k),month=k.slice(0,7),pair=days[weekday(k)];
    total++;hits+=+hit;amount+=value(x,k);pair[0]+=+hit;pair[1]++;
    history[month]=(history[month]||0)+Number(hit);
    if(x.kind!=='week')summarize(k,hit,k===end);
  }
  if(x.kind==='week'){
    for(let k=weekStart(since,first);k<=until;k=add(k,7)){
      const eligible=range(k,7).filter(d=>d<=until&&due(x,d)&&!log(x,d).skip);
      if(eligible.length)summarize(k,eligible.filter(d=>done(x,d)).length>=x.goal,add(k,6)>=end);
    }
  }
  if(run)runs.push({start,last,run});
  return {runs,current:run,best:runs.reduce((m,r)=>Math.max(m,r.run),0),hits,total,days,history,amount};
}
function validDate(k){return typeof k==='string' && /^\d{4}-\d\d-\d\d$/.test(k) && k>='1900-01-01' && k<'2200-01-01' && dayKey(date(k))===k}
const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const plain=o=>o && typeof o==='object'&&!Array.isArray(o);
const strings=a=>Array.isArray(a)&&a.every(v=>typeof v==='string');
function validate(db){
  const assert=ok=>{if(!ok)throw Error('Invalid Dawnstitch backup')};
  assert(plain(db)&&db.version===1&&Array.isArray(db.items)&&plain(db.settings));
  const p=db.settings;
  assert([0,1,6].includes(p.first)&&['habits','plan','tasks','insights'].includes(p.home)&&
    /^#[0-9a-f]{6}$/i.test(p.accent)&&['midnight','paper','forest','system','amoled'].includes(p.theme)&&
    ['sans','serif','mono','round'].includes(p.font)&&['en','hi','de','es'].includes(p.lang)&&
    ['none','soft','bright','custom'].includes(p.sound));
  for(const key of ['checkins','morning','evening','review'])assert(strings(p[key])&&p[key].every(validTime));
  assert(Number.isInteger(p.lead)&&p.lead>=0&&p.lead<=1440);
  assert(!db.lists||strings(db.lists));
  const ids=new Set();
  for(const x of db.items){
    assert(plain(x)&&typeof x.id==='string'&&/^[a-zA-Z0-9-]+$/.test(x.id)&&!ids.has(x.id));ids.add(x.id);
    assert(['build','quit','measure','week','task','note'].includes(x.kind)&&['once','daily','custom','weekly','monthly','yearly'].includes(x.repeat));
    assert(validDate(x.start)&&(!x.end||validDate(x.end)&&x.end>=x.start)&&(!x.time||validTime(x.time)));
    assert(Number.isFinite(x.duration)&&x.duration>0&&x.duration<=1440&&Number.isFinite(x.goal)&&x.goal>0&&Number.isFinite(x.step)&&x.step>0);
    assert(strings([x.name,x.icon,x.unit,x.group,x.color,x.details,x.time,x.end])&&/^#[0-9a-f]{6}$/i.test(x.color));
    assert((x.loud===undefined||(strings(x.loud)&&x.loud.every(validTime)))&&strings(x.alarms)&&x.alarms.every(validTime)&&strings(x.steps)&&Array.isArray(x.days)&&x.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6));
    assert(plain(x.logs)&&(!x.excluded||strings(x.excluded)&&x.excluded.every(validDate)));
    for(const [k,l] of Object.entries(x.logs)){
      assert(validDate(k)&&plain(l)&&(l.v===undefined||Number.isFinite(l.v)&&l.v>=0)&&(!l.checks||strings(l.checks))&&(!l.n||typeof l.n==='string'));
    }
  }
  return db;
}
if(typeof module!=='undefined')module.exports={add,weekStart,checkStep,due,done,change,stats,weekly,validate,validDate};
