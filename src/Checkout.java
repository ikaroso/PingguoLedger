package cn.muyu.ledger;
import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.*;
public class Checkout extends AccessibilityService {
 private int count;
 private String last="";
 public void onInterrupt(){last="";}
 private void collect(AccessibilityNodeInfo n,StringBuilder out,int depth){
   if(n==null||depth>22||++count>120||out.length()>4000||n.isPassword()||n.isEditable()||!n.isVisibleToUser())return;
   CharSequence s=n.getText();
   if(s==null)s=n.getContentDescription();
   if(s!=null)out.append(s.toString().trim()).append('\n');
   for(int i=0;i<n.getChildCount()&&count<120;i++)collect(n.getChild(i),out,depth+1);
 }
 public void onAccessibilityEvent(AccessibilityEvent event){
   String pkg=String.valueOf(event.getPackageName());
   String src=Rule.channel(pkg);
   if(src==null)return;
   AccessibilityNodeInfo root=getRootInActiveWindow();
   if(root==null||!pkg.contentEquals(String.valueOf(root.getPackageName())))return;
   StringBuilder out=new StringBuilder();
   count=0;collect(root,out,0);
   String s=out.toString();
   if(!s.contains("成功")){last="";return;}
   if(!s.matches("(?s).*(完成|返回商家|查看账单|返回商户|付款方式).*"))return;
   long value=Rule.parse(s,true);
   if(value>0 && !last.equals(src+value)){
     Book.of(this).capture(src,s,true);last=src+value;
   }
 }
}
