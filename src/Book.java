package cn.muyu.ledger;
import android.content.*;
import android.database.*;
import android.database.sqlite.*;
import org.json.*;

class Book extends SQLiteOpenHelper {
 private static Book instance;
 static synchronized Book of(Context c){
   if(instance==null)instance=new Book(c.getApplicationContext());
   return instance;
 }
 private Book(Context c){super(c,"ledger.db",null,2);}
 private void createInbox(SQLiteDatabase db){
   db.execSQL("CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY AUTOINCREMENT,source TEXT,stamp INTEGER,token INTEGER,UNIQUE(source,stamp,token))");
 }
 public void onCreate(SQLiteDatabase db){
   createInbox(db);
   db.execSQL("CREATE TABLE bills(id INTEGER PRIMARY KEY AUTOINCREMENT, cents INTEGER, category TEXT, note TEXT, source TEXT, stamp INTEGER, created INTEGER)");
   db.execSQL("CREATE INDEX bytime ON bills(stamp)");
   db.execSQL("CREATE TABLE recent(source TEXT, cents INTEGER, seen INTEGER)");
 }
 public void onUpgrade(SQLiteDatabase db,int a,int b){if(a<2)createInbox(db);}
 static class Item {
   final long id,stamp;
   final String source;
   Item(long id,String source,long stamp){this.id=id;this.source=source;this.stamp=stamp;}
 }
 void offer(String source,long stamp,int token){
   writer.execute(()->{
     SQLiteDatabase db=getWritableDatabase();
     try(Cursor c=db.rawQuery("SELECT 1 FROM bills WHERE source=? AND stamp BETWEEN ? AND ? UNION ALL SELECT 1 FROM inbox WHERE source=? AND token=? AND stamp BETWEEN ? AND ? LIMIT 1",
       new String[]{source,""+(stamp-10000),""+(stamp+10000),source,""+token,""+(stamp-30000),""+(stamp+30000)})){
       if(c.moveToFirst())return;
     }
     db.execSQL("INSERT OR IGNORE INTO inbox(source,stamp,token) VALUES(?,?,?)",new Object[]{source,stamp,token});
     Prompt.later();
   });
 }
 Item next(){
   try(Cursor c=getReadableDatabase().rawQuery("SELECT id,source,stamp FROM inbox WHERE stamp<=? ORDER BY stamp LIMIT 1",new String[]{""+(System.currentTimeMillis()-4000)})){
     return c.moveToFirst()?new Item(c.getLong(0),c.getString(1),c.getLong(2)):null;
   }
 }
 int countPending(){
   return (int)DatabaseUtils.longForQuery(getReadableDatabase(),"SELECT count(*) FROM inbox",null);
 }
 synchronized boolean resolve(Item item,long cents,String category,String note){
   SQLiteDatabase db=getWritableDatabase();
   db.beginTransaction();
   try{
     if(db.delete("inbox","id=?",new String[]{""+item.id})!=1)return false;
     if(cents>0){
       if(!save(0,-cents,category,note,item.source,item.stamp))return false;
       db.execSQL("INSERT INTO recent VALUES(?,?,?)",new Object[]{item.source,cents,System.currentTimeMillis()});
     }
     db.setTransactionSuccessful();
     return true;
   }finally{db.endTransaction();}
 }
 boolean hasBill(long time,long cents){
   try(Cursor c=getReadableDatabase().rawQuery("SELECT 1 FROM bills WHERE stamp BETWEEN ? AND ? AND cents=? LIMIT 1",
       new String[]{""+(time-60000),""+(time+60000),""+(-cents)})){return c.moveToFirst();}
 }
 synchronized boolean recover(long time,Rule.Result r){
   if(hasBill(time,r.cents))return false;
   return save(0,-r.cents,r.category,"","支付宝",time);
 }
 private final java.util.concurrent.ExecutorService writer=java.util.concurrent.Executors.newSingleThreadExecutor();
 void capture(String source,Rule.Result result,boolean page){
   if(result.cents<=0){Diagnostics.log(source,page,result.reason);return;}
   writer.execute(()->writeCapture(source,result,page));
 }
 private synchronized void writeCapture(String source,Rule.Result result,boolean page){
   try{
     Diagnostics.log(source,page,record(source,result)?"已自动记账":"60 秒内同渠道同金额，已合并");
   }catch(SQLiteException e){Diagnostics.log(source,page,"写入失败，请检查存储空间");}
 }
 private boolean record(String source,Rule.Result result){
   long cents=result.cents;
   boolean fresh;
   long now=System.currentTimeMillis();
   SQLiteDatabase db=getWritableDatabase();
   db.beginTransaction();
   try{
     db.delete("recent","seen<? OR seen>?",new String[]{""+(now-60000),""+now});
     String[] args={source,""+cents};
     try(Cursor c=db.rawQuery("SELECT 1 FROM recent WHERE source=? AND cents=?",args)){
       fresh=!c.moveToFirst();
       if(fresh)save(0,-cents,result.category,"",source,now);
     }
     db.delete("recent","source=? AND cents=?",args);
     db.execSQL("INSERT INTO recent VALUES(?,?,?)",new Object[]{source,cents,now});
     db.delete("inbox","source=? AND stamp BETWEEN ? AND ?",new String[]{source,""+(now-10000),""+(now+10000)});
     db.setTransactionSuccessful();
   }finally{db.endTransaction();}
   Prompt.sync();
   return fresh;
 }
 synchronized boolean save(long id,long cents,String category,String note,String source,long stamp){
   if(cents==0||cents>999999999||cents< -999999999||category.length()>12||note.length()>80||stamp<0)return false;
   ContentValues v=new ContentValues();
   v.put("cents",cents);v.put("category",category);v.put("note",note);v.put("stamp",stamp);
   if(id>0)return getWritableDatabase().update("bills",v,"id=?",new String[]{""+id})==1;
   v.put("source",source);v.put("created",System.currentTimeMillis());
   return getWritableDatabase().insertOrThrow("bills",null,v)>0;
 }
 String list(long start,long end){
   JSONArray rows=new JSONArray();
   try(Cursor c=getReadableDatabase().rawQuery("SELECT id,cents,category,note,source,stamp FROM bills WHERE stamp>=? AND stamp<? ORDER BY stamp DESC,id DESC",new String[]{""+start,""+end})){
     while(c.moveToNext())rows.put(new JSONArray().put(c.getLong(0)).put(c.getLong(1)).put(c.getString(2)).put(c.getString(3)).put(c.getString(4)).put(c.getLong(5)));
   }
   return rows.toString();
 }
}
