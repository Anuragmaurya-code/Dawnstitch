'use strict';
let horizon='Week',order='Date',planList='',starsOnly=false;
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
function planner(){
  const [a,b]=limits(day,horizon),names=listNames();
  const items=active().filter(x=>!habit(x)&&(!planList||planList===x.group)&&(!starsOnly||x.star)&&[x.name,x.details,x.group].join(' ').toLowerCase().includes(search.toLowerCase()));
  let rows=[],closed=[],later=[],missed=[],skipped=[];
  for(const x of items){
    if(x.undated){
      (refused(x,x.start)?skipped:done(x,x.start)?closed:later).push([x,x.start]);continue;
    }
    const begin=x.start>a?x.start:a,end=x.end&&x.end<b?x.end:b;
    for(let k=begin;k<=end;k=add(k,1)){
      if(!due(x,k))continue;
      (refused(x,k)?skipped:done(x,k)?closed:k<today()?missed:rows).push([x,k]);
      if(x.repeat==='once')break;
    }
  }
  function section(label,arr,hide=false,warning=false){
    if(!arr.length)return '';
    if(order!=='Manual')arr.sort(([x,k],[y,l])=>order==='Name'?x.name.localeCompare(y.name):order==='Starred'&&!!x.star!==!!y.star?Number(!!y.star)-Number(!!x.star):(k+x.time).localeCompare(l+y.time));
    return `<details class="bucket ${warning?'late':''}" ${hide?'':'open'}><summary>${label} · ${arr.length}</summary>${arr.map(([x,k])=>`<div class="lineTask"><small>${x.undated?'No date':dow(k)+' · '+fmt(k)} ${x.star?' ★':''}</small>${taskRow(x,k)}${order==='Manual'?btn('shift:'+x.id+':up','↑','chip')+btn('shift:'+x.id+':down','↓','chip'):''}</div>`).join('')}</details>`;
  }
  return `<div class="scroll periods">${['Day','Week','Month','Quarter','Year'].map(s=>btn('span:'+s,s,'chip '+(s===horizon?'selected':'ghost'))).join('')}</div>
  <div class="row">${icon('periodBack','left','Previous period')+btn('today',fmt(a,{day:'numeric',month:'short',year:'numeric'})+(a===b?'':' – '+fmt(b)),'bare grow')+icon('periodNext','right','Next period')}</div>
  <div class="scroll periods">${btn('starOnly','★','chip '+(starsOnly?'selected':''))+btn('listAll','All lists','chip '+(!planList?'selected':''))+names.map((n,i)=>btn('chooseList:'+i,esc(n),'chip '+(n===planList?'selected':''))).join('')+btn('newList','+ New list','chip ghost')}</div>
  <div class="row">${btn('quickTask','+ Add task','hot grow')+btn('sort','Sort · '+order,'chip')+btn('ics','Import','chip')}</div>
  ${section('Overdue',missed,false,true)+section('Unscheduled',later,false,true)+section('Planned',rows)+section('Completed',closed,true)+section('Won’t do',skipped,true)||'<p class="muted">No tasks here yet.</p>'}`;
}
function quickTask(){
  modal('New task',field('quickName','Title','','text','maxlength="160" placeholder="What needs doing?"')+area('quickDetails','Details','')+field('quickList','List',planList)+field('quickDate','Date · optional',day,'date')+btn('noDate','No date','chip')+field('quickTime','Time · optional','','time')+toggle('quickStar','Starred',false)+btn('moreTask','Repeat, reminders and subtasks')+btn('quickSave','Save','hot'));
  $('#quickName').focus();
}
function taskInfo(x,k){
  if(!x)return;
  const skip=refused(x,k);
  modal(x.name,`<small>${x.undated?'Unscheduled':fmt(k,{dateStyle:'full'})} ${esc(x.time)} · ${esc(x.group||'Tasks')}</small><div class="notes">${esc(x.details)}</div>`+
   (x.steps||[]).map((s,i)=>btn('step:'+x.id+':'+k+':'+i,((log(x,k).checks||[]).includes(s)?'☑ ':'☐ ')+esc(s),'left')).join('')+
   (x.kind==='note'?'':btn('tick:'+x.id+':'+k,done(x,k)?'Undo completion':'Complete','hot')+btn((skip?'reopen:':'refuse:')+x.id+':'+k,skip?'Reopen':'Won’t do'))+
   `<div class="wrap">${btn('edit:'+x.id,'✎ Edit')+btn('moveDate:'+x.id+':'+k,'Reschedule')+btn('duplicate:'+x.id,'Duplicate')+btn('delete:'+x.id,'Delete','danger')}</div>`+
   (x.repeat!=='once'?'<small>Completion and rescheduling apply to this occurrence. Edit and Delete affect the series.</small>':''));
}
function planningAction(a,b,k,x){
  switch(a){
    case 'openTask':return taskInfo(x,k);
    case 'span':horizon=b;break;
    case 'periodBack':day=add(limits(day,horizon)[0],-1);break;
    case 'periodNext':day=add(limits(day,horizon)[1],1);break;
    case 'starOnly':starsOnly=!starsOnly;break;
    case 'sort':order=['Date','Name','Starred','Manual'][(['Date','Name','Starred','Manual'].indexOf(order)+1)%4];break;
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
      const d=val('quickDate'),q={...newItem('task',d||today()),name:val('quickName'),details:val('quickDetails'),group:val('quickList'),time:val('quickTime'),star:$('#quickStar').checked,undated:!d};
      if(!d&&q.time)return toast('Choose a date for this time');
      if(a==='moreTask')return editor(q);
      if(!q.name)return toast('Enter a title');
      db.items.push(q);if(!save())return;
      if(q.time)bridge?.notifications();closeSheet();day=q.start;tab='tasks';taskView='Planner';planList=q.group;starsOnly=false;search='';break;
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
      y.start=d;y.undated=false;y.time=val('moveTime');if(save()){day=d;closeSheet()}break;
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
  let h=0,s=0;
  function sync(){
    const [r,g,b]=input.value.slice(1).match(/../g).map((n,i)=>rgb[i].value=parseInt(n,16));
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

