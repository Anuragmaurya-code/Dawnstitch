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
        android.os.Bundle options=m.getAppWidgetOptions(id);
        int min=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,150);
        int h=c.getResources().getConfiguration().orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE
            ?min:options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,min);
        m.updateAppWidget(id,render(c,cls,id,h));
    }
    // Use a fixed-ratio bitmap for each state so hosts cannot stretch circles into bars.
    static Bitmap control(int color,boolean checked,boolean round,boolean number){
        Bitmap b=Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(b);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        float inset=round?19:6,r=round?30:21;
        p.setColor(checked?color:round?0xff202025:0xff303136);
        canvas.drawRoundRect(inset,inset,96-inset,96-inset,r,r,p);
        if(!checked){
            p.setColor(round?color:0xff55575c);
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
    static Bitmap timelineIcon(int color,boolean checked,String symbol){
        Bitmap b=Bitmap.createBitmap(80,108,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(b);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(checked?color:0xff303137);
        int y=checked?4:18;
        canvas.drawRoundRect(4,y,76,108-y,36,36,p);
        p.setColor(checked?0xff143223:color);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTextSize(34);
        float width=p.measureText(symbol);
        if(width>56)p.setTextSize(34*56/width);
        if(symbol.isEmpty()){
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(3);
            canvas.drawCircle(40,54,17,p);canvas.drawLine(40,43,40,54,p);canvas.drawLine(40,54,49,59,p);
        }else canvas.drawText(symbol,40,54-(p.descent()+p.ascent())/2,p);
        return b;
    }
    static String displayName(JSONObject x){
        String name=x.optString("name").trim(),icon=x.optString("icon").trim();
        return icon.isEmpty()?name:name.replace(icon,"").trim().isEmpty()?name:name.replace(icon,"").trim();
    }
    static String timeRange(JSONObject x){
        java.time.LocalTime start=java.time.LocalTime.parse(x.optString("time"));
        int duration=x.optInt("duration");
        java.time.format.DateTimeFormatter f=java.time.format.DateTimeFormatter.ofPattern("h:mm a",Locale.ENGLISH);
        if(x.optString("kind").equals("measure"))return f.format(start)+" · "+duration+" min";
        return f.format(start)+" – "+f.format(start.plusMinutes(duration))+"  ·  "+duration+" min";
    }
    static Bitmap grid(JSONObject x,LocalDate start,int color){
        Bitmap b=Bitmap.createBitmap(420,140,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(b);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        for(int i=0;i<147;i++){
            LocalDate d=start.minusWeeks(20).plusDays(i);
            if(d.isAfter(LocalDate.now()))continue;
            int left=(i/7)*20,top=(i%7)*20;
            p.setColor(Store.done(x,d)?color:Store.value(x,d)>0?(color&0xffffff)|0x88000000:0xff37383e);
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
        boolean compact=history||progress||h<155;
        boolean shortRow=agenda||h<105;
        int count=history||progress?1:Math.max(1,Math.min(7,(h-(compact?10:48))/(shortRow?59:105)));
        int rowPad=0;
        if(agenda){
            // Reserve a full row per entry. Use any spare height for equal gutters.
            int capacity=Math.max(1,(h-16)/66);
            compact=list.size()<=capacity || h<180;
            int available=h-(compact?16:48);
            count=Math.max(1,Math.min(7,available/66));
            int visible=Math.max(1,Math.min(count,list.size()));
            float density=c.getResources().getDisplayMetrics().density;
            rowPad=(int)(density*Math.max(0,Math.min(16,(available/visible-55)/2)));
        }
        if(compact&&!list.isEmpty()){
            v.setViewVisibility(R.id.heading,8);
            if(!agenda)v.setViewPadding(R.id.panel,3,2,3,2);
        }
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
            RemoteViews r=new RemoteViews(c.getPackageName(),agenda?R.layout.agenda_row:R.layout.row);
            String name=displayName(x);
            if(agenda){
                r.setViewPadding(R.id.info,Math.round(6*c.getResources().getDisplayMetrics().density),rowPad,0,rowPad);

                r.setImageViewBitmap(R.id.rail,timelineIcon(color,hit,x.optString("icon")));
                r.setContentDescription(R.id.symbol,"Open Dawnstitch");
                android.text.SpannableString title=new android.text.SpannableString(name);
                if(hit)title.setSpan(new android.text.style.StrikethroughSpan(),0,title.length(),0);
                r.setTextViewText(R.id.label,title);
                r.setTextColor(R.id.label,hit?0xffb7b8bc:0xfff9f9fa);
                r.setOnClickPendingIntent(R.id.symbol,open);
            }else{
                r.setTextViewText(R.id.label,x.optString("icon")+"  "+name);
                if(compact)r.setInt(R.id.tile,"setBackgroundColor",Color.TRANSPARENT);
                if(h<125){
                    int pad=(int)(2*c.getResources().getDisplayMetrics().density);
                    r.setViewPadding(R.id.tile,3*pad,pad,3*pad,pad);
                }
            }
            String summary=agenda?timeRange(x):streak(x,day,start);
            if(measure&&!agenda){
                double total=0;
                for(int i=0;i<7;i++)total+=Store.value(x,start.plusDays(i));
                summary=progress?"Week   "+n(Math.round(total*1000)/1000.0)+" "+unit:n(Store.value(x,day))+" / "+n(x.optDouble("goal"))+" "+unit;
            }
            r.setTextViewText(R.id.sub,summary);
            r.setTextColor(R.id.sub,agenda?0xffbdbdc6:color);
            r.setOnClickPendingIntent(R.id.info,open);
            r.setViewVisibility(R.id.action,note?8:0);
            r.setImageViewBitmap(R.id.button,control(color,hit,agenda&&!measure,measure));
            r.setTextViewText(R.id.increment,measure?"+"+n(x.optDouble("step")):"");
            r.setContentDescription(R.id.action,(measure?"Add to ":hit?"Undo ":"Complete ")+x.optString("name"));
            r.setTextColor(R.id.increment,hit?0xff101010:color);

            r.setOnClickPendingIntent(R.id.action,action(c,cls,id,item,day,1));
            if(measure){
                r.setViewVisibility(R.id.undo,0);
                r.setContentDescription(R.id.undo,"Subtract from "+x.optString("name"));
                r.setOnClickPendingIntent(R.id.undo,action(c,cls,id,item,day,-1));
            }
            if(compact&&pages>1){
                r.setOnClickPendingIntent(R.id.info,action(c,cls,id,"",day,1));
                if(!agenda)r.setTextViewText(R.id.sub,summary+"   ·   "+(page+1)+"/"+pages+" ›");
            }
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
                    cell.setTextViewText(R.id.mark,measure?n(Store.value(x,d)):"");
                    cell.setImageViewBitmap(R.id.dot,control(color,ok,false,measure));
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
