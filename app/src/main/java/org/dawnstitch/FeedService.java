package org.dawnstitch;

import android.app.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.Build;
import android.widget.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.json.JSONObject;

public final class FeedService extends RemoteViewsService {
    static PendingIntent link(Context c,int id,String route){
        Intent i=new Intent(c,Main.class).setAction("org.dawnstitch."+route).putExtra("route",route).putExtra("item",String.valueOf(id));
        return PendingIntent.getActivity(c,id,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static RemoteViews panel(Context c,int id,boolean dash){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.schedule);
        boolean lock=Store.locked(c);
        v.setTextViewText(R.id.dateTitle,(dash?"☰  ":"")+LocalDate.now().format(DateTimeFormatter.ofPattern("EEE d")));
        v.setOnClickPendingIntent(R.id.dateTitle,link(c,id,dash?"dashboard":"plan"));
        v.setOnClickPendingIntent(R.id.quickAdd,link(c,id,"add"));
        v.setTextViewText(R.id.feedEmpty,lock?"Unlock Dawnstitch":"No plans yet\nTap + to start");
        v.setOnClickPendingIntent(R.id.feedEmpty,link(c,id,lock?"plan":"add"));
        if(lock){
            v.setViewVisibility(R.id.feed,8);
            v.setViewVisibility(R.id.feedEmpty,0);
            return v;
        }
        Intent adapter=new Intent(c,FeedService.class).setData(Uri.parse("dawnstitch://"+(dash?"dashboard":"agenda")+"/"+id));
        v.setRemoteAdapter(R.id.feed,adapter);
        v.setEmptyView(R.id.feed,R.id.feedEmpty);
        Intent click=new Intent(c,FeedAction.class).setAction("org.dawnstitch.FEED").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
        v.setPendingIntentTemplate(R.id.feed,PendingIntent.getActivity(c,id,click,flags));
        return v;
    }
    static void update(Context c,AppWidgetManager m,int id,boolean dash){
        m.updateAppWidget(id,panel(c,id,dash));
        m.notifyAppWidgetViewDataChanged(id,R.id.feed);
    }
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent){Rows rows=new Rows(getApplicationContext());if(intent.getData()!=null&&"dashboard".equals(intent.getData().getHost()))rows.dashboardId=Integer.parseInt(intent.getData().getLastPathSegment());return rows;}

    static final class Entry {
        final LocalDate day;
        final JSONObject item;
        final String label,route;
        int progress=-1,widget;boolean late;String subtitle="";
        Entry(LocalDate d,JSONObject x,String text,String action){day=d;item=x;label=text;route=action;}
        Intent intent(String action){
            return new Intent().putExtra("widget",widget).putExtra("route",action).putExtra("date",day.toString())
                .putExtra("item",item==null?"":item.optString("id"));
        }
    }
    static List<Entry> build(List<JSONObject> items,LocalDate today){
        List<Entry> result=new ArrayList<>();
        int pending=0;
        for(JSONObject x:items)if("task".equals(x.optString("kind"))){
            for(int i=1;i<=30;i++){
                LocalDate d=today.minusDays(i);
                if(Store.due(x,d)&&!Store.done(x,d)&&!Store.log(x,d).optBoolean("skip"))pending++;
            }
        }
        items.sort(Comparator.comparing(x->x.optString("time")));
        DateTimeFormatter heading=DateTimeFormatter.ofPattern("EEE, d MMM");
        for(int i=0;i<30;i++){
            LocalDate d=today.plusDays(i);
            int before=result.size();
            boolean badge=i==0&&pending>0;
            for(JSONObject x:items){
                if(!Store.due(x,d)||Store.log(x,d).optBoolean("skip"))continue;
                if(i>0&&result.size()==before)result.add(new Entry(d,null,d.format(heading),"plan"));
                if(badge&&!x.optString("time").isEmpty()){
                    result.add(pendingRow(d,pending));badge=false;
                }
                result.add(new Entry(d,x,Widgets.displayName(x),"item"));
            }
            if(badge)result.add(pendingRow(d,pending));
        }
        return result;
    }
    static Entry pendingRow(LocalDate d,int n){return new Entry(d,null,n+" pending task"+(n==1?"":"s"),"pending");}
    static String time(Context c,JSONObject x){
        if(x==null||x.optString("time").isEmpty())return "";
        LocalTime a=LocalTime.parse(x.optString("time")),b=a.plusMinutes(x.optInt("duration"));
        boolean full=android.text.format.DateFormat.is24HourFormat(c);
        DateTimeFormatter f=DateTimeFormatter.ofPattern(full?"HH:mm":"h:mm a");
        if(x.optInt("duration")<=0)return a.format(f);
        String left=(!full&&a.getHour()/12==b.getHour()/12)?a.format(DateTimeFormatter.ofPattern("h:mm")):a.format(f);
        return left+" – "+b.format(f)+(b.isBefore(a)?" +1":"");
    }
    static final class Rows implements RemoteViewsFactory {
        final Context c;
        int dashboardId=-1;
        volatile List<Entry> entries=Collections.emptyList();
        Rows(Context context){c=context;}
        public void onCreate(){}
        public void onDestroy(){entries=Collections.emptyList();}
        public void onDataSetChanged(){entries=Store.locked(c)?Collections.emptyList():dashboardId>=0?Dashboard.rows(c,dashboardId,LocalDate.now()):build(Store.items(Store.data(c)),LocalDate.now());}
        public int getCount(){return entries.size();}
        public int getViewTypeCount(){return 2;}
        public boolean hasStableIds(){return false;}
        public long getItemId(int pos){return pos;}
        public RemoteViews getLoadingView(){return null;}
        public RemoteViews getViewAt(int pos){
            List<Entry> snapshot=entries;
            if(pos<0||pos>=snapshot.size()||Store.locked(c))return null;
            Entry e=snapshot.get(pos);
            if(e.route.equals("plan")||e.route.equals("fold")){
                RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.feed_day);
                v.setTextViewText(R.id.dayHeading,e.label);
                v.setViewVisibility(R.id.dayBar,e.progress<0?8:0);
                if(e.progress>=0)v.setProgressBar(R.id.dayBar,100,e.progress,false);
                v.setOnClickFillInIntent(R.id.dayHeading,e.intent(e.route));
                return v;
            }
            JSONObject x=e.item;
            boolean note=x!=null&&"note".equals(x.optString("kind"));
            boolean done=x!=null&&Store.done(x,e.day);
            boolean check=x!=null&&!note&&(!e.day.isAfter(LocalDate.now())||x.optBoolean("undated"));
            int color=e.late?0xffae303f:x==null?0xff202136:Color.parseColor(x.optString("color"));
            if(done)color=Color.rgb(30+Color.red(color)/4,30+Color.green(color)/4,40+Color.blue(color)/4);
            int ink=Color.luminance(color)>.18?0xff101124:Color.WHITE;
            RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.feed_item);
            v.setInt(R.id.shade,"setBackgroundColor",color);
            v.setTextViewText(R.id.checkItem,x==null?"◷":note?x.optString("icon"):done?"✓":"measure".equals(x.optString("kind"))?"+":"○");
            v.setTextViewText(R.id.feedName,e.label);
            v.setInt(R.id.feedName,"setPaintFlags",Paint.ANTI_ALIAS_FLAG|(done?Paint.STRIKE_THRU_TEXT_FLAG:0));
            v.setViewVisibility(R.id.habitBar,e.progress<0?8:0);
            if(e.progress>=0)v.setProgressBar(R.id.habitBar,100,e.progress,false);
            String when=time(c,x);
            if(!e.subtitle.isEmpty())when=e.subtitle+(when.isEmpty()?"":" · "+when);
            v.setTextViewText(R.id.feedTime,when);
            v.setViewVisibility(R.id.feedTime,when.isEmpty()?8:0);
            for(int id:new int[]{R.id.checkItem,R.id.feedName,R.id.feedTime})v.setTextColor(id,ink);
            v.setContentDescription(R.id.checkItem,(check?("measure".equals(x.optString("kind"))?"Add to ":done?"Undo ":"Complete "):"Open ")+e.label);
            v.setOnClickFillInIntent(R.id.checkItem,e.intent(check?"tick":e.route));
            v.setOnClickFillInIntent(R.id.feedText,e.intent(e.route));
            return v;
        }
    }
}
