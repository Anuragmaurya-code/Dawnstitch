package org.dawnstitch;

import android.content.*;
import org.json.*;
import java.time.*;
import java.util.*;

final class Store {
    static SharedPreferences prefs(Context c) {return c.getSharedPreferences("local",Context.MODE_PRIVATE);}
    static String read(Context c) {return prefs(c).getString("data","");}
    static boolean locked(Context c) {return prefs(c).getBoolean("lock",false);}
    static synchronized boolean write(Context c,String raw) {
        return prefs(c).edit().putString("data",raw).commit();
    }
    static void refresh(Context c) {
        Widgets.refresh(c);
        Clock.schedule(c);
    }
    static JSONObject data(Context c) {
        try {return new JSONObject(read(c));} catch(JSONException ignored){return new JSONObject();}
    }
    static List<JSONObject> items(JSONObject data) {
        List<JSONObject> list=new ArrayList<>();
        JSONArray a=data.optJSONArray("items");
        if(a!=null)for(int i=0;i<a.length();i++){
            JSONObject x=a.optJSONObject(i);
            if(x!=null&&!x.optBoolean("archived"))list.add(x);
        }
        return list;
    }
    static boolean habit(JSONObject x) {
        String kind=x.optString("kind");
        return !kind.equals("note")&&!kind.equals("task");
    }
    static boolean due(JSONObject x,LocalDate d) {
        if(x.optBoolean("undated"))return false;
        JSONArray excluded=x.optJSONArray("excluded");
        if(excluded!=null)for(int i=0;i<excluded.length();i++)if(d.toString().equals(excluded.optString(i)))return false;
        if(habit(x)&&value(x,d)>0)return true;
        LocalDate start=LocalDate.parse(x.optString("start"));
        String end=x.optString("end");
        if(d.isBefore(start)||(!end.isEmpty()&&d.isAfter(LocalDate.parse(end))))return false;
        return scheduled(x,d,start);
    }
    static boolean scheduled(JSONObject x,LocalDate d,LocalDate start){
        switch(x.optString("repeat")){
            case "once":return d.equals(start);
            case "yearly":return MonthDay.from(d).equals(MonthDay.from(start));
            case "weekly":return d.getDayOfWeek()==start.getDayOfWeek();
            case "monthly":return d.getDayOfMonth()==Math.min(start.getDayOfMonth(),d.lengthOfMonth());
            case "custom":
                JSONArray days=x.optJSONArray("days");
                for(int i=0;i<days.length();i++)if(days.optInt(i)==d.getDayOfWeek().getValue()%7)return true;
                return false;
            default:return true;
        }
    }
    static JSONObject log(JSONObject x,LocalDate d) {
        JSONObject l=x.optJSONObject("logs").optJSONObject(d.toString());
        return l==null?new JSONObject():l;
    }
    static double value(JSONObject x,LocalDate d){return log(x,d).optDouble("v",0);}
    static boolean done(JSONObject x,LocalDate d){
        return value(x,d)>=("week".equals(x.optString("kind"))?1:x.optDouble("goal",1));
    }
    static synchronized void tick(Context c,String id,String date,int direction) throws JSONException {
        LocalDate now=LocalDate.parse(date);
        if(locked(c))return;
        JSONObject db=data(c);
        for(JSONObject x:items(db)){
            boolean floating=x.optBoolean("undated")&&date.equals(x.optString("start"));
            if(!id.equals(x.optString("id"))||(!floating&&(now.isAfter(LocalDate.now())||(!habit(x)&&!due(x,now))))||"note".equals(x.optString("kind")))continue;
            JSONObject l=log(x,now);
            if(direction==2&&(done(x,now)||l.optBoolean("skip")))return;
            double v=direction==2?("week".equals(x.optString("kind"))?1:x.optDouble("goal",1)):"measure".equals(x.optString("kind"))?
                Math.max(0,Math.round((value(x,now)+direction*x.optDouble("step"))*1000)/1000.0):done(x,now)?0:1;
            l.put("v",v).put("skip",false).put("checks",v>0?x.optJSONArray("steps"):new JSONArray());
            x.optJSONObject("logs").put(now.toString(),l);
            write(c,db.toString());
            return;
        }
    }
}
