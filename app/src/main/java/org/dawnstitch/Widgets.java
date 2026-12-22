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
        if(a!=null&&a.startsWith("org.dawnstitch.widget.")){
            int id=intent.getIntExtra("widget",-1);
            String key="page"+id;
            if(intent.getBooleanExtra("next",false)){
                Store.prefs(c).edit().putInt(key,Store.prefs(c).getInt(key,0)+1).apply();
            }else try{Store.tick(c,intent.getStringExtra("item"),intent.getStringExtra("date"));}
            catch(JSONException ignored){}
            Store.refresh(c);
        }else super.onReceive(c,intent);
    }
    static PendingIntent action(Context c,Class<?> cls,int id,String item){
        String date=LocalDate.now().toString();
        Intent i=new Intent(c,cls).setAction("org.dawnstitch.widget."+id+"."+item+"."+date)
            .putExtra("next",item.isEmpty()).putExtra("item",item).putExtra("widget",id).putExtra("date",date);
        return PendingIntent.getBroadcast(c,id,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void row(Context c,RemoteViews root,String s,PendingIntent tap,int color){
        RemoteViews r=new RemoteViews(c.getPackageName(),R.layout.row);
        r.setTextViewText(R.id.label,s);r.setTextColor(R.id.label,color);
        r.setOnClickPendingIntent(R.id.label,tap);root.addView(R.id.rows,r);
    }
    static String n(double v){return v==(long)v?Long.toString((long)v):Double.toString(v);}
    static void update(Context c,AppWidgetManager m,Class<?> cls,int id){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
        v.setTextViewText(R.id.title,"◒  "+cls.getSimpleName());
        v.setOnClickPendingIntent(R.id.title,open);
        v.setOnClickPendingIntent(R.id.next,action(c,cls,id,""));
        v.removeAllViews(R.id.rows);
        LocalDate day=LocalDate.now();
        boolean agenda=cls==Agenda.class,progress=cls==Progress.class,history=cls==History.class;
        List<JSONObject> list=new ArrayList<>();
        JSONObject db=Store.data(c);
        if(!Store.locked(c))for(JSONObject x:Store.items(db)){
            if(!Store.due(x,day))continue;
            if(agenda?x.optString("time").isEmpty():!Store.habit(x))continue;
            list.add(x);
        }
        if(agenda)list.sort(Comparator.comparing(x->x.optString("time")));
        if(list.isEmpty())row(c,v,Store.locked(c)?"Unlock Dawnstitch":"Open Dawnstitch to add a routine",open,Color.WHITE);
        else{
            int h=m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,150);
            int count=history||progress?1:Math.min(9,Math.max(1,(h-56)/36));
            int page=Store.prefs(c).getInt("page"+id,0)%((list.size()+count-1)/count);
            for(int j=page*count;j<Math.min(list.size(),(page+1)*count);j++){
                JSONObject x=list.get(j);
                boolean note="note".equals(x.optString("kind")),measure="measure".equals(x.optString("kind"));
                int color=Color.parseColor(x.optString("color"));
                String mark=note?"":measure?"+ "+n(Store.value(x,day))+"  ":Store.done(x,day)?"✓  ":"○  ";
                String title=(agenda?x.optString("time")+"  ":"")+mark+x.optString("icon")+" "+x.optString("name");
                row(c,v,title,note?open:action(c,cls,id,x.optString("id")),color);
                if(history||progress){
                    int first=db.optJSONObject("settings").optInt("first",1);
                    LocalDate start=day.minusDays((day.getDayOfWeek().getValue()%7-first+7)%7);
                    if(history){
                        for(int line=0;line<2;line++){
                            StringBuilder b=new StringBuilder();
                            for(int w=0;w<5;w++){
                                if(w>0)b.append("  ");
                                for(int i=0;i<7;i++){
                                    LocalDate d=start.plusDays((line*5+w-9)*7+i);
                                    b.append(Store.done(x,d)?"▪":"·");
                                }
                            }
                            row(c,v,b.toString(),open,color);
                        }
                    }else{
                        double total=0;StringBuilder b=new StringBuilder();
                        for(int i=0;i<7;i++){
                            LocalDate d=start.plusDays(i);
                            total+=Store.value(x,d);b.append(Store.done(x,d)?"●  ":"○  ");
                        }
                        row(c,v,b.toString(),open,color);
                        row(c,v,"Week  "+n(total)+" "+x.optString("unit"),open,Color.WHITE);
                    }
                }
            }
        }
        m.updateAppWidget(id,v);
    }
}
