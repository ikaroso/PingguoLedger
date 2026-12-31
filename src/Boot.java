package cn.pingguo.ledger;
import android.content.*;

public class Boot extends BroadcastReceiver {
 public void onReceive(Context context,Intent intent){
   String action=intent==null?null:intent.getAction();
   if(!Intent.ACTION_BOOT_COMPLETED.equals(action)
       &&!Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
       &&!"android.intent.action.QUICKBOOT_POWERON".equals(action)
       &&!"com.htc.intent.action.QUICKBOOT_POWERON".equals(action))return;
   Context app=context.getApplicationContext();
   Prompt.init(app);
   boolean rebound=Receipts.rebind(app);
   String reason=Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)?"应用更新后已自启动":"开机已自启动";
   Diagnostics.system(rebound?reason+"，已请求重连通知服务":reason);
   try{
     if(Book.of(app).countPending()>0)Prompt.resumeQueue();
   }catch(Exception ignored){}
   StatusNotice.sync(app,goAsync());
 }
}
