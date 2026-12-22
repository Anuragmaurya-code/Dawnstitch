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
            if(a!=null)for(int i=0;i<a.length();i++)list.add(new Entry(day,a.optString(i),0,title,"Time to check in",alarm));
            JSONArray loud=x.optJSONArray("loud");
            if(loud!=null)for(int i=0;i<loud.length();i++)list.add(new Entry(day,loud.optString(i),0,title,"Time to check in",true));
            if("task".equals(x.optString("kind"))&&!time.isEmpty()&&s.optBoolean("timed"))
                list.add(new Entry(day,time,s.optInt("lead"),title,"Scheduled for "+time,alarm));
        }
        return list;
    }
    static void schedule(Context c){
        long now=System.currentTimeMillis();
        LocalDate day=LocalDate.now();
        long next=day.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        for(int i=0;i<2;i++)for(Entry e:entries(c,day.plusDays(i)))if(e.at>now&&e.at<next)next=e.at;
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
    static void send(Context c,Entry e){
        boolean hide=Store.locked(c);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(c,e.alarm?"alarm":"reminder").setSmallIcon(R.drawable.notice)
            .setContentTitle(hide?"Dawnstitch":e.title).setContentText(hide?"Open to check in":e.body)
            .setContentIntent(open).setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        try{c.getSystemService(NotificationManager.class).notify(Objects.hash(e.title,e.at),n);}
        catch(SecurityException ignored){}
    }
    @Override public void onReceive(Context c,Intent intent){
        channels(c);
        if(FIRE.equals(intent.getAction())){
            long from=intent.getLongExtra("scheduled",0),now=System.currentTimeMillis();
            LocalDate d=LocalDate.now();
            for(int i=-1;i<=1;i++)for(Entry e:entries(c,d.plusDays(i)))
                if(e.at>=from&&e.at<=now&&now-e.at<7200000)send(c,e);
        }
        Store.refresh(c);
    }
}
