package cn.pingguo.ledger;
import android.app.Notification;
import android.content.Intent;
import android.service.notification.*;
import android.os.Bundle;
public class Receipts extends NotificationListenerService {
 private static volatile Receipts listener;
 private boolean registered;
 private final android.content.BroadcastReceiver unlock=new android.content.BroadcastReceiver(){
   public void onReceive(android.content.Context c,Intent i){
     String action=i.getAction();
     if(Intent.ACTION_USER_PRESENT.equals(action))Prompt.resumeQueue();
     else if(Intent.ACTION_DATE_CHANGED.equals(action)||Intent.ACTION_TIMEZONE_CHANGED.equals(action))StatusNotice.sync(c);
   }
 };
 public void onListenerConnected(){
   Prompt.init(this);listener=this;Diagnostics.notifications=true;
   StatusNotice.sync(this);
   if(!registered){
     android.content.IntentFilter filter=new android.content.IntentFilter(Intent.ACTION_USER_PRESENT);
     filter.addAction(Intent.ACTION_DATE_CHANGED);
     filter.addAction(Intent.ACTION_TIMEZONE_CHANGED);
     if(android.os.Build.VERSION.SDK_INT>=33)registerReceiver(unlock,filter,RECEIVER_NOT_EXPORTED);
     else registerReceiver(unlock,filter);
     registered=true;
   }
   Prompt.resumeQueue();
 }
 public void onListenerDisconnected(){if(listener==this){listener=null;Diagnostics.notifications=false;}}
 public void onDestroy(){if(registered){registered=false;try{unregisterReceiver(unlock);}catch(IllegalArgumentException ignored){}}onListenerDisconnected();super.onDestroy();}
 static boolean rebind(android.content.Context c){
   try{
     android.content.ComponentName cn=new android.content.ComponentName(c,Receipts.class);
     android.app.NotificationManager nm=c.getSystemService(android.app.NotificationManager.class);
     if(nm==null||!nm.isNotificationListenerAccessGranted(cn))return false;
     requestRebind(cn);
     return true;
   }catch(RuntimeException e){return false;}
 }
 static String checkWechat(Book book){
   Receipts service=listener;
   if(service==null)return "通知服务未连接";
   try{
     StatusBarNotification[] items=service.getActiveNotifications();
     int found=0;
     if(items!=null)for(StatusBarNotification n:items){
       if(!"微信".equals(Rule.channel(n.getPackageName()))||System.currentTimeMillis()-n.getPostTime()>86400000L)continue;
       Notification a=n.getNotification();
       if(a.extras==null||(a.flags&Notification.FLAG_GROUP_SUMMARY)!=0)continue;
       Rule.Result r=parse(a,"微信");
       if(!r.prompt)continue;
       book.capture("微信",r,false,n.getPostTime(),n.getKey().hashCode(),snapshot(a));
       found++;
     }
     return found==0?"没有找到可补记的微信支付通知":"已检查 "+found+" 条微信支付通知，请查看首页待确认列表";
   }catch(RuntimeException e){return "暂时无法检查微信通知";}
 }
 static String pending(Book book,long wanted,long amount){
   Receipts service=listener;
   if(service==null)return "未连接通知服务";
   try{
     StatusBarNotification[] items=service.getActiveNotifications();
     if(items==null)return "无法读取通知";
     org.json.JSONArray rows=new org.json.JSONArray();
     long now=System.currentTimeMillis();
     for(StatusBarNotification item:items){
       long stamp=item.getPostTime();
       if(!"支付宝".equals(Rule.channel(item.getPackageName()))||stamp>now||now-stamp>86400000L)continue;
       Notification a=item.getNotification();
       if(a.extras==null||(a.flags&Notification.FLAG_GROUP_SUMMARY)!=0)continue;
       Rule.Result result=parse(a,"支付宝");
       if(!result.known())continue;
       if(wanted==stamp&&amount==result.cents){
         if(Prompt.review()||result.cents==0){
           return book.recoverToInbox("支付宝",result,stamp,item.getKey().hashCode())?"已提交核对，请查看待确认列表":"已有相似账单，未重复写入";
         }
         return book.recover(stamp,result)?"已补记":"已有相似账单，未重复写入";
       }
       if(wanted==0&&!book.hasBill(stamp,result.cents))
         rows.put(new org.json.JSONArray().put(stamp).put(result.cents).put(result.category));
     }
     return wanted==0?rows.toString():"通知已变化，请重新检查";
   }catch(RuntimeException e){return "检查失败，请确认通知权限和存储空间";}
 }
 public void onNotificationPosted(StatusBarNotification n){
   String src=Rule.channel(n.getPackageName());
   if(src==null)return;
   Notification a=n.getNotification();
   if(Math.abs(System.currentTimeMillis()-n.getPostTime())>120000){Diagnostics.log(src,false,"通知超过两分钟",snapshot(a));return;}
   if((a.flags&Notification.FLAG_GROUP_SUMMARY)!=0){Diagnostics.log(src,false,"分组摘要，已跳过",snapshot(a));return;}
   Bundle b=a.extras;
   if(b==null){Diagnostics.log(src,false,"无通知内容");return;}
   String title=title(b),text=body(b);
   boolean msg=Notification.CATEGORY_MESSAGE.equals(a.category);
   Rule.Result result=Rule.notification(src,title,text,msg);
   String detail=Rule.formatNotification(title,text,msg);
   Book book=Book.of(this);
   book.capture(src,result,false,n.getPostTime(),n.getKey().hashCode(),detail);
 }
 private static Rule.Result parse(Notification a,String src){
   Bundle b=a.extras;
   return Rule.notification(src,title(b),body(b),Notification.CATEGORY_MESSAGE.equals(a.category));
 }
 private static String title(Bundle b){
   return b.getCharSequence(Notification.EXTRA_TITLE,"").toString().trim();
 }
 private static String snapshot(Notification a){
   Bundle b=a.extras;
   return b==null?"":Rule.formatNotification(title(b),body(b),Notification.CATEGORY_MESSAGE.equals(a.category));
 }
 private static String body(Bundle b){
   CharSequence full=b.getCharSequence(Notification.EXTRA_BIG_TEXT);
   if(full!=null&&!full.toString().trim().isEmpty())return full.toString();
   CharSequence[] lines=b.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
   if(lines!=null&&lines.length>0)return android.text.TextUtils.join("\n",lines);
   return b.getCharSequence(Notification.EXTRA_TEXT,"").toString();
 }
}
