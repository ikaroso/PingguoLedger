package cn.muyu.ledger;

import org.json.JSONArray;
import android.os.SystemClock;

final class Diagnostics {
 static volatile boolean notifications, pages;
 private static final java.util.ArrayDeque<JSONArray> history=new java.util.ArrayDeque<>();
 private static String last="";
 private static long tick;

 static synchronized void log(String source,boolean page,String reason){
   long now=SystemClock.elapsedRealtime();
   String key=source+page+reason;
   if(page && key.equals(last) && now-tick<5000)return;
   last=key;tick=now;
   if(history.size()>=20)history.removeLast();
   history.addFirst(new JSONArray().put(System.currentTimeMillis()).put(source)
       .put(page?"付款页":"通知").put(reason));
 }
 static synchronized String read(){
   return new JSONArray().put(notifications).put(pages).put(new JSONArray(history)).toString();
 }
 static synchronized void clear(){history.clear();last="";}
}
