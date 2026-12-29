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
        Intent i=new Intent(c,Main.class).setData(Uri.parse("dawnstitch://widget/"+id+"/"+route))
            .setAction("org.dawnstitch."+route).putExtra("route",route).putExtra("item",String.valueOf(id));
        return PendingIntent.getActivity(c,id,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static RemoteViews panel(Context c,int id,String mode){
        boolean dash=mode.equals("Dashboard"),list=mode.equals("Lists"),habits=!dash&&!list&&!mode.equals("Agenda");
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.schedule);
        boolean lock=Store.locked(c);
        v.setTextViewText(R.id.dateTitle,dash?"Today  ▾":LocalDate.now().format(DateTimeFormatter.ofPattern("EEE d")));
        if(habits)v.setViewVisibility(R.id.feedHeader,8);
        ListFilter filter=list?listFilter(c,id):null;
        if(list){
            v.setTextViewText(R.id.dateTitle,(lock?"Tasks":filter.title())+"  ▾");
            v.setContentDescription(R.id.dateTitle,lock?"Tasks":"Change widget list, "+filter.title());
        }
        v.setOnClickPendingIntent(R.id.dateTitle,link(c,id,list?"lists":dash?"dashboard":"plan"));
        v.setOnClickPendingIntent(R.id.quickAdd,link(c,id,list?"listAdd":"add"));
        v.setTextViewText(R.id.feedEmpty,lock?"Unlock Dawnstitch":habits?"No habits today":list?filter.emptyText():"Nothing scheduled");
        v.setOnClickPendingIntent(R.id.feedEmpty,link(c,id,lock||habits?"plan":list?"lists":"add"));
        if(lock){
            v.setViewVisibility(R.id.feed,8);
            v.setViewVisibility(R.id.feedEmpty,0);
            return v;
        }
        bind(c,id,v);
        // A changed filter must also replace the launcher's cached remote adapter.
        Uri.Builder source=Uri.parse("dawnstitch://"+mode+"/"+id).buildUpon();
        if(list)source.appendQueryParameter("rev",String.valueOf(filter.revision));
        Intent adapter=new Intent(c,FeedService.class).setData(source.build());
        v.setRemoteAdapter(R.id.feed,adapter);
        v.setEmptyView(R.id.feed,R.id.feedEmpty);
        return v;
    }
    static void bind(Context c,int id,RemoteViews v){
        Intent click=new Intent(c,FeedAction.class).setAction("org.dawnstitch.FEED").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
        v.setPendingIntentTemplate(R.id.feed,PendingIntent.getActivity(c,id,click,flags));

    }
    // The same selection drives the heading, rows and + action. Legacy widgets
    // stored only a name. Never broaden an invalid or deleted selection to All.
    static final class ListFilter {
        final String section,list;
        final boolean completed;
        final long revision;
        ListFilter(JSONObject config){
            if(config==null){section="Missing";list="";completed=false;revision=0;return;}
            list=config.optString("list");
            section=config.optString("section",list.isEmpty()?"All":"Named");
            completed=config.optBoolean("completed");
            revision=config.optLong("revision");
        }
        String title(){
            switch(section){
                case "All":return "All lists";
                case "Starred":return "Starred";
                case "Named":return list.isEmpty()?"Choose list":list;
                case "Day":return "Today";
                case "Week":case "Month":case "Quarter":case "Year":return section+" plan";
                default:return "Choose list";
            }
        }
        String emptyText(){
            return "Missing".equals(section)?"Choose a new list":"Nothing here yet";
        }
        boolean accepts(JSONObject x,LocalDate today,int first){
            switch(section){
                case "All":return true;
                case "Named":return !list.isEmpty()&&list.equals(x.optString("group"));
                case "Starred":return x.optBoolean("star");
                case "Day":return x.optString("scope").isEmpty()&&
                    (x.optBoolean("undated")?x.optString("group").isEmpty():Store.due(x,today));
            }
            if(!section.equals(x.optString("scope")))return false;
            LocalDate date=LocalDate.parse(x.optString("start"));
            if("Week".equals(section)){
                LocalDate start=today.minusDays((today.getDayOfWeek().getValue()-first+7)%7);
                return !date.isBefore(start)&&date.isBefore(start.plusDays(7));
            }
            if(date.getYear()!=today.getYear())return false;
            if("Year".equals(section))return true;
            if("Quarter".equals(section))return (date.getMonthValue()-1)/3==(today.getMonthValue()-1)/3;
            return "Month".equals(section)&&date.getMonth()==today.getMonth();
        }
    }
    static ListFilter listFilter(Context c,int id){
        try{return new ListFilter(new JSONObject(Store.prefs(c).getString("dashboard"+id,"{}")));}
        catch(org.json.JSONException ex){return new ListFilter(null);}
    }
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent){
        Rows rows=new Rows(getApplicationContext());
        Uri uri=intent.getData();
        if(uri!=null){
            rows.mode=uri.getHost();
            rows.widgetId=Integer.parseInt(uri.getLastPathSegment());
            if("Dashboard".equals(rows.mode))rows.dashboardId=rows.widgetId;
        }
        return rows;
    }
    static List<Entry> tasks(List<JSONObject> items,LocalDate today,String list,boolean overdueOnly){
        return tasks(items,today,list,overdueOnly,null,1);
    }
    static List<Entry> tasks(List<JSONObject> items,LocalDate today,String list,boolean overdueOnly,ListFilter filter,int firstDay){
        List<Entry> out=new ArrayList<>();
        boolean daily=filter!=null&&"Day".equals(filter.section);
        for(JSONObject x:items){
            if(!"task".equals(x.optString("kind"))||!list.isEmpty()&&!list.equals(x.optString("group")))continue;
            if(filter!=null&&!filter.accepts(x,today,firstDay))continue;
            boolean floating=x.optBoolean("undated"),once="once".equals(x.optString("repeat"));
            if(overdueOnly&&floating)continue;
            LocalDate first=LocalDate.parse(x.optString("start"));
            LocalDate end=once||floating?first:(first.isAfter(today)?first:today).plusYears("yearly".equals(x.optString("repeat"))?8:1);
            if(daily&&!floating){first=today;end=today;}
            if(!x.optString("end").isEmpty()&&end.isAfter(LocalDate.parse(x.optString("end"))))end=LocalDate.parse(x.optString("end"));
            for(LocalDate d=first;!d.isAfter(end);d=d.plusDays(1)){
                if(overdueOnly&&!d.isBefore(today))break;
                if(!floating&&!Store.due(x,d)||Store.log(x,d).optBoolean("skip"))continue;
                boolean finished=Store.done(x,d);
                if(finished&&(filter==null||!filter.completed))continue;
                Entry e=new Entry(d,x,Widgets.displayName(x),"item");
                e.late=!finished&&!floating&&d.isBefore(today);
                String date=d.equals(today)?"Today":d.equals(today.plusDays(1))?"Tomorrow":d.format(DateTimeFormatter.ofPattern(d.getYear()==today.getYear()?"EEE, d MMM":"d MMM yyyy"));
                String scope=x.optString("scope");
                e.subtitle=floating?(scope.isEmpty()?"No date":scope+" plan · "+date):(e.late?"Overdue · ":"")+date;
                out.add(e);
                if(d.isAfter(today)&&!finished)break;
            }
        }
        Comparator<Entry> byDate=Comparator.comparing((Entry e)->e.day).thenComparing(e->e.item.optString("time"));
        if(filter!=null&&filter.completed)byDate=Comparator.comparing((Entry e)->Store.done(e.item,e.day)).thenComparing(byDate);
        out.sort(byDate);
        return out;
    }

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
    static List<Entry> build(List<JSONObject> items,LocalDate today,boolean showDone){
        List<Entry> result=new ArrayList<>();
        int pending=tasks(items,today,"",true).size();
        items.sort(Comparator.comparing(x->x.optString("time")));
        DateTimeFormatter heading=DateTimeFormatter.ofPattern("EEE, d MMM");
        for(int i=0;i<30;i++){
            LocalDate d=today.plusDays(i);
            int before=result.size();
            boolean badge=i==0&&pending>0;
            for(JSONObject x:items){
                if(Store.habit(x)&&!x.optBoolean("agendaVisible",true)||!Store.due(x,d)||Store.log(x,d).optBoolean("skip"))continue;
                if(!showDone&&Store.done(x,d))continue;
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
        int dashboardId=-1,widgetId,first=1,height=120;String mode="Agenda";
        boolean compact;
        volatile List<Entry> entries=Collections.emptyList();
        Rows(Context context){c=context;}
        public void onCreate(){}
        public void onDestroy(){entries=Collections.emptyList();}
        public void onDataSetChanged(){
            if(Store.locked(c)){entries=Collections.emptyList();return;}
            if(widgetId!=0){
                android.os.Bundle options=AppWidgetManager.getInstance(c).getAppWidgetOptions(widgetId);
                boolean portrait=c.getResources().getConfiguration().orientation!=android.content.res.Configuration.ORIENTATION_LANDSCAPE;
                compact=options.getInt(portrait?AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH:AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH,200)<170;
                height=options.getInt(portrait?AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT:AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,120);
                if(height<=0)height=120;
            }
            LocalDate today=LocalDate.now();
            JSONObject db=Store.data(c),prefs=db.optJSONObject("settings");
            first=prefs==null?1:prefs.optInt("first",1);
            List<JSONObject> items=Store.items(db);
            if(dashboardId>=0)entries=Dashboard.rows(c,dashboardId,today);
            else if("Agenda".equals(mode))entries=build(items,today,prefs!=null&&prefs.optBoolean("showAgendaDone"));
            else if("Lists".equals(mode))entries=tasks(items,today,"",false,listFilter(c,widgetId),first);
            else{
                List<Entry> rows=new ArrayList<>();
                for(JSONObject x:items)if(Store.habit(x)&&Store.due(x,today)&&(!"Progress".equals(mode)||"measure".equals(x.optString("kind"))))
                    rows.add(new Entry(today,x,Widgets.displayName(x),"habit"));
                entries=rows;
            }
        }
        public int getCount(){return entries.size();}
        public int getViewTypeCount(){return 2;}
        public boolean hasStableIds(){return false;}
        public long getItemId(int pos){return pos;}
        public RemoteViews getLoadingView(){return null;}
        public RemoteViews getViewAt(int pos){
            List<Entry> snapshot=entries;
            if(pos<0||pos>=snapshot.size()||Store.locked(c))return null;
            Entry e=snapshot.get(pos);
            if(e.route.equals("habit"))return Widgets.habitRow(c,e,mode,first,height);
            if(e.route.equals("plan")||e.route.equals("fold")){
                RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.feed_day);
                v.setTextViewText(R.id.dayHeading,e.label);
                v.setTextColor(R.id.dayHeading,e.progress>=0?0xff89e3bf:0xffcad7e1);
                v.setViewVisibility(R.id.dayBar,e.progress<0?8:0);
                if(e.progress>=0)v.setProgressBar(R.id.dayBar,100,e.progress,false);
                v.setOnClickFillInIntent(R.id.dayHeading,e.intent(e.route));
                return v;
            }
            JSONObject x=e.item;
            boolean note=x!=null&&"note".equals(x.optString("kind"));
            boolean done=x!=null&&Store.done(x,e.day);
            boolean check=x!=null&&!note&&(!e.day.isAfter(LocalDate.now())||x.optBoolean("undated"));
            boolean list="Lists".equals(mode);
            boolean late=e.late||x==null;
            boolean measure=x!=null&&"measure".equals(x.optString("kind"));
            int color=late?0xffff9699:Widgets.readable(Color.parseColor(x.optString("color")));
            int ink=done?0xffa8b8c5:late?0xffffa9ab:0xfff4f7fb;
            // The list reads like a checklist. Only the agenda uses coloured blocks.
            int opacity=list&&!late?0:done?12:34;
            RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.feed_item);
            v.setInt(R.id.shade,"setColorFilter",Color.argb(opacity,Color.red(color),Color.green(color),Color.blue(color)));
            v.setViewVisibility(R.id.rowRule,list&&!late?0:8);
            v.setViewVisibility(R.id.feedRing,note||x==null?8:0);
            if(x!=null&&!note)v.setImageViewBitmap(R.id.feedRing,Widgets.control(color,done,true,false));
            v.setTextViewText(R.id.feedSymbol,x==null?"!":note?x.optString("icon"):measure&&!done?"+":"");
            v.setTextColor(R.id.feedSymbol,color);
            v.setTextViewText(R.id.feedName,e.label);
            v.setTextColor(R.id.feedName,ink);
            v.setTextColor(R.id.feedTime,late?0xffffb0ae:0xffbac9d4);
            if(compact){
                v.setTextViewTextSize(R.id.feedName,android.util.TypedValue.COMPLEX_UNIT_SP,13);
                v.setTextViewTextSize(R.id.feedTime,android.util.TypedValue.COMPLEX_UNIT_SP,11);
                int pad=(int)(6*c.getResources().getDisplayMetrics().density);
                v.setViewPadding(R.id.feedText,0,pad,pad/2,pad);
            }
            v.setInt(R.id.feedName,"setPaintFlags",Paint.ANTI_ALIAS_FLAG|(done?Paint.STRIKE_THRU_TEXT_FLAG:0));
            v.setViewVisibility(R.id.habitBar,e.progress<0?8:0);
            if(e.progress>=0)v.setProgressBar(R.id.habitBar,100,e.progress,false);
            String when=x!=null&&x.optBoolean("undated")?"":time(c,x);
            if(!e.subtitle.isEmpty())when=e.subtitle+(when.isEmpty()?"":" · "+when);
            v.setTextViewText(R.id.feedTime,when);
            v.setViewVisibility(R.id.feedTime,when.isEmpty()?8:0);

            v.setContentDescription(R.id.checkItem,(check?("measure".equals(x.optString("kind"))?"Add to ":done?"Undo ":"Complete "):"Open ")+e.label);
            v.setOnClickFillInIntent(R.id.checkItem,e.intent(check?"tick":e.route));
            v.setOnClickFillInIntent(R.id.feedText,e.intent(e.route));
            return v;
        }
    }
}
