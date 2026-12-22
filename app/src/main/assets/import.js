'use strict';
let importReport='';
function calendar(raw){
  const results=[],seen=new Set(db.items.map(x=>x.source).filter(Boolean));
  let skipped=0,duplicates=0,warnings=0;
  const existing=new Set(db.items.filter(x=>!x.source).map(x=>JSON.stringify([x.name,x.start,x.time,x.details])));
  function take(x,id){
    if(!x.name||!validDate(x.start)||x.end&&(!validDate(x.end)||x.end<x.start)){skipped++;return}
    x.source=id||JSON.stringify([x.name,x.group,x.undated?'':x.start,x.time,x.details]);
    if(seen.has(x.source)||existing.has(JSON.stringify([x.name,x.start,x.time,x.details]))){duplicates++;return}
    seen.add(x.source);results.push(x);
  }
  function taskList(list){
    const all=list.items||list.tasks||[],parents=new Map();
    for(const t of all){
      if(!t||t.deleted||!t.title){skipped++;continue}
      const d=(t.due||'').slice(0,10);
      if(d&&!validDate(d)){skipped++;continue}
      const x={...newItem('task',d||today()),name:String(t.title),details:String(t.notes||t.description||''),group:String(list.title||'Tasks'),undated:!d,star:!!t.starred};
      if(t.completed||t.status==='completed'){change(x,x.start,1);x.completedAt=t.completed||d}
      if(t.parent)x.parentSource='tasks:'+t.parent;
      if(t.id)parents.set(t.id,x);
      if(t.recurrence)warnings++;
      take(x,t.id?'tasks:'+t.id:'');
    }
    for(const t of all){
      const parent=parents.get(t?.parent),child=parents.get(t?.id);
      if(parent&&child){
        parent.steps=unique([...parent.steps,child.name]);
        const l=parent.logs[parent.start]||={};
        if(done(child,child.start))l.checks=unique([...(l.checks||[]),child.name]);
      }
    }
  }
  raw=raw.replace(/^\uFEFF/,'').trim();
  if(/^[\[{]/.test(raw)){
    const obj=JSON.parse(raw);
    let lists=Array.isArray(obj)?obj:obj.lists||obj.taskLists||obj.items;
    if(!Array.isArray(lists))throw Error('Unknown format');
    if(lists.some(t=>t.items||t.tasks))lists.forEach(taskList);
    else taskList({title:obj.title,items:lists});
  }else{
    const unfolded=raw.replace(/\r?\n[ \t]/g,'');
    const unescape=s=>s.replace(/\\([nN,;\\])/g,(_,c)=>/n/i.test(c)?'\n':c);
    const name=unescape(unfolded.match(/^X-WR-CALNAME:(.*)$/mi)?.[1]||'Calendar');
    function parse(s,line=''){
      const parts=s.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/);
      if(!parts)return null;
      const [,y,m,d,h,i,sec,z]=parts,day=y+'-'+m+'-'+d;
      if(!validDate(day))return null;
      const local=day+'T'+(h||'12')+':'+(i||'00')+':00';
      let dt=new Date(local+(z||''));
      const zone=line.match(/;TZID="?([^";:]+)/i)?.[1];
      if(zone&&h&&!z){
        const f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
        const target=Date.parse(local+'Z');
        for(let j=0;j<2;j++){
          const a=Object.fromEntries(f.formatToParts(dt).map(v=>[v.type,v.value]));
          dt=new Date(+dt+target-Date.UTC(a.year,a.month-1,a.day,a.hour,a.minute));
        }
        if(zone!==Intl.DateTimeFormat().resolvedOptions().timeZone&&line.includes('TZID'))warnings++;
      }
      return Number.isFinite(+dt)?dt:null;
    }
    const exceptions=new Map();
    for(const match of unfolded.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/gi)){
      const master=match[1].match(/^UID:(.*)$/m)?.[1],r=match[1].match(/^RECURRENCE-ID([^:]*):(.*)$/m);
      if(master&&r)try{
        const start=parse(r[2],r[1]);
        if(start)exceptions.set(master,[...(exceptions.get(master)||[]),dayKey(start)]);
      }catch{warnings++}
    }
    for(const match of unfolded.matchAll(/BEGIN:(VEVENT|VTODO)\r?\n([\s\S]*?)END:\1/gi)){
      try{
        const body=match[2],lines=body.replace(/BEGIN:VALARM[\s\S]*?END:VALARM/gi,'').split(/\r?\n/);
        const line=n=>lines.find(l=>l.startsWith(n+':')||l.startsWith(n+';'))||'';
        const prop=n=>line(n).replace(/^[^:]*:/,'');
        if(prop('STATUS')==='CANCELLED'){skipped++;continue}
        const key=match[1]==='VTODO'&&line('DUE')?'DUE':'DTSTART';
        const d=parse(prop(key),line(key)),end=parse(prop('DTEND'),line('DTEND'));
        if(!d&&(match[1]!=='VTODO'||prop(key))){skipped++;continue}
        const x=newItem('task',d?dayKey(d):today());
        x.undated=!d;x.name=unescape(prop('SUMMARY'));x.group=name;
        x.details=['DESCRIPTION','LOCATION','URL'].map(n=>unescape(prop(n))).filter(Boolean).join('\n');
        if(prop(key).includes('T'))x.time=hm(d.getHours()*60+d.getMinutes());
        if(end>d&&x.time)x.duration=Math.min(1440,Math.max(1,Math.round((end-d)/60000)));
        if(end&&end-d>86400000)warnings++;
        const rule=Object.fromEntries(prop('RRULE').split(';').filter(Boolean).map(s=>s.split('=')));
        if(prop('PRIORITY')&&+prop('PRIORITY')<=4)x.star=true;
        if(rule.FREQ){
          const freq=rule.FREQ.toLowerCase();
          if(!['daily','weekly','monthly','yearly'].includes(freq)||+rule.INTERVAL>1||Object.keys(rule).some(n=>!['FREQ','BYDAY','UNTIL','COUNT','INTERVAL','WKST'].includes(n))||rule.BYDAY&&freq!=='weekly'){skipped++;continue}
          x.repeat=freq;
          if(rule.BYDAY){
            x.days=rule.BYDAY.split(',').map(t=>['SU','MO','TU','WE','TH','FR','SA'].indexOf(t));
            if(x.days.includes(-1)){skipped++;continue}
            x.repeat='custom';
          }
          if(rule.UNTIL)x.end=dayKey(parse(rule.UNTIL));
          if(rule.COUNT){
            let n=+rule.COUNT,k=x.start;
            if(n<1||n>10000){skipped++;continue}
            while(k<'2200-01-01'&&(!scheduled(x,k)||--n>0))k=add(k,1);
            if(!validDate(k)){skipped++;continue}
            x.end=k;
          }
          x.excluded=lines.filter(l=>/^EXDATE[;:]/.test(l)).flatMap(l=>l.replace(/^[^:]*:/,'').split(',').map(v=>dayKey(parse(v,l))));
        }
        if(rule.FREQ&&exceptions.has(prop('UID')))x.excluded=unique([...x.excluded,...exceptions.get(prop('UID'))]);
        for(const t of body.matchAll(/^TRIGGER[^:]*:(.*)$/gm)){
          const m=t[1].match(/^-?PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
          if(!m||!d||!x.time){warnings++;continue}
          const a=new Date(+d+(t[1][0]==='-'?-1:1)*(Number(m[1]||0)*60+Number(m[2]||0))*60000);
          if(dayKey(a)===x.start)x.alarms=unique([...x.alarms,hm(a.getHours()*60+a.getMinutes())]);else warnings++;
        }
        if(prop('STATUS')==='COMPLETED'||prop('COMPLETED'))change(x,x.start,1);
        take(x,prop('UID')?'ics:'+prop('UID')+'#'+prop('RECURRENCE-ID'):'');
      }catch{skipped++}
    }
  }
  validate({...db,items:results});
  importReport=results.length+' new · '+duplicates+' duplicates · '+skipped+' skipped · '+warnings+' conversion warnings. Calendar entries become tasks. Times use this phone’s zone. Complex recurrence rules are skipped. Multi-day events use their start day. Check time-zone shifts and alerts outside the event day.';
  return results;
}
