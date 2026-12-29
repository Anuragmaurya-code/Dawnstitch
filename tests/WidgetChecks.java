package org.dawnstitch;

import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.time.LocalDate;
import org.json.*;

/** Test-only instrumentation. Inflate the real RemoteViews and dispatch their actual PendingIntents. */
public final class WidgetChecks extends Instrumentation {
    private Context c;
    private LocalDate today;
    private View root;
    @Override public void onCreate(Bundle args){super.onCreate(args);start();}
    private JSONObject item(String id,String kind)throws Exception{
        return new JSONObject().put("id",id).put("name",id).put("kind",kind).put("icon","A")
            .put("goal",kind.equals("measure")?8:1).put("step",2).put("unit","pages")
            .put("start",today.toString()).put("end","").put("repeat","daily").put("days",new JSONArray())
            .put("time","09:00").put("duration",30).put("color","#83cf91")
            .put("logs",new JSONObject()).put("steps",new JSONArray()).put("alarms",new JSONArray());
    }
    private void inflate(Class<?> cls,int height){
        runOnMainSync(()->{
            FeedService.Rows factory=new FeedService.Rows(c);
            factory.mode=cls.getSimpleName();
            factory.height=height;
            factory.onDataSetChanged();
            RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.schedule);
            v.setViewVisibility(R.id.feedHeader,View.GONE);
            RemoteViews.RemoteCollectionItems.Builder rows=new RemoteViews.RemoteCollectionItems.Builder();
            for(int j=0;j<factory.getCount();j++)rows.addItem(j,factory.getViewAt(j));
            v.setRemoteAdapter(R.id.feed,rows.build());
            FeedService.bind(c,405,v);
            root=v.apply(c,new android.appwidget.AppWidgetHostView(c));
            float density=c.getResources().getDisplayMetrics().density;
            root.measure(View.MeasureSpec.makeMeasureSpec((int)(265*density),View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec((int)(height*density),View.MeasureSpec.EXACTLY));
            root.layout(0,0,root.getMeasuredWidth(),root.getMeasuredHeight());
            View panel=root;
            if(panel.getHeight()<40*density||panel.getHeight()>root.getHeight())throw new AssertionError("Invalid panel height");
            if(panel.getHeight()!=root.getHeight()||panel.getWidth()!=root.getWidth())throw new AssertionError("Transparent launcher space");
            ListView content=root.findViewById(R.id.feed);
            if(content.getChildCount()==0||content.getHeight()<40*density)throw new AssertionError("Missing collection");
            if((height==110||height==64)&&content.getChildAt(0).getBottom()>content.getHeight()+2)
                throw new AssertionError(cls.getSimpleName()+" first row clipped at "+height+"dp ("+content.getChildAt(0).getBottom()+" vs "+content.getHeight()+")");
            if(height==110&&factory.getCount()>1&&!content.canScrollVertically(1))throw new AssertionError("Cannot scroll habits");
            android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(root.getWidth(),panel.getHeight(),android.graphics.Bitmap.Config.ARGB_8888);
            root.draw(new android.graphics.Canvas(image));
            try(java.io.FileOutputStream out=new java.io.FileOutputStream(new java.io.File(c.getExternalFilesDir(null),cls.getSimpleName()+height+".png"))){
                image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);
            }catch(Exception ex){throw new RuntimeException(ex);}
        });
    }
    // ListView children can be RemoteViews namespace roots. Search within each row.
    private View inside(View view,int id){
        if(view.getId()==id)return view;
        if(view instanceof ViewGroup){
            ViewGroup group=(ViewGroup)view;
            for(int i=0;i<group.getChildCount();i++){
                View child=inside(group.getChildAt(i),id);
                if(child!=null)return child;
            }
        }
        return null;
    }
    private void click(View v, int index, LocalDate d,double expected)throws Exception{
        if(v.getVisibility()!=View.VISIBLE||v.getWidth()==0||v.getHeight()==0)throw new AssertionError("Hidden widget action");
        runOnMainSync(()->{if(!v.performClick())throw new AssertionError("No click binding on "+v.getResources().getResourceEntryName(v.getId()));});
        for(int i=0;i<60;i++){
            Thread.sleep(100);
            if(Store.value(Store.items(Store.data(c)).get(index),d)==expected)return;
        }
        throw new AssertionError("Wrong widget value for "+index+" on "+d+", expected "+expected);
    }
    private void checkFeed() throws Exception {
        JSONArray items=new JSONArray()
          .put(item("Read","task").put("time","").put("color","#b4caff"))
          .put(item("Focus","task").put("color","#a8e6cc"))
          .put(item("Plan tomorrow","task").put("time","21:00").put("color","#ffab89"))
          .put(item("Older","task").put("repeat","once").put("start",today.minusDays(400).toString()))
          .put(item("Hidden","build").put("agendaVisible",false));
        Store.write(c,new JSONObject().put("settings",new JSONObject()).put("items",items).toString());
        FeedService.Rows factory=new FeedService.Rows(c);
        factory.onDataSetChanged();
        factory.compact=true;
        if(factory.getCount()!=120||!factory.entries.get(1).label.equals("1 pending task")||
           !factory.entries.get(4).day.equals(today.plusDays(1)))throw new AssertionError("Wrong agenda dates or pending count");
        runOnMainSync(()->{
            RemoteViews panel=new RemoteViews(c.getPackageName(),R.layout.schedule);
            panel.setTextViewText(R.id.dateTitle,today.format(java.time.format.DateTimeFormatter.ofPattern("EEE d")));
            RemoteViews.RemoteCollectionItems.Builder data=new RemoteViews.RemoteCollectionItems.Builder();
            for(int i=0;i<20;i++)data.addItem(i,factory.getViewAt(i));
            panel.setRemoteAdapter(R.id.feed,data.build());
            android.appwidget.AppWidgetHostView host=new android.appwidget.AppWidgetHostView(c);
            View view=panel.apply(c,host);
            float dp=c.getResources().getDisplayMetrics().density;
            int w=View.MeasureSpec.makeMeasureSpec((int)(132*dp),View.MeasureSpec.EXACTLY);
            int h=View.MeasureSpec.makeMeasureSpec((int)(540*dp),View.MeasureSpec.EXACTLY);
            view.measure(w,h);
            view.layout(0,0,view.getMeasuredWidth(),view.getMeasuredHeight());
            ListView list=view.findViewById(R.id.feed);
            if(!list.canScrollVertically(1)||list.getChildCount()<3)throw new AssertionError("Agenda not scrollable");
            android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(view.getWidth(),view.getHeight(),android.graphics.Bitmap.Config.ARGB_8888);
            view.draw(new android.graphics.Canvas(image));
            try(java.io.FileOutputStream out=new java.io.FileOutputStream(new java.io.File(c.getExternalFilesDir(null),"Scrollable.png"))){
                image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);
            }catch(Exception ex){throw new RuntimeException(ex);}
            list.scrollListBy((int)(290*dp));
            if(list.getFirstVisiblePosition()<1)throw new AssertionError("List did not advance");
        });
        Store.tick(c,"Read",today.toString(),1);
        factory.onDataSetChanged();
        if(factory.getCount()!=119||factory.entries.stream().anyMatch(e->e.day.equals(today)&&"Read".equals(e.label))||
            factory.entries.stream().noneMatch(e->e.day.equals(today.plusDays(1))&&"Read".equals(e.label)))throw new AssertionError("Agenda completion filter");
        JSONObject prefs=Store.data(c);
        prefs.getJSONObject("settings").put("showAgendaDone",true);
        Store.write(c,prefs.toString());
        factory.onDataSetChanged();
        if(!Main.linkedInHost("www.linkedin.com")||Main.linkedInHost("linkedin.com.example.org"))throw new AssertionError("Profile routing");
        if(!Store.done(factory.entries.get(0).item,today))throw new AssertionError("Check-in did not refresh");
        Store.prefs(c).edit().putBoolean("lock",true).commit();
        try{factory.onDataSetChanged();if(factory.getCount()!=0)throw new AssertionError("Lock exposed plans");}
        finally{Store.prefs(c).edit().remove("lock").commit();}
    }
    private void capture(FeedService.Rows rows,String title,int width,int height,String filename){
        runOnMainSync(()->{
            RemoteViews panel=new RemoteViews(c.getPackageName(),R.layout.schedule);
            panel.setTextViewText(R.id.dateTitle,title);
            RemoteViews.RemoteCollectionItems.Builder list=new RemoteViews.RemoteCollectionItems.Builder();
            for(int i=0;i<rows.getCount();i++)list.addItem(i,rows.getViewAt(i));
            panel.setRemoteAdapter(R.id.feed,list.build());
            FeedService.bind(c,733,panel);
            View view=root=panel.apply(c,new android.appwidget.AppWidgetHostView(c));
            float dp=c.getResources().getDisplayMetrics().density;
            view.measure(View.MeasureSpec.makeMeasureSpec((int)(width*dp),View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec((int)(height*dp),View.MeasureSpec.EXACTLY));
            view.layout(0,0,view.getMeasuredWidth(),view.getMeasuredHeight());
            android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(view.getWidth(),view.getHeight(),android.graphics.Bitmap.Config.ARGB_8888);
            view.draw(new android.graphics.Canvas(image));
            try(java.io.FileOutputStream out=new java.io.FileOutputStream(new java.io.File(c.getExternalFilesDir(null),filename))){
                image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);
            }catch(Exception ex){throw new RuntimeException(ex);}
        });
    }
    private void checkPeriods() throws Exception {
        LocalDate anchor=LocalDate.of(2026,12,29);
        JSONArray items=new JSONArray();
        for(String[] entry:new String[][]{
            {"Week","2027-01-03"},{"Week","2026-12-27"},{"Month","2026-12-01"},{"Month","2027-01-01"},
            {"Quarter","2026-10-01"},{"Quarter","2026-09-30"},{"Year","2026-01-01"},{"Year","2027-01-01"}})
            items.put(item(entry[0]+entry[1],"task").put("scope",entry[0]).put("undated",true)
                .put("start",entry[1]).put("repeat","once"));
        items.put(item("Only in custom list","task").put("group","Week").put("undated",true).put("star",true));
        items.put(item("Today only","task").put("start",anchor.toString()).put("repeat","once"));
        items.put(item("Already done","task").put("group","Week").put("undated",true).put("start",anchor.toString())
            .put("logs",new JSONObject().put(anchor.toString(),new JSONObject().put("v",1))));
        items.put(item("Skipped","task").put("group","Week").put("undated",true).put("start",anchor.toString())
            .put("logs",new JSONObject().put(anchor.toString(),new JSONObject().put("skip",true))));
        java.util.List<JSONObject> tasks=Store.items(new JSONObject().put("items",items));
        for(String[] entry:new String[][]{
            {"Week","Week2027-01-03"},{"Month","Month2026-12-01"},{"Quarter","Quarter2026-10-01"},
            {"Year","Year2026-01-01"},{"Day","Today only"},{"Named","Only in custom list"},{"Starred","Only in custom list"}}){
            FeedService.ListFilter filter=new FeedService.ListFilter(new JSONObject().put("section",entry[0]).put("list","Week"));
            java.util.List<FeedService.Entry> rows=FeedService.tasks(tasks,anchor,"",false,filter,1);
            if(rows.size()!=1||!rows.get(0).item.optString("id").equals(entry[1]))throw new AssertionError("Mixed section "+entry[0]);
            if(entry[0].equals("Week")){
                rows=FeedService.tasks(tasks,anchor,"",false,filter,0);
                if(rows.size()!=1||!rows.get(0).item.optString("id").equals("Week2026-12-27"))throw new AssertionError("Sunday start");
            }
        }
        FeedService.ListFilter done=new FeedService.ListFilter(new JSONObject().put("list","Week").put("completed",true));
        if(FeedService.tasks(tasks,anchor,"",false,done,1).size()!=2)throw new AssertionError("Show completed or skip");
        if(!FeedService.tasks(tasks,anchor,"",false,new FeedService.ListFilter(null),1).isEmpty())throw new AssertionError("Missing list showed everything");
    }
    private String evaluate(android.webkit.WebView web,String script) throws Exception {
        java.util.concurrent.BlockingQueue<String> results=new java.util.concurrent.LinkedBlockingQueue<>();
        runOnMainSync(()->web.evaluateJavascript(script,v->results.offer(String.valueOf(v))));
        return results.poll(6,java.util.concurrent.TimeUnit.SECONDS);
    }
    private void checkWidgetPicker(android.webkit.WebView web) throws Exception {
        try{
            for(String pair:new String[]{"733:Week","734:Month","733:Quarter"}){
                String[] parts=pair.split(":");
                String id=parts[0],target=parts[1];
                String js="(()=>{widgetOpen('lists','','"+id+"');"+
                    "document.querySelector('#filterList [value="+target+"]').click();"+
                    "document.querySelector('[data-a=saveWidgetList]').click();return !sheet.open;})()";
                if(!"true".equals(evaluate(web,js)))throw new AssertionError("Picker did not save "+pair);
                FeedService.ListFilter selected=FeedService.listFilter(c,Integer.parseInt(id));
                if(!selected.section.equals(target)||!selected.title().equals(target+" plan"))throw new AssertionError("Wrong heading "+pair);
                String verify="(()=>{widgetOpen('lists','','"+id+"');let chosen=document.querySelector('#filterList :checked').value;"+
                    "widgetOpen('listAdd','','"+id+"');return chosen==='"+target+"' && val('scope')===chosen;})()";
                if(!"true".equals(evaluate(web,verify)))throw new AssertionError("Picker or + lost selection "+pair);
            }
            if(FeedService.listFilter(c,733).revision!=2||!FeedService.listFilter(c,734).section.equals("Month"))
                throw new AssertionError("List widget settings leaked between copies");
            String named="(()=>{db.lists=['Week'];widgetOpen('lists','','734');"+
                "document.querySelector('#filterList [data-list=Week]').click();"+
                "document.querySelector('#includeDone').click();document.querySelector('[data-a=saveWidgetList]').click();"+
                "widgetOpen('listAdd','','734');return planList==='Week' && val('quickList')==='0' && !val('scope');})()";
            if(!"true".equals(evaluate(web,named)))throw new AssertionError("Custom list shares a name with a period");
            FeedService.ListFilter selected=FeedService.listFilter(c,734);
            if(!selected.completed||!selected.title().equals("Week")||!"Named".equals(selected.section)
                ||FeedService.listFilter(c,733).completed)throw new AssertionError("Custom list or completion preferences leaked");
        }finally{
            evaluate(web,"closeSheet()");
            Store.prefs(c).edit().remove("dashboard733").remove("dashboard734").commit();
        }
    }
    private void checkLists() throws Exception {
        JSONObject data=new JSONObject().put("settings",new JSONObject());
        JSONArray tasks=new JSONArray();
        for(int i=0;i<8;i++)tasks.put(item("Outreach "+i,"task").put("name","Community outreach").put("group","Outreach")
            .put("repeat","once").put("time","").put("start",today.plusDays(i-1).toString()).put("color","#90cbff"));
        tasks.put(item("Outside","task"));
        Store.write(c,data.put("items",tasks).toString());
        Store.prefs(c).edit().putString("dashboard733",new JSONObject().put("list","Outreach").toString()).commit();
        FeedService.Rows rows=new FeedService.Rows(c);
        rows.mode="Lists";
        rows.widgetId=733;
        rows.onDataSetChanged();
        if(rows.getCount()!=8||!rows.entries.get(0).late)throw new AssertionError("List filter or overdue state");
        capture(rows,"Outreach  ▾",260,243,"Lists.png");
        if(!root.findViewById(R.id.feed).canScrollVertically(1))throw new AssertionError("List not scrollable");
        click(inside(root,R.id.checkItem),0,today.minusDays(1),1);
        rows.onDataSetChanged();
        if(rows.getCount()!=7)throw new AssertionError("List did not remove completed row");
        Store.prefs(c).edit().remove("dashboard733").commit();
    }
    private void dashboardAndAlarms() throws Exception {
        JSONObject task=item("Laundry","task").put("time","").put("undated",true).put("repeat","once");
        JSONObject timed=item("Study","task").put("alarm",true).put("interval",7).put("retries",2).put("repeat","once");
        JSONObject habit=item("Read","measure").put("icon","📖");
        JSONObject data=new JSONObject().put("settings",new JSONObject().put("first",1).put("snapshots",true))
            .put("items",new JSONArray().put(task).put(timed).put(habit));
        Store.write(c,data.toString());
        Snapshots.keep(c,data.toString());
        if(!Snapshots.get(c,(int)(today.toEpochDay()%7)).equals(data.toString()))throw new AssertionError("Missing daily copy");
        FeedService.Rows rows=new FeedService.Rows(c);
        rows.dashboardId=123;
        rows.onDataSetChanged();
        boolean late=false,progress=false;
        for(int i=0;i<rows.getCount();i++){
            FeedService.Entry e=rows.entries.get(i);
            if(e.label.contains("Laundry")&&e.late)late=true;
            if(e.label.contains("Read")&&e.progress>=0)progress=true;
        }
        if(!late||!progress)throw new AssertionError("Dashboard missing undated task or habit bar");
        capture(rows,"Today  ▾",280,458,"Dashboard.png");
        Store.prefs(c).edit().putBoolean("lock",true).commit();
        try{rows.onDataSetChanged();if(rows.getCount()!=0)throw new AssertionError("Locked dashboard leaked data");}
        finally{Store.prefs(c).edit().remove("lock").commit();}
        Clock.channels(c);
        Clock.Entry event=Clock.entries(c,today).get(0);
        if(!event.alarm||event.retries!=2||event.interval!=7)throw new AssertionError("Alarm settings");
        Alerts.post(c,event,0);
        String key=Alerts.PREFIX+event.token();
        android.service.notification.StatusBarNotification shown=null;
        for(int wait=0;wait<30&&shown==null;wait++){
            Thread.sleep(100);
            for(android.service.notification.StatusBarNotification n:c.getSystemService(NotificationManager.class).getActiveNotifications())
                if(key.equals(n.getTag()))shown=n;
        }
        if(shown==null||shown.getNotification().actions.length!=3||!shown.isOngoing())
            throw new AssertionError("Missing persistent alarm controls");
        Intent action=new Intent().putExtra("key",key);
        Alerts.handle(c,action.putExtra("op","snooze"));
        JSONObject state=Alerts.current(c,key);
        if(state==null||state.optLong("next")-System.currentTimeMillis()<410000)throw new AssertionError("Snooze interval");
        Alerts.retry(c,state.optLong("next")+1);
        Alerts.handle(c,action.putExtra("op","dismiss"));
        if(Alerts.current(c,key)!=null||Store.done(Store.items(Store.data(c)).get(1),today))throw new AssertionError("Dismissed task completed");
        Alerts.post(c,event,2);
        if(Alerts.current(c,key).optLong("next")!=0)throw new AssertionError("Retry past limit");
        Alerts.retry(c,Alerts.current(c,key).optLong("quietAt")+1);
        if(Alerts.current(c,key).has("quietAt"))throw new AssertionError("Alarm did not quiet");
        Alerts.handle(c,action.putExtra("op","complete"));
        Alerts.handle(c,action);
        if(!Store.done(Store.items(Store.data(c)).get(1),today)||!Clock.entries(c,today).isEmpty())throw new AssertionError("Complete is not idempotent");
        LocalDate recent=java.time.LocalDateTime.now().minusMinutes(1).toLocalDate();
        String stamp=java.time.LocalTime.now().minusMinutes(1).format(java.time.format.DateTimeFormatter.ofPattern("HH:mm"));
        JSONObject missed=item("Recovery","task").put("repeat","once").put("start",recent.toString()).put("time",stamp).put("alarm",true);
        JSONObject recovered=Store.data(c);recovered.getJSONArray("items").put(missed);
        Store.write(c,recovered.toString());
        Store.prefs(c).edit().putLong("nextAlarm",System.currentTimeMillis()-125000).commit();
        Clock.schedule(c);
        if(Alerts.keys(c).isEmpty())throw new AssertionError("Overdue alarm lost on refresh");
        for(String token:Alerts.keys(c))Alerts.cancel(c,token);
        Store.tick(c,"Laundry",today.toString(),1);
        rows.onDataSetChanged();
        for(FeedService.Entry e:rows.entries)if(e.label.contains("Laundry"))throw new AssertionError("Completed item still visible");
        Store.prefs(c).edit().putBoolean("expanded123",true).commit();
        rows.onDataSetChanged();
        if(!rows.entries.stream().anyMatch(e->e.label.contains("Laundry")))throw new AssertionError("Expand complete");
    }
    // Exercise a WebView tap, not just the markup. Stop all outgoing VIEW intents
    // inside this test process so no external app receives any test data.
    private void checkProfileLink() throws Exception {
        Store.write(c,"");
        Activity main=startActivitySync(new Intent(c,Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        java.util.concurrent.BlockingQueue<Intent> routes=new java.util.concurrent.LinkedBlockingQueue<>();
        ActivityMonitor monitor=new ActivityMonitor(){
            @Override public ActivityResult onStartActivity(Intent intent){
                if(!Intent.ACTION_VIEW.equals(intent.getAction()))return null;
                routes.add(new Intent(intent));
                return new ActivityResult(Activity.RESULT_CANCELED,null);
            }
        };
        addMonitor(monitor);
        try{
            String url="https://www.linkedin.com/in/dawnstitch-example";
            String description="**1\\. Example**\n[Open LinkedIn profile]\n("+url+")";
            android.webkit.WebView[] target=new android.webkit.WebView[1];
            runOnMainSync(()->target[0]=(android.webkit.WebView)((ViewGroup)main.findViewById(android.R.id.content)).getChildAt(0));
            android.webkit.WebView web=target[0];
            String script="(()=>{if(typeof taskInfo!=='function')return null;"+
                "if(!document.querySelector('.noteLink')){taskInfo({...newItem('task'),name:'Test',details:"+
                JSONObject.quote(description)+"},today());return null;}"+
                "const r=document.querySelector('.noteLink').getBoundingClientRect();"+
                "return [(r.left+r.width/2)*devicePixelRatio,(r.top+r.height/2)*devicePixelRatio]})()";
            JSONArray position=null;
            for(int i=0;i<80&&position==null;i++){
                Thread.sleep(150);
                java.util.concurrent.BlockingQueue<String> values=new java.util.concurrent.LinkedBlockingQueue<>();
                runOnMainSync(()->web.evaluateJavascript(script,v->values.offer(String.valueOf(v))));
                String result=values.poll(2,java.util.concurrent.TimeUnit.SECONDS);
                if(result!=null&&result.startsWith("["))position=new JSONArray(result);
            }
            if(position==null||!routes.isEmpty())throw new AssertionError("Missing link or unsolicited navigation");
            float x=(float)position.getDouble(0),y=(float)position.getDouble(1);
            long down=SystemClock.uptimeMillis();
            for(int action:new int[]{MotionEvent.ACTION_DOWN,MotionEvent.ACTION_UP}){
                MotionEvent event=MotionEvent.obtain(down,SystemClock.uptimeMillis(),action,x,y,0);
                event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
                runOnMainSync(()->web.dispatchTouchEvent(event));
                event.recycle();
                Thread.sleep(60);
            }
            Intent opened=routes.poll(5,java.util.concurrent.TimeUnit.SECONDS);
            if(opened==null||!"com.linkedin.android".equals(opened.getPackage())||!url.equals(opened.getDataString()))
                throw new AssertionError("Profile tap routed to "+opened);
            checkWidgetPicker(web);
        }finally{
            removeMonitor(monitor);
            runOnMainSync(main::finish);
            waitForIdleSync();
        }
    }
    @Override public void onStart(){
        Bundle result=new Bundle();
        c=getTargetContext();today=LocalDate.now();
        String original=Store.read(c);
        try{
            JSONObject data=new JSONObject().put("settings",new JSONObject().put("first",1))
                .put("items",new JSONArray().put(item("Study 📚","build").put("icon","📚")).put(item("Reading","measure").put("icon","🌿").put("time","14:00")));
            Store.write(c,data.toString());
            inflate(Widgets.Habits.class,265);
            inflate(Widgets.Habits.class,340);
            click(inside(root,R.id.action),0,today,1);
            LinearLayout days=(LinearLayout)inside(root,R.id.days);
            click(days.getChildAt(5),0,today.minusDays(1),1);
            inflate(Widgets.Habits.class,110);
            if(!"📚  Study".contentEquals(((TextView)inside(root,R.id.label)).getText()))throw new AssertionError("Repeated icon");
            inflate(Widgets.Habits.class,320);
            click(inside(root,R.id.action),0,today,0);
            inflate(Widgets.Progress.class,110);
            click(inside(root,R.id.action),1,today,2);
            click(inside(root,R.id.undo),1,today,0);
            inflate(Widgets.History.class,110);
            inflate(Widgets.History.class,160);
            if(((ImageView)inside(root,R.id.chart)).getDrawable()==null)throw new AssertionError("Missing history");
            click(inside(root,R.id.action),0,today,1);
            JSONObject daily=item("Stretch","build");
            for(int offset:new int[]{12,3,1,0})daily.getJSONObject("logs").put(today.minusDays(offset).toString(),new JSONObject().put("v",1));
            Store.write(c,data.put("items",new JSONArray().put(daily)).toString());
            for(Class<?> type:new Class<?>[]{Widgets.Habits.class,Widgets.History.class}){
                inflate(type,165);
                String label=((TextView)inside(root,R.id.sub)).getText().toString();
                if(!"Streak  2 days".equals(label))throw new AssertionError("Wrong backfill streak: "+label);
                inflate(type,64);
            }
            if(Widgets.TYPES.length!=6)throw new AssertionError("Unexpected widget count");
            JSONObject ref=item("Weekly","task").put("scope","Week").put("group","Home").put("undated",true).put("repeat","once");
            Store.write(c,data.put("items",new JSONArray().put(ref).put(item("Other","task"))).toString());
            if(Clock.weekly(data,today).size()!=1||FeedService.tasks(Store.items(data),today,"Home",false).size()!=1||Store.due(ref,today))throw new AssertionError("Weekly reference leaked");
            ref.getJSONObject("logs").put(today.toString(),new JSONObject().put("skip",true));
            if(!Clock.weekly(data,today).isEmpty()||!FeedService.tasks(Store.items(data),today,"Home",false).isEmpty())throw new AssertionError("Skipped task still pending");
            checkFeed();
            checkPeriods();
            checkLists();
            dashboardAndAlarms();
            checkProfileLink();
            result.putString("stream","WIDGET_CHECKS_PASSED");
        }catch(Throwable error){
            result.putString("stream",android.util.Log.getStackTraceString(error));
        }finally{
            Store.write(c,original);Store.refresh(c);
        }
        finish(Activity.RESULT_OK,result);
    }
}
