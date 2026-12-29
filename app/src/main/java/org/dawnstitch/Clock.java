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
        String id="",date="",kind="";
        int interval=10,retries=0;
        Entry item(JSONObject x,LocalDate d){
            id=x.optString("id");date=d.toString();kind=x.optString("kind");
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
    static List<String> weekly(JSONObject data,LocalDate day){
        List<String> names=new ArrayList<>();
        JSONObject settings=data.optJSONObject("settings");
        if(settings==null||!settings.optBoolean("weekPin",true))return names;
        LocalDate start=day.minusDays((day.getDayOfWeek().getValue()%7+7-settings.optInt("first",1))%7);
        for(JSONObject x:Store.items(data)){
            if(!"task".equals(x.optString("kind"))||!"Week".equals(x.optString("scope")))continue;
            LocalDate d=LocalDate.parse(x.optString("start"));
            if(!d.isBefore(start)&&d.isBefore(start.plusDays(7))&&!Store.done(x,d)&&!Store.log(x,d).optBoolean("skip"))
                names.add(x.optString("name"));
        }
        return names;
    }
    static void updateWeek(Context c,LocalDate day){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        List<String> names=weekly(Store.data(c),day);
        if(names.isEmpty()||!n.areNotificationsEnabled()){n.cancel("week",1);return;}
        n.createNotificationChannel(new NotificationChannel("week","Weekly plan",NotificationManager.IMPORTANCE_LOW));
        String body=Store.locked(c)?"Unlock to see your plan":String.join(" · ",names.subList(0,Math.min(names.size(),8)));
        Notification notice=new Notification.Builder(c,"week").setSmallIcon(R.drawable.sun)
            .setContentTitle("This week · "+names.size()+" unfinished").setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(FeedService.link(c,0,"weekly")).setOngoing(true).setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE).build();
        try{n.notify("week",1,notice);}catch(SecurityException ignored){}
    }
    static synchronized void schedule(Context c){
        long now=System.currentTimeMillis();
        LocalDate day=LocalDate.now();
        updateWeek(c,day);
        // Never let launching the app or a widget refresh replace an overdue alarm.
        long prior=Store.prefs(c).getLong("nextAlarm",now+1);
        if(prior<=now)deliver(c,prior,now);
        long next=day.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        boolean ringing=false;
        for(int i=0;i<2;i++)for(Entry e:entries(c,day.plusDays(i)))if(e.at>now&&e.at<=next){
            ringing=e.at==next?ringing||e.alarm:e.alarm;next=e.at;
        }
        long primary=next;
        next=Alerts.reconcile(c,next);
        Store.prefs(c).edit().putLong("nextAlarm",next).apply();
        AlarmManager m=c.getSystemService(AlarmManager.class);
        PendingIntent intent=PendingIntent.getBroadcast(c,1,new Intent(c,Clock.class).setAction(FIRE).putExtra("scheduled",next),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        try{
            if(Build.VERSION.SDK_INT<31||m.canScheduleExactAlarms()){
                if(ringing&&next==primary||next<primary){
                    PendingIntent open=PendingIntent.getActivity(c,33,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
                    m.setAlarmClock(new AlarmManager.AlarmClockInfo(next,open),intent);return;
                }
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
        NotificationChannel waiting=new NotificationChannel("waiting","Pending alarm controls",NotificationManager.IMPORTANCE_LOW);
        waiting.setSound(null,null);n.createNotificationChannel(waiting);
    }
    @Override public void onReceive(Context c,Intent intent){
        channels(c);
        if("org.dawnstitch.ALERT".equals(intent.getAction()))Alerts.handle(c,intent);
        Store.refresh(c);
    }
    private static void deliver(Context c,long from,long now){
            LocalDate d=LocalDate.now();
            Map<String,Entry> sent=new LinkedHashMap<>();
            for(int i=-1;i<=1;i++)for(Entry e:entries(c,d.plusDays(i))){
                if(e.at<from||e.at>now)continue;
                String token=e.id.isEmpty()?e.body+e.at:e.token();
                if(e.alarm||!sent.containsKey(token))sent.put(token,e);
            }
            for(Entry e:sent.values()){
                if(now-e.at<7200000)Alerts.post(c,e,0);
                else Alerts.record(c,e.title,"Missed");
            }
            Alerts.retry(c,now);
    }
}
