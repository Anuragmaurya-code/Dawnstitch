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
            RemoteViews v=Widgets.render(c,cls,405,height);
            root=v.apply(c,new FrameLayout(c));
            float density=c.getResources().getDisplayMetrics().density;
            root.measure(View.MeasureSpec.makeMeasureSpec((int)(265*density),View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec((int)(height*density),View.MeasureSpec.EXACTLY));
            root.layout(0,0,root.getMeasuredWidth(),root.getMeasuredHeight());
            View panel=root.findViewById(R.id.panel);
            if(panel.getHeight()<40*density||panel.getHeight()>root.getHeight())throw new AssertionError("Invalid panel height");
            if(panel.getHeight()!=root.getHeight()||panel.getWidth()!=root.getWidth())throw new AssertionError("Transparent launcher space");
            LinearLayout content=root.findViewById(R.id.rows);
            View last=content.getChildAt(content.getChildCount()-1);
            if(last.getBottom()!=content.getHeight()||last.getHeight()<40*density)throw new AssertionError("Widget rows do not use their allocation");
            android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(root.getWidth(),panel.getHeight(),android.graphics.Bitmap.Config.ARGB_8888);
            root.draw(new android.graphics.Canvas(image));
            try(java.io.FileOutputStream out=new java.io.FileOutputStream(new java.io.File(c.getExternalFilesDir(null),cls.getSimpleName()+height+".png"))){
                image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);
            }catch(Exception ex){throw new RuntimeException(ex);}
        });
    }
    private void click(View v, int index, LocalDate d,double expected)throws Exception{
        if(v.getVisibility()!=View.VISIBLE||v.getWidth()==0||v.getHeight()==0)throw new AssertionError("Hidden widget action");
        runOnMainSync(()->{if(!v.performClick())throw new AssertionError("No click binding");});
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
          .put(item("Older","task").put("repeat","once").put("start",today.minusDays(2).toString()));
        Store.write(c,new JSONObject().put("settings",new JSONObject()).put("items",items).toString());
        FeedService.Rows factory=new FeedService.Rows(c);
        factory.onDataSetChanged();
        if(factory.getCount()!=120||!factory.entries.get(1).label.equals("1 pending task")||
           !factory.entries.get(4).day.equals(today.plusDays(1)))throw new AssertionError("Wrong agenda dates or pending count");
        runOnMainSync(()->{
            RemoteViews panel=new RemoteViews(c.getPackageName(),R.layout.schedule);
            panel.setTextViewText(R.id.dateTitle,"Tue 22");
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
        if(!Store.done(factory.entries.get(0).item,today))throw new AssertionError("Check-in did not refresh");
        Store.prefs(c).edit().putBoolean("lock",true).commit();
        try{factory.onDataSetChanged();if(factory.getCount()!=0)throw new AssertionError("Lock exposed plans");}
        finally{Store.prefs(c).edit().remove("lock").commit();}
    }
    @Override public void onStart(){
        Bundle result=new Bundle();
        c=getTargetContext();today=LocalDate.now();
        String original=Store.read(c);
        try{
            JSONObject data=new JSONObject().put("settings",new JSONObject().put("first",1))
                .put("items",new JSONArray().put(item("Study 📚","build").put("icon","📚")).put(item("Reading","measure").put("icon","🌿").put("time","14:00")));
            Store.write(c,data.toString());
            inflate(Widgets.Habits.class,340);
            click(root.findViewById(R.id.action),0,today,1);
            LinearLayout days=root.findViewById(R.id.days);
            click(days.getChildAt(5),0,today.minusDays(1),1);
            inflate(Widgets.Habits.class,110);
            if(!"📚  Study".contentEquals(((TextView)root.findViewById(R.id.label)).getText()))throw new AssertionError("Repeated icon");
            inflate(Widgets.Habits.class,320);
            inflate(Widgets.Timeline.class,280);
            click(root.findViewById(R.id.action),0,today,0);
            inflate(Widgets.Progress.class,110);
            click(root.findViewById(R.id.action),1,today,2);
            click(root.findViewById(R.id.undo),1,today,0);
            inflate(Widgets.History.class,110);
            inflate(Widgets.History.class,160);
            if(((ImageView)root.findViewById(R.id.chart)).getDrawable()==null)throw new AssertionError("Missing history");
            click(root.findViewById(R.id.action),0,today,1);
            JSONArray four=new JSONArray();
            for(int i=0;i<4;i++)four.put(item(new String[]{"Breakfast","Walk","Study","Review"}[i],"build")
                .put("icon",new String[]{"🍳","👟","📚","📝"}[i]).put("time",new String[]{"09:00","09:30","10:00","10:30"}[i]));
            Store.write(c,data.put("items",four).toString());
            inflate(Widgets.Timeline.class,300);
            LinearLayout rows=root.findViewById(R.id.rows);
            float dp=c.getResources().getDisplayMetrics().density;
            if(rows.getChildCount()!=4)throw new AssertionError("Missing consecutive rows");
            int end=0;
            for(int i=0;i<4;i++){
                View row=rows.getChildAt(i), icon=row.findViewById(R.id.rail);
                android.graphics.Rect bounds=new android.graphics.Rect();
                icon.getDrawingRect(bounds);
                rows.offsetDescendantRectToMyCoords(icon,bounds);
                if((i>0&&bounds.top-end<10*dp)||row.getBottom()>rows.getHeight())throw new AssertionError("Crowded or clipped timeline");
                end=bounds.bottom;
            }
            click(rows.getChildAt(3).findViewById(R.id.action),3,today,1);
            inflate(Widgets.Timeline.class,155);
            if(((LinearLayout)root.findViewById(R.id.rows)).getChildCount()!=2)throw new AssertionError("Compact agenda should page");
            JSONObject daily=item("Stretch","build");
            for(int offset:new int[]{12,3,1,0})daily.getJSONObject("logs").put(today.minusDays(offset).toString(),new JSONObject().put("v",1));
            Store.write(c,data.put("items",new JSONArray().put(daily)).toString());
            for(Class<?> type:new Class<?>[]{Widgets.Habits.class,Widgets.History.class}){
                inflate(type,165);
                String label=((TextView)root.findViewById(R.id.sub)).getText().toString();
                if(!"Streak  2 days".equals(label))throw new AssertionError("Wrong backfill streak: "+label);
                inflate(type,64);
            }
            inflate(Widgets.Timeline.class,64);
            inflate(Widgets.Timeline.class,320);
            checkFeed();
            result.putString("stream","WIDGET_CHECKS_PASSED");
        }catch(Throwable error){
            result.putString("stream",android.util.Log.getStackTraceString(error));
        }finally{
            Store.write(c,original);Store.refresh(c);
        }
        finish(Activity.RESULT_OK,result);
    }
}
