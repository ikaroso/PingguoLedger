package cn.pingguo.ledger;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;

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
 private static final class Builder {
   final String key;
   String label,topCategory;
   int count,paid;
   long totalCents,lastStamp;
   final Map<String,Integer> labels=new HashMap<>();
   final Map<String,Long> labelSeen=new HashMap<>();
   final Map<String,Integer> cats=new HashMap<>();
   final Map<String,Long> catSeen=new HashMap<>();
   Builder(String key){this.key=key;}
   void add(Entry e){
     String raw=e.note.trim();
     count++;if(e.cents!=0)paid++;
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
 }
 static final class Stat {
   final String key,label,topCategory,categoryKey;
   final int count,paid;
   final long totalCents,lastStamp;
   Stat(Builder b){
     b.finish();
     key=b.key;label=b.label;topCategory=b.topCategory;categoryKey=normalize(topCategory);
     count=b.count;paid=b.paid;totalCents=b.totalCents;lastStamp=b.lastStamp;
   }
   long avgCents(){return paid==0?0:Math.round(totalCents/(double)paid);}
 }
 private static final Pattern spaces=Pattern.compile("[\\s\\p{Z}]+");
 private static final Pattern edges=Pattern.compile("^[·,，.。!！#\\-_—/()（）]+|[·,，.。!！#\\-_—/()（）]+$");
 static String normalize(String raw){
   if(raw==null)return "";
   String s=spaces.matcher(Normalizer.normalize(raw,Normalizer.Form.NFKC).trim()).replaceAll(" ");
   return edges.matcher(s).replaceAll("").toLowerCase(Locale.ROOT);
 }

 static final class Index {
   private final Map<String,Stat> income,expense;
   private final List<Stat> incomes,expenses;
   Index(List<Entry> entries){
     Map<String,Builder> pos=new HashMap<>(),neg=new HashMap<>();
     if(entries!=null)for(Entry e:entries){
       if(e==null)continue;
       String key=normalize(e.note);
       if(!key.isEmpty())(e.cents>0?pos:neg).computeIfAbsent(key,Builder::new).add(e);
     }
     income=freeze(pos);expense=freeze(neg);
     incomes=Collections.unmodifiableList(new ArrayList<>(income.values()));
     expenses=Collections.unmodifiableList(new ArrayList<>(expense.values()));
   }
   private static Map<String,Stat> freeze(Map<String,Builder> builders){
     Map<String,Stat> out=new HashMap<>();
     for(Builder b:builders.values())out.put(b.key,new Stat(b));
     return Collections.unmodifiableMap(out);
   }
   String learnedCategory(String memo,int sign){
     Stat st=(sign>0?income:expense).get(normalize(memo));
     return st==null?"":st.topCategory;
   }
   List<Stat> suggest(String query,int sign,int limit,long now){
     return rank(sign>0?incomes:expenses,normalize(query),limit,now);
   }
 }

 static List<Stat> suggest(List<Entry> entries,String query,int sign,int limit,long now){
   return new Index(entries).suggest(query,sign,limit,now);
 }
 private static List<Stat> rank(List<Stat> all,String q,int limit,long now){
   if(limit<=0)return Collections.emptyList();
   List<Stat> matched=new ArrayList<>(Math.min(limit,all.size()));
   double[] scores=new double[Math.min(limit,all.size())];
   for(Stat st:all){
     if(!q.isEmpty()&&!st.key.contains(q)&&!st.categoryKey.contains(q))continue;
     double value=score(st,q,now);
     int pos=matched.size();
     while(pos>0&&(scores[pos-1]<value||
          (scores[pos-1]==value&&matched.get(pos-1).lastStamp<st.lastStamp)))pos--;
     if(pos>=limit)continue;
     if(matched.size()==limit)matched.remove(limit-1);
     System.arraycopy(scores,pos,scores,pos+1,matched.size()-pos);
     scores[pos]=value;matched.add(pos,st);
   }
   return matched;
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
   return new Index(entries).learnedCategory(memo,sign);
 }
}
