package cn.pingguo.ledger;
import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.*;
public class Checkout extends AccessibilityService {
 private int count;
 private String last="";
 private long seen;
 private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
 private long lastScan;
 private String pendingPackage;
 private final Runnable scan=()->scanPage(pendingPackage);
 protected void onServiceConnected(){Diagnostics.pages=true;}
 public void onDestroy(){handler.removeCallbacks(scan);Diagnostics.pages=false;super.onDestroy();}
 public void onInterrupt(){handler.removeCallbacks(scan);last="";}
 private void collect(AccessibilityNodeInfo n,StringBuilder out,int depth){
   if(n==null||depth>22||++count>120||out.length()>4000||n.isPassword()||n.isEditable()||!n.isVisibleToUser())return;
   CharSequence s=n.getText();
   if(s==null)s=n.getContentDescription();
   if(s!=null)out.append(s.toString().trim()).append('\n');
   for(int i=0;i<n.getChildCount()&&count<120;i++){
     AccessibilityNodeInfo child=n.getChild(i);
     if(child!=null)try{collect(child,out,depth+1);}finally{child.recycle();}
   }
 }
 public void onAccessibilityEvent(AccessibilityEvent event){
   String pkg=String.valueOf(event.getPackageName());
   if(Rule.channel(pkg)==null)return;
   pendingPackage=pkg;
   handler.removeCallbacks(scan);
   long delay=lastScan+550-android.os.SystemClock.elapsedRealtime();
   if(delay>0)handler.postDelayed(scan,delay);else scan.run();
 }
 private void scanPage(String pkg){
   lastScan=android.os.SystemClock.elapsedRealtime();
   String src=Rule.channel(pkg);
   if(src==null)return;
   AccessibilityNodeInfo root=getRootInActiveWindow();
   if(root==null)return;
   StringBuilder out=new StringBuilder();
   try{
     if(!pkg.equals(String.valueOf(root.getPackageName())))return;
     count=0;collect(root,out,0);
   }finally{root.recycle();}
   String s=out.toString();
   if(!s.contains("成功")){last="";Prompt.nudge();return;}
   if(!Rule.paid.matcher(s).find())return;
   Rule.Result result=Rule.inspect(s,true);
   if(result.cents==0&&("未找到有效人民币金额".equals(result.reason)||"存在多个金额，请手动核对".equals(result.reason))
       &&!Rule.invalid.matcher(s).find()&&!Rule.promotion.matcher(s).find()){
     result=Rule.uncertain(result.reason);
   }
   long now=android.os.SystemClock.elapsedRealtime();
   if((result.prompt||result.cents>0) && last.equals(src+result.cents) && now-seen<60000){seen=now;return;}
   Book.of(this).capture(src,result,true);
   if(result.prompt||result.cents>0){last=src+result.cents;seen=now;}
 }
}
