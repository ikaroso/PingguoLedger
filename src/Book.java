package cn.pingguo.ledger;
import android.content.*;
import android.database.*;
import android.database.sqlite.*;
import org.json.*;
import java.time.*;
import java.util.concurrent.atomic.AtomicLong;

class Book extends SQLiteOpenHelper {
 private static Book instance;
 static synchronized Book of(Context c){
   if(instance==null)instance=new Book(c.getApplicationContext());
   return instance;
 }
 private final Context app;
 private final SharedPreferences prefs;
 private synchronized String bookId(){
   String id=prefs.getString("bookId",null);
   if(id==null){
     id=Csv.uuid();
     if(!prefs.edit().putString("bookId",id).commit())throw new SQLiteException();
   }
   return id;
 }
 private Book(Context c){super(c,"ledger.db",null,5);app=c;prefs=c.getSharedPreferences("options",0);setWriteAheadLoggingEnabled(true);Prompt.init(c);}
 private void createInbox(SQLiteDatabase db){
   db.execSQL("CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY AUTOINCREMENT,source TEXT,stamp INTEGER,token INTEGER,UNIQUE(source,stamp,token))");
 }
 public void onCreate(SQLiteDatabase db){
   createInbox(db);Inbox.upgrade(db);Inbox.upgradeKnown(db);
   db.execSQL("CREATE TABLE bills(id INTEGER PRIMARY KEY AUTOINCREMENT, cents INTEGER, category TEXT, note TEXT, source TEXT, stamp INTEGER, created INTEGER)");
   upgradeBills(db);
   db.execSQL("CREATE INDEX bytime ON bills(stamp)");
   db.execSQL("CREATE TABLE recent(source TEXT, cents INTEGER, seen INTEGER)");
 }
 public void onUpgrade(SQLiteDatabase db,int a,int b){if(a<2)createInbox(db);if(a<3)Inbox.upgrade(db);if(a<4)Inbox.upgradeKnown(db);if(a<5)upgradeBills(db);}
 private void upgradeBills(SQLiteDatabase db){
   db.execSQL("ALTER TABLE bills ADD COLUMN pinned INTEGER DEFAULT 0");
   db.execSQL("ALTER TABLE bills ADD COLUMN uid TEXT DEFAULT ''");
   try(Cursor rows=db.rawQuery("SELECT id FROM bills ORDER BY id",null);
       SQLiteStatement update=db.compileStatement("UPDATE bills SET uid=? WHERE id=? AND (uid='' OR uid IS NULL)")){
     while(rows.moveToNext()){
       update.bindString(1,Csv.uuid());update.bindLong(2,rows.getLong(0));update.executeUpdateDelete();
     }
   }
   db.execSQL("CREATE INDEX IF NOT EXISTS byuid ON bills(uid)");
 }
 synchronized boolean setPinned(long id,boolean pin){
   ContentValues v=new ContentValues();
   v.put("pinned",pin?System.currentTimeMillis():0L);
   if(getWritableDatabase().update("bills",v,"id=?",new String[]{""+id})!=1)return false;
   dataRevision.incrementAndGet();
   return true;
 }
 Inbox.Item item(long id){return Inbox.find(getReadableDatabase(),id);}
 private final AtomicLong dataRevision=new AtomicLong(),inboxRevision=new AtomicLong();
 String revision(){return dataRevision.get()+":"+inboxRevision.get();}
 void inboxChanged(){inboxRevision.incrementAndGet();StatusNotice.sync(app);}
 synchronized void defer(long id){
   try(SQLiteStatement st=getWritableDatabase().compileStatement("UPDATE inbox SET deferred=1 WHERE id=? AND deferred=0")){
     st.bindLong(1,id);
     if(st.executeUpdateDelete()>0)inboxChanged();
   }
 }
 private static final String FRESH="fresh_expenses";
 private FreshExpenses freshQueue(){
   return new FreshExpenses(prefs.getString(FRESH,""),System.currentTimeMillis());
 }
 private void storeFresh(String value){
   if(!value.equals(prefs.getString(FRESH,"")))prefs.edit().putString(FRESH,value).apply();
 }
 private void markFresh(long id,long stamp){
   if("0".equals(prefs.getString("fx_insert","1")))return;
   FreshExpenses queue=freshQueue();
   queue.add(id,stamp,System.currentTimeMillis());
   storeFresh(queue.encode());
 }
 synchronized String takeFreshExpenses(long start,long end,boolean clearAll){
   if(clearAll){storeFresh("");return "[]";}
   FreshExpenses queue=freshQueue();
   String ids=queue.take(start,end);
   storeFresh(queue.encode());
   return ids;
 }
 synchronized boolean remove(long id){
   if(getWritableDatabase().delete("bills","id=?",new String[]{""+id})!=1)return false;
   FreshExpenses queue=freshQueue();queue.remove(id);storeFresh(queue.encode());
   dataRevision.incrementAndGet();
   StatusNotice.sync(app);
   return true;
 }
 String pendingRows(){return Inbox.rows(getReadableDatabase());}
 long monthSpent(){
   java.util.Calendar month=java.util.Calendar.getInstance();
   month.set(java.util.Calendar.DAY_OF_MONTH,1);
   month.set(java.util.Calendar.HOUR_OF_DAY,0);month.set(java.util.Calendar.MINUTE,0);
   month.set(java.util.Calendar.SECOND,0);month.set(java.util.Calendar.MILLISECOND,0);
   long start=month.getTimeInMillis();month.add(java.util.Calendar.MONTH,1);
   return DatabaseUtils.longForQuery(getReadableDatabase(),
     "SELECT COALESCE(SUM(-cents),0) FROM bills WHERE cents<0 AND stamp>=? AND stamp<?",
     new String[]{""+start,""+month.getTimeInMillis()});
 }
 long budget(String key){
   SharedPreferences p=app.getSharedPreferences("budget",0);
   return p.getLong(key,p.getLong("default",0));
 }
 NoticeSummary noticeSummary(){
   ZoneId zone=ZoneId.systemDefault();
   LocalDate today=LocalDate.now(zone),first=today.withDayOfMonth(1);
   String[] args={""+today.atStartOfDay(zone).toInstant().toEpochMilli(),
     ""+today.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli(),
     ""+first.atStartOfDay(zone).toInstant().toEpochMilli(),
     ""+first.plusMonths(1).atStartOfDay(zone).toInstant().toEpochMilli()};
   try(Cursor c=getReadableDatabase().rawQuery(
       "SELECT COALESCE(SUM(CASE WHEN cents<0 THEN -cents ELSE 0 END),0),"+
       "COALESCE(SUM(CASE WHEN cents>0 THEN cents ELSE 0 END),0),COUNT(*),"+
       "COALESCE(SUM(CASE WHEN cents<0 AND stamp>=? AND stamp<? THEN -cents ELSE 0 END),0) "+
       "FROM bills WHERE stamp>=? AND stamp<?",args)){
     c.moveToFirst();
     return new NoticeSummary(c.getLong(0),c.getLong(1),c.getInt(2),c.getLong(3),
       budget(YearMonth.from(today).toString()),countPending());
   }
 }
 int countPending(){
   return (int)DatabaseUtils.longForQuery(getReadableDatabase(),"SELECT count(*) FROM inbox",null);
 }
 synchronized boolean resolve(Inbox.Item item,boolean record,long cents,String category,String note){
   long rowId=-1;
   SQLiteDatabase db=getWritableDatabase();
   db.beginTransaction();
   try{
     db.execSQL("INSERT INTO handled SELECT source,stamp,token,CASE WHEN known=0 THEN ? ELSE cents END,MAX(known,?) FROM inbox WHERE id=?",new Object[]{record?cents:0L,record?1:0,item.id});
     if(db.delete("inbox","id=?",new String[]{""+item.id})!=1)return false;
     if(record&&cents>=0){
       rowId=writeBill(0,-cents,category,note,item.source,item.stamp);
       if(rowId<0)return false;
       long now=System.currentTimeMillis();
       if(cents>0&&Math.abs(now-item.stamp)<60000){
         db.delete("recent","seen<? OR seen>?",new String[]{""+(now-60000),""+now});
         db.execSQL("INSERT INTO recent VALUES(?,?,?)",new Object[]{item.source,cents,now});
       }
     }
     db.setTransactionSuccessful();
   }finally{db.endTransaction();}
   if(rowId>0){markFresh(rowId,item.stamp);dataRevision.incrementAndGet();}
   inboxChanged();
   Prompt.cancelNotice(item.id);
   return true;
 }
 boolean hasBill(long time,long cents){
   try(Cursor c=getReadableDatabase().rawQuery("SELECT 1 FROM bills WHERE stamp BETWEEN ?1 AND ?2 AND cents=?3 AND source IN ('支付宝','手动') UNION ALL SELECT 1 FROM inbox WHERE source='支付宝' AND known=1 AND stamp BETWEEN ?1 AND ?2 AND cents=-?3 LIMIT 1",
       new String[]{""+(time-60000),""+(time+60000),""+(-cents)})){return c.moveToFirst();}
 }
 synchronized boolean recover(long time,Rule.Result r){
   if(hasBill(time,r.cents))return false;
   return save(0,-r.cents,r.category,"","支付宝",time);
 }
 synchronized boolean recoverToInbox(String source,Rule.Result r,long stamp,long token){
   long recovered;
   if(!r.known()||hasBill(stamp,r.cents))return false;
   SQLiteDatabase db=getWritableDatabase();
   db.beginTransaction();
   try{
     db.delete("handled","source=? AND stamp BETWEEN ? AND ? AND (token=? OR token=0 OR ?='0') AND (cents=? OR known=0)",
       new String[]{source,""+(stamp-10000),""+(stamp+10000),""+token,""+token,""+r.cents});
     long id=Inbox.match(db,"inbox",source,stamp,token,r.cents,true);
     if(id>0){
       db.execSQL("UPDATE inbox SET cents=?,category=?,known=1,review=1,deferred=0,token=? WHERE id=?",new Object[]{r.cents,r.category,token,id});
     }else{
       try(SQLiteStatement insert=db.compileStatement("INSERT OR IGNORE INTO inbox(source,stamp,token,cents,category,review,known) VALUES(?,?,?,?,?,1,1)")){
         insert.bindString(1,source);insert.bindLong(2,stamp);insert.bindLong(3,token);
         insert.bindLong(4,r.cents);insert.bindString(5,r.category);
         id=insert.executeInsert();
         if(id<=0)return false;
       }
     }
     db.setTransactionSuccessful();
     recovered=id;
   }finally{db.endTransaction();}
   inboxChanged();
   Prompt.later(recovered);
   return true;
 }
 private final java.util.concurrent.ExecutorService writer=java.util.concurrent.Executors.newSingleThreadExecutor();
 void capture(String source,Rule.Result result,boolean page){capture(source,result,page,"");}
 void capture(String source,Rule.Result result,boolean page,String detail){
   capture(source,result,page,System.currentTimeMillis(),0,detail);
 }
 void capture(String source,Rule.Result result,boolean page,long stamp,long token){
   capture(source,result,page,stamp,token,"");
 }
 void capture(String source,Rule.Result result,boolean page,long stamp,long token,String detail){
   if(result.cents<=0&&!result.prompt){Diagnostics.log(source,page,result.reason,detail);return;}
   boolean review=Prompt.review();
   writer.execute(()->writeCapture(source,result,page,stamp,token,review,detail));
 }
 private synchronized void writeCapture(String source,Rule.Result result,boolean page,long stamp,long token,boolean review,String detail){
   try{
     if(Inbox.enqueue(this,getWritableDatabase(),source,result,stamp,token,review||Prompt.review())){
       Diagnostics.log(source,page,result.cents>0?"待确认或已合并":result.reason+" · 待核对",detail);return;
     }
     boolean saved=record(source,result,stamp,token);
     Diagnostics.log(source,page,saved?"已自动记账":"60 秒内同渠道同金额，已合并",detail);
     if(saved)Prompt.success("自动记账成功",result.cents,result.category,"");
   }catch(SQLiteException e){Diagnostics.log(source,page,"写入失败，请检查存储空间",detail);}
 }
 private boolean record(String source,Rule.Result result,long stamp,long token){
   long cents=result.cents;
   boolean fresh,cleaned;
   long rowId=-1;
   long now=System.currentTimeMillis();
   SQLiteDatabase db=getWritableDatabase();
   db.beginTransaction();
   try{
     db.delete("recent","seen<? OR seen>?",new String[]{""+(now-60000),""+now});
     String[] args={source,""+cents};
     try(Cursor c=db.rawQuery("SELECT 1 FROM recent WHERE source=? AND cents=?",args)){
       fresh=!c.moveToFirst();
       if(fresh)rowId=writeBill(0,-cents,result.category,"",source,stamp);
       if(fresh&&rowId<0)throw new SQLiteException();
     }
     db.delete("recent","source=? AND cents=?",args);
     db.execSQL("INSERT INTO recent VALUES(?,?,?)",new Object[]{source,cents,now});
     cleaned=db.delete("inbox","review=0 AND known=0 AND source=? AND stamp BETWEEN ? AND ? AND (token=? OR token=0 OR ?='0')",new String[]{source,""+(stamp-10000),""+(stamp+10000),""+token,""+token})>0;
     db.setTransactionSuccessful();
   }finally{db.endTransaction();}
   if(fresh){if(cents>=0)markFresh(rowId,stamp);dataRevision.incrementAndGet();}
   if(cleaned)inboxChanged();else if(fresh)StatusNotice.sync(app);
   Prompt.sync();
   return fresh;
 }
 synchronized boolean save(long id,long cents,String category,String note,String source,long stamp){
   long rowId=writeBill(id,cents,category,note,source,stamp);
   if(rowId<0)return false;
   if(id==0&&cents<=0)markFresh(rowId,stamp);
   dataRevision.incrementAndGet();
   StatusNotice.sync(app);
   return true;
 }
 private long writeBill(long id,long cents,String category,String note,String source,long stamp){
   if(id<0||category==null||note==null||source==null)return -1;
   category=category.trim();
   if(category.isEmpty())category="其他";
   if(cents>999999999||cents< -999999999||category.length()>12||note.length()>80||stamp<0||stamp>253402300799999L||source.trim().isEmpty()||source.length()>16)return -1;
   ContentValues v=new ContentValues();
   v.put("cents",cents);v.put("category",category);v.put("note",note);v.put("stamp",stamp);
   if(id>0)return getWritableDatabase().update("bills",v,"id=?",new String[]{""+id})==1?id:-1;
   v.put("uid",Csv.uuid());v.put("source",source);v.put("created",System.currentTimeMillis());
   return getWritableDatabase().insert("bills",null,v);
 }
 int countBills(){
   return (int)DatabaseUtils.longForQuery(getReadableDatabase(),"SELECT count(*) FROM bills",null);
 }
 int exportCsv(java.io.OutputStream raw) throws java.io.IOException {
   java.text.SimpleDateFormat dateFmt=Csv.format("yyyy-MM-dd");
   java.text.SimpleDateFormat timeFmt=Csv.format("HH:mm:ss");
   java.text.SimpleDateFormat fullFmt=Csv.format("yyyy-MM-dd HH:mm:ss");
   java.io.Writer out=Csv.utf8(raw);
   String book=bookId();
   Csv.writeHeader(out);
   int count=0;
   try(Cursor c=getReadableDatabase().rawQuery(
       "SELECT id,cents,category,note,source,stamp,created,pinned,uid FROM bills ORDER BY stamp DESC,id DESC",null)){
     while(c.moveToNext()){
       out.write(Csv.row(c.getLong(0),c.getLong(1),c.getString(2),c.getString(3),
         c.getString(4),c.getLong(5),c.getLong(6),c.getLong(7),book,c.getString(8),dateFmt,timeFmt,fullFmt));
       out.write("\r\n");
       count++;
     }
   }
   out.flush();
   return count;
 }
 Csv.Batch preview(java.io.File file)throws java.io.IOException{
   long revision=dataRevision.get();
   SQLiteDatabase db=getReadableDatabase();
   Csv.Batch batch=Csv.read(file,new Csv.Existing(){
     public Csv.Bill find(String uid){
       try(Cursor c=db.rawQuery("SELECT cents,category,note,source,stamp,created,pinned FROM bills WHERE uid=?",new String[]{uid})){
         if(!c.moveToFirst())return null;
         Csv.Bill b=new Csv.Bill();
         b.cents=c.getLong(0);b.category=c.getString(1);b.note=c.getString(2);b.source=c.getString(3);
         b.stamp=c.getLong(4);b.created=c.getLong(5);b.pinned=c.getLong(6);
         return b;
       }
     }
     public int count(Csv.Bill b){
       return (int)DatabaseUtils.longForQuery(db,"SELECT count(*) FROM bills WHERE stamp>=? AND stamp<? AND cents=? AND category=? AND source=? AND note=?",
         new String[]{""+b.stamp,""+(b.stamp+1000),""+b.cents,b.category,b.source,b.note});
     }
   });
   batch.revision=revision;
   return batch;
 }
 synchronized boolean restore(Csv.Batch batch){
   if(batch.errors!=0||batch.add.isEmpty()||batch.revision!=dataRevision.get())return false;
   SQLiteDatabase db=getWritableDatabase();
   db.beginTransaction();
   try(SQLiteStatement st=db.compileStatement("INSERT INTO bills(cents,category,note,source,stamp,created,pinned,uid) VALUES(?,?,?,?,?,?,?,?)")){
     for(Csv.Bill b:batch.add){
       st.bindLong(1,b.cents);st.bindString(2,b.category);st.bindString(3,b.note);st.bindString(4,b.source);
       st.bindLong(5,b.stamp);st.bindLong(6,b.created);st.bindLong(7,b.pinned);st.bindString(8,b.uid);
       if(st.executeInsert()<0)throw new SQLiteException();
     }
     db.setTransactionSuccessful();
   }finally{db.endTransaction();}
   dataRevision.incrementAndGet();
   StatusNotice.sync(app);
   return true;
 }
 String list(long start,long end){
   JSONArray rows=new JSONArray();
   try(Cursor c=getReadableDatabase().rawQuery("SELECT id,cents,category,note,source,stamp,pinned FROM bills WHERE stamp>=? AND stamp<? ORDER BY stamp DESC,id DESC",new String[]{""+start,""+end})){
     while(c.moveToNext())rows.put(new JSONArray().put(c.getLong(0)).put(c.getLong(1)).put(c.getString(2)).put(c.getString(3)).put(c.getString(4)).put(c.getLong(5)).put(c.getLong(6)));
   }
   return rows.toString();
 }
 private static final class Snapshot {
   final long version,asOf,expires;
   final Memo.Index index;
   Snapshot(long version,long asOf,long expires,Memo.Index index){
     this.version=version;this.asOf=asOf;this.expires=expires;this.index=index;
   }
   boolean valid(long revision,long now){return version==revision&&asOf<=now&&now<expires;}
 }
 private volatile Snapshot memos;
 private final Object memoLock=new Object();
 Memo.Index memoIndex(){
   Snapshot cached=memos;
   if(cached!=null&&cached.valid(dataRevision.get(),System.currentTimeMillis()))return cached.index;
   synchronized(memoLock){
     for(;;){
       long version=dataRevision.get(),now=System.currentTimeMillis();
       cached=memos;
       if(cached!=null&&cached.valid(version,now))return cached.index;
       Memo.Index index=new Memo.Index(recentMemos(now));
       long expires=DatabaseUtils.longForQuery(getReadableDatabase(),
         "SELECT COALESCE(MIN(stamp),9223372036854775807) FROM bills WHERE stamp>? AND note!=''",new String[]{""+now});
       if(version!=dataRevision.get())continue;
       memos=new Snapshot(version,now,expires,index);
       return index;
     }
   }
 }
 private java.util.List<Memo.Entry> recentMemos(long now){
   java.util.List<Memo.Entry> list=new java.util.ArrayList<>();
   try(Cursor c=getReadableDatabase().rawQuery(
       "SELECT note,category,cents,stamp FROM bills WHERE note IS NOT NULL AND note!='' AND stamp<=? ORDER BY stamp DESC,id DESC LIMIT 2000",new String[]{""+now})){
     while(c.moveToNext())list.add(new Memo.Entry(c.getString(0),c.getString(1),c.getLong(2),c.getLong(3)));
   }
   return list;
 }
 String memoSuggest(String query,int sign,int limit){
   JSONArray arr=new JSONArray();
   for(Memo.Stat st:memoIndex().suggest(query,sign,Math.max(1,Math.min(20,limit)),System.currentTimeMillis())){
     arr.put(new JSONArray().put(st.label).put(st.topCategory).put(st.count).put(st.avgCents()).put(st.totalCents).put(st.lastStamp));
   }
   return arr.toString();
 }
 String memoCategory(String memo,int sign){
   return memoIndex().learnedCategory(memo,sign);
 }
}
