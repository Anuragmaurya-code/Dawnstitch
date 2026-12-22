'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const bridge=window.Dawn, sheet=$('#sheet');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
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
const defaults={first:1,home:'habits',accent:'#ffb481',theme:'midnight',font:'sans',lang:'en',sound:'soft',confetti:true,vibrate:true,checkins:[],morning:[],evening:[],review:[],lead:0,timed:true};
function load(){
  const s=bridge?bridge.read():localStorage.getItem('dawn');
  return s?validate(JSON.parse(s)):{version:1,items:[],settings:{...defaults}};
}
let db=load(),p=db.settings,tab=p.home,day=today(),mode='All',group='',search='',taskMode='Open',period=30,focus='',month=day.slice(0,7)+'-01',selected=day,toastId,lastDay=today();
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
    dot.style.cssText=`top:${ev?.clientY||innerHeight/2}px;left:${ev?.clientX||innerWidth/2}px;--x:${Math.random()*310-155}px;--y:${Math.random()*270-205}px;background:${['#ffb481','#98dfcc','#adabff','#f77d9c'][i%4]}`;
    (sheet.open?sheet:document.body).append(dot);setTimeout(()=>dot.remove(),900);
  }
}
function horizon(hit,count){
  const progress=count?hit/count:0;
  return `<section class="hero"><svg viewBox="0 0 360 160" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2=".37"><stop stop-color="#202139"/><stop offset=".47" stop-color="#39385d"/><stop offset="1" stop-color="#b27789"/></linearGradient><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff2bd"/><stop offset="1" stop-color="#ff9766"/></linearGradient></defs>
    <path fill="url(#sky)" d="M0 0h360v160H0z"/>
    <g fill="#ffe5cf"><circle cx="178" cy="32" r="1.3"/><circle cx="211" cy="56" r="1"/><circle cx="329" cy="31" r="1.3"/><path d="M236 17l1.2 4 4 1-4 1-1.2 4-1-4-4-1 4-1z"/></g>
    <circle cx="281" cy="${86-progress*36}" r="53" fill="#ffbf8a" opacity=".12"/><circle cx="281" cy="${86-progress*36}" r="36" fill="url(#sun)"/>
    <path fill="#966884" d="M104 133L219 79 288 110 360 60V160H104Z"/>
    <path fill="#634d76" d="M66 160L206 93 257 115 334 78 360 88V160Z"/>
    <path fill="#3e395e" d="M0 123Q105 82 226 126L310 100 360 113V160H0Z"/>
    <path fill="#252943" d="M0 137Q116 101 210 137T360 114V160H0Z"/>
    <path fill="none" stroke="#ffdfaf" stroke-width="1.5" stroke-dasharray="4 5" d="M200 158Q227 127 293 131T283 113Q255 111 292 104"/>
  </svg><div class="eyebrow">${day===today()?t('today'):esc(dow(day))} · ${fmt(day)}</div>
  <strong>${hit}<span> / ${count}</span></strong><p>${!count?'A little room to grow':hit===count?'All done for the day':hit?'Habits completed':'Habits to check in'}</p></section>`;
}
function week(){
  return `<div class="between">${icon('prev','left','Previous week')}${btn('today',day===today()?fmt(day,{weekday:'long',month:'short',day:'numeric'}):fmt(day,{year:'numeric',month:'short',day:'numeric'}),'bare')}${icon('next','right','Next week')}</div>
  <div class="week">${range(weekStart(day,p.first),7).map(k=>btn('day:'+k,`<span>${dow(k)}</span>${+k.slice(-2)}`,k===day?'selected':k===today()?'today':'',fmt(k))).join('')}</div>`;
}
function tabs(a,items,current){return `<div class="tabs">${items.map(i=>btn(a+':'+i,i,i===current?'active':'')).join('')}</div>`}
function groups(items){
  const g=unique(items.map(x=>x.group));
  if(!g.includes(group))group='';
  return g.length?`<div class="scroll">${['',...g].map((s,i)=>btn('group:'+i,esc(s||'All groups'),'chip '+(group===s?'selected':''))).join('')}</div>`:'';
}
function heat(x,k){
  return `<div class="heat" aria-label="18 weeks of activity">${range(add(weekStart(k,p.first),-119),126).map(d=>`<i class="${!due(x,d)||d>today()?'off':value(x,d)?'hit':''}" style="opacity:${value(x,d)?Math.min(1,.3+.7*value(x,d)/target(x)):''}"></i>`).join('')}</div>`;
}
function card(x,k,compact=false){
  const l=log(x,k),v=value(x,k),complete=done(x,k),h=habit(x),m=x.kind==='measure',w=x.kind==='week';
  const streak=h&&!compact?stats(x,today(),p.first).current:0;
  const info=[x.group,x.kind==='task'&&x.steps.length?(l.checks?.length||0)+' / '+x.steps.length+' steps':'',w?weekly(x,k,p.first)+' / '+x.goal+' days':m?v+' / '+x.goal+' '+x.unit:x.kind==='quit'?(complete?'Stayed clear':'Avoid today'):x.kind==='note'?'Note':'',streak?streak+(w?' wk':' day')+' streak':'',l.skip?'Rest day':'',l.n?'Journal entry':'',!compact&&x.time?x.time:''].filter(Boolean).join(' · ');
  return `<section class="card stack" style="--c:${x.color}">
  <div class="row">${btn((h?'detail:':'edit:')+x.id+':'+k,`<span class="badge">${esc(x.icon)}</span><span class="grow"><h3>${esc(x.name)}</h3><small>${esc(info)}</small></span>`,'bare grow left')}
  ${x.kind==='note'?'':m?btn('amount:'+x.id+':'+k,svg('edit'),'round','Set amount'):''}
  ${x.kind==='note'?icon('edit:'+x.id,'edit','Edit note'):btn('tick:'+x.id+':'+k,m?svg('plus'):svg('check'),'tick '+(complete?'filled':''),m?'Add '+x.step:complete?'Undo '+x.name:'Complete '+x.name)}</div>
  ${m||w?`<div class="track"><i style="width:${Math.min(100,pct(w?weekly(x,k,p.first):v,x.goal))}%"></i></div>`:''}
  ${!compact&&h?(mode==='History'?btn('detail:'+x.id+':'+k,heat(x,k),'bare wide heatlink','Open history'):`<div class="week">${range(weekStart(k,p.first),7).map(d=>btn('quick:'+x.id+':'+d,`<span>${dow(d).slice(0,2)}</span>${done(x,d)?'✓':log(x,d).skip?'–':value(x,d)||'·'}`,(done(x,d)?'filled ':'')+(d===k?'today ':'')+(!due(x,d)||d>today()?'unavailable':''),fmt(d))).join('')}</div>`):''}
  ${x.details&&!h?`<p class="muted">${esc(x.details)}</p>`:''}
  ${x.steps.map((s,i)=>btn('step:'+x.id+':'+k+':'+i,((l.checks||[]).includes(s)?'☑ ':'☐ ')+esc(s),'left')).join('')}
  </section>`;
}
function empty(text,a,label){return `<div class="card stack"><p>${esc(text)}</p>${btn(a,label,'hot')}</div>`}
function home(){
  const all=habits().filter(x=>due(x,day)),list=all.filter(x=>!log(x,day).skip);
  const selectors=groups(all);
  const shown=all.filter(x=>(!group||x.group===group)&&(mode==='All'||mode==='History'||(mode==='Weekly'?x.kind==='week':x.kind==='measure')));
  return horizon(list.filter(x=>done(x,day)).length,list.length)+week()+tabs('mode',['All','Measure','Weekly','History'],mode)+selectors+
    (shown.map(x=>card(x,day)).join('')||empty(all.length?'Nothing in this view.':'Start with one habit you can repeat.', 'new:'+(mode==='Weekly'?'week':mode==='Measure'?'measure':'build'),'+ New habit'));
}
function plan(){
  const list=active().filter(x=>due(x,day)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
  let last=420,occupied=0;
  const now=new Date(),current=now.getHours()*60+now.getMinutes();
  let nowLine=day===today()?`<div class="todayLine">Now · ${hm(current)}</div>`:'';
  const gap=(from,to)=>btn('slot:'+hm(from).replace(':','-')+':'+(to-from),'+  '+hm(from)+' – '+hm(to)+'  ·  '+Math.floor((to-from)/60)+'h '+((to-from)%60)+'m free','ghost wide');
  let html=`<h1>Day plan</h1>${week()}<div class="wrap">${btn('copy',svg('copy')+' Copy day','chip')+btn('ics','Import .ics','chip')+btn('share','Share plan','chip')}</div>`;
  for(const x of list){
    if(!x.time)continue;
    const start=mins(x.time),end=start+x.duration;
    if(current<start){html+=nowLine;nowLine=''}
    if(start>last)html+=gap(last,start);
    html+=`<div class="slot stack" style="--c:${x.color}"><span class="time">${x.time} – ${hm(end)} ${end>=1440?'(+1 day)':''} ${start<occupied?' · Overlap':''}${day===today()&&start<=current&&current<end?' · In progress':''}</span>${card(x,day,true)}</div>`;
    last=Math.max(last,end);occupied=Math.max(occupied,end);
  }
  html+=nowLine;
  if(last<1320)html+=gap(last,1320);
  return html+`<h3>Any time</h3>`+list.filter(x=>!x.time).map(x=>card(x,day,true)).join('')+btn('new:task','+ Add task');
}
function taskDates(x){
  if(x.repeat==='once')return [x.start];
  const a=[];let k=x.start;
  for(;k<=today()&&(!x.end||k<=x.end);k=add(k,1))if(due(x,k))a.push(k);
  for(let j=0;j<32;j++,k=add(k,1))if(due(x,k)){a.push(k);break}
  return a;
}
function tasks(){
  const list=active().filter(x=>!habit(x)),selectors=groups(list);
  let dates={};
  for(const x of list){
    if(group&&x.group!==group||![x.name,x.details,x.group,...x.steps].join(' ').toLowerCase().includes(search.toLowerCase()))continue;
    for(const k of taskDates(x)){
      if(taskMode==='Completed'&&!done(x,k)||taskMode==='Open'&&(done(x,k)||x.kind==='note'))continue;
      (dates[k] ||= []).push(x);
    }
  }
  const keys=Object.keys(dates).sort();if(taskMode==='Completed')keys.reverse();
  return `<h1>${t('tasks')}</h1><input id="search" type="search" placeholder="Search tasks, lists and notes" value="${esc(search)}">${tabs('tasks',['Open','Completed','All'],taskMode)}${selectors}
  ${keys.map(k=>`<h3>${k===today()?t('today'):fmt(k,{month:'short',day:'numeric',year:'numeric'})}${k<today()&&taskMode==='Open'?' · Overdue':''}</h3>`+dates[k].map(x=>card(x,k)).join('')).join('')||empty('No matching tasks.','new:task','+ Add task')}`;
}
function render(){
  document.body.dataset.theme=p.theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'midnight':'paper'):p.theme;
  document.body.dataset.font=p.font;document.documentElement.style.setProperty('--accent',p.accent);
  $('#app').innerHTML=`<div class="between head"><div class="row brand">${svg('sun')} Dawnstitch</div>${icon('settings','settings',t('settings'))}</div><div class="stack">${({habits:home,plan,tasks,insights})[tab]()}</div>`;
  $('nav').innerHTML=['habits','plan','add','tasks','insights'].map(n=>btn(n==='add'?'add':'tab:'+n,n==='add'?svg('plus'):svg(n)+t(n),n==='add'?'add hot':n===tab?'current':'',t(n))).join('');
}

const field=(id,title,v='',type='text',attrs='')=>`<label>${esc(title)}<input type="${type}" id="${id}" value="${esc(v)}" ${attrs}></label>`;
const area=(id,title,v='',attrs='')=>`<label>${esc(title)}<textarea rows="3" id="${id}" ${attrs}>${esc(v)}</textarea></label>`;
const select=(id,title,v,o)=>`<label>${esc(title)}<select id="${id}">${Object.entries(o).map(([k,s])=>`<option value="${esc(k)}" ${String(v)===k?'selected':''}>${esc(s)}</option>`).join('')}</select></label>`;
const toggle=(id,title,on)=>`<label class="toggle"><input type="checkbox" id="${id}" ${on?'checked':''}>${esc(title)}</label>`;
const val=id=>$('#'+id).value.trim();
const kinds={build:'Build a habit',quit:'Quit a habit',measure:'Measure a goal',week:'Weekly goal',task:'Task',note:'Note'};
const symbols={build:'🌿',quit:'🛡️',measure:'💧',week:'🏃',task:'📌',note:'✎'};
const colors=['#ffb481','#95daca','#b8adff','#ff96ad','#90cbff','#f1d286'];
const titles={build:'Check in once on each scheduled day.',quit:'Check in on days you avoid the habit.',measure:'Track minutes, pages, glasses or any unit.',week:'Aim for a number of days each week.',task:'Plan a deadline, repeat it or add steps.',note:'Reserve time or capture an idea.'};
function choose(){
  modal('Add to your day',Object.entries(kinds).map(([kind,name])=>btn('new:'+kind,`<span class="badge">${symbols[kind]}</span><span class="grow">${name}<small>${titles[kind]}</small></span>${svg('right')}`,'card left')).join(''));
}
function newItem(kind,start=day){
  return {id:uid(),kind,start,name:'',group:'',icon:symbols[kind],color:colors[Object.keys(kinds).indexOf(kind)],time:'',duration:30,details:'',repeat:habit({kind})?'daily':'once',days:[1,2,3,4,5],end:'',alarms:[],loud:[],alarm:false,steps:[],logs:{},step:1,unit:'',goal:kind==='week'?3:kind==='measure'?8:1};
}
function editor(x,copy=false){
  const exists=byId(x.id)&&!copy,m=x.kind==='measure',w=x.kind==='week',task=x.kind==='task';
  const repeats={daily:'Every day',custom:'Selected weekdays',weekly:'Every week',monthly:'Monthly'};
  modal(exists?'Edit '+(habit(x)?'habit':x.kind):kinds[x.kind],
  `<p class="muted">${titles[x.kind]}</p>
  ${field('name','Name',x.name,'text','maxlength="160" placeholder="Give it a name"')}
  <div class="row">${field('emoji','Any emoji / icon',x.icon,'text','maxlength="12"')+field('color','Colour',x.color,'color')}</div>
  <small>Use your phone’s emoji keyboard for more icons.</small><div class="scroll">${['🌿','🏃','💧','📚','🎧','🍎','🥗','🧘','🫶','💊','☀️','☕','🌙','🧠','🎨','🏋️','✍️','🎸','💻','💰','🚲','🌱','✨','❤️','🛌','🚭'].map(e=>btn('emoji:'+e,e,'round')).join('')}</div>
  ${field('group',habit(x)?'Category':'List',x.group,'text','list="groups" placeholder="Type or choose a group"')}
  <datalist id="groups">${unique(['Health','Study','Personal','Work',...active().map(t=>t.group)]).map(g=>`<option value="${esc(g)}"></option>`).join('')}</datalist>
  ${m?`<div class="grid">${field('goal','Daily target',x.goal,'number','step="any"')+field('unit','Unit',x.unit,'text','placeholder="e.g. pages"')+field('step','Quick add',x.step,'number','step="any"')}</div>`:w?field('goal','Goal in days per week',x.goal,'number','min="1" max="7"'):''}
  ${select('repeat','Repeat',x.repeat,w?{daily:'Track every day'}:habit(x)?repeats:{once:'Once',...repeats})}
  <div id="days" class="wrap">${range(weekStart(today(),p.first),7).map(d=>toggle('wd'+weekday(d),dow(d),x.days.includes(weekday(d)))).join('')}</div>
  <div class="grid">${field('start','Start date',x.start,'date')+field('end','End (optional)',x.end,'date')}</div>
  <div class="grid">${field('time','Plan time',x.time,'time')+field('duration','Minutes',x.duration,'number')}</div>
  ${task?area('steps','Subtasks · one per line',x.steps.join('\n')):''}
  ${area('details','Details',x.details)}
  <div class="card stack"><h3>Local reminders</h3>
  ${field('alarms','Times (24h, comma separated)',x.alarms.join(', '),'text','placeholder="08:00, 19:30"')}
  <div class="row">${field('extra','Pick a time','','time')+btn('extra','Add time')}</div>
  ${field('loud','Additional alarm-sound times',(x.loud||[]).join(', '),'text','placeholder="06:15"')}
  ${toggle('alarm','Use alarm sound for all alerts',x.alarm)}
  <small>Reminders follow the schedule. Completed days are quiet.</small></div>
  ${exists?'<small>Schedule and target changes also affect past statistics.</small>':''}
  ${btn('submit',t('save'),'hot wide')}
  ${exists?`<div class="wrap">${btn('duplicate:'+x.id,'Duplicate')+btn('archive:'+x.id,x.archived?'Restore':'Archive')+btn('delete:'+x.id,'Delete','danger')}</div>`:''}`);
  const adjust=()=>{$('#days').hidden=val('repeat')!=='custom';$('#end').parentElement.hidden=val('repeat')==='once'};
  $('#repeat').onchange=adjust;adjust();
  $('[data-a=submit]').onclick=()=>{
    try{
      const y={...x,name:val('name'),icon:val('emoji')||symbols[x.kind],color:val('color'),group:val('group'),start:val('start'),end:val('repeat')==='once'?'':val('end'),time:val('time'),duration:+val('duration'),repeat:val('repeat'),details:val('details'),alarms:times('alarms'),loud:times('loud'),alarm:$('#alarm').checked,days:[0,1,2,3,4,5,6].filter(d=>$('#wd'+d).checked)};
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
        closeSheet();group='';search='';taskMode=y.kind==='note'?'All':'Open';
        if(!exists){day=y.start;if(tab!=='plan')tab=habit(y)?'habits':'tasks';mode='All'}
        render();toast(exists?'Changes saved':'Added to '+fmt(y.start));
        if(y.alarms.length||y.loud.length||task&&y.time&&p.timed)bridge?.notifications();
      }
    }catch(e){toast(e.message)}
  };
}
function times(id){
  const a=unique(val(id).split(/[,\s]+/));
  if(!a.every(validTime))throw Error('Use 24-hour times like 08:30, 21:00');
  return a.sort();
}
function amount(x,k){
  if(k>today()||!due(x,k))return toast('Choose a scheduled day up to today');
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
  <h3>${fmt(k)} · ${!due(x,k)?'Unscheduled':l.skip?'Rest day':done(x,k)?'Completed':'Open'}</h3>
  ${due(x,k)&&k<=today()?`<div class="row">${btn(x.kind==='measure'?'amount:'+x.id+':'+k:'detailTick:'+x.id+':'+k,x.kind==='measure'?value(x,k)+' '+esc(x.unit)+' · Edit':done(x,k)?'Undo':'Complete','hot grow')+btn('skip:'+x.id+':'+k,l.skip?'Resume':'Rest day')}</div>`:''}
  ${area('journal','Journal entry',l.n)}${btn('journal:'+x.id+':'+k,'Save entry')}
  <h3>Activity</h3>${Object.keys(x.logs).sort().reverse().filter(d=>log(x,d).n||done(x,d)||log(x,d).skip||value(x,d)).map(d=>btn('detail:'+x.id+':'+d,`<span>${fmt(d,{day:'numeric',month:'short',year:'numeric'})} · ${log(x,d).skip?'Rest':x.kind==='measure'?value(x,d)+' '+esc(x.unit):done(x,d)?'Done':'Note'}<small>${esc(log(x,d).n)}</small></span>`,'left')).join('')}
  <small>Started ${esc(x.start)}</small></div>`);
}
function bars(values,labels,max=100){
  return `<div class="bars">${values.map((v,i)=>`<div title="${v}"><i style="height:${Math.max(1,85*v/(max||1))}%"></i><small>${esc(labels[i]??'')}</small></div>`).join('')}</div>`;
}
function insights(){
  const a=habits();if(!a.length)return empty('Add a habit to see your progress.','new:build','New habit');
  const x=a.find(x=>x.id===focus)||a[0],s=stats(x,today(),p.first),w=x.kind==='week';
  const ks=range(add(today(),1-period),period),eligible=d=>due(x,d)&&!log(x,d).skip;
  const rates=ks.map(k=>{
    const arr=range(add(k,-6),7).filter(eligible);return pct(arr.filter(d=>done(x,d)).length,arr.length);
  });
  const wd=range(weekStart(today(),p.first),7),scores=wd.map(k=>pct(...s.days[weekday(k)]));
  const months=Object.keys(s.history).slice(-12),counts=months.map(k=>s.history[k]);
  const completed=ks.filter(d=>eligible(d)&&done(x,d)).length,scheduled=ks.filter(eligible).length;
  const previous=ks.map(d=>add(d,-period)).filter(eligible),diff=pct(completed,scheduled)-pct(previous.filter(d=>done(x,d)).length,previous.length);
  return `<h1>${t('insights')}</h1>${select('focus','Habit',x.id,Object.fromEntries(a.map(y=>[y.id,y.icon+' '+y.name])))}
  <div class="grid trio">${[s.current,s.best,s.hits].map((v,i)=>`<div class="card"><div class="metric">${v}</div><small>${['Current','Best','Check-ins'][i]}</small></div>`).join('')}</div>
  <div class="card stack" style="--c:${x.color}"><h3>${w?'Streaks in weeks':'Streaks in scheduled days'}</h3>
  ${heat(x,today())}<small>18 weeks · ${s.hits} of ${s.total} scheduled days checked in${x.kind==='measure'?' · '+num(s.amount)+' '+esc(x.unit):''}</small>
  ${btn('detail:'+x.id+':'+today(),'Open calendar and journal')}</div>
  <div class="card stack"><h3>Completion trend</h3>${tabs('period',['7d','30d','90d'],period+'d')}
  <div class="pulse">${completed} of ${scheduled} scheduled days in the last ${period} days${previous.length&&scheduled?' · '+(diff>0?'+':'')+diff+' percentage points vs. prior period':''}</div>
  <small>Rolling seven-day rate · ${rates.at(-1)}% now</small>
  <svg viewBox="0 0 300 100" style="width:100%;height:100px" preserveAspectRatio="none"><path d="M0 5H300M0 50H300M0 95H300" stroke="var(--line)"/><polyline points="${rates.map((v,i)=>i*300/(period-1)+','+(95-v*.9)).join(' ')}" fill="none" stroke="${x.color}" stroke-width="3"/></svg>
  <div class="between"><small>${fmt(ks[0])}</small><small>${fmt(today())}</small></div></div>
  <div class="card stack"><h3>By weekday</h3>${bars(scores,wd.map(d=>dow(d).slice(0,2)))}<small>${s.hits?'Highest rate · '+dow(wd[scores.indexOf(Math.max(...scores))])+' at '+Math.max(...scores)+'%':'No completions yet'}</small></div>
  <div class="card stack"><h3>Monthly check-ins</h3>${bars(counts,months.map(k=>k.slice(-2)),Math.max(1,...counts))}<small>${months.map(k=>k+' · '+s.history[k]).join('   /   ')}</small></div>
  <div class="card stack"><h3>Streak history</h3>${s.runs.slice().reverse().map(r=>`<div class="between"><small>${r.start} – ${r.last}</small><b>${r.run} ${w?'wk':'d'}</b></div>`).join('')||'<small>Your first check-in starts a streak.</small>'}</div>`;
}

function settings(){
  const locked=bridge?.locked();
  modal(t('settings'),`<h3>Appearance</h3><div class="grid">
  ${select('theme','Theme',p.theme,{midnight:'Midnight',paper:'Paper',forest:'Forest',system:'Device'})}
  ${select('font','Typeface',p.font,{sans:'Sans',serif:'Serif',mono:'Monospace',round:'Rounded'})}
  ${select('lang','Navigation & dates',p.lang,{en:'English',hi:'हिन्दी',de:'Deutsch',es:'Español'})}
  ${select('first','Week begins',p.first,{0:'Sunday',1:'Monday',6:'Saturday'})}
  ${select('home','Open on',p.home,{habits:'Habits',plan:'Plan',tasks:'Tasks',insights:'Insights'})}
  ${field('accent','Accent',p.accent,'color')}</div>
  <div class="scroll">${['#ffb481','#ffc1b2','#ffc265','#f6d777','#d5eb90','#b0efa3','#82debf','#83dbea','#94c4ff','#b8adff','#d7abf8','#efaddc','#ff96ad','#f4ebe2'].map(s=>btn('accent:'+s,`<span style="display:block;border-radius:50%;background:${s};width:26px;height:26px"></span>`,'round','Accent '+s)).join('')}</div>
  <h3>Finish a habit</h3>${toggle('confetti','Celebration',p.confetti)+toggle('vibrate','Haptics',p.vibrate)}
  ${select('sound','Check-in sound',p.sound,{none:'Silent',soft:'Soft',bright:'Bright',custom:'My audio file'})}
  ${btn('sound','Choose audio file')}
  <h3>Reminders</h3><small>Enter local times like 08:00, 19:30. Leave blank to turn off.</small>
  ${['checkins','morning','evening','review'].map((k,i)=>field(k,['Daily check-ins','Plan today','Plan tomorrow','Weekly review on the final day'][i],p[k].join(', '))).join('')}
  ${toggle('timed','Remind me about timed tasks',p.timed)}
  ${field('lead','Minutes before task',p.lead,'number')}
  ${btn('prefs',t('save')+' settings','hot')}
  <h3>Device</h3>${bridge?`<small>${esc(bridge.status())}</small>`:''}<small>Save your preferences before opening device settings. Battery restrictions may delay alerts.</small>
  ${btn('notify','Notification channels & sounds')+btn('exact','Alarm timing permissions')+btn('widgets','Home screen widgets')}
  <h3>Privacy and data</h3>
  ${btn('lock',locked?'Disable device lock':'Require device unlock')}
  <small>Uses the phone’s PIN, password or biometrics. While locked, widgets and reminders hide activity details.</small>
  ${btn('manage','Manage and reorder habits')}
  ${btn('archiveList','Archived items · '+db.items.filter(x=>x.archived).length)}
  ${btn('export','Export backup (.json)')+btn('restore','Restore backup')+btn('csv','Export activity (.csv)')}
  <small>Exports are unencrypted. Keep them private. Uninstalling clears local data. Custom audio and lock settings stay on this phone.</small>
  <h3>About Dawnstitch</h3><small>Android preview 0.1.0 · GPL-3.0-only<br>No Internet permission, analytics collection, ads or account. Data stays here unless you share or export it.</small>
  ${btn('intro','Quick tour')+btn('repo','Source, releases & feedback')}`);
}
function intro(){
  modal('Welcome to Dawnstitch',horizon(0,0)+`<h2>Make room for one small habit.</h2>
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
function calendar(raw){
  const items=[];
  for(const block of raw.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)){
    const lines=block.split('END:VEVENT')[0].split(/\r?\n/);
    const prop=n=>lines.find(l=>l.startsWith(n+':')||l.startsWith(n+';'))?.replace(/^[^:]*:/,'')||'';
    const parse=s=>{
      const parts=s.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/);
      if(!parts)return null;
      const [,y,m,d,h,i,sec,z]=parts;
      return new Date(y+'-'+m+'-'+d+'T'+(h||'12')+':'+(i||'00')+':00'+(z||''));
    };
    const d=parse(prop('DTSTART')),end=parse(prop('DTEND')),name=prop('SUMMARY').replace(/\\([,;])/g,'$1');
    if(!d||!validDate(dayKey(d))||!name)continue;
    const x=newItem('task',dayKey(d));x.name=name;x.group='Calendar';
    if(prop('DTSTART').includes('T'))x.time=hm(d.getHours()*60+d.getMinutes());
    if(end>d&&x.time)x.duration=Math.min(1440,Math.round((end-d)/60000));
    if(![...db.items,...items].some(y=>x.name===y.name&&x.time===y.time&&due(y,x.start)))items.push(x);
  }
  return items;
}
function received(type,raw){
  try{
    const restore=type==='restore',data=restore?validate(JSON.parse(raw)):calendar(raw);
    if(!restore&&!data.length)return toast('No new events found');
    modal(restore?'Replace local data?':'Import events?',`<p>${restore?'This replaces your current data with '+data.items.length+' items. Export a backup first if needed.':'Add '+data.length+' events as tasks. Only the first occurrence is imported. UTC is converted to local time. Other times are read as local.'}</p>${btn('accept',restore?'Replace data':'Import','hot')+btn('close','Cancel')}`);
    $('[data-a=accept]').onclick=()=>{
      if(restore){db=data;p=db.settings;tab=p.home}else db.items.push(...data);
      if(save()){closeSheet();render();toast('Import complete');bridge?.notifications()}
    };
  }catch(e){toast('Could not read this file. Nothing changed.')}
}
function openFile(a){
  if(bridge)return bridge.pick(a);
  const i=document.createElement('input');i.type='file';i.onchange=async()=>received(a,await i.files[0].text());i.click();
}
function mutate(x,k,v,e,detailOpen=false){
  if(habit(x)&&(k>today()||!due(x,k)))return toast('Choose a scheduled day up to today');
  const before=done(x,k);change(x,k,v);
  if(!save())return;
  if(detailOpen)detail(x,k);else closeSheet();
  render();if(!before&&done(x,k))celebrate(e);
}
function act(a,b,k,j,e){
  const x=byId(b);
  switch(a){
    case 'close':return closeSheet();
    case 'tab':tab=b;group='';window.scrollTo(0,0);break;
    case 'prev':day=add(day,-7);break;
    case 'next':day=add(day,7);break;
    case 'today':return modal('Go to date',field('jump','Choose day',day,'date')+btn('go','Show day','hot')+btn('day:'+today(),t('today')));
    case 'go':if(!validDate(val('jump')))return toast('Choose a valid date');day=val('jump');closeSheet();break;
    case 'day':day=b;closeSheet();break;
    case 'mode':mode=b;break;
    case 'tasks':taskMode=b;break;
    case 'group':group=['',...unique(active().filter(y=>tab==='tasks'?!habit(y):habit(y)&&due(y,day)).map(y=>y.group))][+b];break;
    case 'add':return choose();
    case 'new':return editor(newItem(b));
    case 'slot':return modal('Plan from '+b.replace('-',':'),['task','note','build','measure'].map(kind=>btn('block:'+b+':'+k+':'+kind,kinds[kind])).join('')+active().filter(x=>!x.time&&due(x,day)).map(y=>btn('block:'+b+':'+k+':'+y.id,'Schedule '+esc(y.name))).join(''));
    case 'block':return editor({...(byId(j)||newItem(j)),time:b.replace('-',':'),duration:Math.min(60,+k)});
    case 'edit':return editor(x);
    case 'accent':$('#accent').value=b;return;
    case 'emoji':$('#emoji').value=b;return;
    case 'extra':if(val('extra'))$('#alarms').value=[val('alarms'),val('extra')].filter(Boolean).join(', ');return;
    case 'duplicate':return editor({...x,name:x.name+' copy',start:day,end:'',id:uid(),logs:{},archived:false},true);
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
      const before=done(x,k);checkStep(x,k,x.steps[+j]);if(save()&&!before&&done(x,k))celebrate(e);break;
    }
    case 'amount':return amount(x,k);
    case 'amountSave':if(!val('amount')||!Number.isFinite(+val('amount'))||+val('amount')<0)return toast('Enter a non-negative amount');return mutate(x,k,+val('amount'),e);
    case 'detail':return detail(x,k);
    case 'month':{const d=date(month);d.setMonth(d.getMonth()+Number(k));return detail(x,dayKey(d))}
    case 'journal':(x.logs[k] ||= {}).n=val('journal');if(save()){detail(x,k);toast('Entry saved')}break;
    case 'skip':{
      const was=log(x,k).skip;change(x,k,0);x.logs[k].skip=!was;if(save())detail(x,k);break;
    }
    case 'analyze':focus=b;tab='insights';closeSheet();scrollTo(0,0);break;
    case 'period':period=parseInt(b);break;
    case 'settings':return settings();
    case 'prefs':{
      try{
        const next={...p};
        for(const key of ['font','accent','theme','home','lang','sound'])next[key]=val(key);
        for(const key of ['confetti','timed','vibrate'])next[key]=$('#'+key).checked;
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
    case 'sound':case 'exact':case 'notify':case 'repo':case 'lock':return bridge?.device(a);
    case 'widgets':return modal('Home screen widgets','<p>Press and hold an empty spot on your home screen, choose Widgets and find Dawnstitch. Or request a widget below. Tap Next to cycle through items.</p>'+['Habits','Agenda','Progress','History'].map(n=>btn('pin:'+n,'Add '+n)).join(''));
    case 'pin':return bridge?.device(b);
    case 'intro':return intro();
    case 'begin':case 'later':p.seen=true;if(save()){closeSheet();if(a==='begin')choose()}return;
    default:return;
  }
  render();
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-a]');if(!el)return;
  const [a,b,k,j]=el.dataset.a.split(':');act(a,b,k,j,e);
});
document.addEventListener('change',e=>{if(e.target.id==='focus'){focus=e.target.value;render()}});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){search=e.target.value;const pos=e.target.selectionStart;render();$('#search').focus();$('#search').setSelectionRange(pos,pos)}
});
sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
function back(){if(sheet.open)closeSheet();else if(tab!==p.home){tab=p.home;group='';render()}else bridge?.leave()}
function resume(){
  if(lastDay!==today()){if(day===lastDay)day=today();lastDay=today()}
  if(bridge?.changed()){db=load();p=db.settings;closeSheet()}
  render();
}
render();if(!p.seen&&!db.items.length)intro();
setInterval(()=>{if(lastDay!==today())resume()},30000);
