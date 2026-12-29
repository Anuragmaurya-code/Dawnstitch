package org.dawnstitch;

import android.app.Activity;
import android.content.Intent;
import java.time.LocalDate;
import org.json.JSONException;

/** Collection rows use a single explicit template. Never forward arbitrary intents. */
public final class FeedAction extends Activity {
    @Override public void onCreate(android.os.Bundle state){
        super.onCreate(state);
        try{
            if(state!=null)return;
            Intent i=getIntent();
            String route=i.getStringExtra("route"),date=i.getStringExtra("date"),id=i.getStringExtra("item");
            if(date==null||route==null)return;
            if("fold".equals(route)){
                String key="expanded"+i.getIntExtra("widget",-1);
                Store.prefs(this).edit().putBoolean(key,!Store.prefs(this).getBoolean(key,false)).apply();
                Widgets.refresh(this);
            }else if(("tick".equals(route)||"subtract".equals(route))&&!Store.locked(this)){
                Store.tick(this,id,date,"subtract".equals(route)?-1:1);
                Store.refresh(this);
            }else{
                startActivity(new Intent(this,Main.class).putExtra("route",route).putExtra("date",date).putExtra("item",id));
            }
        }catch(JSONException ignored){}finally{finish();}
    }
}
