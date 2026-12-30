"""Exercise the app's SQL using an isolated, in-memory SQLite database."""
from pathlib import Path
import re
import sqlite3

src = Path(__file__).resolve().parents[1] / 'src'
book = (src / 'Book.java').read_text(encoding='utf8')
inbox = (src / 'Inbox.java').read_text(encoding='utf8')
db = sqlite3.connect(':memory:')

def sql(text, prefix):
    return next(s for s in re.findall(r'"([^"]*)"',text) if s.startswith(prefix))

for name in ('inbox','bills','recent'):
    db.execute(next(q for q in re.findall(r'"(CREATE TABLE [^"]+)"',book) if name+'(' in q))
db.execute("INSERT INTO inbox(source,stamp,token) VALUES('微信',1000,11)")
for q in re.findall(r'"((?:ALTER TABLE|CREATE TABLE)[^"]+)"',inbox):
    db.execute(q)
assert db.execute('SELECT cents,review,deferred FROM inbox').fetchone()==(0,0,0)

def match(table,src,stamp,key,cents):
    where=sql(inbox,'source=? AND stamp BETWEEN')
    args=tuple(map(str,(src,stamp-10000,stamp+10000,key,key,cents,cents,stamp)))
    return db.execute('SELECT rowid FROM '+table+' WHERE '+where+' ORDER BY ABS(stamp-?) LIMIT 1',args).fetchone()

assert match('inbox','微信',2000,0,1250)==(1,)
db.execute(sql(inbox,'UPDATE inbox SET cents='),(1250,'餐饮',0,1))
assert match('inbox','微信',2200,11,1250)==(1,)
assert not match('inbox','微信',2200,12,1250)
assert not match('inbox','微信',2200,11,1500)
assert not match('inbox','支付宝',2200,11,1250)
db.execute(sql(book,'UPDATE inbox SET deferred'),(1,))
db.execute(sql(inbox,'INSERT OR IGNORE INTO inbox'),('支付宝',3500,42,1280,'购物',1))
assert db.execute('SELECT id FROM inbox WHERE deferred=0').fetchall()==[(2,)]
assert db.execute('SELECT count(*) FROM bills').fetchone()==(0,)
assert db.execute(sql(book,'SELECT 1 FROM bills WHERE stamp BETWEEN'),('0','5000','-1280')).fetchone()
db.execute("DELETE FROM inbox WHERE review=0 AND source='支付宝' AND stamp BETWEEN 0 AND 5000")
assert db.execute('SELECT count(*) FROM inbox').fetchone()==(2,)
db.execute(sql(book,'INSERT INTO handled'),(2,))
db.execute('DELETE FROM inbox WHERE id=2')
assert match('handled','支付宝',4000,0,1280)
assert not match('handled','支付宝',4000,43,1280)
assert db.execute('SELECT count(*) FROM bills').fetchone()==(0,)
print('SQLite migration, matching, deferred review, recovery and dismissal passed')
