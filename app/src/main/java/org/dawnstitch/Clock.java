package org.dawnstitch;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.Build;
import org.json.*;
import java.time.*;
import java.util.*;

public class Clock extends BroadcastReceiver {
    static final String FIRE="org.dawnstitch.REMIND";
    static final String[] KEYS={"checkins","morning","evening","review"};
    static final String[] TEXT={"Take a moment to check in","Plan your day","Plan tomorrow","Review your week"};
    static class Entry {
        long at;
        String title,body;
        boolean alarm;
        String id="",date="";
        int interval=10,retries=0;
        Entry item(JSONObject x,LocalDate d){
            id=x.optString("id");date=d.toString();
            interval=Math.max(1,Math.min(1440,x.optInt("interval",10)));
            retries=Math.max(0,Math.min(20,x.optInt("retries",3)));
            return this;
        }
        String token(){return id+"@"+at+"@"+date;}
        Entry(LocalDate d,String time,int lead,String title,String body,boolean alarm){
            at=d.atTime(LocalTime.parse(time)).atZone(ZoneId.systemDefault()).minusMinutes(lead).toInstant().toEpochMilli();
            this.title=title;this.body=body;this.alarm=alarm;
        }
    }
    static List<Entry> entries(Context c,LocalDate day){
        List<Entry> list=new ArrayList<>();
        JSONObject data=Store.data(c),s=data.optJSONObject("settings");
        if(s==null)return list;
        for(int j=0;j<KEYS.length;j++){
            if(j==3&&day.plusDays(1).getDayOfWeek().getValue()%7!=s.optInt("first"))continue;
            JSONArray a=s.optJSONArray(KEYS[j]);
            if(a!=null)for(int i=0;i<a.length();i++)list.add(new Entry(day,a.optString(i),0,"Dawnstitch",TEXT[j],false));
        }
        for(JSONObject x:Store.items(data)){
            if(!Store.due(x,day)||Store.done(x,day)||Store.log(x,day).optBoolean("skip"))continue;
            String title=x.optString("name"),time=x.optString("time");
            boolean alarm=x.optBoolean("alarm");
            JSONArray a=x.optJSONArray("alarms");
            if(a!=null)for(int i=0;i<a.length();i++)list.add(new Entry(day,a.optString(i),0,title,"Time to check in",alarm).item(x,day));
            JSONArray loud=x.optJSONArray("loud");
            if(loud!=null)for(int i=0;i<loud.length();i++)list.add(new Entry(day,loud.optString(i),0,title,"Time to check in",true).item(x,day));
            if(!time.isEmpty()&&(alarm||("task".equals(x.optString("kind"))&&s.optBoolean("timed"))))
                list.add(new Entry(day,time,alarm?0:s.optInt("lead"),title,"Scheduled for "+time,alarm).item(x,day));
        }
        return list;
    }
    static synchronized void schedule(Context c){
        long now=System.currentTimeMillis();
        LocalDate day=LocalDate.now();
        long next=day.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        for(int i=0;i<2;i++)for(Entry e:entries(c,day.plusDays(i)))if(e.at>now&&e.at<next)next=e.at;
        next=Alerts.reconcile(c,next);
        Store.prefs(c).edit().putLong("nextAlarm",next).apply();
        AlarmManager m=c.getSystemService(AlarmManager.class);
        PendingIntent intent=PendingIntent.getBroadcast(c,1,new Intent(c,Clock.class).setAction(FIRE).putExtra("scheduled",next),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        try{
            if(Build.VERSION.SDK_INT<31||m.canScheduleExactAlarms()){
                m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,intent);return;
            }
        }catch(SecurityException ignored){}
        m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,intent);
    }
    static void channels(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        n.createNotificationChannel(new NotificationChannel("reminder","Reminders",NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel a=new NotificationChannel("alarm","Alarms",NotificationManager.IMPORTANCE_HIGH);
        a.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
        n.createNotificationChannel(a);
    }
    @Override public void onReceive(Context c,Intent intent){
        channels(c);
        long now=System.currentTimeMillis();
        boolean action="org.dawnstitch.ALERT".equals(intent.getAction());
        if(action)Alerts.handle(c,intent);
        long from=Store.prefs(c).getLong("nextAlarm",now+1);
        if(from<=now){
            LocalDate d=LocalDate.now();
            Set<String> sent=new HashSet<>();
            for(int i=-1;i<=1;i++)for(Entry e:entries(c,d.plusDays(i))){
                if(e.at<from||e.at>now||!sent.add(e.id.isEmpty()?e.body+e.at:e.token()))continue;
                if(now-e.at<7200000)Alerts.post(c,e,0);
                else Alerts.record(c,e.title,"Missed");
            }
            Alerts.retry(c,now);
        }
        Store.refresh(c);
    }
}
