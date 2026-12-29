package org.dawnstitch;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.widget.*;
import java.time.*;
import java.util.*;
import org.json.*;

public class Widgets extends AppWidgetProvider {
    public static class Habits extends Widgets {}
    public static class Dashboard extends Widgets {}
    public static class Agenda extends Widgets {}
    public static class Progress extends Widgets {}
    public static class History extends Widgets {}
    public static class Lists extends Widgets {}
    static final Class<?>[] TYPES={Lists.class,Dashboard.class,Habits.class,Agenda.class,Progress.class,History.class};
    @Override public void onDeleted(Context c,int[] ids){
        android.content.SharedPreferences.Editor e=Store.prefs(c).edit();
        for(int id:ids)e.remove("page"+id).remove("dashboard"+id).remove("expanded"+id);
        e.apply();
    }
    static void pin(Context c,String type){
        AppWidgetManager mgr=AppWidgetManager.getInstance(c);
        for(Class<?> cls:TYPES)if(cls.getSimpleName().equals(type)){
            if(mgr.isRequestPinAppWidgetSupported())mgr.requestPinAppWidget(new ComponentName(c,cls),null,null);
            else Toast.makeText(c,"Add widgets from the launcher",Toast.LENGTH_LONG).show();
        }
    }
    static void refresh(Context c){
        AppWidgetManager mgr=AppWidgetManager.getInstance(c);
        for(Class<?> cls:TYPES)for(int id:mgr.getAppWidgetIds(new ComponentName(c,cls)))update(c,mgr,cls,id);
    }
    @Override public void onUpdate(Context c,AppWidgetManager mgr,int[] ids){
        for(int id:ids)update(c,mgr,getClass(),id);
    }
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,android.os.Bundle options){
        update(c,m,getClass(),id);
    }
    static String n(double v){return v==(long)v?Long.toString((long)v):Double.toString(v);}
    static void update(Context c,AppWidgetManager m,Class<?> cls,int id){
        m.updateAppWidget(id,FeedService.panel(c,id,cls.getSimpleName()));
        m.notifyAppWidgetViewDataChanged(id,R.id.feed);
    }
    static int readable(int color){
        // Dark custom accents need enough contrast on the widget surface.
        if(Color.luminance(color)>=0.32)return color;
        return Color.rgb(150+Color.red(color)*105/255,150+Color.green(color)*105/255,150+Color.blue(color)*105/255);
    }
    // Use a fixed-ratio bitmap for each state so hosts cannot stretch circles into bars.
    static Bitmap control(int color,boolean checked,boolean round,boolean number){
        Bitmap b=Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(b);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        float inset=round?18:6,r=round?30:21;
        p.setColor(checked?color:round?0x00000000:0xff253341);
        canvas.drawRoundRect(inset,inset,96-inset,96-inset,r,r,p);
        if(!checked){
            p.setColor(round?color:0xff3b4c5c);
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(round?5:3);
            canvas.drawRoundRect(inset,inset,96-inset,96-inset,r,r,p);
        }else if(!number){
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(round?5:6);
            p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeJoin(Paint.Join.ROUND);
            p.setColor(0xff12231b);
            float q=round?0.77f:1f;
            Path path=new Path();path.moveTo(48-17*q,48);path.lineTo(48-5*q,48+12*q);path.lineTo(48+18*q,48-12*q);
            canvas.drawPath(path,p);
        }
        return b;
    }
    static String displayName(JSONObject x){
        String name=x.optString("name").trim(),icon=x.optString("icon").trim();
        return icon.isEmpty()?name:name.replace(icon,"").trim().isEmpty()?name:name.replace(icon,"").trim();
    }
    static Bitmap grid(JSONObject x,LocalDate start,int color){
        Bitmap b=Bitmap.createBitmap(420,140,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(b);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        for(int i=0;i<147;i++){
            LocalDate d=start.minusWeeks(20).plusDays(i);
            if(d.isAfter(LocalDate.now()))continue;
            int left=(i/7)*20,top=(i%7)*20;
            p.setColor(Store.done(x,d)?color:Store.value(x,d)>0?(color&0xffffff)|0x88000000:0xff31404e);
            canvas.drawRoundRect(left+1,top+1,left+18,top+18,4,4,p);
        }
        return b;
    }
    static String streak(JSONObject x,LocalDate today,LocalDate start){
        if(x.optString("kind").equals("week")){
            int hits=0;
            for(int i=0;i<7;i++)if(Store.done(x,start.plusDays(i)))hits++;
            return hits+" / "+x.optInt("goal")+" days this week";
        }
        LocalDate first=LocalDate.parse(x.optString("start"));
        LocalDate anchor=first;
        for(Iterator<String> it=x.optJSONObject("logs").keys();it.hasNext();){
            LocalDate d=LocalDate.parse(it.next());
            if(d.isBefore(first)&&Store.done(x,d))first=d;
        }
        int run=0;
        for(LocalDate d=today;!d.isBefore(first);d=d.minusDays(1)){
            if(Store.log(x,d).optBoolean("skip"))continue;
            if(!Store.due(x,d) && !(d.isBefore(anchor)&&Store.scheduled(x,d,anchor)))continue;
            if(Store.done(x,d))run++;else if(!d.equals(today))break;
        }
        return "Streak  "+run+(run==1?" day":" days");
    }
    private static final int[] CELL={R.id.cell0,R.id.cell1,R.id.cell2,R.id.cell3,R.id.cell4,R.id.cell5,R.id.cell6};
    private static final int[] DOW={R.id.dow0,R.id.dow1,R.id.dow2,R.id.dow3,R.id.dow4,R.id.dow5,R.id.dow6};
    private static final int[] DOT={R.id.dot0,R.id.dot1,R.id.dot2,R.id.dot3,R.id.dot4,R.id.dot5,R.id.dot6};
    private static final int[] MARK={R.id.mark0,R.id.mark1,R.id.mark2,R.id.mark3,R.id.mark4,R.id.mark5,R.id.mark6};
    static RemoteViews habitRow(Context c,FeedService.Entry e,String mode,int first,int height){
        LocalDate day=e.day,start=day.minusDays((day.getDayOfWeek().getValue()%7-first+7)%7);
        JSONObject x=e.item;
        boolean progress=mode.equals("Progress"),history=mode.equals("History");
        String kind=x.optString("kind"),unit=x.optString("unit");
        int color=readable(Color.parseColor(x.optString("color")));
        boolean measure="measure".equals(kind),note="note".equals(kind),hit=Store.done(x,day);
        RemoteViews r=new RemoteViews(c.getPackageName(),R.layout.habit_entry);
        // Keep a full first row visible on small launchers. A single-cell tile keeps
        // the primary action, with daily history available by tapping the title.
        boolean tiny=height<104,smallChart=history&&height<134;
        int row=46+(tiny?0:history?(smallChart?45:68):47);
        int available=height-12;
        int perRow=available/Math.max(1,available/(row+5));
        float density=c.getResources().getDisplayMetrics().density;
        int pad=Math.round(Math.max(1,Math.min(15,(perRow-row)/2))*density);
        int edge=Math.round(7*density);
        r.setViewPadding(R.id.tile,edge,pad,edge,pad);
        String name=displayName(x);
        r.setTextViewText(R.id.label,x.optString("icon")+"  "+name);
        String summary=streak(x,day,start);
        if(measure){
            double total=0;
            for(int i=0;i<7;i++)total+=Store.value(x,start.plusDays(i));
            summary=progress?"Week   "+n(Math.round(total*1000)/1000.0)+" "+unit:n(Store.value(x,day))+" / "+n(x.optDouble("goal"))+" "+unit;
        }
        r.setTextViewText(R.id.sub,summary);
        r.setTextColor(R.id.sub,0xffb9cbd8);
        r.setOnClickFillInIntent(R.id.info,e.intent("item"));
        r.setViewVisibility(R.id.action,note?8:0);
        r.setImageViewBitmap(R.id.button,control(color,hit,false,measure));
        r.setTextViewText(R.id.increment,measure?"+"+n(x.optDouble("step")):"");
        r.setContentDescription(R.id.action,(measure?"Add to ":hit?"Undo ":"Complete ")+x.optString("name"));
        r.setTextColor(R.id.increment,hit?0xff101010:color);

        r.setOnClickFillInIntent(R.id.action,e.intent("tick"));
        r.setViewVisibility(R.id.undo,measure?0:8);
        if(measure){
            r.setContentDescription(R.id.undo,"Subtract from "+x.optString("name"));
            r.setOnClickFillInIntent(R.id.undo,e.intent("subtract"));
        }
        r.setViewVisibility(R.id.chart,history&&!tiny&&!smallChart?0:8);
        r.setViewVisibility(R.id.chartSmall,history&&!tiny&&smallChart?0:8);
        r.setViewVisibility(R.id.days,!history&&!tiny?0:8);
        if(tiny)return r;
        if(history){
            int chart=smallChart?R.id.chartSmall:R.id.chart;
            r.setImageViewBitmap(chart,grid(x,start,color));
            r.setOnClickFillInIntent(chart,e.intent("item"));
        }else{
            for(int i=0;i<7;i++){
                LocalDate d=progress?start.plusDays(i):day.minusDays(6-i);
                boolean ok=Store.done(x,d);
                r.setTextViewText(DOW[i],d.getDayOfWeek().getDisplayName(java.time.format.TextStyle.SHORT,Locale.getDefault()));
                r.setTextColor(DOW[i],d.equals(day)?color:0xffb9cbd8);
                r.setTextViewText(MARK[i],measure?n(Store.value(x,d)):"");
                r.setImageViewBitmap(DOT[i],control(color,ok,false,measure));
                r.setTextColor(MARK[i],ok?0xff101010:Color.WHITE);
                r.setContentDescription(CELL[i],x.optString("name")+" "+d);
                r.setOnClickFillInIntent(CELL[i],d.isAfter(day)?e.intent("item"):e.intent("tick").putExtra("date",d.toString()));
            }
        }
        return r;
    }
}
