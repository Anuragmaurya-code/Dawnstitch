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
const periods=['Day','Week','Month','Quarter','Year','Lists'];
function pendingRows(){
  return active().filter(x=>x.kind==='task').flatMap(x=>(x.undated?[x.start]:taskDates(x)).filter(k=>!done(x,k)&&!refused(x,k)).map(k=>[x,k]));
}
function periodText(x,k){
  return x.scope?x.scope+' of '+fmt(limits(k,x.scope)[0],{month:'short',day:'numeric',year:'numeric'}):x.undated?'No date':(k===today()?'Today':fmt(k,{month:'short',day:'numeric',year:'numeric'}))+(x.time?' · '+x.time:'');
}
function planner(pending=false){
  const [a,b]=limits(day,horizon),names=listNames(),all=horizon==='Lists',daily=horizon==='Day';
  const matches=x=>[x.name,x.details,x.group,...x.steps].join(' ').toLowerCase().includes(search.toLowerCase());
  const buckets=new Map();
  function put(label,x,k){
    if(!buckets.has(label))buckets.set(label,[]);
    buckets.get(label).push([x,k]);
  }
  if(pending){
    for(const [x,k] of pendingRows())if(matches(x))put(x.scope?'Reference':x.undated?'No date':k<today()?'Overdue':k===today()?'Today':'Upcoming',x,k);
  }else for(const x of active()){
    if(x.kind!=='task'||planList&&planList!==x.group||starsOnly&&!x.star||!matches(x))continue;
    if(!all&&(daily?x.scope: x.scope!==horizon||x.start<a||x.start>b))continue;
    const keys=x.undated?[x.start]:all?taskDates(x):due(x,day)?[day]:[];
    for(const k of keys)put(refused(x,k)?'Won’t do':done(x,k)?'Completed':!x.undated&&k<today()?'Overdue':'Open',x,k);
  }
  function taskLine(x,k){
    const manual=order==='Manual'&&!pending;
    const subtitle=[periodText(x,k),(pending||!planList)&&x.group!==x.name?x.group:''].filter(Boolean).join(' · ');
    const copy=`<strong class="${done(x,k)?'strike':''}">${esc(x.name)}</strong>
      ${x.details?'<small class="excerpt">'+esc(excerpt(x))+'</small>':''}
      <small class="stamp">${svg(x.scope?'tasks':x.undated?'inbox':x.time?'clock':'plan')}${esc(subtitle)}${x.repeat!=='once'?svg('repeat'):''}</small>`;
    return `<div class="row taskline" style="${tone(x.color)}">${tick(x,k,'circle')}
      ${btn('openTask:'+x.id+':'+k,copy,'bare grow left taskcopy')}
      ${manual?btn('shift:'+x.id+':up',svg('up'),'bare tool','Move up')+btn('shift:'+x.id+':down',svg('down'),'bare tool','Move down'):btn('starTask:'+x.id,svg('star'),'bare fav '+(x.star?'on':''),x.star?'Unstar '+x.name:'Star '+x.name)}</div>`;
  }
  function section(label){
    const rows=buckets.get(label);if(!rows)return '';
    if(order!=='Manual'||pending)rows.sort(([x,k],[y,l])=>!pending&&order==='Name'?x.name.localeCompare(y.name):!pending&&order==='Starred'&&!!x.star!==!!y.star?Number(!!y.star)-Number(!!x.star):(k+x.time).localeCompare(l+y.time));
    const closed=['Completed','Won’t do'].includes(label);
    const name=label==='Open'?(all?'Open tasks':daily?'To do':horizon+' plan'):label;
    return `<details class="bucket ${label==='Overdue'?'late':''}" ${closed?'':'open'}><summary>${name}<span class="count">${rows.length}</span></summary>${rows.map(([x,k])=>taskLine(x,k)).join('')}</details>`;
  }
  const body=['Overdue','Today','No date','Reference','Open','Upcoming','Completed','Won’t do'].map(section).join('');
  if(pending)return body||empty(search?'No matches':'All caught up',search?'find':'quickTask',search?'Clear search':'New task');
  const ref=!daily&&!all;
  const finished=body&&!buckets.has('Open')&&!buckets.has('Overdue');
  const label=horizon==='Year'?a.slice(0,4):horizon==='Quarter'?'Q'+(1+Math.floor(date(a).getMonth()/3))+' · '+a.slice(0,4):
    horizon==='Month'?fmt(a,{month:'long',year:'numeric'}):daily?(a===today()?'Today, ':'')+fmt(a,{month:'short',day:'numeric',year:'numeric'}):fmt(a)+' – '+fmt(b)+' '+b.slice(0,4);
  const rangeNav=all?'':`<div class="row periodnav">${icon('periodBack','left','Previous '+horizon)+btn('today',label,'bare grow')+icon('periodNext','right','Next '+horizon)}</div>`;
  const hasOther=!all&&active().some(x=>x.kind==='task'&&(!planList||planList===x.group));
  const emptyState=search||starsOnly?empty('No matches',search?'find':'starOnly','Clear filter'):
    empty(ref?'Nothing planned yet':daily?'No tasks for this day':'No tasks yet','quickTask',svg('plus')+(ref?'Add to plan':'Add task'),ref?'Plan here and schedule a day when you’re ready.':'')+
    (hasOther?btn('span:Lists','See tasks across all dates','bare link'):'');
  return `<section class="organizer">
    <div class="row filters">${btn('pickList',svg('inbox')+'<span>'+esc(planList||'All lists')+'</span>'+svg('down'),'bare grow left','Choose list, '+(planList||'All lists'))}
    ${btn('periodMenu',(all?'All dates':horizon)+svg('down'),'scopeButton')+icon('options','dots','List options')}</div>${rangeNav}</section>
    ${starsOnly?btn('starOnly',svg('star')+'Starred only'+svg('close'),'soft filter'):''}
    ${ref&&body?'<small class="guide">Choose Schedule on a task to add it to your calendar.</small>':''}
    ${finished?empty(buckets.has('Won’t do')?'Nothing left to do':'All tasks completed','quickTask',svg('plus')+'Add task'):''}
    ${body||emptyState}`;
}
function chooseList(timeline=false){
  const names=timeline?unique(categoryItems().map(x=>x.group)):listNames();
  const current=timeline?group:planList;
  const option=(action,name)=>btn(action,svg('inbox')+'<span class="grow">'+esc(name||'All lists')+'</span>'+(current===name?svg('check'):''),'left choice '+(current===name?'active':''));
  modal('Task lists',(timeline?'':btn('newList',svg('plus')+'New list','soft left'))+option(timeline?'clearGroup':'listAll','')+
    names.map((name,i)=>option((timeline?'group:':'chooseList:')+i,name)).join(''));
}
function quickTask(list){
  const scope=taskView==='Planner'&&!['Day','Lists'].includes(horizon)&&list===undefined?horizon:'';
  const names=listNames(),selected=list??(taskView==='Planner'?planList:'');
  modal('New task',field('quickName','Title','','text','maxlength="160" placeholder="What needs doing?"')+
   select('quickList','List',String(names.indexOf(selected)),Object.fromEntries([['-1','No list'],...names.map((n,i)=>[String(i),n]),['new','+ New list']]))+
   field('newGroup','New list name')+
   '<div class="grid">'+select('scope','Plan',scope,{'':'Day to day',Week:'Week plan',Month:'Month plan',Quarter:'Quarter plan',Year:'Year plan'})+
   field('quickDate','Date',day,'date')+'</div>'+
   '<div id="whenTask" class="row timePicker">'+field('quickTime','Time · optional','','time')+
   btn('noDate','No date','bare link')+'</div>'+
   '<details><summary>Details and priority</summary>'+area('quickDetails','Details','')+toggle('quickStar','Starred',false)+'</details>'+
   '<div class="row sheetActions">'+btn('moreTask','More options','bare grow')+btn('quickSave','Save','hot grow')+'</div>');
  const adjust=()=>{
    const ref=!!val('scope');
    $('#whenTask').hidden=ref||!val('quickDate');
    if(ref||!val('quickDate'))$('#quickTime').value='';
    $('#quickDate').parentElement.firstChild.textContent=ref?'Date in this '+val('scope').toLowerCase():'Date';
    if(ref&&!val('quickDate'))$('#quickDate').value=day;
    $('#newGroup').parentElement.hidden=val('quickList')!=='new';
  };
  $('#quickDate').onchange=$('#quickList').onchange=$('#scope').onchange=adjust;adjust();$('#quickName').focus();
}
function listConfig(id){
  const names=listNames(),config=JSON.parse(bridge?.dashboard(id)||'{}');
  modal('Widget list',select('filterList','Show',String(names.indexOf(config.list)),Object.fromEntries([['-1','All lists'],...names.map((n,i)=>[String(i),n])]))+btn('pickList','Save','hot'));
  sheet.querySelector('[data-a=pickList]').onclick=()=>{bridge?.setDashboard(id,JSON.stringify({list:names[+val('filterList')]||''}));closeSheet()};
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
    case 'periodMenu':return modal('Choose a plan',periods.map(n=>btn('span:'+n,n==='Lists'?'Across all dates':n,n===horizon?'hot':'')).join(''));
    case 'options':return modal('List options',btn('starOnly',svg('star')+'Starred only')+btn('sort','Sort · '+order)+btn('ics','Import Calendar or Tasks')+btn('view:All Tasks','Task history'));
    case 'starTask':x.star=!x.star;save();break;
    case 'span':closeSheet();horizon=b;break;
    case 'periodBack':day=add(limits(day,horizon)[0],-1);break;
    case 'periodNext':day=add(limits(day,horizon)[1],1);break;
    case 'starOnly':closeSheet();starsOnly=!starsOnly;break;
    case 'sort':return modal('Sort by',['Date','Name','Starred','Manual'].map(key=>btn('order:'+key,key,key===order?'hot':'')).join(''));
    case 'order':order=b;closeSheet();break;
    case 'shift':{
      const i=db.items.indexOf(x),dir=k==='up'?-1:1;
      let j=i+dir;
      while(db.items[j]&&(habit(db.items[j])||db.items[j].archived||planList&&db.items[j].group!==planList))j+=dir;
      if(db.items[j]){[db.items[i],db.items[j]]=[db.items[j],db.items[i]];save()}break;
    }
    case 'chooseList':closeSheet();planList=listNames()[+b];break;
    case 'listAll':closeSheet();planList='';break;
    case 'newList':return modal('New list',field('listName','Name','')+btn('makeList','Create','hot'));
    case 'makeList':if(!val('listName'))return toast('Enter a name');planList=val('listName');db.lists=unique([...(db.lists||[]),planList]);save();closeSheet();break;
    case 'quickTask':return quickTask();
    case 'noDate':$('#quickDate').value='';$('#quickDate').onchange();return;
    case 'moreTask':case 'quickSave':{
      const scope=val('scope'),d=val('quickDate'),q={...newItem('task',d||today()),name:val('quickName'),details:val('quickDetails'),group:val('quickList')==='new'?val('newGroup'):listNames()[+val('quickList')]||'',scope,time:scope?'':val('quickTime'),star:$('#quickStar').checked,undated:!!scope||!d};
      if(val('quickList')==='new'&&!q.group)return toast('Enter a list name');
      if(scope&&!d)return toast('Choose a day in the period');if(!d&&q.time)return toast('Choose a date for this time');
      if(a==='moreTask')return editor(q);
      if(!q.name)return toast('Enter a title');
      db.items.push(q);if(!save())return;
      horizon=scope||"Day";if(q.time||scope==="Week")bridge?.notifications();closeSheet();day=q.start;tab='tasks';taskView='Planner';planList=q.group;starsOnly=false;search='';break;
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
      y.start=d;y.scope='';y.undated=false;y.time=val('moveTime');if(save()){day=d;horizon='Day';closeSheet();if(y.time)bridge?.notifications()}break;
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
