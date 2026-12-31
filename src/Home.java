package cn.pingguo.ledger;
import android.app.*;
import android.content.*;
import android.os.Bundle;
import android.os.PowerManager;
import android.content.res.Configuration;
import java.io.File;
import android.provider.Settings;
import android.webkit.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.view.accessibility.AccessibilityManager;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.hardware.*;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.Toast;

public class Home extends Activity implements SensorEventListener {
 WebView web;
 Book book;
 private long pendingReviewId;
 private SensorManager sensors;
 private Sensor tiltSensor;
 private float gx,gy,lastGx,lastGy;
 private boolean resumed,windowFocused,sensorWanted,listening,gravityInit;
 private PowerManager pm;
 private volatile boolean dark;
 private boolean destroying;
 private final BroadcastReceiver powerChange=new BroadcastReceiver(){
   public void onReceive(Context c,Intent i){syncSensor();}
 };
 private File pendingPng;
 private void applySystemBars(Configuration cfg){
   dark=(cfg.uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
   int bg=dark?0xff0f1714:0xfff4f6f1;
   getWindow().setStatusBarColor(bg);
   getWindow().setNavigationBarColor(dark?0xff18231f:0xffffffff);
   View decor=getWindow().getDecorView();
   int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
   int current=decor.getSystemUiVisibility();
   decor.setSystemUiVisibility(dark?current&~flags:current|flags);
   web.setBackgroundColor(bg);
 }
 public void onConfigurationChanged(Configuration cfg){
   super.onConfigurationChanged(cfg);
   applySystemBars(cfg);
   web.evaluateJavascript("window.syncTheme&&syncTheme()",null);
 }
 protected void onSaveInstanceState(Bundle state){
   super.onSaveInstanceState(state);
   if(pendingPng!=null)state.putString("poster",pendingPng.getName());
 }
 private boolean pendingOpenLedger,pendingQuickAdd,suppressPromptOnResume;
 private boolean hideKeyboardOnResume;
 private long pendingLedgerStamp;
 private synchronized void queueLedger(long stamp,boolean quickAdd){
   pendingQuickAdd=quickAdd;
   pendingLedgerStamp=stamp;pendingOpenLedger=true;
 }
 void openLedger(long stamp){
   queueLedger(stamp,false);
   web.evaluateJavascript("window.syncResume && syncResume()",null);
 }
 private void captureIntent(Intent intent){
   if(intent==null)return;
   boolean quick=intent.getBooleanExtra("quick_add",false);
   hideKeyboardOnResume=quick;
   intent.removeExtra("quick_add");
   if(quick||intent.getBooleanExtra("open_ledger",false)){
     // The JS bridge can consume the navigation before onResume.
     pendingReviewId=0;
     suppressPromptOnResume=true;
     long now=System.currentTimeMillis();
     queueLedger(quick?now:intent.getLongExtra("bill_stamp",now),quick);
     intent.removeExtra("open_ledger");intent.removeExtra("bill_stamp");
     return;
   }
   long id=intent.getLongExtra("review_id",0);
   if(id>0)pendingReviewId=id;
 }
 protected void onCreate(Bundle state){
   super.onCreate(state);
   captureIntent(getIntent());
   book=Book.of(this);
   web=new WebView(this);
   applySystemBars(getResources().getConfiguration());
   String name=state==null?null:state.getString("poster");
   if(name!=null)pendingPng=new File(getCacheDir(),name);
   File[] files=getCacheDir().listFiles((dir,n)->n.startsWith("poster_")&&n.endsWith(".png"));
   if(files!=null)for(File file:files)
     if(!file.equals(pendingPng)&&System.currentTimeMillis()-file.lastModified()>600000)file.delete();
   pm=getSystemService(PowerManager.class);
   IntentFilter powerFilter=new IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
   if(android.os.Build.VERSION.SDK_INT>=33)registerReceiver(powerChange,powerFilter,RECEIVER_NOT_EXPORTED);
   else registerReceiver(powerChange,powerFilter);
   WebSettings s=web.getSettings();
   s.setJavaScriptEnabled(true);
   s.setDomStorageEnabled(true);
   s.setBlockNetworkLoads(true);
   s.setAllowFileAccess(false);
   s.setAllowContentAccess(false);
   s.setTextZoom(100);
   web.setWebViewClient(new WebViewClient(){
     public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
   });
   web.addJavascriptInterface(new Bridge(),"Ledger");
   setContentView(web);
   sensors=getSystemService(SensorManager.class);
   if(sensors!=null)tiltSensor=sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
   web.loadUrl("file:///android_asset/index.html");
 }
 public void onAccuracyChanged(Sensor s,int accuracy){}
 private void syncSensor(){
   boolean active=resumed&&windowFocused&&sensorWanted&&tiltSensor!=null&&
     (pm==null||!pm.isPowerSaveMode())&&!"0".equals(getSharedPreferences("options",0).getString("fx_card","1"));
   if(active==listening)return;
   gravityInit=false;
   if(active)listening=sensors.registerListener(this,tiltSensor,SensorManager.SENSOR_DELAY_UI);
   else{
     listening=false;
     sensors.unregisterListener(this);
     if(web!=null&&!isFinishing()&&!isDestroyed()&&!destroying)web.evaluateJavascript("window.resetCardFx&&resetCardFx()",null);
   }
 }
 public void onWindowFocusChanged(boolean hasFocus){
   super.onWindowFocusChanged(hasFocus);
   windowFocused=hasFocus;syncSensor();
 }
 public void onSensorChanged(SensorEvent e){
   if(!listening||web==null||isDestroyed()||isFinishing())return;
   float rx=e.values[0],ry=e.values[1];
   if(!gravityInit){gx=rx;gy=ry;gravityInit=true;}
   else{
     gx=gx*0.82f+rx*0.18f;gy=gy*0.82f+ry*0.18f;
     if(Math.abs(gx-lastGx)+Math.abs(gy-lastGy)<0.08f)return;
   }
   lastGx=gx;lastGy=gy;
   web.evaluateJavascript("window.onTilt&&onTilt("+gx+","+gy+")",null);
 }
 private void vibrate(int style){
   try{
     Vibrator v=android.os.Build.VERSION.SDK_INT>=31
       ?getSystemService(android.os.VibratorManager.class).getDefaultVibrator()
       :getSystemService(Vibrator.class);
     if(v==null||!v.hasVibrator())return;
     if(style==2){
       v.vibrate(VibrationEffect.createWaveform(new long[]{0,12,44,18},new int[]{0,90,0,150},-1));
     }else if(android.os.Build.VERSION.SDK_INT>=29){
       v.vibrate(VibrationEffect.createPredefined(style==1?VibrationEffect.EFFECT_CLICK:VibrationEffect.EFFECT_TICK));
     }else{
       v.vibrate(VibrationEffect.createOneShot(style==1?14:8,style==1?110:55));
     }
   }catch(Exception ignored){}
 }
 protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);captureIntent(intent);}
 private void hideSoftKeyboard(){
   InputMethodManager ime=getSystemService(InputMethodManager.class);
   if(ime!=null&&web.getWindowToken()!=null)ime.hideSoftInputFromWindow(web.getWindowToken(),0);
 }
 protected void onResume(){
   super.onResume();
   StatusNotice.sync(this);
   resumed=true;web.onResume();syncSensor();
   if(hideKeyboardOnResume){
     hideKeyboardOnResume=false;
     hideSoftKeyboard();
   }
   if(!Diagnostics.notifications)Receipts.rebind(this);
   if(suppressPromptOnResume||!Prompt.receiptVisible())web.evaluateJavascript("window.syncResume && syncResume()",null);
   long reviewId=pendingReviewId;pendingReviewId=0;
   Prompt.resume(this,reviewId,suppressPromptOnResume);
   suppressPromptOnResume=false;
 }
 protected void onPause(){
   resumed=false;syncSensor();web.onPause();
   Prompt.pause(this);super.onPause();
 }
 public void onBackPressed(){web.evaluateJavascript("window.back && back()",r->{if(!"true".equals(r))moveTaskToBack(true);});}
 private android.media.MediaPlayer player;
 private java.io.File sound(){return new java.io.File(getFilesDir(),"easter.audio");}
 private void stopSound(){if(player!=null){player.release();player=null;}}
 private void playSound(){
   stopSound();
   try{
     player=new android.media.MediaPlayer();
     if(sound().isFile())player.setDataSource(sound().getPath());
     else try(android.content.res.AssetFileDescriptor fd=getAssets().openFd("manbo.mp3")){
       player.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
     }
     player.setOnPreparedListener(p->p.start());
     player.setOnCompletionListener(p->stopSound());
     player.setOnErrorListener((p,a,b)->{stopSound();return true;});
     player.prepareAsync();
   }catch(Exception e){stopSound();}
 }
 private java.io.OutputStream openExport(android.net.Uri uri) throws java.io.IOException {
   java.io.OutputStream out;
   try{out=getContentResolver().openOutputStream(uri,"wt");}
   catch(Exception e){out=getContentResolver().openOutputStream(uri);}
   if(out==null)throw new java.io.IOException();
   return out;
 }
 protected void onActivityResult(int code,int result,Intent data){
   super.onActivityResult(code,result,data);
   if(code==126){
     File png=pendingPng;pendingPng=null;
     if(result!=RESULT_OK||data==null||data.getData()==null){
       if(png!=null)png.delete();
       return;
     }
     if(png==null||!png.isFile()){
       Toast.makeText(this,"海报缓存已丢失，请重新导出",Toast.LENGTH_LONG).show();return;
     }
     android.net.Uri uri=data.getData();
     new Thread(()->{
       try{
         try(java.io.InputStream in=new java.io.FileInputStream(png);
             java.io.OutputStream out=openExport(uri)){
           byte[] buf=new byte[8192];int n;
           while((n=in.read(buf))!=-1)out.write(buf,0,n);
         }
         runOnUiThread(()->Toast.makeText(this,"已保存总结海报 PNG",Toast.LENGTH_LONG).show());
       }catch(Exception e){
         runOnUiThread(()->Toast.makeText(this,"保存图片失败，请重新导出",Toast.LENGTH_LONG).show());
       }finally{png.delete();}
     }).start();
     return;
   }
   if(result!=RESULT_OK||data==null||data.getData()==null)return;
   if(code==127){
     new Thread(()->previewCsv(data.getData())).start();
     return;
   }
   if(code==124){
     android.net.Uri uri=data.getData();
     new Thread(()->{
       java.io.OutputStream out=null;
       try{
         out=openExport(uri);
         int count=book.exportCsv(out);
         String msg=count>0?"已导出 "+count+" 笔记录到 CSV":"已导出空白 CSV（共 0 笔记录）";
         runOnUiThread(()->{
           if(!isDestroyed())web.evaluateJavascript("window.toast && toast("+org.json.JSONObject.quote(msg)+",3200)",null);
           else Toast.makeText(this,msg,Toast.LENGTH_LONG).show();
         });
       }catch(Exception e){
         runOnUiThread(()->{
           String err="导出失败，请检查存储空间或更换保存位置";
           if(!isDestroyed())web.evaluateJavascript("window.toast && toast("+org.json.JSONObject.quote(err)+",3200)",null);
           else Toast.makeText(this,err,Toast.LENGTH_LONG).show();
         });
       }finally{
         if(out!=null)try{out.close();}catch(java.io.IOException ignored){}
       }
     }).start();
     return;
   }
   if(code!=123)return;
   new Thread(()->{
     java.io.File tmp=new java.io.File(getFilesDir(),"easter.tmp");
     android.media.MediaPlayer check=new android.media.MediaPlayer();
     try{
       try(java.io.InputStream in=getContentResolver().openInputStream(data.getData());
           java.io.FileOutputStream out=new java.io.FileOutputStream(tmp)){
         byte[] b=new byte[8192];int total=0,n;
         while((n=in.read(b))!=-1){
           if((total+=n)>2097152)throw new java.io.IOException();
           out.write(b,0,n);
         }
       }
       check.setDataSource(tmp.getPath());check.prepare();
       if(check.getDuration()<=0||check.getDuration()>10000||!tmp.renameTo(sound()))throw new java.io.IOException();
       runOnUiThread(()->{if(!isDestroyed()){web.evaluateJavascript("surprise()",null);}});
     }catch(Exception e){
       runOnUiThread(()->Toast.makeText(this,"请选择 10 秒内、2 MB 以内的可播放音频",Toast.LENGTH_LONG).show());
     }finally{check.release();tmp.delete();}
   }).start();
 }
 public void onRequestPermissionsResult(int code,String[] perms,int[] res){
   super.onRequestPermissionsResult(code,perms,res);
   if(code==125){
     StatusNotice.sync(this);
     web.evaluateJavascript("window.syncResume && syncResume()",null);
   }
 }
 protected void onDestroy(){
   Prompt.dismissOwned(this);
   batch=null;destroying=true;resumed=false;syncSensor();unregisterReceiver(powerChange);stopSound();
   if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);
   web.destroy();super.onDestroy();
 }
 private volatile Csv.Batch batch;
 private void previewCsv(android.net.Uri uri){
   File file=null;
   try{
     String name="账本.csv";
     String column=android.provider.OpenableColumns.DISPLAY_NAME;
     try(android.database.Cursor c=getContentResolver().query(uri,new String[]{column},null,null,null)){
       if(c!=null&&c.moveToFirst()&&!c.isNull(0))name=c.getString(0);
     }catch(RuntimeException ignored){}
     file=File.createTempFile("ledger_",".csv",getCacheDir());
     try(java.io.InputStream in=getContentResolver().openInputStream(uri)){
       if(in==null)throw new java.io.IOException("无法读取文件");
       Csv.copy(in,file);
     }
     Csv.Batch b=book.preview(file);
     String json=new org.json.JSONObject().put("id",b.id).put("name",name).put("version",b.version)
       .put("encoding",b.encoding).put("total",b.total).put("add",b.add.size()).put("duplicates",b.duplicates)
       .put("conflicts",b.conflicts).put("errors",b.errors).put("issues",new org.json.JSONArray(b.issues))
       .put("out",b.out).put("income",b.in).put("zero",b.zero).put("pins",b.pins).put("future",b.future)
       .put("start",b.add.isEmpty()?0:b.start).put("end",b.end).toString();
     runOnUiThread(()->{
       if(isDestroyed()||isFinishing())return;
       batch=b;
       web.evaluateJavascript("previewCsv("+json+")",null);
     });
   }catch(Exception ex){
     String reason=ex instanceof java.io.IOException?ex.getMessage():"请检查文件格式和访问权限";
     runOnUiThread(()->Toast.makeText(this,"无法导入 CSV · "+reason,Toast.LENGTH_LONG).show());
   }finally{if(file!=null)file.delete();}
 }
 public class Bridge {
   @JavascriptInterface public void hideKeyboard(){runOnUiThread(Home.this::hideSoftKeyboard);}
   @JavascriptInterface public void importCsv(){runOnUiThread(()->{
     Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE)
       .putExtra(Intent.EXTRA_LOCAL_ONLY,true).putExtra(Intent.EXTRA_MIME_TYPES,new String[]{
         "text/csv","text/comma-separated-values","text/plain","application/vnd.ms-excel"});
     try{startActivityForResult(i,127);}catch(ActivityNotFoundException e){
       Toast.makeText(Home.this,"未找到文件选择器",Toast.LENGTH_SHORT).show();
     }
   });}
   @JavascriptInterface public void finishCsv(String id,boolean confirm){runOnUiThread(()->{
     Csv.Batch b=batch;
     if(b==null||!b.id.equals(id))return;
     batch=null;
     if(!confirm)return;
     new Thread(()->{
       String message;
       try{message=book.restore(b)?"已导入 "+b.add.size()+" 笔":"账本已变更，请重新预览";}
       catch(Exception ex){message="导入失败，未写入任何账单";}
       String js="refresh();toast("+org.json.JSONObject.quote(message)+",3200)";
       runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript(js,null);});
     }).start();
   });}
   @JavascriptInterface public boolean isDark(){return dark;}
   @JavascriptInterface public String revision(){return book.revision();}
   @JavascriptInterface public void setSensorActive(boolean active){
     runOnUiThread(()->{sensorWanted=active;syncSensor();});
   }
   @SuppressWarnings("deprecation")
   @JavascriptInterface public String appInfo(){
     String version="";long code=0;
     try{
       android.content.pm.PackageInfo info=getPackageManager().getPackageInfo(getPackageName(),0);
       if(info.versionName!=null)version=info.versionName;
       code=android.os.Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
     }catch(Exception ignored){}
     return new org.json.JSONArray().put(version).put(code).put(getPackageName()).toString();
   }
   @JavascriptInterface public void copy(String text){
     if(text==null||text.length()>8000)return;
     runOnUiThread(()->{
       try{
         ClipboardManager cm=getSystemService(ClipboardManager.class);
         if(cm!=null)cm.setPrimaryClip(ClipData.newPlainText("苹果小账本",text));
       }catch(Exception ignored){}
     });
   }
   @JavascriptInterface public boolean hasSound(){return sound().isFile();}
   @JavascriptInterface public void restoreSound(){runOnUiThread(()->{stopSound();sound().delete();playSound();});}
   @JavascriptInterface public void play(){runOnUiThread(()->playSound());}
   @JavascriptInterface public void silence(){runOnUiThread(()->stopSound());}
   @JavascriptInterface public void pickSound(){runOnUiThread(()->{
     Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*").addCategory(Intent.CATEGORY_OPENABLE)
       .putExtra(Intent.EXTRA_LOCAL_ONLY,true);
     try{startActivityForResult(i,123);}catch(ActivityNotFoundException ex){
       Toast.makeText(Home.this,"未找到本地文件选择器",Toast.LENGTH_SHORT).show();
     }
   });}
   @JavascriptInterface public void haptic(int style){runOnUiThread(()->vibrate(style));}
   @JavascriptInterface public String takeOpenLedger(){
     synchronized(Home.this){
       if(!pendingOpenLedger)return "";
       pendingOpenLedger=false;
       return String.valueOf(pendingLedgerStamp);
     }
   }
   @JavascriptInterface public boolean takeQuickAdd(){
     synchronized(Home.this){
       boolean add=pendingQuickAdd;
       pendingQuickAdd=false;
       return add;
     }
   }
   @JavascriptInterface public String takeFreshExpenses(long start,long end,boolean clearAll){
     return book.takeFreshExpenses(start,end,clearAll);
   }
   private boolean allowedPref(String key){
     return "fx_notice".equals(key)||"fx_insert".equals(key)||"fx_delete".equals(key)||"fx_card".equals(key)||"fx_haptic".equals(key)||"fx_sky".equals(key);
   }
   @JavascriptInterface public String getPref(String key,String def){
     if(!allowedPref(key))return def==null?"":def;
     return getSharedPreferences("options",0).getString(key,def==null?"":def);
   }
   @JavascriptInterface public void setPref(String key,String val){
     if(!allowedPref(key)||val==null||val.length()>16)return;
     getSharedPreferences("options",0).edit().putString(key,val).apply();
     if("fx_notice".equals(key))StatusNotice.sync(Home.this);
     if("fx_card".equals(key))runOnUiThread(Home.this::syncSensor);
   }
   @JavascriptInterface public int totalBills(){return book.countBills();}
   @JavascriptInterface public void exportCsv(){runOnUiThread(()->{
     String stamp=Csv.format("yyyyMMdd_HHmmss").format(new java.util.Date());
     Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT)
       .addCategory(Intent.CATEGORY_OPENABLE)
       .setType("text/csv")
       .putExtra(Intent.EXTRA_TITLE,"苹果小账本_"+stamp+".csv");
     try{startActivityForResult(i,124);}catch(ActivityNotFoundException ex){
       Toast.makeText(Home.this,"未找到系统文件保存工具",Toast.LENGTH_SHORT).show();
     }
   });}
   @JavascriptInterface public void exportPng(String name,String base64){
     if(base64==null||base64.length()>8000000)return;
     try{
       byte[] bytes=android.util.Base64.decode(base64,android.util.Base64.DEFAULT);
       if(bytes==null||bytes.length==0||bytes.length>6000000)return;
       File png=File.createTempFile("poster_"+System.currentTimeMillis()+"_",".png",getCacheDir());
       try(java.io.FileOutputStream out=new java.io.FileOutputStream(png)){out.write(bytes);}
       catch(java.io.IOException e){png.delete();throw e;}
       String safe=(name==null||name.trim().isEmpty())?"苹果小账本总结.png":name.replaceAll("[\\\\/:*?\"<>|]","_");
       if(!safe.endsWith(".png"))safe+=".png";
       String finalName=safe;
       runOnUiThread(()->{
         if(isDestroyed()||isFinishing()||pendingPng!=null){png.delete();return;}
         pendingPng=png;
         Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT)
           .addCategory(Intent.CATEGORY_OPENABLE)
           .setType("image/png")
           .putExtra(Intent.EXTRA_TITLE,finalName);
         try{startActivityForResult(i,126);}catch(RuntimeException ex){
           png.delete();pendingPng=null;
           Toast.makeText(Home.this,"未找到系统文件保存工具",Toast.LENGTH_SHORT).show();
         }
       });
     }catch(IllegalArgumentException|java.io.IOException e){
       runOnUiThread(()->Toast.makeText(Home.this,"海报生成失败，请重新导出",Toast.LENGTH_LONG).show());
     }
   }
   @JavascriptInterface public String memoSuggest(String query,int sign){
     return book.memoSuggest(query==null?"":query,sign,8);
   }
   @JavascriptInterface public String memoCategory(String memo,int sign){
     return book.memoCategory(memo==null?"":memo,sign);
   }
   @JavascriptInterface public String checkWechat(){return Receipts.checkWechat(book);}
   @JavascriptInterface public long budget(String key){
     if(key==null)return 0;
     return book.budget(key);
   }
   @JavascriptInterface public boolean pin(long id,boolean on){return book.setPinned(id,on);}
   @JavascriptInterface public String budgetInfo(String key){
     SharedPreferences p=getSharedPreferences("budget",0);
     long def=p.getLong("default",0);
     return new org.json.JSONArray().put(p.getLong(key,def)).put(def).put(p.contains(key)).put(p.getLong(key,0)).toString();
   }
   @JavascriptInterface public void clearMonthBudget(String key){
     if(key!=null&&key.matches("[0-9]{4}-[0-9]{2}")){
       getSharedPreferences("budget",0).edit().remove(key).apply();
       StatusNotice.sync(Home.this);
     }
   }
   @JavascriptInterface public void setBudget(String key,long cents,boolean recurring){
     if(key==null||!key.matches("[0-9]{4}-[0-9]{2}")||cents<0||cents>999999999)return;
     android.content.SharedPreferences.Editor p=getSharedPreferences("budget",0).edit();
     if(recurring)p.putLong("default",cents);else p.putLong(key,cents);
     p.apply();
     StatusNotice.sync(Home.this);
   }
   @JavascriptInterface public String suggest(String note,int hour,boolean income){
     return Smart.classify(note,hour,income);
   }
   @JavascriptInterface public int inbox(){return book.countPending();}
   @JavascriptInterface public boolean prompts(){return Prompt.enabled(Home.this);}
   @JavascriptInterface public boolean overlay(){return Settings.canDrawOverlays(Home.this);}
   @JavascriptInterface public boolean canNotify(){
     NotificationManager nm=getSystemService(NotificationManager.class);
     return nm!=null&&nm.areNotificationsEnabled();
   }
   @JavascriptInterface public void testBackground(){runOnUiThread(()->Prompt.backgroundTest(Home.this));}
   @JavascriptInterface public void togglePrompt(boolean on){getSharedPreferences("options",0).edit().putBoolean("prompt",on).apply();}
   @JavascriptInterface public void openPrompt(boolean preview){runOnUiThread(()->{if(preview)Prompt.preview();else Prompt.show(true,false);});}
   @JavascriptInterface public String pendingRows(){return book.pendingRows();}
   @JavascriptInterface public void reviewItem(long id){runOnUiThread(()->Prompt.show(true,false,id));}
   @JavascriptInterface public boolean review(){return Prompt.review();}
   @JavascriptInterface public int delay(){return Prompt.delay();}
   @JavascriptInterface public int timeout(){return Prompt.timeout();}
   @JavascriptInterface public void configure(boolean review,int wait,int close){Prompt.configure(review,wait,close);}
   @JavascriptInterface public String pending(long time,long amount){return Receipts.pending(book,time,amount);}
   @JavascriptInterface public String simulate(int channel,int mode,String amount){
     Rule.Result r=Rule.simulate(channel,mode,amount);
     if(r.prompt||r.cents>0&&Prompt.review())runOnUiThread(()->Prompt.previewLater(Home.this,channel,r));
     return new org.json.JSONArray().put(r.cents).put(r.reason).put(r.category).put(r.prompt).toString();
   }
   @JavascriptInterface public String diagnostics(){return Diagnostics.read();}
   @JavascriptInterface public void clearDiagnostics(){Diagnostics.clear();}
   @JavascriptInterface public String diagnose(){
     boolean notifyGrant=enabled(0);
     if(notifyGrant&&!Diagnostics.notifications)Receipts.rebind(Home.this);
     boolean accessGrant=enabled(1);
     boolean ov=Settings.canDrawOverlays(Home.this);
     NotificationManager nm=getSystemService(NotificationManager.class);
     boolean notifyOut=nm!=null&&nm.areNotificationsEnabled();
     boolean channelOk=notifyOut;
     if(nm!=null){
       NotificationChannel ch=nm.getNotificationChannel("pending_bill");
       if(ch!=null&&ch.getImportance()==NotificationManager.IMPORTANCE_NONE)channelOk=false;
     }
     android.os.PowerManager pm=getSystemService(android.os.PowerManager.class);
     boolean batteryOk=pm!=null&&pm.isIgnoringBatteryOptimizations(getPackageName());
     String device=android.os.Build.MANUFACTURER+" "+android.os.Build.MODEL+" · Android "+android.os.Build.VERSION.RELEASE+" (API "+android.os.Build.VERSION.SDK_INT+")";
     try{
       return new org.json.JSONObject()
         .put("notifyGrant",notifyGrant)
         .put("notifyLive",Diagnostics.notifications)
         .put("accessGrant",accessGrant)
         .put("accessLive",Diagnostics.pages)
         .put("overlay",ov)
         .put("canNotify",notifyOut)
         .put("channelOk",channelOk)
         .put("batteryOk",batteryOk)
         .put("review",Prompt.review())
         .put("prompts",Prompt.enabled(Home.this))
         .put("delay",Prompt.delay())
         .put("timeout",Prompt.timeout())
         .put("pending",book.countPending())
         .put("device",device)
         .toString();
     }catch(org.json.JSONException e){return "{}";}
   }
   @JavascriptInterface public String rows(long start,long end){return book.list(start,end);}
   @JavascriptInterface public boolean save(long id,long cents,String cat,String note,long time){
     try{return book.save(id,cents,cat,note,"手动",time);}catch(Exception e){return false;}
   }
   @JavascriptInterface public boolean remove(long id){return book.remove(id);}
   @JavascriptInterface public boolean enabled(int type){
     if(type==0){
       NotificationManager nm=getSystemService(NotificationManager.class);
       return nm!=null&&nm.isNotificationListenerAccessGranted(new ComponentName(Home.this,Receipts.class));
     }
     AccessibilityManager am=getSystemService(AccessibilityManager.class);
     if(am==null)return false;
     for(AccessibilityServiceInfo info:am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)){
       android.content.pm.ResolveInfo ri=info==null?null:info.getResolveInfo();
       if(ri!=null&&ri.serviceInfo!=null&&Checkout.class.getName().equals(ri.serviceInfo.name))return true;
     }
     return false;
   }
   private void openAutoStart(){
     String[][] targets={
       {"com.miui.securitycenter","com.miui.permcenter.autostart.AutoStartManagementActivity"},
       {"com.huawei.systemmanager","com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
       {"com.hihonor.systemmanager","com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
       {"com.coloros.safecenter","com.coloros.safecenter.permission.startup.StartupAppListActivity"},
       {"com.oplus.safecenter","com.oplus.safecenter.permission.startup.StartupAppListActivity"},
       {"com.iqoo.secure","com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
       {"com.vivo.permissionmanager","com.vivo.permissionmanager.activity.BgStartUpManagerActivity"}
     };
     for(String[] t:targets){
       try{startActivity(new Intent().setComponent(new ComponentName(t[0],t[1])));return;}
       catch(Exception ignored){}
     }
     try{startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+getPackageName())));}
     catch(Exception e){Toast.makeText(Home.this,"请在系统应用设置中开启自启动并取消省电限制",Toast.LENGTH_LONG).show();}
   }
   private void openAppPermissions(){
     try{startActivity(new Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname",getPackageName()));return;}
     catch(Exception ignored){}
     try{startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+getPackageName())));}
     catch(Exception e){Toast.makeText(Home.this,"请在系统应用设置中开启后台弹出界面与悬浮窗权限",Toast.LENGTH_LONG).show();}
   }
   private void openNotifySettings(){
     android.content.SharedPreferences p=getSharedPreferences("options",0);
     if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED
         &&(!p.getBoolean("askedNotify",false)||shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS"))){
       p.edit().putBoolean("askedNotify",true).apply();
       try{requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},125);return;}
       catch(Exception ignored){}
     }
     try{startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}
     catch(Exception e){openAppPermissions();}
   }
   private void openAppDetails(){
     try{startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+getPackageName())));}
     catch(Exception e){Toast.makeText(Home.this,"请在系统应用设置中将省电策略设为无限制",Toast.LENGTH_LONG).show();}
   }
   @JavascriptInterface public void settings(int type){
     runOnUiThread(()->{
       try{
         if(type==6)openAppDetails();
         else if(type==5)openAppPermissions();
         else if(type==4)openNotifySettings();
         else if(type==3)openAutoStart();
         else if(type==2)startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,android.net.Uri.parse("package:"+getPackageName())));
         else startActivity(new Intent(type==0?Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS:Settings.ACTION_ACCESSIBILITY_SETTINGS));
       }
       catch(Exception e){Toast.makeText(Home.this,"请在系统设置中搜索通知使用权或无障碍",Toast.LENGTH_LONG).show();}
     });
   }
 }
}
