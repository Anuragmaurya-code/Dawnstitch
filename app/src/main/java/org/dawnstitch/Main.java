package org.dawnstitch;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import org.json.JSONObject;

public final class Main extends Activity {
    private WebView web;
    private volatile String snapshot;
    private boolean unlocked,authenticating,loaded;
    private String pending;
    private MediaPlayer player;
    private static final int UNLOCK=1,ENABLE=2,DISABLE=3,EXPORT=4,RESTORE=5,ICS=6,SOUND=7;
    private static final String ROOT="file:///android_asset/index.html";

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(state==null)widgetRoute(getIntent());
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(14,20,27));
        web.setVisibility(View.INVISIBLE);
        setContentView(web);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().getDecorView().setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets bars=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){
                if(r.isForMainFrame()&&r.hasGesture()&&ROOT.equals(view.getUrl()))openWebLink(r.getUrl());
                return true;
            }
            @Override public void onPageFinished(WebView v,String url){
                if(ROOT.equals(url)){loaded=true;deliver();}
            }
        });
        web.addJavascriptInterface(new Bridge(),"Dawn");
        Clock.channels(this);
        Store.refresh(this);
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        widgetRoute(intent);
    }
    private void widgetRoute(Intent i){
        String route=i.getStringExtra("route");
        if(!"weekly".equals(route)&&!"lists".equals(route)&&!"listAdd".equals(route)&&!"dashboard".equals(route)&&!"plan".equals(route)&&!"add".equals(route)&&!"pending".equals(route)&&!"item".equals(route))return;
        pending="widgetOpen("+JSONObject.quote(route)+","+JSONObject.quote(i.getStringExtra("date"))+","+JSONObject.quote(i.getStringExtra("item"))+")";
    }
    private void show(){
        unlocked=true;
        web.setVisibility(View.VISIBLE);
        if(!loaded&&web.getUrl()==null)web.loadUrl(ROOT);
        else if(loaded){js("resume()");deliver();}
    }
    private void deliver(){
        if(unlocked&&loaded&&pending!=null){js(pending);pending=null;}
    }
    private void js(String script){web.evaluateJavascript(script,null);}
    private void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    private void credential(int code){
        KeyguardManager km=getSystemService(KeyguardManager.class);
        Intent i=km.createConfirmDeviceCredentialIntent("Dawnstitch","Verify your device lock");
        if(i==null){
            if(code==UNLOCK){Store.prefs(this).edit().putBoolean("lock",false).apply();show();}
            message("Set a screen lock on your phone first");return;
        }
        authenticating=true;
        startActivityForResult(i,code);
    }
    @Override protected void onResume(){
        super.onResume();
        Clock.schedule(this);
        if(Store.locked(this)){
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            if(!unlocked&&!authenticating){credential(UNLOCK);return;}
            if(authenticating)return;
        }
        show();
    }
    @Override protected void onStop(){
        if(Store.locked(this)){unlocked=false;web.setVisibility(View.INVISIBLE);}
        super.onStop();
    }
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] grants){
        super.onRequestPermissionsResult(request,names,grants);
        Clock.updateWeek(this,java.time.LocalDate.now());
    }
    @Override public void onBackPressed(){if(loaded&&unlocked)js("back()");else finish();}
    @Override protected void onDestroy(){
        if(player!=null)player.release();
        web.destroy();super.onDestroy();
    }
    private void pick(String mime,int code){
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
        startActivityForResult(i,code);
    }
    private void deviceAction(String a){
        switch(a){
            case "lock":credential(Store.locked(this)?DISABLE:ENABLE);break;
            case "sound":pick("audio/*",SOUND);break;
            case "permissions":if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},20);break;
            }
            case "notify":startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));break;
            case "battery":startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));break;
            case "appInfo":startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));break;
            case "exact":
                if(Build.VERSION.SDK_INT>=31)startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));
                else message("Alarm scheduling is already available");break;
            case "repo":startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/Anuragmaurya-code/Dawnstitch")));break;
            default:Widgets.pin(this,a);
        }
    }
    private void feedback(String mode,boolean vibrate){
        if(vibrate)web.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        if(mode.equals("none"))return;
        if(mode.equals("custom")){
            try{
                if(player!=null)player.release();
                player=MediaPlayer.create(this,Uri.parse(Store.prefs(this).getString("sound","")));
                if(player!=null){player.start();return;}
            }catch(Exception ignored){}
        }
        try{
            ToneGenerator tone=new ToneGenerator(AudioManager.STREAM_MUSIC,26);
            tone.startTone(mode.equals("bright")?ToneGenerator.TONE_PROP_ACK:ToneGenerator.TONE_PROP_BEEP,120);
            web.postDelayed(tone::release,350);
        }catch(RuntimeException ignored){}
    }
    static boolean linkedInHost(String host){
        return host!=null&&(host.equals("linkedin.com")||host.endsWith(".linkedin.com"));
    }
    private void openWebLink(Uri uri){
        String host=uri.getHost();
        if(host==null||host.isEmpty()||uri.getUserInfo()!=null||
            !("https".equals(uri.getScheme())||"http".equals(uri.getScheme())))return;
        Intent link=new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE);
        if(linkedInHost(host)){
            try{
                startActivity(new Intent(link).setPackage("com.linkedin.android"));
                return;
            }catch(ActivityNotFoundException|SecurityException ignored){}
        }
        safely(()->startActivity(link));
    }
    private void safely(Runnable task){
        runOnUiThread(()->{try{task.run();}catch(Exception e){message("This device cannot open that option");}});
    }
    public final class Bridge {
        @JavascriptInterface public void appearance(String hex,boolean light){
            if(hex==null||!hex.matches("#[0-9A-Fa-f]{6}"))return;
            safely(()->{
                int color=Color.parseColor(hex);
                Window window=getWindow();
                View decor=window.getDecorView();
                decor.setBackgroundColor(color);
                web.setBackgroundColor(color);
                window.setStatusBarColor(color);
                window.setNavigationBarColor(color);
                if(Build.VERSION.SDK_INT>=30){
                    int flags=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    WindowInsetsController controller=window.getInsetsController();
                    if(controller!=null)controller.setSystemBarsAppearance(light?flags:0,flags);
                }else{
                    int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    int ui=decor.getSystemUiVisibility();
                    decor.setSystemUiVisibility(light?ui|flags:ui&~flags);
                }
            });
        }
        @JavascriptInterface public String read(){return snapshot=Store.read(Main.this);}
        @JavascriptInterface public boolean changed(){return !Objects.equals(snapshot,Store.read(Main.this));}
        @JavascriptInterface public boolean save(String raw){
            synchronized(Store.class){
                if(changed()||raw.getBytes(StandardCharsets.UTF_8).length>16*1024*1024)return false;
                if(!Store.write(Main.this,raw))return false;
                snapshot=raw;
                Snapshots.keep(Main.this,raw);
            }
            safely(()->Store.refresh(Main.this));return true;
        }
        @JavascriptInterface public String history(){return Store.prefs(Main.this).getString("alertsLog","[]");}
        @JavascriptInterface public String dashboard(int id){return Store.prefs(Main.this).getString("dashboard"+id,"{}");}
        @JavascriptInterface public boolean saveListWidget(int id,String raw){
            if(id<=0)return false;
            try{
                JSONObject config=new JSONObject(raw);
                String section=config.getString("section");
                if(!section.matches("Day|Week|Month|Quarter|Year|All|Named|Starred"))return false;
                if("Named".equals(section)&&config.optString("list").isEmpty())return false;
                config.put("revision",FeedService.listFilter(Main.this,id).revision+1);
                if(!Store.prefs(Main.this).edit().putString("dashboard"+id,config.toString()).commit())return false;
                safely(()->Widgets.update(Main.this,android.appwidget.AppWidgetManager.getInstance(Main.this),Widgets.Lists.class,id));
                return true;
            }catch(org.json.JSONException invalid){return false;}
        }
        @JavascriptInterface public void renameWidgetList(String from,String to){
            if(from==null||from.isEmpty()||to==null)return;
            android.appwidget.AppWidgetManager manager=android.appwidget.AppWidgetManager.getInstance(Main.this);
            for(int id:manager.getAppWidgetIds(new ComponentName(Main.this,Widgets.Lists.class))){
                FeedService.ListFilter selected=FeedService.listFilter(Main.this,id);
                if(!"Named".equals(selected.section)||!from.equals(selected.list))continue;
                try{
                    JSONObject config=new JSONObject().put("section",to.isEmpty()?"Missing":"Named")
                        .put("list",to).put("completed",selected.completed).put("revision",selected.revision+1);
                    Store.prefs(Main.this).edit().putString("dashboard"+id,config.toString()).apply();
                }catch(org.json.JSONException ignored){}
            }
            if(!to.isEmpty())for(int id:manager.getAppWidgetIds(new ComponentName(Main.this,Widgets.Dashboard.class))){
                try{
                    JSONObject config=new JSONObject(dashboard(id));
                    if(from.equals(config.optString("list")))
                        Store.prefs(Main.this).edit().putString("dashboard"+id,config.put("list",to).toString()).apply();
                }catch(org.json.JSONException ignored){}
            }
            safely(()->Widgets.refresh(Main.this));
        }
        @JavascriptInterface public void setDashboard(int id,String config){
            Store.prefs(Main.this).edit().putString("dashboard"+id,config).apply();
            safely(()->Widgets.refresh(Main.this));
        }
        @JavascriptInterface public String snapshots(){return Snapshots.list(Main.this);}
        @JavascriptInterface public String backup(int slot){return Snapshots.get(Main.this,slot);}
        @JavascriptInterface public String status(){
            boolean exact=Build.VERSION.SDK_INT<31||getSystemService(AlarmManager.class).canScheduleExactAlarms();
            return "Notifications "+(getSystemService(NotificationManager.class).areNotificationsEnabled()?"on":"off")
                +" · "+(exact?"Precise scheduling enabled":"Approximate scheduling")
                +" · Battery "+(getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName())?"unrestricted":"optimised")
                +" · Alarm channel "+(getSystemService(NotificationManager.class).getNotificationChannel("alarm").getImportance()>0?"on":"off");
        }
        @JavascriptInterface public void leave(){safely(()->moveTaskToBack(true));}
        @JavascriptInterface public boolean locked(){return Store.locked(Main.this);}
        @JavascriptInterface public void device(String a){safely(()->deviceAction(a));}
        @JavascriptInterface public void notifications(){
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
                safely(()->requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},20));
        }
        @JavascriptInterface public void feedback(String mode,boolean vibrate){safely(()->Main.this.feedback(mode,vibrate));}
        @JavascriptInterface public void share(String text){
            safely(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"Share day")));
        }
        @JavascriptInterface public void pick(String type){safely(()->Main.this.pick("*/*",type.equals("ics")?ICS:RESTORE));}
        @JavascriptInterface public void exportFile(String name,String data){
            safely(()->{
                try(FileOutputStream f=openFileOutput("export",MODE_PRIVATE)){
                    f.write(data.getBytes(StandardCharsets.UTF_8));
                }catch(IOException e){message("Could not prepare backup");return;}
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(name.endsWith(".csv")?"text/csv":"application/json").putExtra(Intent.EXTRA_TITLE,name);
                startActivityForResult(i,EXPORT);
            });
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request<=DISABLE){
            authenticating=false;
            if(result!=RESULT_OK){if(request==UNLOCK)finish();return;}
            if(request!=UNLOCK){
                boolean lock=request==ENABLE;
                Store.prefs(this).edit().putBoolean("lock",lock).apply();
                if(lock)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                getSystemService(NotificationManager.class).cancelAll();
                Store.refresh(this);
                if(loaded)js("closeSheet()");
                message(lock?"Device lock enabled":"Device lock disabled");
            }
            unlocked=true;return;
        }
        if(result!=RESULT_OK||data==null||data.getData()==null){if(request==EXPORT)deleteFile("export");return;}
        Uri uri=data.getData();
        if(!"content".equals(uri.getScheme()))return;
        if(request==SOUND){
            try{
                getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Store.prefs(this).edit().putString("sound",uri.toString()).apply();
                pending="if(document.getElementById('sound')) document.getElementById('sound').value='custom'";
                message("Audio selected. Save settings to apply.");
            }catch(Exception e){message("Select a local audio file");}
            return;
        }
        new Thread(()->{
            byte[] buf=new byte[16384];int n;
            try{
                if(request==EXPORT){
                    try(InputStream in=openFileInput("export");OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        while((n=in.read(buf))!=-1)out.write(buf,0,n);
                    }finally{deleteFile("export");}
                    runOnUiThread(()->message("Export saved"));
                }else{
                    try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        while((n=in.read(buf))!=-1){
                            if(out.size()+n>16*1024*1024)throw new IOException();
                            out.write(buf,0,n);
                        }
                        String call="received('"+(request==ICS?"ics":"restore")+"',"+JSONObject.quote(out.toString("UTF-8"))+")";
                        runOnUiThread(()->{pending=call;deliver();});
                    }
                }
            }catch(Exception e){runOnUiThread(()->message("File could not be read or written (16 MB import limit)"));}
        }).start();
    }
}
