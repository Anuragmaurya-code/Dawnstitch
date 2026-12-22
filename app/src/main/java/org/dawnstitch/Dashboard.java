package org.dawnstitch;
import java.util.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import android.content.Context;
import org.json.*;
import org.dawnstitch.FeedService.Entry;

final class Dashboard {
    static List<Entry> rows(Context c,int id,LocalDate today){
        JSONObject data=Store.data(c),prefs=data.optJSONObject("settings"),config;
        try{config=new JSONObject(Store.prefs(c).getString("dashboard"+id,"{}"));}catch(JSONException ex){config=new JSONObject();}
        String list=config.optString("list");
        LocalDate start=today.minusDays((today.getDayOfWeek().getValue()%7+7-(prefs==null?1:prefs.optInt("first",1)))%7);
        Map<String,List<Entry>> groups=new LinkedHashMap<>();
        for(String name:new String[]{"due","today","habits","week","done"})groups.put(name,new ArrayList<>());
        int total=0,finished=0;
        for(JSONObject x:Store.items(data)){
            boolean habit=Store.habit(x),note="note".equals(x.optString("kind"));
            if(!habit&&!list.isEmpty()&&!list.equals(x.optString("group")))continue;
            boolean floating=x.optBoolean("undated");
            LocalDate initial=LocalDate.parse(x.optString("start"));
            LocalDate from=habit?today:initial;
            LocalDate to=habit?today:start.plusDays(6);
            if(floating||"once".equals(x.optString("repeat"))&&!habit){
                if(!floating&&initial.isAfter(to))continue;
                to=initial;
            }else if(from.isBefore(today.minusDays(365)))from=today.minusDays(365);
            if(!x.optString("end").isEmpty()&&to.isAfter(LocalDate.parse(x.optString("end"))))to=LocalDate.parse(x.optString("end"));
            for(LocalDate d=from;!d.isAfter(to);d=d.plusDays(1)){
                if(!floating&&!Store.due(x,d)||Store.log(x,d).optBoolean("skip"))continue;
                boolean done=Store.done(x,d);
                if(note&&d.isBefore(today))continue;
                if(!note&&(floating||d.equals(today))){total++;if(done)finished++;}
                if(!floating&&done&&d.isBefore(start))continue;
                String group=done?"done":habit?"habits":floating||d.isBefore(today)?"due":d.equals(today)?"today":"week";
                Entry e=new Entry(d,x,(x.optBoolean("star")?"★ ":"")+Widgets.displayName(x),"item");
                e.late=group.equals("due");
                e.subtitle=floating?"No date":d.equals(today)?"":d.format(DateTimeFormatter.ofPattern("EEE d MMM"));
                if(habit){
                    int hits=0,goal=0;
                    for(int j=0;j<7;j++){
                        LocalDate k=start.plusDays(j);
                        if(Store.due(x,k)&&!Store.log(x,k).optBoolean("skip")){
                            goal++;if(Store.done(x,k))hits++;
                        }
                    }
                    if("week".equals(x.optString("kind")))goal=x.optInt("goal");
                    if("measure".equals(x.optString("kind"))){
                        double value=Store.value(x,today);
                        e.progress=(int)Math.min(100,100*value/x.optDouble("goal"));
                        e.subtitle=Widgets.n(value)+" / "+Widgets.n(x.optDouble("goal"))+" "+x.optString("unit");
                    }else{
                        e.progress=Math.min(100,hits*100/Math.max(1,goal));
                        e.subtitle=hits+" / "+goal+" this week";
                    }
                }
                groups.get(group).add(e);
            }
        }
        List<Entry> out=new ArrayList<>();
        Entry summary=new Entry(today,null,(list.isEmpty()?"Today":list)+" · "+finished+"/"+total+" done","plan");
        summary.progress=total==0?0:finished*100/total;out.add(summary);
        JSONArray sections=config.optJSONArray("sections");
        List<String> order=new ArrayList<>();
        if(sections==null)order.addAll(groups.keySet());else for(int i=0;i<sections.length();i++)order.add(sections.optString(i));
        for(String key:order){
            List<Entry> bucket=groups.get(key);
            if(bucket==null||bucket.isEmpty())continue;
            bucket.sort(Comparator.comparing((Entry e)->e.day).thenComparing(e->e.item.optString("time")));
            boolean folded=key.equals("done")&&!Store.prefs(c).getBoolean("expanded"+id,false);
            String title=key.equals("due")?"Needs attention":key.equals("today")?"Today":key.equals("habits")?"Habits":key.equals("week")?"This week":folded?"› Completed":"⌄ Completed";
            Entry head=new Entry(today,null,title+" · "+bucket.size(),key.equals("done")?"fold":"plan");
            head.widget=id;out.add(head);
            if(!folded)out.addAll(bucket);
        }
        return out;
    }
}
