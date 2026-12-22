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
    public static class Agenda extends Widgets {}
    public static class Progress extends Widgets {}
    public static class History extends Widgets {}
    static final Class<?>[] TYPES={Habits.class,Agenda.class,Progress.class,History.class};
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
    @Override public void onReceive(Context c,Intent intent){
        String a=intent.getAction();
        if(a==null||!a.startsWith("org.dawnstitch.widget.")){super.onReceive(c,intent);return;}
        int id=intent.getIntExtra("widget",-1);
        String key="page"+id;
        if(intent.getBooleanExtra("next",false)){
            Store.prefs(c).edit().putInt(key,Store.prefs(c).getInt(key,0)+1).apply();
        }else if(intent.getStringExtra("issued").equals(LocalDate.now().toString())){
            try{Store.tick(c,intent.getStringExtra("item"),intent.getStringExtra("date"),intent.getIntExtra("dir",1));}
            catch(JSONException ignored){}
        }
        Store.refresh(c);
    }
    static PendingIntent action(Context c,Class<?> cls,int id,String item,LocalDate day,int sign){
        String now=LocalDate.now().toString();
        Intent i=new Intent(c,cls).setAction("org.dawnstitch.widget."+id+"."+item+"."+day+"."+sign+"."+now)
            .putExtra("next",item.isEmpty()).putExtra("item",item).putExtra("widget",id)
            .putExtra("date",day.toString()).putExtra("dir",sign).putExtra("issued",now)
            .addFlags(Intent.FLAG_RECEIVER_FOREGROUND);
        return PendingIntent.getBroadcast(c,id,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static String n(double v){return v==(long)v?Long.toString((long)v):Double.toString(v);}
    static void update(Context c,AppWidgetManager m,Class<?> cls,int id){
        int h=m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,160);
        m.updateAppWidget(id,render(c,cls,id,h));
    }
    static Bitmap grid(JSONObject x,LocalDate start,int color){
        Bitmap b=Bitmap.createBitmap(420,112,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(b);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        for(int i=0;i<70;i++){
            LocalDate d=start.minusWeeks(9).plusDays(i);
            int left=(i/7)*42,top=(i%7)*16;
            p.setColor(Store.done(x,d)?color:0xff38383a);
            canvas.drawRoundRect(left,top,left+38,top+13,3,3,p);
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
        for(Iterator<String> it=x.optJSONObject("logs").keys();it.hasNext();){
            LocalDate d=LocalDate.parse(it.next());
            if(d.isBefore(first)&&Store.done(x,d))first=d;
        }
        int run=0;
        for(LocalDate d=today;!d.isBefore(first);d=d.minusDays(1)){
            if(!Store.due(x,d)||Store.log(x,d).optBoolean("skip"))continue;
            if(Store.done(x,d))run++;else if(!d.equals(today))break;
        }
        return "Streak  "+run+(run==1?" day":" days");
    }
    static RemoteViews render(Context c,Class<?> cls,int id,int h){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
        LocalDate day=LocalDate.now();
        boolean agenda=cls==Agenda.class,progress=cls==Progress.class,history=cls==History.class;
        v.setTextViewText(R.id.title,agenda?"Plan timeline":progress?"Habit progress":history?"Habit card":"All habits");
        v.setOnClickPendingIntent(R.id.title,open);
        v.removeAllViews(R.id.rows);
        JSONObject db=Store.data(c);
        List<JSONObject> list=new ArrayList<>();
        if(!Store.locked(c))for(JSONObject x:Store.items(db)){
            if(!Store.due(x,day))continue;
            if(agenda?x.optString("time").isEmpty():!Store.habit(x))continue;
            if(progress&&!x.optString("kind").equals("measure"))continue;
            list.add(x);
        }
        if(agenda)list.sort(Comparator.comparing(x->x.optString("time")));
        boolean compact=(progress||history)&&h<150;
        if(compact){v.setViewVisibility(R.id.heading,8);v.setViewPadding(R.id.rows,0,0,0,0);}
        boolean shortRow=agenda||h<148;
        int count=history||progress?1:Math.max(1,Math.min(8,(h-49)/(shortRow?57:99)));
        int pages=(list.size()+count-1)/count,page=pages==0?0:Store.prefs(c).getInt("page"+id,0)%pages;
        v.setTextViewText(R.id.next,pages>1?(page+1)+"/"+pages+" ›":day.getDayOfMonth()+" "+day.getMonth().getDisplayName(java.time.format.TextStyle.SHORT,Locale.getDefault()));
        v.setOnClickPendingIntent(R.id.next,pages>1?action(c,cls,id,"",day,1):open);
        if(list.isEmpty()){
            RemoteViews r=new RemoteViews(c.getPackageName(),R.layout.row);
            r.setTextViewText(R.id.label,Store.locked(c)?"Unlock Dawnstitch":progress?"Add a measured goal":agenda?"Plan a time block":"Add a habit");
            r.setTextViewText(R.id.sub,"Open Dawnstitch");
            r.setViewVisibility(R.id.action,8);
            r.setOnClickPendingIntent(R.id.info,open);
            v.addView(R.id.rows,r);return v;
        }
        int first=db.optJSONObject("settings").optInt("first",1);
        LocalDate start=day.minusDays((day.getDayOfWeek().getValue()%7-first+7)%7);
        for(int j=page*count;j<Math.min(list.size(),(page+1)*count);j++){
            JSONObject x=list.get(j);
            String item=x.optString("id"),kind=x.optString("kind"),unit=x.optString("unit");
            int color=Color.parseColor(x.optString("color"));
            boolean measure="measure".equals(kind),note="note".equals(kind),hit=Store.done(x,day);
            RemoteViews r=new RemoteViews(c.getPackageName(),R.layout.row);
            r.setTextViewText(R.id.label,x.optString("icon")+"  "+x.optString("name"));
            String summary=agenda?x.optString("time")+"   ·   "+x.optInt("duration")+" min":streak(x,day,start);
            if(measure&&!agenda){
                double total=0;
                for(int i=0;i<7;i++)total+=Store.value(x,start.plusDays(i));
                summary=progress?"Week   "+n(Math.round(total*1000)/1000.0)+" "+unit:n(Store.value(x,day))+" / "+n(x.optDouble("goal"))+" "+unit;
            }
            r.setTextViewText(R.id.sub,summary);
            r.setTextColor(R.id.sub,color);
            r.setOnClickPendingIntent(R.id.info,open);
            r.setViewVisibility(R.id.action,note?8:0);
            r.setTextViewText(R.id.action,measure?"+"+n(x.optDouble("step")):hit?"✓":"○");
            r.setContentDescription(R.id.action,(measure?"Add to ":hit?"Undo ":"Complete ")+x.optString("name"));
            r.setTextColor(R.id.action,hit?0xff101010:color);
            r.setInt(R.id.action,"setBackgroundColor",hit?color:0xff353538);
            r.setOnClickPendingIntent(R.id.action,action(c,cls,id,item,day,1));
            if(measure){
                r.setViewVisibility(R.id.undo,0);
                r.setContentDescription(R.id.undo,"Subtract from "+x.optString("name"));
                r.setOnClickPendingIntent(R.id.undo,action(c,cls,id,item,day,-1));
            }
            if(compact&&pages>1)r.setOnClickPendingIntent(R.id.info,action(c,cls,id,"",day,1));
            if(history){
                r.setViewVisibility(R.id.chart,0);
                r.setImageViewBitmap(R.id.chart,grid(x,start,color));
                r.setOnClickPendingIntent(R.id.chart,open);
            }else if(!shortRow||progress){
                r.setViewVisibility(R.id.days,0);r.removeAllViews(R.id.days);
                for(int i=0;i<7;i++){
                    LocalDate d=progress?start.plusDays(i):day.minusDays(6-i);
                    RemoteViews cell=new RemoteViews(c.getPackageName(),R.layout.day);
                    boolean ok=Store.done(x,d);
                    cell.setTextViewText(R.id.dow,d.getDayOfWeek().getDisplayName(java.time.format.TextStyle.SHORT,Locale.getDefault()));
                    cell.setTextColor(R.id.dow,d.equals(day)?color:0xffbdbdbd);
                    cell.setTextViewText(R.id.mark,measure?n(Store.value(x,d)):ok?"✓":"·");
                    cell.setInt(R.id.mark,"setBackgroundColor",ok?color:0xff353538);
                    cell.setTextColor(R.id.mark,ok?0xff101010:Color.WHITE);
                    cell.setContentDescription(R.id.cell,x.optString("name")+" "+d);
                    if(!d.isAfter(day))cell.setOnClickPendingIntent(R.id.cell,action(c,cls,id,item,d,1));
                    r.addView(R.id.days,cell);
                }
            }
            v.addView(R.id.rows,r);
        }
        return v;
    }
}
