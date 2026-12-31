"""Exercise the app's SQL using an isolated, in-memory SQLite database."""
from pathlib import Path
import re
import sqlite3
from uuid import UUID, uuid4

src = Path(__file__).resolve().parents[1] / 'src'
book = (src / 'Book.java').read_text(encoding='utf8')
inbox = (src / 'Inbox.java').read_text(encoding='utf8')
db = sqlite3.connect(':memory:')

def sql(text, prefix):
    return next(s for s in re.findall(r'"([^"]*)"',text) if s.startswith(prefix))

for name in ('inbox','bills','recent'):
    db.execute(next(q for q in re.findall(r'"(CREATE TABLE [^"]+)"',book) if name+'(' in q))
db.execute("INSERT INTO inbox(source,stamp,token) VALUES('微信',1000,11)")
v3,v4=inbox.split('static void upgradeKnown')
def migrate(conn, block):
    for q in re.findall(r'db.execSQL\("([^"]+)"',block):
        conn.execute(q)

v4=v4.split('static class Item')[0]
# v1 had only bills/recent. v2 added a queue with no amount or review columns.
v5=book.split('private void upgradeBills')[1].split('synchronized boolean setPinned')[0]
assert 'if(a<5)upgradeBills(db)' in book and 'null,5)' in book
for version in (1,2,3,4):
    legacy=sqlite3.connect(':memory:')
    legacy.execute(sql(book,'CREATE TABLE bills('))
    legacy.execute(sql(book,'CREATE TABLE recent('))
    legacy.execute("INSERT INTO bills(cents,note) VALUES(-500,'保留')")
    legacy.execute(sql(book,'CREATE TABLE IF NOT EXISTS inbox('))
    if version==2:
        legacy.execute("INSERT INTO inbox(source,stamp,token) VALUES('微信',1000,11)")
    if version>=3: migrate(legacy,v3)
    if version>=3:
        legacy.execute("INSERT INTO inbox(source,stamp,token,cents,category) VALUES('旧',12,1,30,'餐饮')")
    if version>=4: migrate(legacy,v4)
    legacy.execute("INSERT INTO bills(cents,category,note) VALUES(0,'老分类','原文')")
    if version<3: migrate(legacy,v3)
    if version<4: migrate(legacy,v4)
    migrate(legacy,v5)
    for (key,) in legacy.execute(sql(v5,'SELECT id FROM bills')):
        legacy.execute(sql(v5,'UPDATE bills SET uid'),(str(uuid4()),key))
    ids=legacy.execute("SELECT uid,pinned FROM bills").fetchall()
    assert len({UUID(u) for u,p in ids if p==0})==2
    assert legacy.execute("SELECT category FROM bills WHERE cents=0").fetchone()==('老分类',)
    assert legacy.execute("PRAGMA index_list(bills)").fetchone()[1]=='byuid'
    assert legacy.execute('SELECT cents,note FROM bills').fetchall()==[(-500,'保留'),(0,'原文')]
    assert legacy.execute('SELECT id,known FROM inbox').fetchall()==([(1,0)] if version==2 else [(1,1)] if version>=3 else [])
    assert legacy.execute('PRAGMA integrity_check').fetchone()==('ok',)
    legacy.close()

migrate(db,v3)
assert db.execute('SELECT cents,review,deferred FROM inbox').fetchone()==(0,0,0)
db.execute("INSERT INTO inbox(source,stamp,token,cents,category,deferred) VALUES('旧',100,1,0,'交通',1),('旧',101,2,123,'',0)")
db.execute("INSERT INTO handled VALUES('旧',100,1,500)")
migrate(db,v4)
assert db.execute('SELECT id,known,deferred FROM inbox ORDER BY id').fetchall()==[(1,0,0),(2,1,1),(3,1,0)]
assert db.execute('SELECT known FROM handled').fetchone()==(1,)
db.execute("DELETE FROM inbox WHERE source='旧'")

def match(table,src,stamp,key,cents,known=None):
    if known is None: known=int(cents>0)
    where=sql(inbox,'source=? AND stamp BETWEEN')
    args=tuple(map(str,(src,stamp-10000,stamp+10000,key,key,cents,int(known),stamp)))
    return db.execute('SELECT rowid FROM '+table+' WHERE '+where+sql(inbox,' ORDER BY known DESC'),args).fetchone()

assert match('inbox','微信',2000,0,1250)==(1,)
db.execute(sql(inbox,'UPDATE inbox SET cents='),(1250,'餐饮',1,0,1))
assert match('inbox','微信',2200,11,1250)==(1,)
assert not match('inbox','微信',2200,12,1250)
assert not match('inbox','微信',2200,11,1500)
assert not match('inbox','支付宝',2200,11,1250)
db.execute(sql(book,'UPDATE inbox SET deferred'),(1,))
db.execute(sql(inbox,'INSERT OR IGNORE INTO inbox'),('支付宝',3500,42,1280,'购物',1,1))
assert db.execute('SELECT id FROM inbox WHERE deferred=0').fetchall()==[(4,)]
assert db.execute('SELECT count(*) FROM bills').fetchone()==(0,)
assert db.execute(sql(book,'SELECT 1 FROM bills WHERE stamp BETWEEN'),('0','5000','-1280')).fetchone()
db.execute('DELETE FROM inbox WHERE '+sql(book,'review=0 AND known=0'),('支付宝',0,5000,'42','42'))
assert db.execute('SELECT count(*) FROM inbox').fetchone()==(2,)
db.execute(sql(book,'INSERT INTO handled'),(1280,0,4))
db.execute('DELETE FROM inbox WHERE id=4')
assert match('handled','支付宝',4000,0,1280)
assert not match('handled','支付宝',4000,43,1280)
assert db.execute('SELECT count(*) FROM bills').fetchone()==(0,)
# Regression: confirming a cents=0 item (e.g. hidden WeChat amount) with 2500 stores 2500 in handled,
# so a different 300 payment within 10s (token=0) is NOT swallowed!
db.execute(sql(inbox,'INSERT OR IGNORE INTO inbox'),('微信',5000,77,0,'',1,0))
wx_id=db.execute("SELECT id FROM inbox WHERE source='微信' AND token=77").fetchone()[0]
db.execute(sql(book,'INSERT INTO handled'),(2500,1,wx_id))
db.execute('DELETE FROM inbox WHERE id=?',(wx_id,))
assert match('handled','微信',5500,77,0)
assert match('handled','微信',5500,0,2500)
assert not match('handled','微信',5500,0,300)
# Regression: recoverToInbox clears matching handled row so explicitly recovered Alipay bill enters inbox
db.execute('DELETE FROM handled WHERE '+sql(book,'source=? AND stamp BETWEEN'),
           ('支付宝','-6500','13500','42','42','1280'))
assert not match('handled','支付宝',4000,42,1280)

insert=sql(inbox,'INSERT OR IGNORE INTO inbox(')
zero=db.execute(insert,('支付宝',20000,42,0,'交通',0,1)).lastrowid
assert match('inbox','支付宝',20100,0,0,True)==(zero,)
assert not match('inbox','支付宝',20100,0,500)
positive=db.execute(insert,('支付宝',20000,42,500,'交通',1,1)).lastrowid
assert positive!=zero and match('inbox','支付宝',20100,42,500)==(positive,)
db.execute(insert,('支付宝',20001,77,0,'',0,0))
db.execute(insert,('支付宝',20002,78,0,'',1,0))
assert db.execute('DELETE FROM inbox WHERE '+sql(book,'review=0 AND known=0'),('支付宝',10000,30000,'77','77')).rowcount==1
assert db.execute('SELECT token FROM inbox WHERE stamp>=20000 ORDER BY id').fetchall()==[(42,),(42,),(78,)]
db.execute(sql(book,'INSERT INTO handled'),(0,0,zero))
assert match('handled','支付宝',20100,42,0,True)
assert not match('handled','支付宝',20100,42,500)

has=sql(book,'SELECT 1 FROM bills WHERE stamp BETWEEN')
db.execute(insert,('支付宝',90000,1,0,'',0,0))
assert not db.execute(has,('80000','100000','0')).fetchone()
db.execute(sql(book,'UPDATE inbox SET cents='),(0,'交通',1,db.execute('SELECT id FROM inbox WHERE stamp=90000').fetchone()[0]))
assert db.execute(has,('80000','100000','0')).fetchone()
db.execute(sql(book,'INSERT OR IGNORE INTO inbox('),('支付宝',110000,2,0,'交通'))
assert db.execute('SELECT review,known,cents FROM inbox WHERE stamp=110000').fetchone()==(1,1,0)
db.execute("INSERT INTO bills(source,stamp,cents) VALUES('支付宝',120000,-800)")
skip=sql(inbox,'SELECT count(*) FROM bills WHERE source=')
for known,cents,expected in [('0',0,1),('1',0,0),('1',-800,1)]:
    assert db.execute(skip,('支付宝',110000,130000,known,cents)).fetchone()==(expected,)
assert 'record(source,result,stamp,token)' in book and 'result.category,"",source,stamp)' in book
assert 'Math.abs(now-item.stamp)<60000' in book
for token,stamp in [(0,800000),(14,800100),(15,800101),(14,810001)]:
    db.execute(insert,('微信',stamp,token,0,'',0,0))
db.execute('DELETE FROM inbox WHERE '+sql(book,'review=0 AND known=0'),('微信',790000,810000,'14','14'))
assert db.execute("SELECT token FROM inbox WHERE stamp>=800000 ORDER BY stamp").fetchall()==[(15,),(14,)]
db.execute("INSERT INTO bills(source,stamp,cents) VALUES('微信',300000,-500)")
assert not db.execute(has,('299999','300001','-500')).fetchone()
db.execute("INSERT INTO bills(source,stamp,cents) VALUES('手动',300000,-500)")
assert db.execute(has,('299999','300001','-500')).fetchone()
migrate(db,v5)
db.commit()
restore=sql(book,'INSERT INTO bills(cents,category,note,source,stamp,created,pinned,uid)')
try:
    with db:
        db.execute(restore,(-12,'食品','苹果','导入',1000,1500,22,str(uuid4())))
        db.execute(restore,())
except sqlite3.ProgrammingError:
    pass
assert not db.execute("SELECT 1 FROM bills WHERE source='导入'").fetchone()
db.executemany("INSERT INTO bills(note,stamp,cents) VALUES(?,?,-100)",[("旧",101),("未来",103)])
assert db.execute(sql(book,"SELECT note,category,cents,stamp"),("102",)).fetchall()==[("旧",None,-100,101)]
assert db.execute(sql(book,"SELECT COALESCE(MIN(stamp)"),("102",)).fetchone()==(103,)
# Run the actual monthly aggregate with half-open month and day boundaries.
summary=sql(re.sub(r'"\s*\+\s*"','',book),'SELECT COALESCE(SUM(CASE')
db.execute(sql(book,'CREATE INDEX bytime'))
args=('12000','13000','10000','20000')
db.execute('DELETE FROM bills')
assert db.execute(summary,args).fetchone()==(0,0,0,0)
db.executemany('INSERT INTO bills(stamp,cents) VALUES(?,?)',[
    (9999,-80),(10000,-1),(11999,-2),(12000,-4),(12500,300),(12999,-8),
    (13000,-16),(19999,-32),(19999,0),(20000,-64)])
assert db.execute(summary,args).fetchone()==(63,300,8,12)
plan=db.execute('EXPLAIN QUERY PLAN '+summary,args).fetchone()[3]
assert 'bytime' in plan,plan
print('Notice aggregate passed:',plan)
print('SQLite v1/v2/v3/v4 to v5 migration, matching, zero isolation, cleanup and rollback passed')
