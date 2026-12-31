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
 static void upgradeKnown(SQLiteDatabase db){
   db.execSQL("ALTER TABLE inbox ADD COLUMN known INTEGER DEFAULT 0");
   db.execSQL("UPDATE inbox SET known=1 WHERE cents>0 OR category!=''");
   // The v2 unique key would silently drop distinct amounts posted in the same millisecond.
   db.execSQL("CREATE TABLE inbox4(id INTEGER PRIMARY KEY AUTOINCREMENT,source TEXT,stamp INTEGER,token INTEGER,cents INTEGER DEFAULT 0,category TEXT DEFAULT '',review INTEGER DEFAULT 0,deferred INTEGER DEFAULT 0,known INTEGER DEFAULT 0,UNIQUE(source,stamp,token,known,cents))");
   db.execSQL("INSERT INTO inbox4 SELECT id,source,stamp,token,cents,category,review,deferred,known FROM inbox");
   db.execSQL("UPDATE sqlite_sequence SET seq=MAX(seq,COALESCE((SELECT seq FROM sqlite_sequence WHERE name='inbox'),0)) WHERE name='inbox4'");
   db.execSQL("DROP TABLE inbox");
   db.execSQL("ALTER TABLE inbox4 RENAME TO inbox");
   db.execSQL("ALTER TABLE handled ADD COLUMN known INTEGER DEFAULT 0");
   db.execSQL("UPDATE handled SET known=1 WHERE cents>0");
 }
 static class Item {
   final long id,stamp,cents;
   final String source,category;
   final boolean review,known;
   Item(long id,String source,long stamp,long cents,String category,boolean review,boolean known){
     this.id=id;this.source=source;this.stamp=stamp;this.cents=cents;this.category=category;this.review=review;this.known=known;
   }
 }
 static Item find(SQLiteDatabase db,long id){
   String where=id>0?"id=?":id<0?"deferred=0 AND id=?":"deferred=0 AND stamp<=?";
   long key=id!=0?Math.abs(id):System.currentTimeMillis()-Prompt.delay();
   try(Cursor c=db.rawQuery("SELECT id,source,stamp,cents,category,review,known FROM inbox WHERE "+where+" ORDER BY stamp,id LIMIT 1",new String[]{""+key})){
     return c.moveToFirst()?new Item(c.getLong(0),c.getString(1),c.getLong(2),c.getLong(3),c.getString(4),c.getInt(5)!=0,c.getInt(6)!=0):null;
   }
 }
 static String rows(SQLiteDatabase db){
   JSONArray list=new JSONArray();
   try(Cursor c=db.rawQuery("SELECT id,source,stamp,cents,category,known FROM inbox ORDER BY stamp DESC,id DESC",null)){
     while(c.moveToNext())list.put(new JSONArray().put(c.getLong(0)).put(c.getString(1)).put(c.getLong(2)).put(c.getLong(3)).put(c.getString(4)).put(c.getInt(5)!=0));
   }
   return list.toString();
 }
 static long match(SQLiteDatabase db,String table,String source,long stamp,long token,long cents,boolean known){
   String filter="source=? AND stamp BETWEEN ? AND ? AND (token=? OR token=0 OR ?='0') AND (cents=? OR known=0 OR ?='0')";
   String[] args={source,""+(stamp-10000),""+(stamp+10000),""+token,""+token,""+cents,known?"1":"0",""+stamp};
   try(Cursor c=db.rawQuery("SELECT rowid FROM "+table+" WHERE "+filter+" ORDER BY known DESC,ABS(stamp-?),rowid ASC LIMIT 1",args)){
     return c.moveToFirst()?c.getLong(0):0;
   }
 }
 static boolean enqueue(Book book,SQLiteDatabase db,String source,Rule.Result r,long stamp,long token,boolean review){
   db.delete("handled","stamp<?",new String[]{""+(System.currentTimeMillis()-86400000L)});
   boolean known=r.known();
   if(match(db,"handled",source,stamp,token,r.cents,known)>0)return true;
   long id=match(db,"inbox",source,stamp,token,r.cents,known);
   if(id>0){
     Item pending=find(db,id);
     if(!pending.review&&!review&&r.cents>0)return false;
     if(known&&!pending.known){
       db.execSQL("UPDATE inbox SET cents=?,category=?,known=1,review=?,token=CASE WHEN token=0 THEN ? ELSE token END WHERE id=?",
         new Object[]{r.cents,r.category,pending.review||review?1:0,token,pending.id});
       book.inboxChanged();
       Prompt.updated(pending.id);
     }else if(token!=0){
       try(SQLiteStatement update=db.compileStatement("UPDATE inbox SET token=? WHERE id=? AND token=0")){
         update.bindLong(1,token);update.bindLong(2,id);
         if(update.executeUpdateDelete()>0)book.inboxChanged();
       }
     }
     return true;
   }
   if(!review&&r.cents>0)return false;
   if(!review&&DatabaseUtils.longForQuery(db,"SELECT count(*) FROM bills WHERE source=? AND stamp BETWEEN ? AND ? AND (?='0' OR cents=?)",
      new String[]{source,""+(stamp-10000),""+(stamp+10000),known?"1":"0",""+(-r.cents)})>0)return true;
   try(SQLiteStatement insert=db.compileStatement("INSERT OR IGNORE INTO inbox(source,stamp,token,cents,category,review,known) VALUES(?,?,?,?,?,?,?)")){
     insert.bindString(1,source);insert.bindLong(2,stamp);insert.bindLong(3,token);
     insert.bindLong(4,r.cents);insert.bindString(5,r.category);insert.bindLong(6,review?1:0);insert.bindLong(7,known?1:0);
     long insertedId=insert.executeInsert();
     if(insertedId>0){book.inboxChanged();Prompt.later(insertedId);}
   }
   return true;
 }
}
