'use strict';
let horizon='Day',order='Date',planList='',starsOnly=false;
const listNames=()=>unique([...(db.lists||[]),...active().filter(x=>!habit(x)).map(x=>x.group)]);
const refused=(x,k)=>!!log(x,k).skip;
function limits(k,span){
  const d=date(k),y=d.getFullYear(),m=d.getMonth();
  if(span==='Week'){const a=weekStart(k,p.first);return [a,add(a,6)]}
  if(span==='Day')return [k,k];
  const start=span==='Year'?0:span==='Quarter'?3*Math.floor(m/3):m;
  const n=span==='Year'?12:span==='Quarter'?3:1;
  return [dayKey(new Date(y,start,1,12)),dayKey(new Date(y,start+n,0,12))];
}
function pendingRows(){
  return active().filter(x=>x.kind==='task').flatMap(x=>(x.undated?[x.start]:taskDates(x)).filter(k=>!done(x,k)&&!refused(x,k)).map(k=>[x,k]));
}
function periodText(x,k){
  if(x.scope==='Week')return 'Week of '+fmt(limits(k,'Week')[0],{month:'short',day:'numeric',year:'numeric'});
  if(x.scope==='Month')return fmt(k,{month:'long',year:'numeric'});
  if(x.scope==='Quarter')return 'Q'+(1+Math.floor(date(k).getMonth()/3))+' · '+k.slice(0,4);
  if(x.scope==='Year')return k.slice(0,4)+' plan';
  return x.undated?'No date':(k===today()?'Today':fmt(k,{month:'short',day:'numeric',year:'numeric'}))+(x.time?' · '+x.time:'');
}
// One horizontal rail for saved lists and calendar-relative plans. Names stay
// separate from periods, so a folder named "Week" can never select the Week plan.
const periodNames=['Day','Week','Month','Quarter','Year'];
const inPlan=(x,k,span,anchor)=>{
  if(span==='Day')return !x.scope&&(x.undated?!x.group:k===anchor);
  if(x.scope!==span)return false;
  const [start,end]=limits(anchor,span);
  return x.start>=start&&x.start<=end;
};
function taskSections(){
  return [
    {action:'starred',label:'Starred',glyph:'star'},
    ...periodNames.map(label=>({action:'span:'+label,label})),
    ...listNames().map((label,i)=>({action:'chooseList:'+i,label,glyph:'folder'})),
    {action:'view:Pending',label:'All open'}
  ];
}
function currentAction(){
  if(taskView!=='Planner')return 'view:'+taskView;
  if(starsOnly)return 'starred';
  if(planList)return 'chooseList:'+listNames().indexOf(planList);
  return 'span:'+horizon;
}
function taskCounts(){
  const counts=new Map(),names=listNames(),anchor=today();
  const inc=key=>counts.set(key,(counts.get(key)||0)+1);
  for(const [x,k] of pendingRows()){
    inc('view:Pending');
    if(x.star)inc('starred');
    if(x.group)inc('chooseList:'+names.indexOf(x.group));
    if(k<anchor&&!x.undated)inc('late');
    const span=x.scope||'Day';
    if(span!=='Day'&&inPlan(x,k,span,day))inc('span:'+span);
  }
  // A future day can contain a repeat beyond the next open occurrence.
  for(const x of active()){
    if(x.kind!=='task'||x.scope||(!x.undated&&!due(x,day)))continue;
    const k=x.undated?x.start:day;
    if(inPlan(x,k,'Day',day)&&!done(x,k)&&!refused(x,k))inc('span:Day');
  }
  return counts;
}
function rail(counts){
  const current=currentAction();
  return '<div class="listRail" role="tablist" aria-label="Plans and lists">'+taskSections().map(({action,label,glyph})=>{
    const n=counts.get(action)||0,on=action===current;
    return `<button role="tab" aria-selected="${on}" tabindex="${on?0:-1}" aria-label="${esc((glyph==='folder'?'List, ':'')+label+(n?', '+n+' open':''))}" data-a="${action}">${glyph?svg(glyph):''}${glyph==='star'?'':'<span>'+esc(label)+'</span>'}${n?'<b>'+n+'</b>':''}</button>`;
  }).join('')+btn('newList',svg('plus')+'New list','addList')+'</div>';
}
function revealTab(){
  const rail=$('.listRail'),active=rail?.querySelector('[aria-selected=true]');
  if(!active)return;
  rail.scrollLeft=active.offsetLeft+(active.offsetWidth-rail.clientWidth)/2;
}
function openSection(span='Day',list='',stars=false){
  closeSheet();
  tab='tasks';taskView='Planner';planList=list;horizon=span;starsOnly=stars;
  group='';search='';searchOpen=false;
  window.scrollTo(0,0);
  render();
}
function navigateTab(step,focus=false){
  const sections=taskSections(),i=sections.findIndex(x=>x.action===currentAction());
  const next=sections[i+step];if(i<0||!next)return;
  act(...next.action.split(':'));
  if(focus)document.querySelector('.listRail [aria-selected=true]')?.focus({preventScroll:true});
  const pane=$('.taskPane');
  if(pane&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    pane.animate([{opacity:.4,transform:'translateX('+step*28+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:175,easing:'ease-out'});
}
document.addEventListener('keydown',e=>{
  if(!e.target.closest('.listRail [role=tab]')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();navigateTab(e.key==='ArrowLeft'?-1:1,true);
});
// Tabs scroll independently. Only a deliberate horizontal gesture on the page
// changes lists. Vertical scrolling, text fields and open sheets keep native touch.
let swipe;
document.addEventListener('pointerdown',e=>{
  if(swipe)settleSwipe();
  if(sheet.open||!e.isPrimary||e.button!==0||!e.target.closest('.taskPane')||e.target.closest('input,textarea,select'))return;
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY,pane:e.target.closest('.taskPane'),
    motion:!matchMedia('(prefers-reduced-motion: reduce)').matches};
});
document.addEventListener('pointermove',e=>{
  if(!swipe||swipe.id!==e.pointerId||!swipe.motion)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  if(Math.abs(dx)<10||Math.abs(dx)<1.6*Math.abs(dy))return;
  swipe.pane.style.transform='translateX('+Math.tanh(dx/180)*38+'px)';
});
function settleSwipe(){
  const s=swipe;swipe=null;
  if(!s?.pane.style.transform)return;
  const transform=s.pane.style.transform;
  s.pane.style.transform='';
  if(s.motion)s.pane.animate([{transform},{transform:'translateX(0)'}],{duration:140,easing:'ease-out'});
}
document.addEventListener('pointercancel',settleSwipe);
document.addEventListener('pointerup',e=>{
  const s=swipe;settleSwipe();
  if(!s||s.id!==e.pointerId||sheet.open||tab!=='tasks')return;
  const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(Math.abs(dx)<Math.max(45,Math.min(innerWidth*.16,88))||Math.abs(dx)<1.6*Math.abs(dy))return;
  const cancel=event=>{event.preventDefault();event.stopImmediatePropagation()};
  document.addEventListener('click',cancel,{capture:true,once:true});
  const release=()=>document.removeEventListener('click',cancel,true);
  document.addEventListener('pointerdown',release,{once:true});setTimeout(release,350);
  navigateTab(dx<0?1:-1);
});
function sectionTitle(){
  if(taskView==='Pending')return 'All open';
  if(starsOnly)return 'Starred';
  if(planList)return planList;
  if(horizon==='Lists')return 'All lists';
  const [a,b]=limits(day,horizon);
  if(today()>=a&&today()<=b)return horizon==='Day'?'Today':'This '+horizon.toLowerCase();
  return horizon==='Day'?dow(day):horizon+' plan';
}
function periodNav(){
  if(taskView!=='Planner'||horizon==='Lists')return '';
  const [a,b]=limits(day,horizon);
  const label=horizon==='Year'?a.slice(0,4):horizon==='Quarter'?'Q'+(1+Math.floor(date(a).getMonth()/3))+' · '+a.slice(0,4):
    horizon==='Month'?fmt(a,{month:'long',year:'numeric'}):horizon==='Day'?fmt(a,{weekday:'short',month:'short',day:'numeric',year:'numeric'}):(a.slice(0,4)===b.slice(0,4)?fmt(a):fmt(a,{month:'short',day:'numeric',year:'numeric'}))+' – '+fmt(b,{month:'short',day:'numeric',year:'numeric'});
  return '<div class="row periodnav">'+btn('periodBack',svg('left'),'bare','Previous '+horizon)+btn('today',label,'bare')+btn('periodNext',svg('right'),'bare','Next '+horizon)+'</div>';
}
function boardIllustration(finished){
  // Two original stationery drawings for an empty list and a finished list.
  return `<svg class="stationery" viewBox="0 0 220 130" fill="none" aria-hidden="true">
    <path d="M17 104H204" stroke="currentColor" opacity=".3" stroke-linecap="round"/>
    <path d="M54 104Q35 87 38 63Q62 68 62 104M60 104Q56 70 75 52L76 104" fill="#629e98"/>
    <path d="M41 45l4-10 4 10 10 4-10 4-4 10-4-10-10-4z" fill="#ffcb78"/>
    <g transform="rotate(-9 104 61)"><rect x="70" y="20" width="70" height="85" rx="10" fill="#7698cf"/>
    <rect x="76" y="15" width="70" height="85" rx="10" fill="#d6ebfc"/>
    <path d="M93 38h34M93 52h22M93 66h32M93 80h16" stroke="#6283a6" stroke-width="5" stroke-linecap="round"/></g>
    ${finished?'<circle cx="151" cy="72" r="33" fill="#7bdfad"/><path d="m134 73 11 11 23-25" stroke="#123f36" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>':
    '<g transform="rotate(34 144 70)"><rect x="136" y="15" width="20" height="78" rx="6" fill="#ffbf72"/><path d="M136 27h20v7h-20z" fill="#e98861"/><path d="M136 91h20l-10 18Z" fill="#fff1c9"/><path d="M142 102h8l-4 7Z" fill="#455775"/></g>'}
    <path d="M180 20v16M172 28h16M56 17v8M52 21h8" stroke="#82cdb7" stroke-width="3" stroke-linecap="round"/>
    <circle cx="191" cy="62" r="4" fill="#ffa783"/></svg>`;
}
function planner(counts){
  const pending=taskView==='Pending',all=horizon==='Lists',daily=horizon==='Day';
  const matches=x=>!search||[x.name,x.details,x.group,...x.steps].join(' ').toLowerCase().includes(search.toLowerCase());
  const buckets=new Map();
  function put(label,x,k){
    if(!buckets.has(label))buckets.set(label,[]);
    buckets.get(label).push([x,k]);
  }
  if(pending){
    for(const [x,k] of pendingRows())if(matches(x))put(x.scope?'Plans':x.undated?'No date':k<today()?'Overdue':k===today()?'Today':'Upcoming',x,k);
  }else for(const x of active()){
    if(x.kind!=='task'||planList&&planList!==x.group||starsOnly&&!x.star||!matches(x))continue;
    const keys=x.undated?[x.start]:all?taskDates(x):due(x,day)?[day]:[];
    for(const k of keys){
      if(!all&&!inPlan(x,k,horizon,day))continue;
      put(refused(x,k)?'Won’t do':done(x,k)?'Completed':!x.undated&&k<today()?'Overdue':'Open',x,k);
    }
  }
  function taskLine(x,k){
    const manual=order==='Manual'&&!pending;
    const sub=[periodText(x,k),!planList&&x.group!==x.name?x.group:''].filter(Boolean).join(' · ');
    const copy=`<strong class="${done(x,k)?'strike':''}">${esc(x.name)}</strong>
      ${x.details?'<small class="excerpt">'+esc(excerpt(x))+'</small>':''}
      <small class="stamp">${svg(x.scope?'tasks':x.undated?'inbox':x.time?'clock':'plan')}<span>${esc(sub)}</span>${x.repeat!=='once'?svg('repeat'):''}</small>`;
    return `<div class="row taskline" style="${tone(x.color)}">${tick(x,k,'circle')}
      ${btn('openTask:'+x.id+':'+k,copy,'bare grow left taskcopy')}
      ${manual?btn('shift:'+x.id+':up',svg('up'),'bare tool','Move up')+btn('shift:'+x.id+':down',svg('down'),'bare tool','Move down'):btn('starTask:'+x.id,svg('star'),'bare fav '+(x.star?'on':''),x.star?'Unstar '+x.name:'Star '+x.name)}</div>`;
  }
  function section(label){
    const rows=buckets.get(label);if(!rows)return '';
    if(order!=='Manual'||pending)rows.sort(([x,k],[y,l])=>order==='Name'?x.name.localeCompare(y.name):order==='Starred'&&!!x.star!==!!y.star?Number(!!y.star)-Number(!!x.star):(k+x.time).localeCompare(l+y.time));
    const content=rows.map(([x,k])=>taskLine(x,k)).join('');
    if(label==='Open')return content;
    if(['Completed','Won’t do'].includes(label))return `<details class="bucket"><summary>${label} (${rows.length})</summary>${content}</details>`;
    return `<section class="taskGroup ${label==='Overdue'?'late':''}"><h3>${label} · ${rows.length}</h3>${content}</section>`;
  }
  const open=['Overdue','Today','No date','Plans','Open','Upcoming'].map(section).join('');
  const finished=!open&&!!buckets.size;
  const ref=!daily&&!all&&!pending;
  const headline=search?'No matches':finished||pending?'All tasks completed':starsOnly?'No starred tasks':ref?'Nothing planned yet':'No tasks yet';
  const hint=search?'Try another search.':finished||pending?'Everything here is done.':starsOnly?'Tap a star on a task to keep it here.':ref?'Keep ideas here until you’re ready to schedule them.':'';
  const emptyState=`<div class="listEmpty">${boardIllustration(finished||pending)}<h3>${headline}</h3>
    ${hint?'<p>'+hint+'</p>':''}${search?btn('find','Clear search','soft'):!finished&&!pending?btn('quickTask',svg('plus')+(ref?'Add to plan':'Add task'),'soft'):''}</div>`;
  const overdue=!pending&&daily&&!search&&counts.get('late')&&day===today()?
    btn('view:Pending',svg('clock')+counts.get('late')+' overdue'+svg('right'),'bare warning wide'):'';
  const head=`<div class="row boardTitle"><h2 class="grow">${esc(sectionTitle())}</h2>${btn('sort',svg('sort'),'tool','Sort tasks')+btn('options',svg('more'),'tool','List options')}</div>`;
  return `<div class="board">${head}${periodNav()}${overdue}${open||emptyState}</div>${section('Completed')}${section('Won’t do')}`;
}
function chooseList(timeline=false){
  if(timeline){
    const names=unique(categoryItems().map(x=>x.group));
    const item=(action,name)=>btn(action,svg('inbox')+'<span class="grow">'+esc(name||'All lists')+'</span>'+(group===name?svg('check'):''),'left choice '+(group===name?'active':''));
    return modal('Task lists',item('clearGroup','')+names.map((name,i)=>item('group:'+i,name)).join(''));
  }
  const names=listNames();
  const choice=(key,label,glyph)=>btn(key,svg(glyph)+'<span class="grow">'+esc(label)+'</span>'+(key===currentAction()?svg('check'):''),'left choice '+(key===currentAction()?'active':''));
  modal('Tasks','<div class="stack choices">'+choice('view:Pending','All open','tasks')+choice('starred','Starred','star')+choice('view:Timeline','Timeline','clock')+choice('view:All Tasks','Task history','complete')+
    '<h3>Plans</h3>'+periodNames.map(label=>choice('span:'+label,label,'plan')).join('')+
    '<h3>My lists</h3>'+btn('newList',svg('plus')+'New list','soft left')+names.map((name,i)=>choice('chooseList:'+i,name,'folder')).join('')+'</div>');
}
function editList(rename){
  modal(rename?'Rename list':'New list',field('listName','List name',rename?planList:'','text','placeholder="Name your list" maxlength="120"')+
    btn(rename?'commitRename':'makeList',rename?'Save':'Create','hot'));
  $('#listName').focus();
}
function changeList(name,remove=false){
  const old=planList;
  if(!old||!listNames().includes(old))return;
  db.lists=unique(listNames().map(n=>n===old?name:n));
  for(const item of db.items)if(!habit(item)&&item.group===old)item.group=name;
  if(!save())return;
  bridge?.renameWidgetList?.(old,remove?'':name);
  openSection(name?'Lists':'Day',name);
  toast(remove?'List deleted · tasks kept':'List renamed');
}
function confirmListDelete(){
  const count=db.items.filter(x=>!habit(x)&&x.group===planList).length;
  const targets=listNames().filter(n=>n!==planList);
  modal('Delete list?',`<p>Delete “${esc(planList)}”?</p>`+
    (count?'<p>All '+count+' '+(count===1?'item stays':'items stay')+' in the app with dates, reminders and history intact.</p>'+
      select('moveList','Move items to','none',Object.fromEntries([['none','No list'],...targets.map((n,i)=>['target'+i,n])])):'')+
    '<div class="row">'+btn('close','Cancel','grow')+btn('confirmListDelete','Delete list','grow deleteList')+'</div>');
}

function quickTask(){
  const scope=taskView==='Planner'&&!['Day','Lists'].includes(horizon)?horizon:'';
  const names=listNames(),selected=taskView==='Planner'?planList:'';
  modal('New task',field('quickName','Title','','text','maxlength="160" placeholder="What needs doing?"')+
   select('quickList','List',String(names.indexOf(selected)),Object.fromEntries([['-1','No list'],...names.map((n,i)=>[String(i),n]),['new','+ New list']]))+
   field('newGroup','New list name')+
   '<div class="grid">'+select('scope','Plan',scope,{'':'Day to day',Week:'Week plan',Month:'Month plan',Quarter:'Quarter plan',Year:'Year plan'})+
   field('quickDate','Date',selected?'':day,'date')+'</div>'+
   '<div id="whenTask" class="row timePicker">'+field('quickTime','Time · optional','','time')+
   btn('noDate','No date','bare link')+'</div>'+
   '<details><summary>Details and priority</summary>'+area('quickDetails','Details','')+toggle('quickStar','Starred',taskView==='Planner'&&starsOnly)+'</details>'+
   '<div class="row sheetActions">'+btn('moreTask','More options','bare grow')+btn('quickSave','Save','hot grow')+'</div>');
  const adjust=()=>{
    const ref=!!val('scope');
    $('#whenTask').hidden=ref||!val('quickDate');
    if(ref||!val('quickDate'))$('#quickTime').value='';
    $('#quickDate').parentElement.firstChild.textContent=ref?'Date in this '+val('scope').toLowerCase():val('quickDate')?'Date':'Date · optional';
    if(ref&&!val('quickDate'))$('#quickDate').value=day;
    $('#newGroup').parentElement.hidden=val('quickList')!=='new';
  };
  $('#quickDate').onchange=$('#quickList').onchange=$('#scope').onchange=adjust;adjust();$('#quickName').focus();
}
function readWidget(id){
  let config;
  try{config=JSON.parse(bridge?.dashboard(id)||'{}')}catch{return {section:'Missing'}}
  if(!config||typeof config!=='object')return {section:'Missing'};
  if(!config.section)config.section=config.list?'Named':'All';
  return config;
}
function listConfig(id){
  const config=readWidget(id);
  const option=(section,label,glyph,list='')=>{
    const selected=config.section===section&&(section!=='Named'||config.list===list);
    return `<label class="filterChoice">${svg(glyph)}<span class="grow">${esc(label)}</span><input type="radio" name="widgetTarget" value="${section}" data-list="${esc(list)}" ${selected?'checked':''}></label>`;
  };
  const names=listNames();
  const missing=config.section==='Missing'||config.section==='Named'&&!names.includes(config.list);
  modal('Widget list',`<div id="filterList" data-widget="${id}" class="stack choices" role="radiogroup" aria-label="Widget list">
    ${missing?'<p class="muted">That list is unavailable. Choose another list for this widget.</p>':''}
    ${option('All','All lists','tasks')+option('Starred','Starred','star')}
    <h3>Plans</h3>${periodNames.map(k=>option(k,k==='Day'?'Today':'This '+k.toLowerCase(),'plan')).join('')}
    ${names.length?'<h3>My lists</h3>':''}${names.map(name=>option('Named',name,'folder',name)).join('')}
    </div><div class="stack sheetActions">${toggle('includeDone','Show completed tasks',config.completed)}${btn('saveWidgetList','Save','hot')}</div>`);
  const checked=$('#filterList input:checked');
  if(checked)checked.closest('label').scrollIntoView({block:'nearest'});
}
function saveWidgetList(){
  const choice=$('#filterList input:checked'),id=Number($('#filterList').dataset.widget);
  if(!choice)return toast('Choose a plan or list');
  const data={section:choice.value,list:choice.dataset.list,completed:$('#includeDone').checked};
  if(!bridge?.saveListWidget(id,JSON.stringify(data)))return toast('Could not save this widget');
  const stored=readWidget(id);
  if(stored.section!==data.section||stored.list!==data.list||!!stored.completed!==data.completed)return toast('Widget changed. Choose again.');
  closeSheet();toast('Widget updated');
}
function widgetTask(id){
  const config=readWidget(id);
  if(config.section==='Missing'||config.section==='Named'&&!listNames().includes(config.list))return listConfig(id);
  if(config.section==='Named')openSection('Lists',config.list);
  else if(config.section==='Starred')openSection('Lists','',true);
  else openSection(periodNames.includes(config.section)?config.section:'Day');
  quickTask();
}
function selectSavedTask(x){
  day=x.start;search='';searchOpen=false;
  const folder=planList&&planList===x.group;
  const keepStar=starsOnly&&x.star;
  // Stay on the list that launched the editor. A planning period remains a
  // separate view even when the task is also filed under a project.
  if(keepStar||folder||(!x.scope&&x.group&&x.undated)){
    planList=keepStar?'':x.group;starsOnly=!!keepStar;horizon='Lists';
  }else{
    planList='';starsOnly=false;horizon=x.scope||'Day';
  }
  taskView='Planner';
}

// Only create web links from text. Leave the original notes intact for edits and exports.
function linkedNotes(raw){
  const text=String(raw||'').replace(/\\([.*_])/g,'$1');
  const tokens=/\[([^\]\n]{1,180})\]\s*\((https?:\/\/[^\s<>]+?)\)(?=\s|[.,;!]|$)|\b(?:https?:\/\/|www\.)[^\s<>]+|\*\*([^*\n]+)\*\*/gi;
  let html='',at=0;
  for(const m of text.matchAll(tokens)){
    html+=esc(text.slice(at,m.index));at=m.index+m[0].length;
    if(m[3]){html+='<strong>'+esc(m[3])+'</strong>';continue}
    let target=m[2]||m[0].replace(/[.,;:!?]+$/,'');
    if(!m[2]){
      if(target.endsWith(')')&&!target.includes('('))target=target.slice(0,-1);
      at-=m[0].length-target.length;
    }
    try{
      const url=new URL(/^www\./i.test(target)?'https://'+target:target);
      if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error();
      const linkedin=/(^|\.)linkedin\.com$/.test(url.hostname);
      const label=linkedin&&url.pathname.startsWith('/in/')?'Open LinkedIn profile':m[1]?m[1]+' · '+url.hostname:target;
      html+='<a class="noteLink" href="'+esc(url.href)+'">'+esc(label)+' ↗</a>';
    }catch{html+=esc(text.slice(m.index,at))}
  }
  return html+esc(text.slice(at));
}
function taskInfo(x,k){
  if(!x)return;
  const skip=refused(x,k);
  modal(x.name,`<small>${esc(periodText(x,k))}${x.group&&x.group!==x.name?' · '+esc(x.group):''}</small><div class="notes">${linkedNotes(x.details)}</div>`+
   (x.steps||[]).map((s,i)=>btn('step:'+x.id+':'+k+':'+i,((log(x,k).checks||[]).includes(s)?'☑ ':'☐ ')+esc(s),'left')).join('')+
   (x.kind==='note'?'':btn('tick:'+x.id+':'+k,done(x,k)?'Undo completion':'Complete','hot')+btn((skip?'reopen:':'refuse:')+x.id+':'+k,skip?'Reopen':'Won’t do'))+
   `<div class="wrap">${btn('edit:'+x.id,svg('edit')+'Edit')+btn('moveDate:'+x.id+':'+k,x.scope?'Schedule':'Reschedule')+btn('duplicate:'+x.id,'Duplicate')+btn('delete:'+x.id,'Delete','danger')}</div>`+
   (x.repeat!=='once'?'<small>Completion and rescheduling apply to this occurrence. Edit and Delete affect the series.</small>':''));
}
function planningAction(a,b,k,x){
  switch(a){
    case 'pickList':return chooseList();
    case 'timelineList':return chooseList(true);
    case 'openTask':return taskInfo(x,k);
    case 'saveWidgetList':return saveWidgetList();
    case 'options':return modal(sectionTitle(),'<div class="stack choices">'+
      btn('newList',svg('plus')+'New list','left soft')+
      (planList?btn('renameList',svg('edit')+'Rename list','left')+btn('deleteList',svg('trash')+'Delete list','danger left'):'')+
      btn('view:Pending',svg('tasks')+'All open','left')+btn('view:Timeline',svg('clock')+'Timeline','left')+
      btn('view:All Tasks',svg('complete')+'Task history','left')+btn('ics',svg('plan')+'Import calendar or tasks','left')+
      btn('backup',svg('backup')+'Backup','left')+btn('settings',svg('settings')+t('settings'),'left')+'</div>');
    case 'starTask':x.star=!x.star;save();break;
    case 'span':return openSection(b);
    case 'periodBack':day=add(limits(day,horizon)[0],-1);break;
    case 'periodNext':day=add(limits(day,horizon)[1],1);break;
    case 'starred':return openSection('Lists','',true);
    case 'sort':return modal('Sort by',(taskView==='Pending'?['Date','Name','Starred']:['Date','Name','Starred','Manual']).map(key=>btn('order:'+key,key,key===order?'hot':'')).join(''));
    case 'order':order=b;closeSheet();break;
    case 'shift':{
      const i=db.items.indexOf(x),dir=k==='up'?-1:1;
      let j=i+dir;
      while(db.items[j]&&(habit(db.items[j])||db.items[j].archived||planList&&db.items[j].group!==planList))j+=dir;
      if(db.items[j]){[db.items[i],db.items[j]]=[db.items[j],db.items[i]];save()}break;
    }
    case 'chooseList':return openSection('Lists',listNames()[+b]);
    case 'newList':return editList(false);
    case 'renameList':return editList(true);
    case 'deleteList':return confirmListDelete();
    case 'confirmListDelete':{
      const move=$('#moveList')?.value;
      return changeList(move&&move!=='none'?listNames().filter(n=>n!==planList)[Number(move.slice(6))]:'',true);
    }
    case 'makeList':case 'commitRename':{
      const name=val('listName');
      if(!name)return toast('Enter a list name');
      if(listNames().some(n=>n.toLowerCase()===name.toLowerCase()&&(a==='makeList'||n!==planList)))return toast('That list already exists');
      if(a==='commitRename')return changeList(name);
      db.lists=[...listNames(),name];if(save())openSection('Lists',name);return;
    }
    case 'quickTask':return quickTask();
    case 'noDate':$('#quickDate').value='';$('#quickDate').onchange();return;
    case 'moreTask':case 'quickSave':{
      const scope=val('scope'),d=val('quickDate'),q={...newItem('task',d||today()),name:val('quickName'),details:val('quickDetails'),group:val('quickList')==='new'?val('newGroup'):listNames()[+val('quickList')]||'',scope,time:scope?'':val('quickTime'),star:$('#quickStar').checked,undated:!!scope||!d};
      if(val('quickList')==='new'&&!q.group)return toast('Enter a list name');
      if(val('quickList')==='new'&&listNames().some(n=>n.toLowerCase()===q.group.toLowerCase()))return toast('Choose the existing list');
      if(scope&&!d)return toast('Choose a day in the period');if(!d&&q.time)return toast('Choose a date for this time');
      if(a==='moreTask')return editor(q);
      if(!q.name)return toast('Enter a title');
      db.items.push(q);if(!save())return;
      if(q.time||scope==="Week")bridge?.notifications();
      closeSheet();tab='tasks';selectSavedTask(q);break;
    }
    case 'refuse':change(x,k,0);x.logs[k].skip=true;if(save()){closeSheet();toast('Moved to Won’t do')}break;
    case 'reopen':change(x,k,0);if(save())closeSheet();break;
    case 'moveDate':return modal('Reschedule',field('moveTo','Date',k,'date')+field('moveTime','Time',x.time,'time')+btn('moveOK:'+b+':'+k,'Save','hot'));
    case 'moveOK':{
      const d=val('moveTo');if(!validDate(d))return toast('Choose a valid date');
      let y=x;
      if(x.repeat!=='once'&&d===k){
        return toast('Choose a different date or edit the series');
      }
      if(x.repeat!=='once'){
        y={...x,id:uid(),logs:{},repeat:'once',end:'',source:''};db.items.push(y);
        x.excluded=unique([...(x.excluded||[]),k]);
      }
      if(x.logs[k]){const l=x.logs[k];delete x.logs[k];y.logs[d]=l}
      y.start=d;y.scope='';y.undated=false;y.time=val('moveTime');if(save()){day=d;if(taskView==='Planner')selectSavedTask(y);closeSheet();if(y.time)bridge?.notifications()}break;
    }
    case 'snapList':return modal('Daily backups',JSON.parse(bridge?.snapshots()||'[]').map((t,i)=>t?btn('useSnap:'+i,new Date(t).toLocaleString()):'').join('')||'No snapshots yet.');
    case 'useSnap':return received('restore',bridge.backup(+b));
    case 'historyAlerts':return modal('Recent reminders',(JSON.parse(bridge?.history()||'[]')).reverse().map(r=>`<div class="card">${esc(r.title)}<br><small>${esc(new Date(r.at).toLocaleString())} · ${esc(r.state)}</small></div>`).join('')||'No reminders yet.');
    default:return;
  }
  render();
}
function installWheel(id){
  const input=$('#'+id);
  (id==='color'?input.closest('.row'):input.parentElement.closest('.grid')).insertAdjacentHTML('afterend',`<details class="wheel"><summary>Colour wheel · RGB</summary><div class="disk"><i></i></div><label>Brightness<input class="lightness" type="range" min="0" max="100" value="100"></label><div class="row rgb">${['R','G','B'].map(v=>`<label>${v}<input type="number" min="0" max="255"></label>`).join('')}</div><label>HEX<input class="hex" maxlength="7"></label></details>`);
  const box=(id==='color'?input.closest('.row'):input.parentElement.closest('.grid')).nextElementSibling,disk=box.querySelector('.disk'),light=box.querySelector('.lightness'),hex=box.querySelector('.hex'),rgb=[...box.querySelectorAll('.rgb input')];
  input.parentElement.hidden=true;let h=0,s=0;
  function sync(){
    box.style.setProperty('--sample',input.value);const [r,g,b]=input.value.slice(1).match(/../g).map((n,i)=>rgb[i].value=parseInt(n,16));
    const v=Math.max(r,g,b),d=v-Math.min(r,g,b);
    if(d)h=((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)+6)%6;
    if(v)s=d/v;
    light.value=Math.round(v/2.55);hex.value=input.value;
    disk.style.filter='brightness('+Math.max(.25,v/255)+')';
    Object.assign(disk.firstChild.style,{left:50+49*s*Math.cos(h*Math.PI/3)+'%',top:50+49*s*Math.sin(h*Math.PI/3)+'%'});
  }
  const put=v=>{input.value=v;input.dispatchEvent(new Event('input'))};
  function paint(){
    const v=+light.value*2.55;
    put('#'+[5,3,1].map(n=>{const k=(n+h)%6;return Math.round(v*(1-s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0')}).join(''));
  }
  function pick(e){
    const r=disk.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    h=(Math.atan2(y,x)*3/Math.PI+6)%6;s=Math.min(1,2*Math.hypot(x,y));paint();
  }
  disk.onpointerdown=e=>{disk.setPointerCapture(e.pointerId);pick(e)};
  disk.onpointermove=e=>{if(disk.hasPointerCapture(e.pointerId))pick(e)};
  light.oninput=paint;rgb.forEach(el=>el.onchange=()=>put('#'+rgb.map(i=>Math.max(0,Math.min(255,Math.round(+i.value))).toString(16).padStart(2,'0')).join('')));
  hex.onchange=()=>/^#?[\da-f]{6}$/i.test(hex.value)?put('#'+hex.value.replace('#','')):sync();
  input.addEventListener('input',sync);sync();
}

function dashboardConfig(id){
  const config=JSON.parse(bridge?.dashboard(id)||'{}');
  const names=listNames(),labels={due:'Overdue & undated',today:'Today',habits:'Habit progress',week:'This week',done:'Completed'};
  const sections=unique([...(config.sections||[]),...Object.keys(labels)]).filter(k=>labels[k]);
  modal('Daily dashboard',select('filterList','Task list',String(names.indexOf(config.list)),Object.fromEntries([['-1','All lists'],...names.map((n,i)=>[String(i),n])]))+
    '<small>Move sections up or hide them. Tap the completed heading on the widget to expand it.</small><div id="sections" class="stack">'+sections.map(k=>`<div class="row" data-sec="${k}">${toggle('section-'+k,labels[k],!config.sections||config.sections.includes(k))}<button type="button" aria-label="Move up">↑</button></div>`).join('')+'</div>'+btn('saveDashboard','Save','hot'));
  sheet.querySelectorAll('[data-sec] button').forEach(el=>el.onclick=()=>{const row=el.parentElement;if(row.previousElementSibling)row.parentElement.insertBefore(row,row.previousElementSibling)});
  sheet.querySelector('[data-a=saveDashboard]').onclick=()=>{
    const enabled=[...sheet.querySelectorAll('[data-sec]')].filter(el=>el.querySelector('input').checked).map(el=>el.dataset.sec);
    if(!enabled.length)return toast('Choose at least one section');
    bridge?.setDashboard(id,JSON.stringify({sections:enabled,list:names[+val('filterList')]||''}));closeSheet();
  };
}
let longPress,pressTarget,blockTap=false,pressX,pressY;
document.addEventListener('pointerdown',event=>{
  clearTimeout(longPress);blockTap=false;
  const el=event.target.closest('[data-a^="openTask:"]');
  if(!el)return;
  pressTarget=el;pressX=event.clientX;pressY=event.clientY;
  longPress=setTimeout(()=>{blockTap=true;const [,id,k]=el.dataset.a.split(':');taskInfo(byId(id),k)},550);
});
document.addEventListener('pointermove',event=>{if(Math.hypot(event.clientX-pressX,event.clientY-pressY)>10)clearTimeout(longPress)});
for(const ev of ['pointercancel','pointerup'])document.addEventListener(ev,()=>clearTimeout(longPress));
document.addEventListener('click',event=>{if(blockTap&&pressTarget?.contains(event.target)){event.stopImmediatePropagation();blockTap=false}},true);
