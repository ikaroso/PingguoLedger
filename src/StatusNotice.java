package cn.pingguo.ledger;
import android.app.*;
import android.content.*;
import android.graphics.drawable.Icon;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

final class StatusNotice {
 private static final String LEGACY_CHANNEL_ID="ongoing_summary";
 private static final String CHANNEL_ID="ongoing_summary_top";
 private static volatile boolean legacyCleaned;
 private static final int NOTIFICATION_ID=20001;
 private static final ExecutorService worker=Executors.newSingleThreadExecutor();
 private static final AtomicBoolean queued=new AtomicBoolean();

 static synchronized void sync(Context context){
   Context app=context.getApplicationContext();
   if(!queued.compareAndSet(false,true))return;
   worker.execute(()->{
     // A change during the query queues one follow-up with the latest data.
     queued.set(false);
     try{refresh(app);}catch(RuntimeException ignored){}
   });
 }
 static void sync(Context app,BroadcastReceiver.PendingResult result){
   sync(app);
   worker.execute(result::finish);
 }
 private static PendingIntent destination(Context app,boolean add){
   Intent i=new Intent(app,Home.class)
     .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP)
     .putExtra("open_ledger",true);
   if(add)i.putExtra("quick_add",true);
   return PendingIntent.getActivity(app,add?20002:NOTIFICATION_ID,i,
     PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 private static void refresh(Context app){
   NotificationManager nm=app.getSystemService(NotificationManager.class);
   if(nm==null)return;
   if(!legacyCleaned){
     legacyCleaned=true;
     if(nm.getNotificationChannel(LEGACY_CHANNEL_ID)!=null)nm.deleteNotificationChannel(LEGACY_CHANNEL_ID);
   }
   SharedPreferences options=app.getSharedPreferences("options",0);
   if("0".equals(options.getString("fx_notice","1"))){
     nm.cancel(NOTIFICATION_ID);
     return;
   }
   if(!nm.areNotificationsEnabled())return;
   NotificationChannel ch=nm.getNotificationChannel(CHANNEL_ID);
   String description="在下拉通知栏置顶静默展示本月与今日消费概览，点击直达记一笔";
   if(ch==null){
     ch=new NotificationChannel(CHANNEL_ID,"通知栏常驻概览",NotificationManager.IMPORTANCE_DEFAULT);
     ch.setDescription(description);
     ch.setShowBadge(false);
     ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
     ch.setSound(null,null);
     ch.enableVibration(false);
     ch.enableLights(false);
     nm.createNotificationChannel(ch);
   }else if(ch.getImportance()==NotificationManager.IMPORTANCE_NONE)return;
   else if(!description.equals(ch.getDescription())){
     ch.setDescription(description);
     nm.createNotificationChannel(ch);
   }
   if(queued.get())return;
   NoticeSummary summary=Book.of(app).noticeSummary();
   int icon=app.getResources().getIdentifier("ic_notice","drawable",app.getPackageName());
   if(icon==0)icon=android.R.drawable.ic_dialog_info;
   PendingIntent quickAdd=destination(app,true);
   Notification redacted=new Notification.Builder(app,CHANNEL_ID)
     .setSmallIcon(icon).setColor(0xff135e4d).setShowWhen(false).setContentIntent(quickAdd)
     .setContentTitle("苹果小账本").setContentText("轻点快速进入记账").build();
   Notification.Builder b=new Notification.Builder(app,CHANNEL_ID)
     .setSmallIcon(icon).setColor(0xff135e4d).setOngoing(true).setOnlyAlertOnce(true)
     .setSortKey("0000").setWhen(System.currentTimeMillis())
     .setAutoCancel(false).setShowWhen(false).setCategory(Notification.CATEGORY_STATUS)
     .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(redacted)
     .setContentTitle(summary.title).setContentText(summary.text).setContentIntent(quickAdd)
     .setStyle(new Notification.BigTextStyle().bigText(summary.expanded))
     .addAction(new Notification.Action.Builder((Icon)null,"查看账本",destination(app,false)).build());
   if(summary.progress>=0)b.setProgress(100,summary.progress,false);
   if(!queued.get())nm.notify(NOTIFICATION_ID,b.build());
 }
}
