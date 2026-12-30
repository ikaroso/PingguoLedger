package cn.pingguo.ledger;
import android.database.*;
import android.database.sqlite.*;
import org.json.JSONArray;

final class Inbox {
 static void upgrade(SQLiteDatabase db){
   db.execSQL("ALTER TABLE inbox ADD COLUMN cents INTEGER DEFAULT 0");
   db.execSQL("ALTER TABLE inbox ADD COLUMN category TEXT DEFAULT ''");
   db.execSQL("ALTER TABLE inbox ADD COLUMN review INTEGER DEFAULT 0");
   db.execSQL("ALTER TABLE inbox ADD COLUMN deferred INTEGER DEFAULT 0");
   db.execSQL("CREATE TABLE handled(source TEXT,stamp INTEGER,token INTEGER,cents INTEGER)");
 }
 static class Item {
   final long id,stamp,cents;
   final String source,category;
   final boolean review;
   Item(long id,String source,long stamp,long cents,String category,boolean review){
     this.id=id;this.source=source;this.stamp=stamp;this.cents=cents;this.category=category;this.review=review;
   }
 }
 static Item find(SQLiteDatabase db,long id){
   String where=id>0?"id=?":id<0?"deferred=0 AND id=?":"deferred=0 AND stamp<=?";
   long key=id!=0?Math.abs(id):System.currentTimeMillis()-Prompt.delay();
   try(Cursor c=db.rawQuery("SELECT id,source,stamp,cents,category,review FROM inbox WHERE "+where+" ORDER BY stamp,id LIMIT 1",new String[]{""+key})){
     return c.moveToFirst()?new Item(c.getLong(0),c.getString(1),c.getLong(2),c.getLong(3),c.getString(4),c.getInt(5)!=0):null;
   }
 }
 static String rows(SQLiteDatabase db){
   JSONArray list=new JSONArray();
   try(Cursor c=db.rawQuery("SELECT id,source,stamp,cents,category FROM inbox ORDER BY stamp DESC,id DESC",null)){
     while(c.moveToNext())list.put(new JSONArray().put(c.getLong(0)).put(c.getString(1)).put(c.getLong(2)).put(c.getLong(3)).put(c.getString(4)));
   }
   return list.toString();
 }
 private static long match(SQLiteDatabase db,String table,String source,long stamp,long token,long cents){
   String filter="source=? AND stamp BETWEEN ? AND ? AND (token=? OR token=0 OR ?='0') AND (cents=? OR cents=0 OR ?='0')";
   String[] args={source,""+(stamp-10000),""+(stamp+10000),""+token,""+token,""+cents,""+cents,""+stamp};
   try(Cursor c=db.rawQuery("SELECT rowid FROM "+table+" WHERE "+filter+" ORDER BY ABS(stamp-?) LIMIT 1",args)){
     return c.moveToFirst()?c.getLong(0):0;
   }
 }
 static boolean enqueue(SQLiteDatabase db,String source,Rule.Result r,long stamp,long token,boolean review){
   db.delete("handled","stamp<?",new String[]{""+(System.currentTimeMillis()-86400000L)});
   if(match(db,"handled",source,stamp,token,r.cents)>0)return true;
   long id=match(db,"inbox",source,stamp,token,r.cents);
   if(id>0){
     Item pending=find(db,id);
     if(!pending.review&&!review&&r.cents>0)return false;
     if(r.cents>0&&pending.cents==0){
       db.execSQL("UPDATE inbox SET cents=?,category=?,review=1,token=CASE WHEN token=0 THEN ? ELSE token END WHERE id=?",
         new Object[]{r.cents,r.category,token,pending.id});
       Prompt.updated(pending.id);
     }else if(token!=0)db.execSQL("UPDATE inbox SET token=? WHERE id=? AND token=0",new Object[]{token,id});
     return true;
   }
   if(!review&&r.cents>0)return false;
   if(!review&&DatabaseUtils.longForQuery(db,"SELECT count(*) FROM bills WHERE source=? AND stamp BETWEEN ? AND ?",
      new String[]{source,""+(stamp-10000),""+(stamp+10000)})>0)return true;
   try(SQLiteStatement insert=db.compileStatement("INSERT OR IGNORE INTO inbox(source,stamp,token,cents,category,review) VALUES(?,?,?,?,?,?)")){
     insert.bindString(1,source);insert.bindLong(2,stamp);insert.bindLong(3,token);
     insert.bindLong(4,r.cents);insert.bindString(5,r.category);insert.bindLong(6,review?1:0);
     long insertedId=insert.executeInsert();
     if(insertedId>0)Prompt.later(insertedId);
   }
   return true;
 }
}
