package cn.pingguo.ledger;

import java.util.*;

final class FreshExpenses {
 private static final long WEEK=7L*86400000;
 // Oldest first. Expire by insertion time so a newly backdated expense still plays.
 private final Map<Long,Long> stamps=new LinkedHashMap<>();
 private final Map<Long,Long> added=new HashMap<>();
 FreshExpenses(String raw,long now){
   for(String entry:raw.split(",")){
     String[] parts=entry.split(":",-1);
     if(parts.length!=3)continue;
     try{
       long id=Long.parseLong(parts[0]),stamp=Long.parseLong(parts[1]),time=Long.parseLong(parts[2]);
       if(id>0&&stamp>=0&&stamp<=253402300799999L&&time>=0&&time>=now-WEEK&&time<=now)add(id,stamp,time);
     }catch(NumberFormatException ignored){}
   }
 }
 void add(long id,long stamp,long now){
   remove(id);
   stamps.put(id,stamp);added.put(id,now);
   if(stamps.size()>3)remove(stamps.keySet().iterator().next());
 }
 void remove(long id){stamps.remove(id);added.remove(id);}
 String take(long start,long end){
   List<Long> ids=new ArrayList<>();
   for(Map.Entry<Long,Long> e:stamps.entrySet())
     if(e.getValue()>=start&&e.getValue()<end)ids.add(e.getKey());
   for(long id:ids)remove(id);
   return ids.toString();
 }
 String encode(){
   StringJoiner out=new StringJoiner(",");
   for(long id:stamps.keySet())out.add(id+":"+stamps.get(id)+":"+added.get(id));
   return out.toString();
 }
}
