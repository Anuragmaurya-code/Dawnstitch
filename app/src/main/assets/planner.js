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
  function section(label){
    const rows=buckets.get(label);if(!rows)return '';
    if(order!=='Manual')rows.sort(([x,k],[y,l])=>order==='Name'?x.name.localeCompare(y.name):order==='Starred'&&!!x.star!==!!y.star?Number(!!y.star)-Number(!!x.star):(k+x.time).localeCompare(l+y.time));
    const closed=['Completed','Won’t do'].includes(label);
    return `<details class="bucket clean ${label==='Overdue'?'late':''}" ${closed?'':'open'}><summary>${label==='Open'?esc(planList|| (all?'All lists':daily?'Day to day':horizon+' plan')):label} (${rows.length})</summary>${rows.map(([x,k])=>`<div class="row taskline" style="--c:var(--accent)">${tick(x,k,'circle')}${btn('openTask:'+x.id+':'+k,`<strong>${esc(x.name)}</strong>${x.details?'<small>'+esc(x.details.slice(0,120))+'</small>':''}<small class="stamp">${esc([periodText(x,k),pending||!planList?x.group:''].filter(Boolean).join(' · '))}</small>`,'bare grow left taskcopy')}${btn('starTask:'+x.id,x.star?'★':'☆','bare fav '+(x.star?'on':''),'Star '+x.name)}${order==='Manual'&&!pending?btn('shift:'+x.id+':up','↑','bare')+btn('shift:'+x.id+':down','↓','bare'):''}</div>`).join('')}</details>`;
  }
  const body=['Overdue','Today','No date','Reference','Open','Upcoming','Completed','Won’t do'].map(section).join('');
  if(pending)return body||'<p class="muted">No pending tasks found.</p>';
  return `<div class="scroll liststrip">${btn('listAll','All lists',!planList?'on':'bare')+names.map((n,i)=>btn('chooseList:'+i,esc(n),n===planList?'on':'bare')).join('')+btn('newList','+ New list','bare')}</div>
  <div class="row periodnav">${btn('periodMenu',horizon+' ▾','bare')}${all?'<span class="grow"></span>':btn('periodBack',svg('left'),'bare','Previous')+btn('today',fmt(a)+(a.slice(0,4)!==b.slice(0,4)?' '+a.slice(0,4):'')+(a===b?'':' – '+fmt(b))+' '+b.slice(0,4),'bare grow')+btn('periodNext',svg('right'),'bare','Next')}${btn('options','⋮','bare','List options')}</div>
  ${starsOnly?btn('starOnly','★ Starred only ×','chip'):''}${!daily&&!all?'<small>Reference only · Choose Schedule on a task to put it on your calendar.</small>':''}
  ${body||'<section class="emptyPlan"><h3>No tasks here yet</h3><p>Tap + to add one.</p></section>'}`;
}
function quickTask(list){
  const scope=taskView==='Planner'&&!['Day','Lists'].includes(horizon)&&list===undefined?horizon:'';
  modal('New task',field('quickName','Title','','text','maxlength="160" placeholder="What needs doing?"')+
   field('quickList','List',list??(taskView==='Planner'?planList:''))+
   select('scope','Plan',scope,{ '':'Day to day',Week:'Week plan',Month:'Month plan',Quarter:'Quarter plan',Year:'Year plan'})+
   field('quickDate','Date or day in period',day,'date')+'<div id="timing" class="row">'+btn('noDate','No date','chip')+field('quickTime','Time · optional','','time')+'</div>'+
   '<details><summary>Details and priority</summary>'+area('quickDetails','Details','')+toggle('quickStar','Starred',false)+'</details>'+btn('moreTask','More options','bare')+btn('quickSave','Save','hot'));
  const adjust=()=>{$('#timing').hidden=!!val('scope');if(val('scope')&&!val('quickDate'))$('#quickDate').value=day};
  $('#scope').onchange=adjust;adjust();$('#quickName').focus();
}
function listConfig(id){
  const names=listNames(),config=JSON.parse(bridge?.dashboard(id)||'{}');
  modal('Widget list',select('filterList','Show',String(names.indexOf(config.list)),Object.fromEntries([['-1','All lists'],...names.map((n,i)=>[String(i),n])]))+btn('pickList','Save','hot'));
  sheet.querySelector('[data-a=pickList]').onclick=()=>{bridge?.setDashboard(id,JSON.stringify({list:names[+val('filterList')]||''}));closeSheet()};
}
function taskInfo(x,k){
  if(!x)return;
  const skip=refused(x,k);
  modal(x.name,`<small>${periodText(x,k)} ${esc(x.time)} · ${esc(x.group||'Tasks')}</small><div class="notes">${esc(x.details)}</div>`+
   (x.steps||[]).map((s,i)=>btn('step:'+x.id+':'+k+':'+i,((log(x,k).checks||[]).includes(s)?'☑ ':'☐ ')+esc(s),'left')).join('')+
   (x.kind==='note'?'':btn('tick:'+x.id+':'+k,done(x,k)?'Undo completion':'Complete','hot')+btn((skip?'reopen:':'refuse:')+x.id+':'+k,skip?'Reopen':'Won’t do'))+
   `<div class="wrap">${btn('edit:'+x.id,'✎ Edit')+btn('moveDate:'+x.id+':'+k,x.scope?'Schedule':'Reschedule')+btn('duplicate:'+x.id,'Duplicate')+btn('delete:'+x.id,'Delete','danger')}</div>`+
   (x.repeat!=='once'?'<small>Completion and rescheduling apply to this occurrence. Edit and Delete affect the series.</small>':''));
}
function planningAction(a,b,k,x){
  switch(a){
    case 'openTask':return taskInfo(x,k);
    case 'periodMenu':return modal('Choose a plan',periods.map(n=>btn('span:'+n,n==='Lists'?'Across all dates':n,n===horizon?'hot':'')).join(''));
    case 'options':return modal('List options',btn('starOnly','★ Starred only')+btn('sort','Sort · '+order)+btn('ics','Import Calendar or Tasks')+btn('view:All Tasks','Task history'));
    case 'starTask':x.star=!x.star;save();break;
    case 'span':closeSheet();horizon=b;break;
    case 'periodBack':day=add(limits(day,horizon)[0],-1);break;
    case 'periodNext':day=add(limits(day,horizon)[1],1);break;
    case 'starOnly':closeSheet();starsOnly=!starsOnly;break;
    case 'sort':closeSheet();order=['Date','Name','Starred','Manual'][(['Date','Name','Starred','Manual'].indexOf(order)+1)%4];break;
    case 'shift':{
      const i=db.items.indexOf(x),dir=k==='up'?-1:1;
      let j=i+dir;
      while(db.items[j]&&(habit(db.items[j])||db.items[j].archived||planList&&db.items[j].group!==planList))j+=dir;
      if(db.items[j]){[db.items[i],db.items[j]]=[db.items[j],db.items[i]];save()}break;
    }
    case 'chooseList': planList=listNames()[+b];break;
    case 'listAll':planList='';break;
    case 'newList':return modal('New list',field('listName','Name','')+btn('makeList','Create','hot'));
    case 'makeList':if(!val('listName'))return toast('Enter a name');planList=val('listName');db.lists=unique([...(db.lists||[]),planList]);save();closeSheet();break;
    case 'quickTask':return quickTask();
    case 'noDate':$('#quickDate').value='';$('#quickTime').value='';return;
    case 'moreTask':case 'quickSave':{
      const scope=val('scope'),d=val('quickDate'),q={...newItem('task',d||today()),name:val('quickName'),details:val('quickDetails'),group:val('quickList'),scope,time:scope?'':val('quickTime'),star:$('#quickStar').checked,undated:!!scope||!d};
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
