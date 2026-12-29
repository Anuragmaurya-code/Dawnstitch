from playwright.sync_api import sync_playwright
from pathlib import Path
Path('screens').mkdir(exist_ok=True)
errors=[]
pw=sync_playwright().start()
browser=pw.chromium.launch(channel='chrome',args=['--no-sandbox'])
page=browser.new_page(viewport={'width':390,'height':844})
page.on('pageerror',lambda e:(print(e),errors.append(str(e))))
page.on('console',lambda e:print(e.text) if e.type=='error' else None)
page.set_default_timeout(5000)
page.goto(Path('app/src/main/assets/index.html').absolute().as_uri())
def tap(a):page.locator(('dialog ' if page.locator('dialog[open]').count() else '')+'[data-a="'+a+'"]').first.click()
def fill(id,v):page.fill('#'+id,v)
def snap(n):
 page.locator('#toast:empty').wait_for(state='attached')
 page.evaluate('document.fonts.ready')
 page.screenshot(path='screens/'+n+'.png',animations='disabled')
snap('intro')
tap('begin')
def make(kind,name):
 tap('new:'+kind)
 fill('name',name)
 if kind=='measure':fill('emoji','📚')
 tap('continue')
 if kind=='measure':fill('unit','pages');fill('goal','15');fill('step','5')
 if kind=='build':
  assert page.locator('datalist').count()==0
  page.click('[data-tag="Personal"]')
  assert page.input_value('#group')=='Personal'
  assert page.locator('[data-tag="Personal"]').get_attribute('aria-pressed')=='true'
  for width in [320,375,390,600]:
   page.set_viewport_size({'width':width,'height':844})
   assert page.evaluate('''() => {
    const r=s=>document.querySelector(s).getBoundingClientRect();
    return r('#group').bottom<r('#groupChoices').top && r('#groupChoices').bottom<r('#repeat').top &&
      document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth &&
      r('.wizard [data-a=previous]').height===r('.wizard [data-a=continue]').height
   }'''),width
   if width==390:snap('categories')
  page.set_viewport_size({'width':390,'height':844})
  page.click('#toggleGroups')
  assert page.locator('#groupChoices').is_hidden()
  page.click('#toggleGroups')
  fill('group','My category')
  assert page.locator('[data-tag][aria-pressed=true]').count()==0
  page.click('[data-tag="Health"]')
  fill('time','07:30')
 tap('continue')
 if kind=='build':
  tap('previous')
  assert page.input_value('#group')=='Health'
  tap('continue')
  fill('extra','08:25')
  tap('extra')
  assert page.input_value('#alarms')=='08:25'
  assert page.evaluate("Math.abs(document.querySelector('#extra').getBoundingClientRect().bottom-document.querySelector('[data-a=extra]').getBoundingClientRect().bottom)<1")
  snap('reminders')
  fill('alarms','')
 tap('submit')
make('build','Morning stretch')
tap('add');make('measure','Read')
tap('add');make('week','Run')
tap('mode:Tick')
yesterday=page.evaluate('add(today(),-1)')
today=page.evaluate('today()')
ident=page.evaluate('db.items[0].id')
tap('quick:'+ident+':'+yesterday)
tap('tick:'+ident+':'+today)
page.reload()
assert '2 day streak' in page.inner_text('main'),page.inner_text('main')
assert page.locator('.heat .hit').count()==2
snap('home')
tap('mode:Weekly')
snap('week')
tap('mode:Measure')
page.locator('[data-a^="tick:"]').first.click()
assert '5 / 15' in page.inner_text('main')
tap('mode:Tick')
tap('detail:'+ident+':'+today)
tap('detail:'+ident+':'+yesterday)
tap('detailTick:'+ident+':'+yesterday)
assert not page.evaluate('done(db.items[0],add(today(),-1))')
tap('detailTick:'+ident+':'+yesterday)
fill('journal','A note <script>test</script>')
tap('journal:'+ident+':'+yesterday)
tap('close')
tap('tab:insights');snap('analytics')
tap('cycle:1')
assert 'Read' in page.locator('.switcher').inner_text()
tap('cycle:-1')
assert 'Morning stretch' in page.locator('.switcher').inner_text()
tap('pickHabit')
tap('analyze:'+ident)
tap('period:90d')
assert '90 days' in page.inner_text('main')
tap('tab:habits')
tap('tab:tasks');tap('pickList');tap('view:Timeline')
tap('dated:'+yesterday)
fill('name','Pack for trip');page.locator('dialog summary').filter(has_text='Subtasks').click();fill('steps','Bottle\nShoes');fill('time','11:00')
tap('submit')
task=page.evaluate('db.items.at(-1).id')
tap('step:'+task+':'+yesterday+':0')
tap('step:'+task+':'+yesterday+':1')
page.reload()
tap('tab:tasks');tap('pickList');tap('view:Timeline')
tap('expand:'+yesterday)
assert 'Pack for trip' in page.inner_text('main')
tap('tick:'+task+':'+yesterday)
assert not page.evaluate('done(db.items.at(-1),add(today(),-1))')
tap('tick:'+task+':'+yesterday)
assert page.evaluate('done(db.items.at(-1),add(today(),-1))')
tap('view:All Tasks');tap('tasks:Completed')
assert 'Pack for trip' in page.inner_text('main')
tap('view:Timeline')
snap('task')
tap('tab:plan')
tap('today');fill('jump',yesterday);tap('go')
tap('copy');tap('applyCopy')
tap('today');tap('day:'+today)
assert 'Pack for trip' in page.inner_text('main')
snap('plan')
page.evaluate('''() => {
 window.originalItems=db.items;
 db.items=['Breakfast','Walk','Study','Review'].map((name,i)=>({...db.items[0],name,id:'spacing'+i,icon:['🍳','👟','📚','📝'][i],time:['09:00','09:30','10:00','10:30'][i],duration:30,logs:{}}));
 render();
}''')
for width in [320,375,390,600]:
 page.set_viewport_size({'width':width,'height':844})
 boxes=page.locator('.rail .event .badge').evaluate_all('els=>els.map(el=>el.getBoundingClientRect())')
 assert len(boxes)==4 and all(b['top']-a['bottom']>=24 for a,b in zip(boxes,boxes[1:])),boxes
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 if width==390:snap('consecutive')
page.set_viewport_size({'width':390,'height':844})
page.evaluate('db.items=window.originalItems;render()')
page.evaluate(r'''received('ics',"BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:"+today().replaceAll('-','')+"T101500\nSUMMARY:Writing\nEND:VEVENT\nEND:VCALENDAR")''')
tap('accept')
assert 'Writing' in page.inner_text('main')
page.evaluate("received('restore','{}')")
assert 'Writing' in page.inner_text('main')
data=page.evaluate("localStorage.getItem('dawn')")
page.evaluate("s => received('restore',s)",data)
tap('accept')
for width in [320,375,390,600]:
 page.set_viewport_size({'width':width,'height':780})
 for name in ['plan','tasks','habits','insights']:
  tap('tab:'+name)
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,name)
 tap('tab:habits')
page.set_viewport_size({'width':390,'height':844})
tap('settings');snap('settings')
tap('manage')
page.locator('[data-a^="down:"]').first.click()
tap('close')
assert page.evaluate("db.items[0].name")=='Read'
tap('settings')
page.select_option('#theme','paper')
tap('prefs')
assert page.locator('body').get_attribute('data-theme')=='paper'
snap('paper')
tap('add');make('quit','Avoid late coffee')
assert 'Avoid late coffee' in page.inner_text('main')
page.evaluate("widgetOpen('add','','')")
assert page.locator('#name').is_visible()
tap('close')
page.evaluate("widgetOpen('item',today(),db.items[0].id)")
assert page.locator('dialog[open]').count()==1
tap('close')
page.evaluate("widgetOpen('plan',add(today(),1),'')")
assert page.evaluate("day===add(today(),1)&&tab==='plan'")
page.evaluate("widgetOpen('pending','','')")
assert page.evaluate("taskView==='Pending' && tab==='tasks'")
page.set_viewport_size({'width':390,'height':844})
page.evaluate("p.theme='amoled';day=today();render()")
tap('tab:tasks');tap('span:Day')
tap('pickList');tap('newList');fill('listName','Home');tap('makeList');snap('empty')
tap('add');fill('quickName','Laundry');assert not page.input_value('#quickDate');fill('quickDate',today);tap('noDate');page.get_by_text('Details and priority').click();page.check('#quickStar');tap('quickSave')
assert page.evaluate("db.items.at(-1).undated && db.items.at(-1).star")
tap('starred');assert 'Laundry' in page.inner_text('main')
page.locator('.listRail [role=tab]').filter(has_text='Home').click()
page.locator('main [data-a^="openTask:"]').first.click()
assert 'Won’t do' in page.inner_text('dialog')
page.locator('dialog [data-a^="refuse:"]').click()
assert page.evaluate("refused(db.items.at(-1),db.items.at(-1).start)")
page.locator('details.bucket summary').last.click()
page.locator('main [data-a^="reopen:"]').first.click()
assert not page.evaluate("refused(db.items.at(-1),db.items.at(-1).start)")
tap('add');fill('quickName','Weekly review');fill('quickDate',today);fill('quickTime','18:45');tap('moreTask')
page.select_option('#repeat','weekly')
page.get_by_text('Reminders and alarms').click()
page.check('#alarm')
fill('interval','7');fill('retries','2')
page.get_by_text('Icon and colour',exact=True).click()
page.locator('details.wheel summary').click()
page.locator('.disk').click(position={'x':140,'y':60})
page.fill('.wheel .hex','#87bfce');page.locator('.wheel .hex').blur()
assert page.input_value('#color')=='#87bfce'
snap('wheel')
tap('submit')
assert page.evaluate("db.items.at(-1).retries===2 && db.items.at(-1).interval===7 && db.items.at(-1).alarm")
tap('span:Day')
for span in ['Year','Quarter','Month','Week']:
 tap('span:'+span)
 assert 'Weekly review' not in page.inner_text('main')
tap('add');fill('quickName','Plan groceries');tap('quickSave')
assert page.evaluate("db.items.at(-1).scope==='Week' && !due(db.items.at(-1),today())")
page.evaluate("widgetOpen('weekly','','')")
assert 'Plan groceries' in page.inner_text('main')
tap('view:Pending')
page.evaluate("db.items.push({...newItem('task',add(today(),-1)),name:'Return books',group:'Home'});render()")
assert page.locator('.late').filter(has_text='Return books').is_visible()
snap('pending')
page.evaluate("db.items.pop();render()")
assert 'Plan groceries' in page.inner_text('main')
tap('span:Week')

for width in [320,375,390,600]:
 page.set_viewport_size({'width':width,'height':844})
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
 if width==390:snap('planner')
tap('tab:plan')
page.locator('.rail .event [data-a^="openTask:"]').filter(has_text='Weekly review').first.click()
assert page.locator('dialog [data-a^="tick:"]').count()==1
page.locator('dialog [data-a^="tick:"]').first.click()
assert page.evaluate('done(db.items.find(x=>x.name==="Weekly review"),today())')
page.evaluate("widgetOpen('dashboard','','7')")
assert 'Habit progress' in page.inner_text('dialog')
tap('close')
page.evaluate("widgetOpen('weekly','','')")
page.locator('main [data-a^="openTask:"]').filter(has_text='Plan groceries').click()
page.locator('dialog [data-a^="moveDate:"]').click()
page.locator('dialog [data-a^="moveOK:"]').click()
assert page.evaluate("!db.items.at(-1).scope && due(db.items.at(-1),today())")
page.evaluate("widgetOpen('lists','','8')")
assert page.locator('#filterList').is_visible()
tap('close')
page.evaluate("editor(habits()[0])")
page.uncheck('#agendaVisible')
tap('submit')
assert page.evaluate('habits()[0].agendaVisible===false')
page.set_viewport_size({'width':390,'height':844})
page.evaluate("""() => {
  p.theme='midnight';day=today();taskView='Planner';horizon='Lists';starsOnly=false;tab='tasks';
  planList='Community outreach';
  db.items=['Prepare portfolio','Send invitations','Review notes'].map((name,i)=>({...newItem('task'),name,group:planList,time:['09:00','','17:15'][i],details:['Refresh the project samples','Review the list before sending invitations.',''][i],star:i===1,color:['#70cfb1','#a3c4ff','#f3be78'][i]}));
  change(db.items[2],day,1);render();
}""")
snap('lists')
tap('pickList');snap('picker');tap('close')
tap('add');snap('newTask');tap('close')
tap('tab:plan');snap('agenda')
page.evaluate("act('block','12-30','30',db.items[1].id)")
tap('submit')
assert page.evaluate("db.items[1].time==='12:30' && db.items.length===3")
page.evaluate("db.items[1].time='';db.items.forEach(x=>change(x,day,1));render()")
tap('tab:tasks')
assert page.get_by_text('All tasks completed').is_visible()
snap('complete')
page.evaluate("change(db.items[1],day,0);render()")
page.evaluate("""() => {
  const x=db.items[1];x.name='An appointment with a long title on the weekly schedule';
  x.details='A single line of text.\\n'+'https://example.com/'.repeat(35);
  x.group=planList='A long project name that should stay readable on a small screen';
  render();
}""")
for width in [320,375,390,600]:
 page.set_viewport_size({'width':width,'height':844})
 for name in ['plan','tasks']:
  tap('tab:'+name)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,name)
  if name=='tasks':
   assert page.locator('.listRail [aria-selected=true]').bounding_box()['height']<65
  if width==320:snap('narrow-'+name)
page.evaluate(r"""taskInfo({...db.items[0],details:'**1\\. Example**\n[Open LinkedIn profile]\n(https://www.linkedin.com/in/example)\nhttps://example.org/a?b=2&c=3.\n<script>bad</script> [bad](javascript:bad)'},today())""")
assert page.locator('.notes a').count()==2
assert page.locator('.notes a').first.get_attribute('href')=='https://www.linkedin.com/in/example'
assert page.locator('.notes script').count()==0
tap('close');tap('options');tap('settings');tap('widgets')
page.check('#agendaDone')
assert page.evaluate("JSON.parse(localStorage.getItem('dawn')).settings.showAgendaDone")
assert not errors,errors
browser.close()
