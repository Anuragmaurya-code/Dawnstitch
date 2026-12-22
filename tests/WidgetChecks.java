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
    @Override public void onStart(){
        Bundle result=new Bundle();
        c=getTargetContext();today=LocalDate.now();
        String original=Store.read(c);
        try{
            JSONObject data=new JSONObject().put("settings",new JSONObject().put("first",1))
                .put("items",new JSONArray().put(item("Study","build")).put(item("Reading","measure")));
            Store.write(c,data.toString());
            inflate(Widgets.Habits.class,340);
            click(root.findViewById(R.id.action),0,today,1);
            LinearLayout days=root.findViewById(R.id.days);
            click(days.getChildAt(5),0,today.minusDays(1),1);
            inflate(Widgets.Agenda.class,280);
            click(root.findViewById(R.id.action),0,today,0);
            inflate(Widgets.Progress.class,110);
            click(root.findViewById(R.id.action),1,today,2);
            click(root.findViewById(R.id.undo),1,today,0);
            inflate(Widgets.History.class,110);
            if(((ImageView)root.findViewById(R.id.chart)).getDrawable()==null)throw new AssertionError("Missing history");
            click(root.findViewById(R.id.action),0,today,1);
            result.putString("stream","WIDGET_CHECKS_PASSED");
        }catch(Throwable error){
            result.putString("stream",android.util.Log.getStackTraceString(error));
        }finally{
            Store.write(c,original);Store.refresh(c);
        }
        finish(Activity.RESULT_OK,result);
    }
}
