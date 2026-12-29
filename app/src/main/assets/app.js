'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const bridge=window.Dawn, sheet=$('#sheet');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
  trend:'M3 18l6-7 4 4 8-10M15 5h6v6',
  flame:'M12 22C2 21 3 13 6 8L8 12C12 8 11 3 10 2C20 6 24 20 12 22ZM12 21Q8 19 12 14Q16 19 12 21',
  cup:'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2Q2 11 7 11M18 5h4Q22 11 17 11M12 14v6M7 21h10',
  complete:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M8 12l3 3 5-6',
  bulb:'M9 17Q9 15 7 13A7 7 0 1 1 17 13Q15 15 15 17ZM10 21H14',
  search:'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22',
  backup:'M6 18A5 5 0 0 1 5 8A7 7 0 0 1 19 9A4.5 4.5 0 0 1 18 18M12 10V21M8 17L12 21 16 17',
  plus:'M12 4v16M4 12h16', minus:'M5 12h14',close:'M5 5l14 14M5 19L19 5',check:'M4 12l5 5L20 6',
  habits:'M12 21V11M12 15Q1 15 3 5Q12 5 12 15M12 12Q12 3 21 3Q22 12 12 12',
  plan:'M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5M8 3V7M16 3V7M3 10H21M8 15H12',
  tasks:'M3 6l2 2 4-5M12 6h9M3 14l2 2 4-5M12 14h9M12 20h9',
  insights:'M4 20V11M10 20V4M16 20V9M22 20V2',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  sun:'M3 14a9 9 0 0 1 18 0ZM5 18h14M9 22h6M6 12l4-4 3 3 5-5',
  copy:'M9 9h12v12H9ZM5 15H3V3h12v2', edit:'M4 16L17 3l4 4L8 20l-5 1Z',clock:'M12 7v5l4 2M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0'
};
const svg=n=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
const btn=(a,label,cl='',aria='')=>`<button type="button" class="${cl}" data-a="${esc(a)}" ${aria?`aria-label="${esc(aria)}"`:''}>${label}</button>`;
const icon=(a,n,label)=>btn(a,svg(n),'round',label);
const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
const defaults={first:1,home:'habits',accent:'#55c778',theme:'midnight',font:'sans',lang:'en',sound:'soft',confetti:true,vibrate:true,checkins:[],morning:[],evening:[],review:[],lead:0,timed:true};
function load(){
  const s=bridge?bridge.read():localStorage.getItem('dawn');
  if(s){
    const saved=validate(JSON.parse(s));
    if(saved.settings.accent==='#ffb481')saved.settings.accent='#55c778';
    return saved;
  }
  return {version:1,items:[],settings:{...defaults}};
}
let db=load(),p=db.settings,tab=p.home,day=today(),mode='Tick',group='',search='',taskMode='Open',period=30,focus='',month=day.slice(0,7)+'-01',selected=day,toastId,lastDay=today();
const byId=id=>db.items.find(x=>x.id===id);
const active=()=>db.items.filter(x=>!x.archived);
const habits=()=>active().filter(habit);
const labels={habits:['Habits','आदतें','Routinen','Hábitos'],plan:['Plan','योजना','Plan','Plan'],tasks:['Tasks','काम','Aufgaben','Tareas'],insights:['Insights','आँकड़े','Trends','Datos'],today:['Today','आज','Heute','Hoy'],settings:['Settings','सेटिंग','Optionen','Ajustes'],save:['Save','सहेजें','Speichern','Guardar'],add:['Add','जोड़ें','Neu','Añadir']};
const t=k=>labels[k]?.[['en','hi','de','es'].indexOf(p.lang)]||k;
const fmt=(k,options={day:'numeric',month:'short'})=>date(k).toLocaleDateString(p.lang,options);
const dow=k=>fmt(k,{weekday:'short'});
const pct=(n,d)=>d?Math.round(n/d*100):0;
const num=n=>Math.round(n*1000)/1000;
const mins=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
const hm=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
const unique=a=>[...new Set(a.filter(Boolean))];
function toast(msg){
  const el=$('#toast');(sheet.open?sheet:document.body).append(el);el.textContent=msg;
  clearTimeout(toastId);toastId=setTimeout(()=>el.textContent='',1600);
}
function closeSheet(){document.body.append($('#toast'));sheet.close();sheet.innerHTML=''}
function modal(title,html){
  document.body.append($('#toast'));
  sheet.innerHTML=`<div class="between cap"><h2>${esc(title)}</h2>${icon('close','close','Close')}</div><div class="stack">${html}</div>`;
  if(!sheet.open)sheet.showModal();sheet.scrollTop=0;
}
function save(){
  try{
    validate(db);
    const raw=JSON.stringify(db);
    if(bridge){if(!bridge.save(raw))throw Error('Storage changed. Reopen the item and try again.')}
    else localStorage.setItem('dawn',raw);
    return true;
  }catch(e){db=load();p=db.settings;closeSheet();render();toast(e.message);return false}
}
function celebrate(ev){
  if(bridge)bridge.feedback(p.sound,!!p.vibrate);
  if(!p.confetti||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(let i=0;i<24;i++){
    const dot=document.createElement('i');dot.className='spark';
    dot.style.cssText=`top:${ev?.clientY||innerHeight/2}px;left:${ev?.clientX||innerWidth/2}px;--x:${Math.random()*310-155}px;--y:${Math.random()*270-205}px;background:${['#55c778','#98dfcc','#adabff','#f77d9c'][i%4]}`;
    (sheet.open?sheet:document.body).append(dot);setTimeout(()=>dot.remove(),900);
  }
}
function week(){
  return `<div class="week dates">${range(weekStart(day,p.first),7).map(k=>btn('day:'+k,`<span>${dow(k)}</span>${+k.slice(-2)}`,k===day?'selected':k===today()?'today':'',fmt(k))).join('')}</div>`;
}
function tabs(a,items,current){return `<div class="tabs">${items.map(i=>btn(a+':'+i,i,i===current?'active':'')).join('')}</div>`}
const relevant=(x,k)=>due(x,k)||habit(x)&&k<today()&&k<x.start;
const categoryItems=()=>active().filter(y=>tab==='tasks'?!habit(y):habit(y)&&relevant(y,day));
function groups(){
  const g=unique(categoryItems().map(x=>x.group));
  if(!g.includes(group))group='';
  return g.length?`<div class="scroll categories">${g.map((s,i)=>btn('group:'+i,'◇  '+esc(s),'chip '+(group===s?'selected':'ghost'))).join('')}</div>`:'';
}
function heat(x,k,interactive=false){
  const first=add(weekStart(k,p.first),-20*7),ds=range(first,147);
  let labels='';
  for(let i=0;i<21;i++){
    const d=ds[7*i];
    if(i===0||d.slice(5,7)!==ds[7*i-7].slice(5,7)){
      if(i<19&&!(i===0&&d.slice(5,7)!==ds[14].slice(5,7)))labels+=`<span style="grid-column:${i+1}/span 3">${fmt(d,{month:'short'})} ’${d.slice(2,4)}</span>`;
    }
  }
  return `<div class="matrix"><div class="months">${labels}</div><div class="letters">${ds.slice(0,7).map((d,i)=>`<span>${i%2?'':dow(d)[0]}</span>`).join('')}</div><div class="heat">${ds.map(d=>{
    const v=value(x,d),cl=(done(x,d)?'hit':v?'partial':d>today()?'blank':'')+(d===today()?' now':'');
    return interactive&&d<=today()?btn('quick:'+x.id+':'+d,'',cl,fmt(d)+(done(x,d)?' completed':'')):`<i class="${cl}"></i>`;
  }).join('')}</div></div>`;
}
function tick(x,k,cls=''){
  if(x.kind==='note')return '';
  if(!habit(x)&&refused(x,k))return btn('reopen:'+x.id+':'+k,'↶','chip','Reopen');
  const v=done(x,k),m=x.kind==='measure';
  return btn('tick:'+x.id+':'+k,m?'+'+x.step:v?svg('check'):'','tick '+cls+(v?' filled':''),m?'Add '+x.step:(v?'Undo ':'Complete ')+x.name+' '+k);
}
function card(x,k){
  const m=x.kind==='measure',w=mode==='Weekly',s=stats(x,today(),p.first),list=range(weekStart(k,p.first),7);
  const info=(s.current+' '+(x.kind==='week'?'wk':'day')+' streak')+(w?'  ·  '+weekly(x,k,p.first)+'/'+(x.kind==='week'?x.goal:list.filter(d=>due(x,d)).length)+' days':'')+(m?'  ·  '+value(x,k)+' / '+x.goal+' '+esc(x.unit):'')+(log(x,k).skip?' · Rest':'');
  return `<section class="card routine" style="--c:${x.color}"><div class="row">
    ${btn('detail:'+x.id+':'+k,`<span class="badge">${esc(x.icon)}</span><span class="grow"><h3>${esc(cleanName(x))}</h3><small>♨  ${info}</small></span>`,'bare grow left')}
    ${w?'':m?btn('amount:'+x.id+':'+k,svg('edit'),'bare tool','Set amount')+tick(x,k):tick(x,k)}
    ${btn('edit:'+x.id,'⋮','bare more','Edit '+x.name)}</div>
    ${w||m?`<div class="week logweek">${list.map(d=>btn('quick:'+x.id+':'+d,`<span>${dow(d).slice(0,2)}</span><b>${m?value(x,d)||'–':done(x,d)?'✓':log(x,d).skip?'–':''}</b>`,(done(x,d)?'yes ':'')+(d===today()?'now ':d>today()?'later':''),fmt(d))).join('')}</div>`:heat(x,k,true)}
  </section>`;
}
function empty(text,a,label){return `<div class="empty stack"><p>${esc(text)}</p>${btn(a,label,'hot')}</div>`}
function home(){
  const all=categoryItems(),selectors=groups();
  const shown=all.filter(x=>(!group||x.group===group)&&(mode==='Weekly'||(mode==='Measure')===(x.kind==='measure')));
  return tabs('mode',['Measure','Tick','Weekly'],mode)+selectors+
    (shown.map(x=>card(x,day)).join('')||empty('No '+(mode==='Measure'?'measured goals':'habits')+' for this day.', 'new:'+(mode==='Weekly'?'week':mode==='Measure'?'measure':'build'),'+ New habit'));
}
function plan(){
  const list=active().filter(x=>due(x,day)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
  const now=new Date(),current=now.getHours()*60+now.getMinutes();
  let last=420,occupied=0,marker=day===today()?`<div class="moment"><b>${hm(current)}</b><i></i></div>`:'';
  const gap=(from,to)=>`<div class="gap"><small>◷  ${Math.floor((to-from)/60)?Math.floor((to-from)/60)+'h ':''}${(to-from)%60?((to-from)%60)+'m ':''}gap</small>${btn('slot:'+hm(from).replace(':','-')+':'+(to-from),'+   Plan this slot   ☷','chip ghost')}</div>`;
  const late=pendingRows().filter(([x,k])=>!x.undated&&k<today()).length;
  let html=week()+(late?btn('view:Pending',late+' overdue · See all pending','late bare'):'')+`<div class="row planbar">${icon('prev','left','Previous week')}${btn('today',dow(day)+', '+fmt(day),'bare grow')+icon('next','right','Next week')+icon('copy','copy','Copy day')+btn('share','↥','bare tool','Share plan')+btn('ics','Import','chip ghost')}</div><div class="rail">`;
  for(const x of list){
    if(!x.time)continue;
    const start=mins(x.time),end=start+x.duration;
    if(start>last)html+=gap(last,start);
    if(current<start){html+=marker;marker=''}
    html+=`<div class="event" style="--c:${x.color}"><small>${x.time}</small><span class="badge">${esc(x.icon)}</span>
    ${btn((habit(x)?'detail:':'openTask:')+x.id+':'+day,`<span><small>${x.time} – ${hm(end)} · ${x.duration} min${start<occupied?' · Overlap':''}</small><h3 class="${done(x,day)?'strike':''}">${esc(cleanName(x))}</h3></span>`,'bare grow left')}
    ${tick(x,day,'circle')}</div>`;
    last=Math.max(last,end);occupied=Math.max(occupied,end);
  }
  html+=marker;
  if(last<1320)html+=gap(last,1320);
  const any=list.filter(x=>!x.time);
  return html+'</div>'+(any.length?'<small>Any time</small>'+any.map(x=>taskRow(x,day)).join(''):'');
}
function taskRow(x,k){
  return `<div class="todo" style="--c:var(--accent)"><div class="row">${tick(x,k,'circle')}
    ${btn((habit(x)?'detail:':'openTask:')+x.id+':'+k,`<span class="grow"><h3 class="${done(x,k)?'strike':''}">${esc(x.name)}</h3><small>${esc([refused(x,k)?'Won’t do':'',x.time,x.group,x.details.slice(0,120)].filter(Boolean).join(' · '))}</small></span>`,'grow bare left')}
    ${btn('edit:'+x.id,svg('right'),'bare tool','Edit '+x.name)}</div>
    ${x.steps.map((s,i)=>btn('step:'+x.id+':'+k+':'+i,((log(x,k).checks||[]).includes(s)?'☑ ':'☐ ')+esc(s),'bare subtask')).join('')}</div>`;
}
function taskDates(x){
  if(x.undated)return [];
  if(x.repeat==='once')return due(x,x.start)?[x.start]:[];
  const a=[];let k=x.start;

  for(;k<=today()&&(!x.end||k<=x.end);k=add(k,1))if(due(x,k))a.push(k);
  for(let j=0;j<(x.repeat==='yearly'?2923:370)&&(!x.end||k<=x.end);j++,k=add(k,1))if(due(x,k)){a.push(k);if(!done(x,k)&&!refused(x,k))break}
  return a;
}
let taskView='Timeline',searchOpen=false;
const expanded=new Set();
function tasks(){
  const bar=`<div class="row"><div class="grow">${tabs('view',['Timeline','Pending','Planner'],taskView)}</div>${icon('find','search','Search tasks')}</div>`+(searchOpen?`<input id="search" type="search" placeholder="Search tasks" value="${esc(search)}">`:'');
  if(taskView==='Pending')return bar+planner(true);
  if(taskView==='Planner')return bar+planner();
  const selectors=groups(),timeline=taskView==='Timeline';
  const list=categoryItems().filter(x=>(!timeline||!x.scope)&&(!group||x.group===group)&&[x.name,x.details,x.group,...x.steps].join(' ').toLowerCase().includes(search.toLowerCase()));
  const dates=new Map();
  if(timeline)for(const k of range(add(day,-6),8))dates.set(k,[]);
  for(const x of list){
    const keys=timeline?unique([...dates.keys(),...taskDates(x)]).filter(k=>due(x,k)):taskDates(x);
    for(const k of keys){
      if(!timeline&&(taskMode==='Completed'&&!done(x,k)||taskMode==='Open'&&(refused(x,k)||done(x,k)||x.kind==='note')))continue;
      if(!dates.has(k))dates.set(k,[]);
      dates.get(k).push(x);
    }
  }
  const keys=[...dates.keys()].sort().reverse();
  const groupsHtml=keys.map(k=>{
    const a=dates.get(k),completed=a.filter(x=>done(x,k)),open=a.filter(x=>!done(x,k));
    if(!a.length&&(search||group))return '';
    return `<section class="taskday ${k===today()?'present':''}"><div class="row"><h3 class="grow">${fmt(k)}  <small>${dow(k)}</small>${k===today()?'<em>TODAY</em>':''}</h3><small>${a.length?completed.length+'/'+a.length:''}</small>${btn('dated:'+k,'+','bare tool','New task '+k)}</div>
    ${open.map(x=>taskRow(x,k)).join('')}
    ${completed.length&&timeline?btn('expand:'+k,(expanded.has(k)?'⌄':'›')+'  Completed '+completed.length,'bare muted'):''}
    ${!timeline||expanded.has(k)?completed.map(x=>taskRow(x,k)).join(''):''}
    ${timeline&&a.length?btn('dated:'+k,'⊞   Add task','muted bare'):''}</section>`;
  }).join('');
  const floating=list.filter(x=>x.undated&&(timeline||taskMode==='All'||(taskMode==='Completed'?done(x,x.start):!done(x,x.start)&&!refused(x,x.start))));
  return bar+(timeline?btn('view:All Tasks','All tasks & history','bare muted'):'' )+selectors+(floating.length?'<h3>No date</h3>'+floating.map(x=>taskRow(x,x.start)).join(''):'')+
    (timeline?'':tabs('tasks',['Open','Completed','All'],taskMode))+(groupsHtml||empty('No matching tasks.','new:task','+ Add task'));
}
function render(){
  document.body.dataset.theme=p.theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'midnight':'paper'):p.theme;
  document.body.dataset.font=p.font;document.documentElement.style.setProperty('--accent',p.accent);
  const title=day===today()?t('today')+', '+fmt(day):dow(day)+', '+fmt(day);
  $('#app').innerHTML=`<div class="between head">${btn('today',title,'bare grow left dateTitle')+icon('tab:insights','insights','Insights')+icon('backup','backup','Local backup')+icon('settings','settings',t('settings'))}</div><div class="stack">${({habits:home,plan,tasks,insights})[tab]()}</div>`;
  $('nav').innerHTML=tab==='insights'?'':`<div class="dock">${['habits','plan','tasks'].map(n=>btn('tab:'+n,svg(n)+(n===tab?t(n):''),n===tab?'current':'',t(n))).join('')}</div>${btn('add',svg(tab==='plan'?'clock':'plus'),'add hot',t('add'))}`;
  const selected=$('.liststrip .on');if(selected)selected.parentElement.scrollLeft=selected.offsetLeft-selected.parentElement.offsetLeft-18;
  if(tab==='insights')$('.head').innerHTML='<div class="reportTitle">'+svg('trend')+' Analytics</div>'+icon('tab:habits','close','Close analytics');
}

const field=(id,title,v='',type='text',attrs='')=>`<label>${esc(title)}<input type="${type}" id="${id}" value="${esc(v)}" ${attrs}></label>`;
const area=(id,title,v='',attrs='')=>`<label>${esc(title)}<textarea rows="3" id="${id}" ${attrs}>${esc(v)}</textarea></label>`;
const select=(id,title,v,o)=>`<label>${esc(title)}<span class="selectBox"><select id="${id}">${Object.entries(o).map(([k,s])=>`<option value="${esc(k)}" ${String(v)===k?'selected':''}>${esc(s)}</option>`).join('')}</select></span></label>`;
const toggle=(id,title,on)=>`<label class="toggle"><input type="checkbox" id="${id}" ${on?'checked':''}>${esc(title)}</label>`;
const val=id=>$('#'+id).value.trim();
const kinds={build:'Build a habit',quit:'Quit a habit',measure:'Measure a goal',week:'Weekly goal',task:'Task',note:'Note'};
const symbols={build:'🌿',quit:'🛡️',measure:'💧',week:'🏃',task:'📌',note:'✎'};
const colors=['#55c778','#95daca','#b8adff','#ff96ad','#90cbff','#f1d286'];
const titles={build:'Check in once on each scheduled day.',quit:'Check in on days you avoid the habit.',measure:'Track minutes, pages, glasses or any unit.',week:'Aim for a number of days each week.',task:'Plan a deadline, repeat it or add steps.',note:'Reserve time or capture an idea.'};
function choose(){
  modal('Add to your day',Object.entries(kinds).filter(([k])=>tab!=='habits'||habit({kind:k})).map(([kind,name])=>btn('new:'+kind,`<span class="badge">${symbols[kind]}</span><span class="grow">${name}<small>${titles[kind]}</small></span>${svg('right')}`,'card left')).join(''));
}
function newItem(kind,start=day){
  return {id:uid(),kind,start,name:'',group:'',icon:symbols[kind],color:colors[Object.keys(kinds).indexOf(kind)],time:'',duration:30,details:'',repeat:habit({kind})?'daily':'once',days:[1,2,3,4,5],end:'',alarms:[],loud:[],alarm:false,steps:[],logs:{},step:1,unit:'',goal:kind==='week'?3:kind==='measure'?8:1};
}
function editor(x,copy=false){
  const exists=byId(x.id)&&!copy,m=x.kind==='measure',w=x.kind==='week',task=x.kind==='task';
  const repeats={daily:'Every day',custom:'Selected weekdays',weekly:'Every week',monthly:'Monthly',yearly:'Yearly'};
  modal(exists?'Edit '+(habit(x)?'habit':x.kind):kinds[x.kind],
  `<p class="muted">${titles[x.kind]}</p>
  ${field('name','Name',x.name,'text','maxlength="160" placeholder="Give it a name"')}
  <div class="row">${field('emoji','Any emoji / icon',x.icon,'text','maxlength="12"')+field('color','Colour',x.color,'color')}</div>
  <details><summary>Suggested icons</summary><div class="scroll">${['🌿','🏃','💧','📚','🎧','🍎','🥗','🧘','🫶','💊','☀️','☕','🌙','🧠','🎨','🏋️','✍️','🎸','💻','💰','🚲','🌱','✨','❤️','🛌','🚭'].map(e=>btn('emoji:'+e,e,'round')).join('')}</div></details>
  <section class="groupPicker">
    <label for="group">${habit(x)?'Category':'List'}</label>
    <div class="groupField"><input id="group" type="text" autocomplete="off" value="${esc(x.group)}" placeholder="Type or choose">
      <button type="button" id="toggleGroups" aria-controls="groupChoices" aria-label="Show or hide suggestions" aria-expanded="${habit(x)&&!exists}"></button>
    </div>
    <div id="groupChoices" ${habit(x)&&!exists?'':'hidden'}>
      ${unique([x.group,...listNames(),...active().map(t=>t.group),'Personal','Health','Study','Work','Fitness','Finances','Art','Nutrition','Social','Morning','Day','Evening','Other']).map(c=>`<button type="button" data-tag="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
  </section>
  ${m?`<div class="grid">${field('goal','Daily target',x.goal,'number','step="any"')+field('unit','Unit',x.unit,'text','placeholder="e.g. pages"')+field('step','Quick add',x.step,'number','step="any"')}</div>`:w?field('goal','Goal in days per week',x.goal,'number','min="1" max="7"'):''}
  ${habit(x)?toggle('agendaVisible','Show in calendar widget',x.agendaVisible!==false):''}
  ${task?select('taskScope','Plan',x.scope||'',{'':'Day to day',Week:'Week plan',Month:'Month plan',Quarter:'Quarter plan',Year:'Year plan'})+field('anchor','Day in period',x.start,'date'):''}
  ${task?toggle('undated','No due date',x.undated)+toggle('star','★ Starred',x.star):''}
  ${select('repeat','Repeat',x.repeat,w?{daily:'Track every day'}:habit(x)?repeats:{once:'Once',...repeats})}
  <div id="days" class="wrap">${range(weekStart(today(),p.first),7).map(d=>toggle('wd'+weekday(d),dow(d),x.days.includes(weekday(d)))).join('')}</div>
  <div class="grid">${field('start','Start date',x.start,'date')+field('end','End (optional)',x.end,'date')}</div>
  <div class="grid">${field('time','Plan time',x.time,'time')+field('duration','Minutes',x.duration,'number')}</div>
  ${task?area('steps','Subtasks · one per line',x.steps.join('\n')):''}
  ${area('details','Details',x.details)}
  <div class="card stack"><h3>Local reminders</h3>
  ${field('alarms','Times (24h, comma separated)',x.alarms.join(', '),'text','placeholder="08:00, 19:30"')}
  <div class="row timePicker">${field('extra','Pick a time','','time')+btn('extra','Add time')}</div>
  ${field('loud','Additional alarm-sound times',(x.loud||[]).join(', '),'text','placeholder="06:15"')}
  ${toggle('alarm','Persistent alarm · Snooze, Complete, Dismiss',x.alarm)}
  <small>Each ring lasts about a minute. Controls stay available between rings. Snooze uses the interval below.</small>
  <div class="grid">${field('interval','Interval (min)',x.interval||10,'number','min="1" max="1440"')+field('retries','Retries',x.retries??3,'number','min="0" max="20"')}</div>
  <small>Reminders follow the schedule. Completed days are quiet.</small></div>
  ${exists?'<small>Schedule and target changes also affect past statistics.</small>':''}
  ${btn('submit',t('save'),'hot wide')}
  ${exists?`<div class="wrap">${btn('duplicate:'+x.id,'Duplicate')+btn('archive:'+x.id,x.archived?'Restore':'Archive')+btn('delete:'+x.id,'Delete','danger')}</div>`:''}`);
  const choices=$('#groupChoices'),arrow=$('#toggleGroups'),input=$('#group');
  const expand=open=>{choices.hidden=!open;arrow.setAttribute('aria-expanded',String(open))};
  const highlight=()=>choices.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tag===input.value.trim())));
  arrow.onclick=()=>expand(choices.hidden);
  input.oninput=highlight;
  choices.querySelectorAll('button').forEach(el=>el.onclick=()=>{input.value=el.dataset.tag;highlight()});
  highlight();
  if(x.kind==='note'){
    $('#alarm').parentElement.lastChild.textContent='Persistent alarm · Snooze and Dismiss';
  }
  const adjust=()=>{$('#days').hidden=val('repeat')!=='custom';$('#end').parentElement.hidden=val('repeat')==='once'};
  $('#repeat').onchange=adjust;adjust();
  if(task){
    const syncDate=()=>{
      const ref=!!val('taskScope'),off=ref||$('#undated').checked;
      $('#anchor').parentElement.hidden=!ref;$('#undated').parentElement.hidden=ref;
      for(const n of ['start','time'])$('#'+n).closest('.grid').hidden=off;
      $('#repeat').closest('label').hidden=off;
      $('#alarms').closest('.card').hidden=off;
      adjust();if(off)$('#days').hidden=true;
    };
    $('#taskScope').onchange=()=>{$('#undated').checked=false;syncDate()};$('#undated').onchange=syncDate;syncDate();
  }
  if(habit(x)&&!exists){
    const host=sheet.querySelector('.stack'),blocks=[...host.children];
    const start=blocks.findIndex(el=>el.contains($('#group')));
    const reminders=blocks.findIndex(el=>el.contains($('#alarms')));
    const submit=$('[data-a=submit]');
    const stages=[blocks.slice(0,start),blocks.slice(start,reminders),blocks.slice(reminders,-1)];
    host.innerHTML=`<div class="steps"></div><h2 id="stepLabel"></h2><section class="stack"></section><section class="stack"></section><section class="stack"></section><div class="row wizard">${btn('previous',svg('left')+'Back')}${btn('continue','Continue'+svg('right'),'hot')}</div>`;
    const pages=[...host.querySelectorAll('section')];
    stages.forEach((nodes,i)=>pages[i].append(...nodes));
    pages[0].insertAdjacentHTML('afterbegin','<div class="preview"></div>');
    const sample=()=>{const el=sheet.querySelector('.preview');el.textContent=val('emoji');el.style.background=val('color')+'36';$('#name').style.borderColor=val('color')};
    $('#color').oninput=$('#emoji').oninput=sample;
    sheet.querySelectorAll('[data-a^="emoji:"]').forEach(el=>el.onclick=()=>{$("#emoji").value=el.textContent;sample()});
    pages[0].insertAdjacentHTML('beforeend',`<div class="samples">${['#fa7778','#ff995e','#70adff','#aa95ff','#d28bff','#7fdaa5','#65ced0','#ff9879'].map(c=>`<button type="button" aria-label="${c}" style="--color:${c}" data-paint="${c}"></button>`).join('')}</div>`);
    sheet.querySelectorAll('[data-paint]').forEach(el=>el.onclick=()=>{$('#color').value=el.dataset.paint;$('#color').dispatchEvent(new Event('input'))});sample();
    host.querySelector('.wizard').append(submit);submit.classList.remove('wide');
    let stage=0;
    function show(i){
      stage=i;
      document.activeElement?.blur();
      $('#stepLabel').textContent=['Name your habit','How do you track it?','Set daily reminders'][i];
      host.querySelector('.steps').innerHTML=pages.map((_,j)=>`<i class="${j<=i?'past':''}"></i>`).join('');
      pages.forEach((el,j)=>el.hidden=i!==j);
      submit.hidden=i!==2;sheet.querySelector('[data-a=continue]').hidden=i===2;
      sheet.scrollTop=0;
    }
    sheet.querySelector('[data-a=previous]').onclick=()=>stage?show(stage-1):choose();
    sheet.querySelector('[data-a=continue]').onclick=()=>{
      if(!val('name'))return toast('Give this a name');
      if(stage===1&&(!validDate(val('start'))||val('end')&&val('end')<val('start')||val('repeat')==='custom'&&!$('#days input:checked')))return toast('Check dates and weekdays');
      if(stage===1&&(m||w)&&(+val('goal')<=0||m&&+val('step')<=0||w&&(+val('goal')>7||!Number.isInteger(+val('goal')))))return toast('Check target and quick add values');
      show(stage+1);
    };
    show(0);
  }
  installWheel('color');
  if(task){
    const reminders=$('#alarms').closest('.card');
    reminders.querySelector('h3').remove();
    const box=document.createElement('details');box.innerHTML='<summary>Reminders and alarms</summary>';
    reminders.before(box);box.append(reminders);box.hidden=reminders.hidden;
    new MutationObserver(()=>box.hidden=reminders.hidden).observe(reminders,{attributes:true,attributeFilter:['hidden']});
  }
  $('[data-a=submit]').onclick=()=>{
    try{
      const y={...x,name:val('name'),icon:val('emoji')||symbols[x.kind],color:val('color'),group:val('group'),start:val('start'),end:val('repeat')==='once'?'':val('end'),time:val('time'),duration:+val('duration'),repeat:val('repeat'),details:val('details'),alarms:times('alarms'),loud:times('loud'),alarm:$('#alarm').checked,days:[0,1,2,3,4,5,6].filter(d=>$('#wd'+d).checked)};
      y.interval=+val('interval');y.retries=+val('retries');
      if(!Number.isInteger(y.interval)||y.interval<1||y.interval>1440||!Number.isInteger(y.retries)||y.retries<0||y.retries>20)throw Error('Use 1–1440 minutes and 0–20 retries');
      if(task){
        y.scope=val('taskScope');y.star=$('#star').checked;y.undated=!!y.scope||$('#undated').checked;
        if(y.undated)Object.assign(y,{start:y.scope?val('anchor'):x.start,repeat:'once',end:'',time:'',alarms:[],loud:[]});
      }
      if(habit(y))y.agendaVisible=$('#agendaVisible').checked;
      if(y.alarm&&!y.undated&&!y.alarms.length&&!y.loud.length&&!y.time)throw Error('Pick a time for the alarm');
      if(!y.name)throw Error('Give this a name');
      if(!validDate(y.start)||y.end&&(!validDate(y.end)||y.end<y.start))throw Error('Check the start and end dates');
      if(y.repeat==='custom'&&!y.days.length)throw Error('Choose at least one weekday');
      if(!Number.isInteger(y.duration)||y.duration<1||y.duration>1440)throw Error('Enter 1 to 1440 minutes');
      if(m||w)y.goal=+val('goal');
      if(m){y.unit=val('unit');y.step=+val('step')}
      if(y.goal<.001||y.step<.001||w&&(y.goal>7||!Number.isInteger(y.goal)))throw Error('Check target and quick add values');
      if(task){
        y.steps=unique(val('steps').split('\n').map(s=>s.trim()));
        if(y.repeat==='once'&&x.repeat==='once'&&y.start!==x.start&&x.logs[x.start])y.logs={[y.start]:x.logs[x.start]};
        if(y.steps.length&&JSON.stringify(x.steps)!==JSON.stringify(y.steps))for(const l of Object.values(y.logs)){
          l.checks=y.steps.filter(s=>l.checks?.includes(s));l.v=+(l.checks.length===y.steps.length);
        }
      }
      if(exists)db.items[db.items.indexOf(x)]=y;else db.items.push(y);
      if(save()){
        closeSheet();group='';search='';taskMode=y.kind==='note'?'All':'Open';if(!exists&&taskView!=='Planner')taskView='Timeline';else if(taskView==='Planner'&&!habit(y)){planList=y.group;starsOnly=false}
        if(!exists){day=y.start;if(tab!=='plan'||y.undated)tab=habit(y)?'habits':'tasks';mode=y.kind==='measure'?'Measure':y.kind==='week'?'Weekly':'Tick'}
        render();toast(exists?'Changes saved':y.undated?'Added without date':'Added to '+fmt(y.start));
        if(task&&y.scope){tab='tasks';taskView='Planner';day=y.start;horizon=y.scope;planList=y.group;starsOnly=false;render()}else if(task&&taskView==='Planner') {horizon='Day';day=y.start;render()}
        if(y.scope==='Week'||y.alarm||y.alarms.length||y.loud.length||task&&y.time&&p.timed)bridge?.notifications();
      }
    }catch(e){toast(e.message)}
  };
}
function times(id){
  const a=unique([...val(id).split(/[,\s]+/),id==='alarms'?val('extra'):'']);
  if(!a.every(validTime))throw Error('Use 24-hour times like 08:30, 21:00');
  return a.sort();
}
function amount(x,k){
  if(k>today())return toast('Future check-ins are unavailable');
  modal(x.name,`<p>${fmt(k)} · Goal ${x.goal} ${esc(x.unit)}</p>${field('amount','Total for the day',value(x,k),'number','step="any"')}<div class="row">${btn('less','− '+x.step)+btn('more','+ '+x.step)+btn('reset','Reset')}</div>${btn('amountSave:'+x.id+':'+k,t('save'),'hot')}`);
  $('[data-a=less]').onclick=()=>$('#amount').value=Math.max(0,num(+val('amount')-x.step));
  $('[data-a=more]').onclick=()=>$('#amount').value=num(+val('amount')+x.step);
  $('[data-a=reset]').onclick=()=>$('#amount').value=0;
}
function detail(x,k){
  selected=k;month=k.slice(0,7)+'-01';
  const cells=range(weekStart(month,p.first),42),l=log(x,k);
  modal(x.name,`<div class="stack" style="--c:${x.color}">
  <div class="between">${btn('edit:'+x.id,svg('edit')+' Edit')+btn('analyze:'+x.id,svg('insights')+' Statistics')}</div>
  ${x.details?`<p>${esc(x.details)}</p>`:''}
  <div class="between">${icon('month:'+x.id+':-1','left','Previous month')}<b>${fmt(month,{month:'long',year:'numeric'})}</b>${icon('month:'+x.id+':1','right','Next month')}</div>
  <div class="cal">${cells.slice(0,7).map(d=>`<small>${dow(d)}</small>`).join('')}
  ${cells.map(d=>d.slice(0,7)===month.slice(0,7)?btn('detail:'+x.id+':'+d,+d.slice(-2),(done(x,d)?'filled ':'')+(d===k?'today ':'')+(log(x,d).n?'marked':''),fmt(d)):'<span></span>').join('')}</div>
  <h3>${fmt(k)} · ${!due(x,k)?'Outside schedule':l.skip?'Rest day':done(x,k)?'Completed':'Open'}</h3>
  ${k<=today()?`<div class="row">${btn(x.kind==='measure'?'amount:'+x.id+':'+k:'detailTick:'+x.id+':'+k,x.kind==='measure'?value(x,k)+' '+esc(x.unit)+' · Edit':done(x,k)?'Undo':'Complete','hot grow')+btn('skip:'+x.id+':'+k,l.skip?'Resume':'Rest day')}</div>`:''}
  ${area('journal','Journal entry',l.n)}${btn('journal:'+x.id+':'+k,'Save entry')}
  <h3>Activity</h3>${Object.keys(x.logs).sort().reverse().filter(d=>log(x,d).n||done(x,d)||log(x,d).skip||value(x,d)).map(d=>btn('detail:'+x.id+':'+d,`<span>${fmt(d,{day:'numeric',month:'short',year:'numeric'})} · ${log(x,d).skip?'Rest':x.kind==='measure'?value(x,d)+' '+esc(x.unit):done(x,d)?'Done':'Note'}<small>${esc(log(x,d).n)}</small></span>`,'left')).join('')}
  <small>Started ${esc(x.start)}</small></div>`);
}
const cleanName=x=>x.icon?(x.name.split(x.icon).join('').trim()||x.name):x.name;
function cycle(delta){
  const a=habits(),i=Math.max(0,a.findIndex(y=>y.id===focus));
  if(a.length){focus=a[(i+delta+a.length)%a.length].id;render()}
}
function bars(values,labels,max=100,suffix=''){
  return `<div class="bars">${values.map((v,i)=>`<div class="${v&&v===Math.max(...values)?'highest':''}"><span>${v}${suffix}</span><i style="height:${Math.max(1,68*v/(max||1))}%"></i><small>${esc(labels[i]??'')}</small></div>`).join('')}</div>`;
}
function insights(){
  const a=habits();if(!a.length)return empty('Add a habit to see your progress.','new:build','New habit');
  const x=a.find(x=>x.id===focus)||a[0],s=stats(x,today(),p.first),w=x.kind==='week',index=a.indexOf(x);
  const ks=range(add(today(),1-period),period),eligible=d=>due(x,d)&&!log(x,d).skip;
  const wd=range(weekStart(today(),p.first),7),scores=wd.map(k=>pct(...s.days[weekday(k)]));
  const high=scores.indexOf(Math.max(...scores)),best=fmt(wd[high],{weekday:'long'});
  const months=Object.keys(s.history).slice(-6),counts=months.map(k=>s.history[k]);
  const completed=ks.filter(d=>eligible(d)&&done(x,d)).length,scheduled=ks.filter(eligible).length;
  const previous=ks.map(d=>add(d,-period)).filter(eligible),diff=pct(completed,scheduled)-pct(previous.filter(d=>done(x,d)).length,previous.length);
  const points=ks.map((k,i)=>[i*300/(period-1),95-90*Math.min(1,value(x,k)/target(x))]);
  const path=points.map(pair=>pair.join(',')).join(' ');
  const unit=w?'week':'day',length=n=>n+' '+unit+(n===1?'':'s');
  const insight=(symbol,headline,caption)=>`<div class="row"><span class="mini">${svg(symbol)}</span><div class="grow"><b>${esc(headline)}</b><small>${esc(caption)}</small></div></div>`;
  return `<div class="report stack">
    <div class="between switcher">${a.length>1?icon('cycle:-1','left','Previous habit'):''}
    ${btn('pickHabit',`<span>${esc(x.icon)}</span><b>${esc(cleanName(x))}</b>⌄`,'bare grow','Choose habit')}
    ${a.length>1?icon('cycle:1','right','Next habit'):''}</div>
    <div class="dots">${index+1} of ${a.length} ${a.length<=10?a.map((y,i)=>`<i class="${index===i?'here':''}"></i>`).join(''):''}</div>
    <div class="grid trio">${[s.current,s.best,s.hits].map((v,i)=>`<div class="score" style="--tone:${['#ff9e62','#f2cc48','#63d58a'][i]}">${svg(['flame','cup','complete'][i])}<strong>${v}</strong><small>${['Current streak','Best streak','Completions'][i]}</small><span>${[length(s.best-s.current+1)+' to beat',w?'Weeks':'Days',s.total?pct(s.hits,s.total)+'% overall':'No history'][i]}</span></div>`).join('')}</div>
    <section class="panel summary stack">
      <h3>${svg('bulb')} Insights</h3>
      ${insight('flame',s.current?length(s.current)+' in a row':'Start a streak',s.current&&s.best===s.current?'You’re at your longest streak.':length(s.best-s.current+1)+' to set a new record.')}
      ${insight('plan',s.hits?best+' leads':'Weekday patterns',s.hits?scores[high]+'% completed on '+best+' · '+s.days[weekday(wd[high])].join(' of ')+' scheduled.':'Check in to compare days.')}
      ${insight('complete',scheduled?pct(completed,scheduled)+'% over '+period+' days':'No scheduled days',completed+' of '+scheduled+' checked in'+(previous.length&&scheduled?' · '+(diff>0?'+':'')+diff+' pp vs. prior period.':'.'))}
    </section>
    <section class="panel stack">
      <div class="between trend"><h3>${svg('trend')} Completion trend</h3>${tabs('period',['7d','30d','90d'],period+'d')}</div>
      <small>${x.kind==='measure'?'Daily target reached · '+num(s.amount)+' '+esc(x.unit)+' logged overall':'Daily check-ins · '+completed+' completed'}</small>
      <svg class="lineChart" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Daily goal progress"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".32"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs><path d="M0 5H300M0 50H300M0 95H300" stroke="var(--line)"/><polygon points="0,100 ${path} 300,100" fill="url(#fade)"/><polyline points="${path}" stroke-linejoin="round" fill="none" stroke="var(--accent)" stroke-width="2.4"/></svg>
      <div class="between"><small>${fmt(ks[0])}</small><small>${fmt(ks[Math.floor(period/2)])}</small><small>${fmt(today())}</small></div>
    </section>
    <section class="panel stack"><div class="between"><h3>${svg('insights')} Best days</h3>${s.hits?`<span class="best">★  ${best}</span>`:''}</div><small>Completion rate by weekday</small>${bars(scores,wd.map(d=>dow(d).slice(0,2)),100,'%')}</section>
    <section class="panel stack" style="--c:${x.color}"><h3>${svg('plan')} History</h3>${heat(x,today())}${btn('detail:'+x.id+':'+today(),'Calendar and journal','ghost')}</section>
    <section class="panel stack"><h3>${svg('flame')} Streak history</h3>${s.runs.slice().reverse().map(r=>`<div class="between run"><small>${fmt(r.start)}</small><span style="width:${Math.max(20,58*r.run/s.best)}%">${length(r.run)}</span><small>${fmt(r.last)}</small></div>`).join('')||'<small>Your first check-in starts a streak.</small>'}</section>
    <section class="panel stack"><h3>${svg('insights')} Monthly completions</h3>${bars(counts,months.map(k=>fmt(k+'-01',{month:'short'})),Math.max(1,...counts))}</section></div>`;
}
function settings(){
  const locked=bridge?.locked();
  modal(t('settings'),`<h3>Appearance</h3><div class="grid">
  ${select('theme','Theme',p.theme,{midnight:'Midnight',paper:'Paper',forest:'Forest',amoled:'AMOLED',system:'Device'})}
  ${select('font','Typeface',p.font,{sans:'Sans',serif:'Serif',mono:'Monospace',round:'Rounded'})}
  ${select('lang','Navigation & dates',p.lang,{en:'English',hi:'हिन्दी',de:'Deutsch',es:'Español'})}
  ${select('first','Week begins',p.first,{0:'Sunday',1:'Monday',6:'Saturday'})}
  ${select('home','Open on',p.home,{habits:'Habits',plan:'Plan',tasks:'Tasks',insights:'Insights'})}
  ${field('accent','Accent',p.accent,'color')}</div>
  <div class="scroll">${['#55c778','#ffc1b2','#ffc265','#f6d777','#d5eb90','#b0efa3','#82debf','#83dbea','#94c4ff','#b8adff','#d7abf8','#efaddc','#ff96ad','#f4ebe2'].map(s=>btn('accent:'+s,`<span style="display:block;border-radius:50%;background:${s};width:26px;height:26px"></span>`,'round','Accent '+s)).join('')}</div>
  <h3>Finish a habit</h3>${toggle('confetti','Celebration',p.confetti)+toggle('vibrate','Haptics',p.vibrate)}
  ${select('sound','Check-in sound',p.sound,{none:'Silent',soft:'Soft',bright:'Bright',custom:'My audio file'})}
  ${btn('sound','Choose audio file')}
  <h3>Reminders</h3><small>Enter local times like 08:00, 19:30. Leave blank to turn off.</small>
  ${['checkins','morning','evening','review'].map((k,i)=>field(k,['Daily check-ins','Plan today','Plan tomorrow','Weekly review on the final day'][i],p[k].join(', '))).join('')}
  ${toggle('weekPin','Pin unfinished weekly plans every day',p.weekPin!==false)}
  ${toggle('timed','Remind me about timed tasks',p.timed)}
  ${field('lead','Minutes before task',p.lead,'number')}
  ${btn('prefs',t('save')+' settings','hot')}
  <h3>Device</h3>${bridge?`<small>${esc(bridge.status())}</small>`:''}<small>Save your preferences before opening device settings. Battery restrictions may delay alerts.</small>
  ${btn('permissions','Allow reminders')+btn('notify','Notification channels & sounds')+btn('exact','Alarm timing permissions')+btn('widgets','Home screen widgets')}
  <small>On HyperOS, enable Background autostart and choose No restrictions in app battery settings. Allow alarm sounds and check the alarm volume.</small>
  ${btn('battery','Battery settings')+btn('appInfo','App info')+btn('historyAlerts','Reminder history')}
  <h3>Privacy and data</h3>
  ${btn('ics','Import Calendar or Tasks (.ics, .json)')+toggle('snapshots','Keep a daily local backup for 7 days',p.snapshots)+btn('snapList','View local backups')}
  <small>Local copies are created on save and removed on uninstall. Export a file before upgrading.</small>
  ${btn('lock',locked?'Disable device lock':'Require device unlock')}
  <small>Uses the phone’s PIN, password or biometrics. While locked, widgets and reminders hide activity details.</small>
  ${btn('manage','Manage and reorder habits')}
  ${btn('archiveList','Archived items · '+db.items.filter(x=>x.archived).length)}
  ${btn('export','Export backup (.json)')+btn('restore','Restore backup')+btn('csv','Export activity (.csv)')}
  <small>Exports are unencrypted. Keep them private. Uninstalling clears local data. Custom audio and lock settings stay on this phone.</small>
  <h3>About Dawnstitch</h3><small>Android preview 0.6.0 · GPL-3.0-only<br>No Internet permission, analytics collection, ads or account. Data stays here unless you share or export it.</small>
  ${btn('intro','Quick tour')+btn('repo','Source, releases & feedback')}`);
  installWheel('accent');
}
function intro(){
  modal('Welcome to Dawnstitch','<div class="welcome">'+svg("sun")+' Dawnstitch</div>'+`<h2>Make room for one small habit.</h2>
  <p>Set a goal, then tap the checkmark each day. Use + to add a measured amount. Tap the habit name to see your calendar, take a rest day or keep a journal.</p>
  <div class="card stack"><h3>Plan the day</h3><p class="muted">Choose a time for any habit or task. Fill the gaps in Plan, or copy a whole day of tasks.</p>
  <h3>Keep it yours</h3><p class="muted">No sign-in. No subscription. Use Settings to save a backup before switching phones.</p></div>
  ${btn('begin','Create my first habit','hot')+btn('later','Explore on my own','bare')}`);
}
function copyDay(){
  const list=active().filter(x=>due(x,day)&&!habit(x));
  if(!list.length)return toast('Add tasks or notes to copy first');
  modal('Copy '+fmt(day),`<small>Copies ${list.length} tasks and notes without completion history. Habits follow their existing schedule.</small>
  ${field('from','First day',add(day,1),'date')+field('to','Last day',add(day,1),'date')}
  <div class="wrap">${range(weekStart(day,p.first),7).map(d=>toggle('wd'+weekday(d),dow(d),true)).join('')}</div>${btn('applyCopy','Copy to selected days','hot')}`);
  $('[data-a=applyCopy]').onclick=()=>{
    let k=val('from'),end=val('to'),n=0;
    if(!validDate(k)||!validDate(end)||end<k||end>add(k,365))return toast('Choose up to one year at a time');
    for(;k<=end;k=add(k,1))if($('#wd'+weekday(k)).checked)for(const x of list){
      if(active().some(y=>due(y,k)&&y.name===x.name&&y.time===x.time&&y.kind===x.kind))continue;
      db.items.push({...x,id:uid(),start:k,end:'',logs:{},repeat:'once'});n++;
    }
    if(save()){closeSheet();render();toast(n+' items copied')}
  };
}
function exportData(csv){
  const quote=v=>'"'+(/^[=+@\-\t\r]/.test(String(v))?"'":'')+String(v).replaceAll('"','""')+'"';
  const s=csv?['Name,Type,Date,Value,Unit,Rest,Journal',...db.items.flatMap(x=>Object.entries(x.logs).map(([k,l])=>[x.name,x.kind,k,l.v||0,x.unit,!!l.skip,l.n||''].map(quote).join(',')))].join('\r\n'):JSON.stringify(db);
  const name='Dawnstitch-'+today()+(csv?'.csv':'.json');
  if(bridge)return bridge.exportFile(name,s);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function received(type,raw){
  try{
    const restore=type==='restore',data=restore?validate(JSON.parse(raw)):calendar(raw);
    if(!restore&&!data.length)return modal('Import report',esc(importReport)+btn('close','Close'));
    modal(restore?'Replace local data?':'Import preview',`<p>${restore?'This replaces your current data with '+data.items.length+' items. Export a backup first if needed.':esc(importReport)+'</p>'+data.slice(0,8).map(x=>'<div class="card">'+esc(x.name)+'<br><small>'+esc(x.group+' · '+(x.undated?'No date':x.start)+' '+x.time)+'</small></div>').join('')+'<p>Existing items are kept.'}</p>${btn('accept',restore?'Replace data':'Import','hot')+btn('close','Cancel')}`);
    $('[data-a=accept]').onclick=()=>{
      if(restore){db=data;p=db.settings;tab=p.home;planList='';starsOnly=false;group='';search=''}else db.items=db.items.concat(data);
      if(save()){closeSheet();render();toast('Import complete');bridge?.notifications()}
    };
  }catch(e){toast('Could not read this file. Nothing changed.')}
}
function openFile(a){
  if(bridge)return bridge.pick(a);
  const i=document.createElement('input');i.type='file';i.onchange=async()=>received(a,await i.files[0].text());i.click();
}
function mutate(x,k,v,e,detailOpen=false){
  if(habit(x)&&k>today())return toast('Future check-ins are unavailable');
  const before=done(x,k);change(x,k,v);
  if(!save())return;
  if(detailOpen)detail(x,k);else closeSheet();
  render();if(!before&&done(x,k))celebrate(e);
}
function act(a,b,k,j,e){
  const x=byId(b);
  switch(a){
    case 'close':return closeSheet();
    case 'tab':tab=b;group='';search='';searchOpen=false;window.scrollTo(0,0);break;
    case 'prev':day=add(day,-7);break;
    case 'next':day=add(day,7);break;
    case 'today':return modal('Go to date',field('jump','Choose day',day,'date')+btn('go','Show day','hot')+btn('day:'+today(),t('today')));
    case 'go':if(!validDate(val('jump')))return toast('Choose a valid date');day=val('jump');closeSheet();break;
    case 'day':day=b;closeSheet();break;
    case 'mode':mode=b;break;
    case 'tasks':taskMode=b;break;
    case 'group':{const g=unique(categoryItems().map(y=>y.group))[+b];group=group===g?'':g;break}
    case 'view':closeSheet();tab='tasks';taskView=b;group='';search='';searchOpen=false;break;
    case 'find':searchOpen=!searchOpen;search='';render();$('#search')?.focus();return;
    case 'expand':expanded.has(b)?expanded.delete(b):expanded.add(b);break;
    case 'dated':return editor(newItem('task',b));
    case 'backup':return modal('Local backup',btn('export','Export backup (.json)','hot')+btn('restore','Restore backup')+btn('csv','Export activity (.csv)')+'<small>Store exports privately. Restore replaces all local entries after confirmation.</small>');
    case 'add':return tab==='tasks'?quickTask():choose();
    case 'new':return editor(newItem(b));
    case 'slot':return modal('Plan from '+b.replace('-',':'),['task','note','build','measure'].map(kind=>btn('block:'+b+':'+k+':'+kind,kinds[kind])).join('')+active().filter(x=>!x.time&&due(x,day)).map(y=>btn('block:'+b+':'+k+':'+y.id,'Schedule '+esc(y.name))).join(''));
    case 'block':return editor({...(byId(j)||newItem(j)),time:b.replace('-',':'),duration:Math.min(60,+k)});
    case 'edit':return editor(x);
    case 'accent':$('#accent').value=b;$('#accent').dispatchEvent(new Event('input'));return;
    case 'emoji':$('#emoji').value=b;return;
    case 'extra':
      if(!val('extra'))return toast('Pick a time first');
      $('#alarms').value=unique([...val('alarms').split(/[,\s]+/),val('extra')]).sort().join(', ');
      $('#extra').value='';return;
    case 'duplicate':return editor({...x,source:'',excluded:[],name:x.name+' copy',start:day,end:'',id:uid(),logs:{},archived:false},true);
    case 'archive':x.archived=!x.archived;if(save())closeSheet();break;
    case 'manage':return modal('Manage routines',habits().map(y=>`<div class="row">${btn('edit:'+y.id,esc(y.icon+' '+y.name),'grow left')+btn('up:'+y.id,'↑','round','Move up')+btn('down:'+y.id,'↓','round','Move down')}</div>`).join('')||'No active habits');
    case 'up':case 'down':{
      const other=habits()[habits().indexOf(x)+(a==='up'?-1:1)];
      if(other){const i=db.items.indexOf(x),j=db.items.indexOf(other);db.items[i]=other;db.items[j]=x;if(save()){render();act('manage')}}
      return;
    }
    case 'archiveList':return modal('Archived',db.items.filter(x=>x.archived).map(x=>btn('archive:'+x.id,'Restore '+esc(x.name))).join('')||'No archived items');
    case 'delete':return modal('Delete '+x.name+'?',`<p>All its history will be removed. This cannot be undone.</p>${btn('remove:'+b,'Delete permanently','danger')+btn('close','Cancel')}`);
    case 'remove':db.items=db.items.filter(y=>y!==x);if(save())closeSheet();break;
    case 'quick':if(x.kind==='measure')return amount(x,k);
    case 'detailTick':
    case 'tick':return mutate(x,k,x.kind==='measure'?value(x,k)+x.step:done(x,k)?0:1,e,a==='detailTick');
    case 'step':{
      const before=done(x,k);checkStep(x,k,x.steps[+j]);if(save()&&!before&&done(x,k))celebrate(e);if(sheet.open)taskInfo(x,k);break;
    }
    case 'amount':return amount(x,k);
    case 'amountSave':if(!val('amount')||!Number.isFinite(+val('amount'))||+val('amount')<0)return toast('Enter a non-negative amount');return mutate(x,k,+val('amount'),e);
    case 'detail':return detail(x,k);
    case 'month':{const d=date(month);d.setMonth(d.getMonth()+Number(k));return detail(x,dayKey(d))}
    case 'journal':(x.logs[k] ||= {}).n=val('journal');if(save()){detail(x,k);toast('Entry saved')}break;
    case 'skip':{
      const was=log(x,k).skip;change(x,k,0);x.logs[k].skip=!was;if(save())detail(x,k);break;
    }
    case 'cycle':return cycle(Number(b));
    case 'pickHabit':return modal('Choose habit',habits().map(y=>btn('analyze:'+y.id,esc(y.icon+'  '+cleanName(y)),'left choice '+(y.id===(focus||habits()[0].id)?'active':''))).join(''));
    case 'analyze':focus=b;tab='insights';closeSheet();scrollTo(0,0);break;
    case 'period':period=parseInt(b);break;
    case 'settings':return settings();
    case 'prefs':{
      try{
        const next={...p};
        for(const key of ['font','accent','theme','home','lang','sound'])next[key]=val(key);
        for(const key of ['weekPin','confetti','timed','vibrate','snapshots'])next[key]=$('#'+key).checked;
        for(const key of ['checkins','morning','evening','review'])next[key]=times(key);
        next.first=+val('first');next.lead=+val('lead');
        if(!Number.isInteger(next.lead)||next.lead<0||next.lead>1440)throw Error('Choose 0 to 1440 minutes');
        db.settings=p=next;
        if(save()){closeSheet();toast('Settings saved');bridge?.notifications()}
      }catch(err){toast(err.message)}
      break;
    }
    case 'copy':return copyDay();
    case 'share':return bridge?.share('Dawnstitch · '+fmt(day)+'\n'+active().filter(x=>due(x,day)).sort((a,b)=>a.time.localeCompare(b.time)).map(x=>(x.time||'Any time')+'  '+x.name).join('\n'));
    case 'export':case 'csv':return exportData(a==='csv');
    case 'restore':case 'ics':return openFile(a);
    case 'permissions':case 'battery':case 'appInfo':case 'sound':case 'exact':case 'notify':case 'repo':case 'lock':return bridge?.device(a);
    case 'widgets':return modal('Home screen widgets','<p>Press and hold an empty spot on your home screen, choose Widgets and find Dawnstitch. Or request a widget below. Swipe up on Agenda for 30 days of plans. Tap + to add a task, or the date to open Plan. Tap the List widget heading to choose its list. Swipe through habits vertically.</p>'+['Dashboard','Agenda','Lists','Habits','Progress','History'].map(n=>btn('pin:'+n,'Add '+({Agenda:'scrollable agenda',Dashboard:'daily dashboard',Lists:'task list'}[n]||n))).join(''));
    case 'pin':return bridge?.device(b);
    case 'intro':return intro();
    case 'begin':case 'later':p.seen=true;if(save()){closeSheet();if(a==='begin')choose()}return;
    default:return planningAction(a,b,k,x);
  }
  render();
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-a]');if(!el)return;
  const [a,b,k,j]=el.dataset.a.split(':');act(a,b,k,j,e);
});

document.addEventListener('input',e=>{
  if(e.target.id==='search'){search=e.target.value;const pos=e.target.selectionStart;render();$('#search').focus();$('#search').setSelectionRange(pos,pos)}
});
sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
function back(){if(sheet.open)closeSheet();else if(tab!==p.home){tab=p.home;group='';render()}else bridge?.leave()}
function widgetOpen(route,date,id){
  if(sheet.open)closeSheet();
  day=validDate(date)?date:today();
  tab='plan';group='';search='';render();window.scrollTo(0,0);
  if(route==='dashboard')return dashboardConfig(+id);
  if(route==='add')return editor(newItem('task',day));
  if(route==='item'){
    const x=byId(id);
    if(x&&!x.archived)return habit(x)?detail(x,day):taskInfo(x,x.undated?x.start:day);
  }
  if(route==='lists')return listConfig(+id);
  if(route==='listAdd'){tab='tasks';taskView='Planner';starsOnly=false;horizon='Day';planList=JSON.parse(bridge?.dashboard(+id)||'{}').list||'';render();return quickTask(planList)}
  if(route==='pending'||route==='weekly'){
    tab='tasks';taskView=route==='weekly'?'Planner':'Pending';horizon=route==='weekly'?'Week':'Day';planList='';starsOnly=false;render();
  }
}
function resume(){
  if(lastDay!==today()){if(day===lastDay)day=today();lastDay=today()}
  if(bridge?.changed()){db=load();p=db.settings;closeSheet()}
  render();
}
render();if(!p.seen&&!db.items.length)intro();
setInterval(()=>{if(lastDay!==today())resume();else if(tab==='plan'&&!sheet.open)render()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
