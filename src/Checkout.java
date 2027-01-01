package cn.pingguo.ledger;
import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.*;
public class Checkout extends AccessibilityService {
 private static final java.util.regex.Pattern hint=java.util.regex.Pattern.compile("成功|支付|付款|扣款|¥|￥|元");
 private static final int[] intervals={550,1200,2400,3600};
 private int count,lastWindowId=-1,missStreak;
 private boolean paymentHint(AccessibilityEvent event){
   CharSequence desc=event.getContentDescription();
   if(desc!=null&&hint.matcher(desc).find())return true;
   for(CharSequence text:event.getText())if(text!=null&&hint.matcher(text).find())return true;
   return false;
 }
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
   if(event.getEventType()!=AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED||
       event.getWindowId()!=lastWindowId||!pkg.equals(pendingPackage)||paymentHint(event))missStreak=0;
   lastWindowId=event.getWindowId();
   pendingPackage=pkg;
   handler.removeCallbacks(scan);
   long delay=lastScan+intervals[missStreak]-android.os.SystemClock.elapsedRealtime();
   if(delay>0)handler.postDelayed(scan,delay);else scan.run();
 }
 private void scanPage(String pkg){
   lastScan=android.os.SystemClock.elapsedRealtime();
   String src=Rule.channel(pkg);
   if(src==null)return;
   if(missStreak<intervals.length-1)missStreak++;
   AccessibilityNodeInfo root=getRootInActiveWindow();
   if(root==null)return;
   StringBuilder out=new StringBuilder();
   try{
     if(!pkg.equals(String.valueOf(root.getPackageName())))return;
     count=0;collect(root,out,0);
   }finally{root.recycle();}
   String s=out.toString();
   if(!s.contains("成功")){last="";if(Prompt.hasRetry())Prompt.nudge();return;}
   if(!Rule.paid.matcher(s).find())return;
   Rule.Result result=Rule.inspect(s,true);
   if(result.cents==0&&("未找到有效人民币金额".equals(result.reason)||"存在多个金额，请手动核对".equals(result.reason))
       &&!Rule.invalid.matcher(s).find()&&!Rule.promotion.matcher(s).find()){
     result=Rule.uncertain(result.reason);
   }
   if(result.prompt||result.cents>0)missStreak=0;
   String key=src+(result.known()?Long.toString(result.cents):"?");
   long now=android.os.SystemClock.elapsedRealtime();
   if((result.prompt||result.cents>0) && last.equals(key) && now-seen<60000){seen=now;return;}
   Book.of(this).capture(src,result,true,s);
   if(result.prompt||result.cents>0){last=key;seen=now;}
 }
}
