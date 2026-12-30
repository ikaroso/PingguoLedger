package cn.pingguo.ledger;
import java.text.Normalizer;
import java.util.*;

final class Memo {
 static final class Entry {
   final String note,category;
   final long cents,stamp;
   Entry(String note,String category,long cents,long stamp){
     this.note=note==null?"":note;
     this.category=category==null?"":category;
     this.cents=cents;
     this.stamp=stamp;
   }
 }
 static final class Stat {
   final String key;
   String label,topCategory;
   int count;
   long totalCents,lastStamp;
   final Map<String,Integer> labels=new HashMap<>();
   final Map<String,Long> labelSeen=new HashMap<>();
   final Map<String,Integer> cats=new HashMap<>();
   final Map<String,Long> catSeen=new HashMap<>();
   Stat(String key){this.key=key;}
   void add(Entry e){
     String raw=e.note.trim();
     count++;
     totalCents+=Math.abs(e.cents);
     if(e.stamp>lastStamp)lastStamp=e.stamp;
     int lc=labels.getOrDefault(raw,0)+1;
     labels.put(raw,lc);
     if(e.stamp>labelSeen.getOrDefault(raw,0L))labelSeen.put(raw,e.stamp);
     String cat=e.category==null?"":e.category.trim();
     if(!cat.isEmpty()){
       cats.put(cat,cats.getOrDefault(cat,0)+1);
       if(e.stamp>catSeen.getOrDefault(cat,0L))catSeen.put(cat,e.stamp);
     }
   }
   void finish(){
     String bestLabel="";int bestL=-1;long bestLs=-1;
     for(Map.Entry<String,Integer> it:labels.entrySet()){
       int c=it.getValue();long s=labelSeen.getOrDefault(it.getKey(),0L);
       if(c>bestL||(c==bestL&&s>bestLs)){bestL=c;bestLs=s;bestLabel=it.getKey();}
     }
     label=bestLabel;
     String bestCat="其他";int bestC=-1;long bestCs=-1;
     for(Map.Entry<String,Integer> it:cats.entrySet()){
       int c=it.getValue();long s=catSeen.getOrDefault(it.getKey(),0L);
       if(c>bestC||(c==bestC&&s>bestCs)){bestC=c;bestCs=s;bestCat=it.getKey();}
     }
     topCategory=bestCat;
   }
   long avgCents(){return count>0?Math.round(totalCents/(double)count):0;}
 }

 static String normalize(String raw){
   if(raw==null)return "";
   String s=Normalizer.normalize(raw,Normalizer.Form.NFKC).trim().replaceAll("[\\s\\p{Z}]+"," ");
   s=s.replaceAll("^[·,，.。!！#\\-_—/()（）]+|[·,，.。!！#\\-_—/()（）]+$","");
   return s.toLowerCase(Locale.ROOT);
 }

 static List<Stat> aggregate(List<Entry> entries,int sign){
   Map<String,Stat> map=new HashMap<>();
   if(entries!=null){
     for(Entry e:entries){
       if(e==null||e.cents==0)continue;
       if(sign>0&&e.cents<0)continue;
       if(sign<0&&e.cents>0)continue;
       String key=normalize(e.note);
       if(key.isEmpty())continue;
       Stat st=map.get(key);
       if(st==null){st=new Stat(key);map.put(key,st);}
       st.add(e);
     }
   }
   List<Stat> out=new ArrayList<>(map.values());
   for(Stat st:out)st.finish();
   return out;
 }

 static List<Stat> suggest(List<Entry> entries,String query,int sign,int limit,long now){
   String q=normalize(query);
   List<Stat> all=aggregate(entries,sign);
   List<Stat> matched=new ArrayList<>();
   for(Stat st:all){
     if(q.isEmpty()||st.key.contains(q)||st.label.toLowerCase(Locale.ROOT).contains(q)
         ||st.topCategory.toLowerCase(Locale.ROOT).contains(q)){
       matched.add(st);
     }
   }
   matched.sort((a,b)->{
     double sa=score(a,q,now),sb=score(b,q,now);
     int cmp=Double.compare(sb,sa);
     return cmp!=0?cmp:Long.compare(b.lastStamp,a.lastStamp);
   });
   return matched.size()>limit?matched.subList(0,limit):matched;
 }

 private static double score(Stat st,String q,long now){
   double s=st.count*2.5;
   long age=Math.max(0L,now-st.lastStamp);
   if(age<=7L*86400000L)s+=4.0;
   else if(age<=30L*86400000L)s+=2.0;
   else if(age<=90L*86400000L)s+=0.8;
   if(!q.isEmpty()){
     if(st.key.equals(q))s+=2000.0;
     else if(st.key.startsWith(q))s+=1000.0;
     else if(st.key.contains(q))s+=200.0;
   }
   return s;
 }

 static String learnedCategory(List<Entry> entries,String memo,int sign){
   String key=normalize(memo);
   if(key.isEmpty())return "";
   for(Stat st:aggregate(entries,sign)){
     if(st.key.equals(key))return st.topCategory;
   }
   return "";
 }
}
