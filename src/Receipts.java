package cn.muyu.ledger;
import android.app.Notification;
import android.service.notification.*;
import android.os.Bundle;
public class Receipts extends NotificationListenerService {
 public void onNotificationPosted(StatusBarNotification n){
   String src=Rule.channel(n.getPackageName());
   if(src==null||Math.abs(System.currentTimeMillis()-n.getPostTime())>120000)return;
   Notification a=n.getNotification();
   if((a.flags&Notification.FLAG_GROUP_SUMMARY)!=0 || Notification.CATEGORY_MESSAGE.equals(a.category))return;
   Bundle b=a.extras;
   if(b==null)return;
   String title=b.getCharSequence(Notification.EXTRA_TITLE,"").toString();
   if(src.equals("微信") && !title.matches("微信支付|微信收款助手|微信支付凭证|微信"))return;
   CharSequence body=b.getCharSequence(Notification.EXTRA_BIG_TEXT);
   if(body==null)body=b.getCharSequence(Notification.EXTRA_TEXT,"");
   Book.of(this).capture(src,title+"\n"+body,false);
 }
}
