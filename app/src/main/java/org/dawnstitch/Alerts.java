package org.dawnstitch;

import android.app.*;
import android.content.*;
import org.json.*;
import java.util.*;
import java.time.*;

final class Alerts {
    static final String PREFIX="ring:";
    static void record(Context c,String title,String state){
        SharedPreferences p=Store.prefs(c);
        try{
            JSONArray a=new JSONArray(p.getString("alertsLog","[]"));
            a.put(new JSONObject().put("title",title).put("at",System.currentTimeMillis()).put("state",state));
            while(a.length()>60)a.remove(0);
            p.edit().putString("alertsLog",a.toString()).apply();
        }catch(JSONException ignored){}
    }
    static PendingIntent action(Context c,String key,String op){
        Intent i=new Intent(c,Clock.class).setAction("org.dawnstitch.ALERT")
            .setData(android.net.Uri.fromParts("dawnstitch",key,op)).putExtra("key",key).putExtra("op",op);
        return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void post(Context c,Clock.Entry e,int count){post(c,e,count,false);}
    private static void post(Context c,Clock.Entry e,int count,boolean quiet){
        String key=PREFIX+e.token()+(e.id.isEmpty()?e.body:"");
        boolean locked=Store.locked(c);
        Intent open=new Intent(c,Main.class);
        if(!e.id.isEmpty())open.putExtra("route","item").putExtra("date",e.date).putExtra("item",e.id);
        Notification.Builder b=new Notification.Builder(c,quiet?"waiting":e.alarm?"alarm":"reminder").setSmallIcon(R.drawable.notice)
            .setContentTitle(locked?"Dawnstitch":e.title).setContentText(locked?"Open to check in":e.body)
            .setContentIntent(PendingIntent.getActivity(c,key.hashCode(),open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT))
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(!e.alarm);
        if(e.alarm){
            long now=System.currentTimeMillis();
            if(!quiet)try{
                JSONObject state=new JSONObject().put("id",e.id).put("date",e.date).put("at",e.at)
                    .put("interval",e.interval).put("count",count).put("limit",e.retries)
                    .put("next",count<e.retries?now+60000L*e.interval:0).put("body",e.body).put("fired",now).put("quietAt",now+60000L);
                Store.prefs(c).edit().putString(key,state.toString()).apply();
            }catch(JSONException ex){return;}
            b.setCategory(Notification.CATEGORY_ALARM).setOngoing(true).setTimeoutAfter(quiet?0:65000)
             .addAction(0,"Snooze "+e.interval+"m",action(c,key,"snooze"));
            if(!locked&&!LocalDate.parse(e.date).isAfter(LocalDate.now())&&!"note".equals(e.kind))
                b.addAction(0,"Complete",action(c,key,"complete"));
            b.addAction(0,"Dismiss",action(c,key,"dismiss"));
        }
        Notification n=b.build();
        if(e.alarm&&!quiet)n.flags|=Notification.FLAG_INSISTENT;
        NotificationManager m=c.getSystemService(NotificationManager.class);
        try{
            if(quiet)m.cancel(key,1);
            m.notify(key,1,n);
            if(quiet)return;
            record(c,e.title,!m.areNotificationsEnabled()||m.getNotificationChannel(n.getChannelId()).getImportance()==0?"Blocked":count==0?"Posted":"Retry "+count);
        }catch(SecurityException ex){record(c,e.title,"Blocked");}
    }
    static JSONObject current(Context c,String key){
        try{return new JSONObject(Store.prefs(c).getString(key,""));}catch(JSONException ex){return null;}
    }
    static void cancel(Context c,String key){
        Store.prefs(c).edit().remove(key).apply();
        c.getSystemService(NotificationManager.class).cancel(key,1);
    }
    static JSONObject match(List<JSONObject> items,JSONObject state){
        LocalDate day=LocalDate.parse(state.optString("date"));
        for(JSONObject x:items)if(x.optString("id").equals(state.optString("id"))&&Store.due(x,day)
            &&!Store.done(x,day)&&!Store.log(x,day).optBoolean("skip")&&
            (x.optBoolean("alarm")||x.optJSONArray("loud")!=null&&x.optJSONArray("loud").length()>0))return x;
        return null;
    }
    static void handle(Context c,Intent i){
        String key=i.getStringExtra("key"),op=i.getStringExtra("op");
        if(key==null||!key.startsWith(PREFIX))return;
        JSONObject s=current(c,key);if(s==null)return;
        JSONObject x=match(Store.items(Store.data(c)),s);
        cancel(c,key);if(x==null)return;
        try{
            if("snooze".equals(op)){
                s.put("next",System.currentTimeMillis()+s.optInt("interval")*60000L).put("manual",true).put("quietAt",0);
                Store.prefs(c).edit().putString(key,s.toString()).apply();
            }else if("complete".equals(op)&&!Store.locked(c)){
                Store.tick(c,s.optString("id"),s.optString("date"),2);
            }
            record(c,x.optString("name"),op);
        }catch(JSONException ignored){}
    }
    static Set<String> keys(Context c){
        Set<String> keys=new HashSet<>();
        for(String k:Store.prefs(c).getAll().keySet())if(k.startsWith(PREFIX))keys.add(k);
        return keys;
    }
    static long reconcile(Context c,long next){
        Set<String> keys=keys(c);if(keys.isEmpty())return next;
        List<JSONObject> items=Store.items(Store.data(c));
        long now=System.currentTimeMillis();
        for(String k:keys){
            JSONObject s=current(c,k);
            if(s==null||match(items,s)==null||s.optLong("next")==0&&now-s.optLong("fired")>86400000L){cancel(c,k);continue;}
            if(s.optLong("quietAt")>0)next=Math.min(next,Math.max(now+500,s.optLong("quietAt")));
            if(s.optLong("next")>0)next=Math.min(next,Math.max(now+500,s.optLong("next")));
        }
        return next;
    }
    static void retry(Context c,long now){
        List<JSONObject> items=Store.items(Store.data(c));
        for(String k:keys(c)){
            JSONObject s=current(c,k);
            if(s==null)continue;
            boolean ring=s.optLong("next")>0&&s.optLong("next")<=now;
            if(!ring&&(s.optLong("quietAt")==0||s.optLong("quietAt")>now))continue;
            JSONObject x=match(items,s);
            if(x==null||ring&&now-s.optLong("next")>7200000){cancel(c,k);continue;}
            LocalDate d=LocalDate.parse(s.optString("date"));
            Clock.Entry e=new Clock.Entry(d,"00:00",0,x.optString("name"),s.optString("body"),true).item(x,d);
            e.at=s.optLong("at");
            if(ring)post(c,e,s.optInt("count")+(s.optBoolean("manual")?0:1));
            else{
                s.remove("quietAt");
                Store.prefs(c).edit().putString(k,s.toString()).apply();
                post(c,e,s.optInt("count"),true);
            }
        }
    }
}
