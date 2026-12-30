package cn.muyu.ledger;
import android.app.Notification;
import android.service.notification.*;
import android.os.Bundle;
public class Receipts extends NotificationListenerService {
 public void onListenerConnected(){Diagnostics.notifications=true;}
 public void onListenerDisconnected(){Diagnostics.notifications=false;}
 public void onDestroy(){Diagnostics.notifications=false;super.onDestroy();}
 public void onNotificationPosted(StatusBarNotification n){
   String src=Rule.channel(n.getPackageName());
   if(src==null)return;
   if(Math.abs(System.currentTimeMillis()-n.getPostTime())>120000){Diagnostics.log(src,false,"通知超过两分钟");return;}
   Notification a=n.getNotification();
   if((a.flags&Notification.FLAG_GROUP_SUMMARY)!=0){Diagnostics.log(src,false,"分组摘要，已跳过");return;}
   Bundle b=a.extras;
   if(b==null){Diagnostics.log(src,false,"无通知内容");return;}
   String title=b.getCharSequence(Notification.EXTRA_TITLE,"").toString();
   CharSequence body=b.getCharSequence(Notification.EXTRA_BIG_TEXT);
   if(body==null)body=b.getCharSequence(Notification.EXTRA_TEXT,"");
   Book.of(this).capture(src,Rule.notification(src,title,body.toString(),Notification.CATEGORY_MESSAGE.equals(a.category)),false);
 }
}
