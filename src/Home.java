package cn.muyu.ledger;
import android.app.*;
import android.content.*;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.*;
import android.view.*;
import android.view.accessibility.AccessibilityManager;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.widget.Toast;

public class Home extends Activity {
 WebView web;
 Book book;
 protected void onCreate(Bundle state){
   super.onCreate(state);
   getWindow().setStatusBarColor(0xfff6f7f2);
   getWindow().setNavigationBarColor(0xffffffff);
   getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
   book=Book.of(this);
   web=new WebView(this);
   web.setBackgroundColor(0xfff6f7f2);
   WebSettings s=web.getSettings();
   s.setJavaScriptEnabled(true);
   s.setBlockNetworkLoads(true);
   s.setAllowFileAccess(false);
   s.setAllowContentAccess(false);
   s.setTextZoom(100);
   web.setWebViewClient(new WebViewClient(){
     public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
   });
   web.addJavascriptInterface(new Bridge(),"Ledger");
   setContentView(web);
   web.loadUrl("file:///android_asset/index.html");
 }
 protected void onResume(){super.onResume();web.evaluateJavascript("window.refresh && refresh()",null);Prompt.resume(this);}
 protected void onPause(){Prompt.pause(this);super.onPause();}
 public void onBackPressed(){web.evaluateJavascript("window.back && back()",r->{if(!"true".equals(r))moveTaskToBack(true);});}
 protected void onDestroy(){web.destroy();super.onDestroy();}
 public class Bridge {
   @JavascriptInterface public String suggest(String note,int hour,boolean income){
     return Smart.classify(note,hour,income);
   }
   @JavascriptInterface public int inbox(){return book.countPending();}
   @JavascriptInterface public boolean prompts(){return Prompt.enabled(Home.this);}
   @JavascriptInterface public boolean overlay(){return Settings.canDrawOverlays(Home.this);}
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
   @JavascriptInterface public String rows(long start,long end){return book.list(start,end);}
   @JavascriptInterface public boolean save(long id,long cents,String cat,String note,long time){
     try{return book.save(id,cents,cat,note,"手动",time);}catch(Exception e){return false;}
   }
   @JavascriptInterface public boolean remove(long id){
     return book.getWritableDatabase().delete("bills","id=?",new String[]{""+id})==1;
   }
   @JavascriptInterface public boolean enabled(int type){
     if(type==0)return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(Home.this,Receipts.class));
     for(AccessibilityServiceInfo info:getSystemService(AccessibilityManager.class).getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK))
       if(Checkout.class.getName().equals(info.getResolveInfo().serviceInfo.name))return true;
     return false;
   }
   @JavascriptInterface public void settings(int type){
     runOnUiThread(()->{
       try{
         if(type==2)startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,android.net.Uri.parse("package:"+getPackageName())));
         else startActivity(new Intent(type==0?Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS:Settings.ACTION_ACCESSIBILITY_SETTINGS));
       }
       catch(Exception e){Toast.makeText(Home.this,"请在系统设置中搜索通知使用权或无障碍",Toast.LENGTH_LONG).show();}
     });
   }
 }
}
