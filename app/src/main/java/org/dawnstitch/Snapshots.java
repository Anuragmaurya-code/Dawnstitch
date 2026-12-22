package org.dawnstitch;
import android.content.Context;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.json.*;
final class Snapshots {
    static File file(Context c,int i){return new File(c.getFilesDir(),"snapshot-"+i);}
    static synchronized void keep(Context c,String raw){
        try{
            if(!new JSONObject(raw).getJSONObject("settings").optBoolean("snapshots")){
                for(int n=0;n<7;n++)new AtomicFile(file(c,n)).delete();
                return;
            }
            LocalDate day=LocalDate.now();
            for(int n=0;n<7;n++)if(file(c,n).lastModified()<System.currentTimeMillis()-604800000L)new AtomicFile(file(c,n)).delete();
            int i=(int)(day.toEpochDay()%7);
            AtomicFile f=new AtomicFile(file(c,i));
            FileOutputStream out=f.startWrite();
            try{out.write(raw.getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}
            catch(IOException ex){f.failWrite(out);}
        }catch(Exception ignored){}
    }
    static synchronized String get(Context c,int i){
        if(i<0||i>6)return "";
        try{return new String(new AtomicFile(file(c,i)).readFully(),StandardCharsets.UTF_8);}
        catch(IOException e){return "";}
    }
    static synchronized String list(Context c){
        JSONArray a=new JSONArray();
        for(int i=0;i<7;i++)a.put(file(c,i).lastModified());
        return a.toString();
    }
}
