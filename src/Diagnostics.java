package cn.pingguo.ledger;

import org.json.JSONArray;
import android.os.SystemClock;

final class Diagnostics {
 static final int LIMIT=1000;
 static volatile boolean notifications, pages;
 private static final java.util.ArrayDeque<JSONArray> history=new java.util.ArrayDeque<>();
 private static String last="";
 private static long tick;

 static synchronized void log(String source,boolean page,String reason){
   long now=SystemClock.elapsedRealtime();
   String key=source+page+reason;
   if(page && key.equals(last) && now-tick<5000)return;
   last=key;tick=now;
   add(source,page?"付款页":"通知",reason);
 }
 static synchronized void popup(String source,String reason){add(source,"确认窗",reason);}
 static synchronized void system(String reason){add("系统","自启动",reason);}
 private static void add(String source,String type,String reason){
   while(history.size()>=LIMIT)history.removeLast();
   history.addFirst(new JSONArray().put(System.currentTimeMillis()).put(source).put(type).put(reason));
 }
 static synchronized String read(){
   return new JSONArray().put(notifications).put(pages).put(new JSONArray(history)).toString();
 }
 static synchronized void clear(){history.clear();last="";}
}
