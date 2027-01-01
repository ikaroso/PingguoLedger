package cn.pingguo.ledger;
public class Check {
 static int n;
 static void reminder(String text,long expected){
   Rule.Result r=Rule.notification("支付宝","交易提醒",text,false);
   if(r.cents!=expected)throw new AssertionError(text);
   n++;
 }
 static void check(String s,boolean page,long want){
   if(Rule.parse(s,page)!=want)throw new AssertionError(s);
   n++;
 }
 static void expect(boolean ok){
   if(!ok)throw new AssertionError();
   n++;
 }
 static final class Store implements Csv.Existing{
   java.util.List<Csv.Bill> saved=new java.util.ArrayList<>();
   public Csv.Bill find(String uid){
     for(Csv.Bill b:saved)if(uid.equals(b.uid))return b;
     return null;
   }
   int queries;
   public int count(Csv.Bill row){
     queries++;
     int k=0;
     for(Csv.Bill b:saved)if(b.key().equals(row.key()))k++;
     return k;
   }
 }
 static Csv.Batch read(String text,String charset,Store store)throws Exception{
   java.io.File file=java.io.File.createTempFile("ledger",".csv");
   try{
     Csv.copy(new java.io.ByteArrayInputStream(text.getBytes(charset)),file);
     return Csv.read(file,store);
   }finally{file.delete();}
 }
 static void limits()throws Exception{
   java.io.File file=java.io.File.createTempFile("limit",".csv");
   try{
     try(java.io.RandomAccessFile f=new java.io.RandomAccessFile(file,"rw")){f.setLength(Csv.MAX_BYTES+1);}
     try{Csv.read(file,new Store());throw new AssertionError();}
     catch(java.io.IOException e){expect(e.getMessage().contains("20 MB"));}
     try(java.io.Writer out=Csv.utf8(new java.io.FileOutputStream(file))){
       out.write(Csv.LEGACY+"\n");
       for(int i=0;i<=100000;i++)out.write("invalid\n");
     }
     try{Csv.read(file,new Store());throw new AssertionError();}
     catch(java.io.IOException e){expect(e.getMessage().contains("100000"));}
   }finally{file.delete();}
 }
 static void roundTrip()throws Exception{
   limits();
   Store db=new Store();
   long time=1798620000789L;
   String book=Csv.uuid(),uid=Csv.uuid();
   java.text.SimpleDateFormat df=Csv.format("yyyy-MM-dd"),tf=Csv.format("HH:mm:ss"),ff=Csv.format("yyyy-MM-dd HH:mm:ss");
   for(java.text.SimpleDateFormat fmt:new java.text.SimpleDateFormat[]{df,tf,ff})fmt.setTimeZone(java.util.TimeZone.getTimeZone("GMT+08:00"));
   String h="\ufeff"+Csv.HEADER+"\r\n",memo="=1,\"引号\"\r\n下一行\n末行";
   String a=Csv.row(1,-1280,"+自定·子项",memo,"@渠道",time,time+1000,time+22,book,uid,df,tf,ff);
   String b=Csv.row(2,0,"个护","'=1","导入",time,0,0,book,Csv.uuid(),df,tf,ff);
   String c=Csv.row(3,100,"工资","=1","手动",time,time,0,book,Csv.uuid(),df,tf,ff);
   String all=h+a+"\r\n"+b+"\n"+c;
   Csv.Batch batch=read(all,"UTF-8",db);
   expect(batch.version==2&&batch.add.size()==3&&batch.total==3&&batch.errors==0&&batch.conflicts==0);
   Csv.Bill r=batch.add.get(0);
   expect(r.stamp==time&&r.created==time+1000&&r.pinned==time+22&&uid.equals(r.uid));
   expect("+自定·子项".equals(r.category)&&memo.equals(r.note)&&"@渠道".equals(r.source));
   expect("'=1".equals(batch.add.get(1).note)&&"=1".equals(batch.add.get(2).note));
   expect(batch.pins==1&&batch.zero==1&&batch.in==100&&batch.out==1280);
   batch=read(all+"\n"+a+"\n"+a.replace("引号","修改"),"UTF-8",db);
   expect(batch.add.size()==3&&batch.duplicates==1&&batch.conflicts==1);
   db.saved.addAll(batch.add);
   expect(read(all,"UTF-8",db).duplicates==3);
   expect(read(h+a.replace("引号","修改"),"UTF-8",db).conflicts==1);
   db.saved.clear();
   for(String bad:new String[]{a.replace("2026-12-30","2026-12-29"),a.replace("-1280,","-1281,"),a.replace("16:40:01","16:40:02"),a.replace("16:40:01","16:40"),
       a.replace("12.80","13.00"),a.replace(",是,",",否,"),a.replace("'=1","=1")})
     {Csv.Batch result=read(h+bad,"UTF-8",db);if(result.conflicts!=1)throw new AssertionError(bad+result.issues);n++;}
   Csv.Batch many=read(h+String.join("\n",java.util.Collections.nCopies(12,a.replace("-1280,","-1281,"))),"UTF-8",db);
   expect(many.conflicts==12&&many.issues.size()==10&&many.issues.get(9).contains("11 行"));
   String old=Csv.LEGACY+"\n",row="1,2024/2/29,09:15,支出,\"¥1,200.50\",\"-1,200.50\",食品,食品,,买菜,2024/3/1 12:01:59";
   for(String hour:new String[]{"9:15","9:15:00","09:15","09:15:00"}){
     String legacy=row.replace("09:15",hour).replace("12:01:59","9:05:01")
       .replace("食品,食品,,买菜"," 食品 , 食品·生鲜 , 微信 , 买菜 ");
     for(String date:new String[]{"2024/2/29","2024-02-29"}){
       batch=read(old+legacy.replace("2024/2/29",date),"UTF-8",db);
       expect(batch.errors==0&&batch.add.size()==1);
       Csv.Bill trimmed=batch.add.get(0);
       expect(trimmed.category.equals("食品·生鲜")&&trimmed.source.equals("微信")&&trimmed.note.equals(" 买菜 "));
     }
   }
   expect(read(old+row.replace("09:15","24:00"),"UTF-8",db).errors==1);
   db.queries=0;
   expect(read(old+row+"\n"+row,"UTF-8",db).add.size()==2&&db.queries==1);
   batch=read(old+row,"GB18030",db);
   expect(batch.encoding.equals("GB18030")&&batch.add.size()==1&&batch.version==1);
   r=batch.add.get(0);
   expect(r.cents==-120050&&r.source.equals("导入")&&r.created>r.stamp);
   db.saved.add(r);r.stamp+=999;
   String twice=old+row+"\n"+row;
   batch=read(twice,"UTF-8",db);
   expect(batch.add.size()==1&&batch.duplicates==1);
   db.saved.addAll(batch.add);
   expect(read(twice,"UTF-8",db).duplicates==2);
   db.saved.clear();
   expect(read(Csv.LEGACY+",置顶\n"+row+",true","UTF-8",db).pins==1);
   expect(read(old+row.replace("食品,食品","其他,食品"),"UTF-8",db).conflicts==1);
   for(String bad:new String[]{row.replace("/2/29","/2/30"),row.replace("2024/2","2023/2"),row.replace("支出","收入"),
       row.replace("-1,200","1,200"),row.replace("\"¥1,200.50\"",""),row.replace("1,200","1,20"),
       row.replace("食品,食品","食品,食品·01234567890"),row.replace(",,买菜",",12345678901234567,买菜"),
       row.replace("买菜",new String(new char[81]).replace('\0','x')),row.replace("买菜","\"未闭合"),
       "1,2024-02-29,10:20:30,收入,0,0,工资,工资,手动,,"})
     expect(read(old+bad,"UTF-8",db).errors==1);
 }
 static void notices(){
   NoticeSummary s=new NoticeSummary(128050,200000,12,1234,300000,2);
   expect(s.title.equals("本月支出 ¥ 1,280.50 · 今日 ¥ 12.34"));
   expect(s.progress==42&&s.text.equals("预算已用 42% · 剩余 ¥ 1,719.50 · 待确认 2 笔"));
   expect(s.expanded.equals(s.text+"\n本月收入 ¥ 2,000.00 · 结余 ¥ 719.50 · 共 12 笔\n有 2 笔待确认付款，点击进入账本处理"));
   s=new NoticeSummary(100,0,1,0,100,0);
   expect(s.progress==100&&s.text.equals("预算已用 100% · 已达到限额"));
   expect(s.expanded.equals(s.text+"\n本月收入 ¥ 0.00 · 结余 −¥ 1.00 · 共 1 笔"));
   s=new NoticeSummary(1201,0,2,0,1000,0);
   expect(s.progress==100&&s.text.equals("预算已用 120% · 超支 ¥ 2.01"));
   expect(new NoticeSummary(9990,0,1,0,1000,0).text.equals("预算已用 999% · 超支 ¥ 89.90"));
   s=new NoticeSummary(9991,0,1,0,1000,0);
   expect(s.progress==100&&s.text.equals("预算已用 999%+ · 超支 ¥ 89.91"));
   s=new NoticeSummary(0,0,0,0,10000,0);
   expect(s.progress==0&&s.expanded.equals("预算已用 0% · 剩余 ¥ 100.00"));
   s=new NoticeSummary(0,0,0,0,0,0);
   expect(s.title.equals("本月支出 ¥ 0.00 · 今日 ¥ 0.00"));
   expect(s.progress==-1&&s.text.equals("本月结余 ¥ 0.00 · 共 0 笔")&&s.expanded.equals(s.text));
   s=new NoticeSummary(1,123456,2,1,0,1);
   expect(s.text.equals("本月结余 ¥ 1,234.55 · 共 2 笔 · 待确认 1 笔"));
   expect(s.expanded.equals(s.text+"\n本月收入 ¥ 1,234.56\n有 1 笔待确认付款，点击进入账本处理"));
   s=new NoticeSummary(123456789,0,3,0,-1,0);
   expect(s.expanded.equals("本月结余 −¥ 1,234,567.89 · 共 3 笔"));
   expect(NoticeSummary.amount(-1).equals("−0.01"));
 }
 static void aggregatedWechat(){
   for(String[] t:new String[][]{
     {"微信","微信支付","(3条新消息) 微信支付: 已支付¥100.00","10000","其他"},
     {"微信","微信支付","2条新消息 沙县小吃（安庆居店）：已支付¥100.00","10000","餐饮"},
     {"微信","微信支付","【新通知】你在瑞幸咖啡已支付¥18.00","1800","餐饮"},
     {"支付宝","支付宝","超市 支付成功 ￥12.80","1280","购物"},
     {"微信","微信支付","订单8899\n沙县小吃（安庆居店）\n付款金额：¥32.50","3250","餐饮"},
     {"微信","微信支付","支付凭证\n麦当劳\n实付¥42.00","4200","餐饮"},
     {"微信","微信支付","您今日12:22在星巴克已支付¥35.00","3500","餐饮"},
     {"微信","微信支付 (2条)","已支付¥100.00","10000","其他"},
     {"支付宝","交易提醒 (2)","【提醒】你有一笔12.80元的支出","1280","其他"}
   }){
     Rule.Result r=Rule.notification(t[0],t[1],t[2],false);
     if(r.prompt||r.cents!=Long.parseLong(t[3])||!t[4].equals(r.category))
       throw new AssertionError(t[2]+" "+r.cents+" "+r.category);
     n++;
   }
   reminder("满记甜品 已支付¥28.00",2800);
   reminder("可口可乐 支出¥3.50",350);
   reminder("未来商店 付款成功 ¥20.00",2000);
   expect(Rule.notification("微信","微信","2条未读 · 微信支付：支付凭证",true).prompt);
   expect(Rule.notification("支付宝","交易提醒","【提醒】你有一笔***元的支出，点击领5元话费券",false).prompt);
   for(String body:new String[]{"美团外卖 扣款成功，查看详情","2条未读 · 微信支付：支付凭证","支付成功 ¥100.00，实付¥95.00"}){
     Rule.Result r=Rule.notification("微信","微信支付",body,false);
     expect(r.prompt&&!r.known());
   }
   for(String body:new String[]{"好友说: 已支付¥100","好友说：扣款成功，查看详情","上月实付¥100","预算支出¥100"}){
     Rule.Result r=Rule.notification("支付宝","付款成功",body,false);
     expect(!r.known()&&!r.prompt);
   }
   reminder("你有一笔20.30元的支出，可领2元券",2030);
   reminder("你有一笔15.00元的支出，可在设置中关闭提醒",1500);
   reminder("你有一笔16.80元的支出，领券失败",1680);
   reminder("你有一笔16.80元的支出，再支出100元 即可领券",1680);
   expect(Rule.notification("微信","微信支付","已支付¥100.00，可领取优惠券",false).cents==10000);
   expect(!Rule.notification("微信","微信","小明：微信支付：支付凭证",true).prompt);
   expect(!Rule.notification("微信","微信","¥15 · 微信支付：支付凭证",true).prompt);
   expect(Rule.notification("微信","[2条]微信支付","已支付¥10",true).cents==1000);
   check("【标签】微信支付：订单 你向早餐店付款9.50元",false,950);
   String banner="[2条]微信支付: 已支付¥100.00";
   for(boolean msg:new boolean[]{false,true}){
     Rule.Result r=Rule.notification("微信","微信支付",banner,msg);
     expect(r.cents==10000&&!r.prompt);
     for(String title:new String[]{"小明","微信","微信支付助手"})
       expect(!Rule.notification("微信",title,banner,msg).known()&&!Rule.notification("微信",title,banner,msg).prompt);
   }
   for(String body:new String[]{"【12条】 微信支付 ： 已付款 ￥１，２００．５０","[3条]支付成功1200.50元","微信支付　已支付¥1200.50","[2条]微信支付: 免密扣款成功1200.50元"})
     expect(Rule.notification("微信","微信支付",body,false).cents==120050);
   expect("餐饮".equals(Rule.notification("微信","微信支付",banner+"\n商户：沙县小吃",false).category));
   Rule.Result zero=Rule.notification("微信","微信支付","[2条]已支付¥0.00",false);
   expect(zero.prompt&&zero.known()&&zero.cents==0);
   expect(Rule.notification("微信","微信","【2条】微信支付：支付凭证",true).prompt);
   expect(Rule.notification("微信","微信支付","[2条]微信支付: 付款凭证",false).prompt);
   expect(Rule.notification("微信","微信支付",banner+"，优惠5元",false).prompt);
   for(String next:new String[]{"微信支付: 已支付¥20.00","【3条】微信支付：付款成功 20元","已付款¥10"}){
     Rule.Result multi=Rule.notification("微信","微信支付",banner+"\n"+next,false);
     expect(multi.prompt&&!multi.known()&&multi.reason.equals("同一通知有多笔支出"));
   }
   Rule.Result page=Rule.inspect("支付成功\n沙县小吃（安庆居店）\n¥ 100.00\n返回商家",true);
   expect(page.cents==10000&&"餐饮".equals(page.category));
   for(String body:new String[]{
       "好友说: 已支付¥100.00","有人说已支付¥100.00","示例：已支付¥100.00","模拟：付款成功 ¥50",
       "本月已支付¥100.00","上月实付¥100.00","累计已支付¥100.00","今日共3笔支出合计¥100.00",
       "账单汇总\n实付¥100.00","记账日报，已支付¥100.00","预算支出¥100.00","总支出¥100.00",
       "净支出¥100.00","计划支出¥100.00","未支付¥100.00","待支付金额：¥100.00","可支出¥100.00",
       "交易失败，已支付¥100.00","已退款：实付¥100.00","收款成功：已支付¥100.00","支付金额：¥100.00（已取消）",
       "好友说扣款成功，查看详情","本月免密扣款","支出100元即可领券","支出100元 即可领券","实付100元 就能抽奖","支付成功100元 即可领券",
       "[2条]微信支付: 收款成功12元",
       "[2条]微信支付: 已支付¥12，已退款","[2条]微信支付: 支付失败12元","[2条]微信支付: 营销活动满12元减3元",
       "[2条]微信支付: 付款成功后可领券12元","[2条]微信支付: 免密支付签约成功","[2条]微信支付: 本月支出汇总12元",
       "[2条]微信支付: 免密支付设置已更新"}){
     Rule.Result r=Rule.notification("微信","微信支付",body,false);
     if(r.prompt||r.cents!=0)throw new AssertionError(body);
     n++;
   }
   Rule.Result chat=Rule.notification("微信","微信","[2条]微信支付: 支付成功 12元",true);
   expect(!chat.prompt&&chat.cents==0);
 }
 static void diagnosticText(){
   expect(Rule.clipDiagnostic(null).isEmpty()&&Rule.formatNotification(null," \t",true).isEmpty());
   expect(Rule.clipDiagnostic(" A\tB\r\n \r C\001\177 \rD ").equals("A B\nC\nD"));
   expect(Rule.formatNotification(" 微\n信 "," A\r\n\n B ",true).equals("标题：微 信 [消息]\n正文：A\nB"));
   expect(Rule.formatNotification("微信",null,false).equals("标题：微信\n正文：（空）"));
   expect(Rule.formatNotification(null,"内容",true).equals("正文：内容"));
   String full=new String(new char[400]).replace('\0','字');
   expect(Rule.clipDiagnostic(full).equals(full));
   String suffix="…（共 401 字）";
   int cut=400-suffix.length();
   expect(Rule.clipDiagnostic(full+"字").equals(full.substring(0,cut)+suffix));
   String prefix=full.substring(0,cut-1);
   expect(Rule.clipDiagnostic(prefix+"😀"+full.substring(cut)).equals(prefix+suffix));
   expect(Rule.clipDiagnostic(prefix+" "+full.substring(cut-1)).equals(prefix+suffix));
 }
 public static void main(String[] args)throws Exception{
   aggregatedWechat();
   diagnosticText();
   notices();
   long now=800000000L;
   FreshExpenses q=new FreshExpenses("bad,9:1:0,2:x:3,1:2,0:3:800000000,4:5:800000001",now);
   expect(q.encode().isEmpty());
   for(int i=1;i<=4;i++)q.add(i,i*10,now);
   expect(q.encode().equals("2:20:800000000,3:30:800000000,4:40:800000000"));
   q.add(2,50,now);
   expect(q.encode().equals("3:30:800000000,4:40:800000000,2:50:800000000"));
   q=new FreshExpenses(q.encode(),now);
   expect(q.take(0,30).equals("[]"));
   expect(q.take(30,50).equals("[3, 4]"));
   expect(q.take(30,50).equals("[]"));
   expect(q.take(50,51).equals("[2]"));
   q.add(1,1,now);q.add(2,2,now);q.remove(1);
   expect(new FreshExpenses(q.encode(),now+604800001).encode().isEmpty());
   expect(q.take(0,3).equals("[2]"));
   roundTrip();
   reminder("支付成功¥12,34元",0);
   for(String key:new String[]{"优惠","立减","折扣","抵扣","满减","红包","积分"})
     check("支付成功\n"+key+" ¥0.00\n¥12.80\n完成",true,1280);
   expect("食品".equals(Rule.notification("支付宝","支付宝","淘宝免密支付成功¥12，买水果",false).category));
   check("支付成功\n¥12,34元\n完成",true,0);
   for(String key:new String[]{"支付","实付","扣款",""}){
     Rule.Result result=Rule.inspect("支付成功\n"+key+" ¥0.00\n原价 ¥20.00\n完成",true);
     expect(result.prompt&&!result.known()&&result.reason.contains("多个金额"));
   }
   expect(Rule.notification("支付宝","支付宝","淘宝免密支付成功¥12，商户：优衣库",false).category.equals("服饰"));

   for(String[] t:new String[][]{
     {"超市买水果","食品"},{"淘宝买羽绒服","服饰"},{"迪卡侬买鞋","服饰"},{"Uniqlo","服饰"},
     {"买菜","食品"},{"盒马鲜生","食品"},{"多多买菜","食品"},{"美团买菜","食品"},{"猪肉","食品"},
     {"话费","通讯"},{"网盘会员","通讯"},{"中国移动","通讯"},{"iCloud","通讯"},
     {"洗面奶","购物"},{"屈臣氏","购物"},{"SEPHORA","购物"},
     {"定投沪深300基金","投资"},{"买股票","投资"},{"支付宝理财","投资"},{"蚂蚁财富","投资"},{"购买国债","投资"},{"黄金积存","投资"},{"东方财富","投资"},{"住房公积金","其他"},
     {"宠物美容","居家"},{"汽车美容","交通"},{"洗衣机","购物"},{"水果刀","购物"},{"水果茶","餐饮·饮品甜点"},{"鞋柜","购物"},
     {"医院停车费","交通"},{"电影院打车","交通"},{"咖啡机","购物"},{"买自行车头盔","购物"},
     {"羽毛球拍","购物"},{"京东买药","医疗"},{"诊所挂号","医疗"},{"顺丰速运","居家"},
     {"星巴克咖啡","餐饮·饮品甜点"},{"吃 Ｋ．Ｆ．Ｃ","餐饮·午餐"},{"肯得基","餐饮·午餐"},
     {"无印良平","购物"},{"去海底捞","餐饮·午餐"},{"海底涝","餐饮·午餐"},
     {"Starbuks","餐饮·饮品甜点"},{"starubcks","餐饮·饮品甜点"},{"净支出","其他"},
     {"starrbucks","餐饮·饮品甜点"},{"古怪商户","其他"},{"山上","其他"},
     {"买练习册","学习"},{"新东方教育","学习"},{"滴滴出行","交通"},{"地铁卡充值","交通"},
     {"迪卡侬","服饰"},{"迪士尼乐园","娱乐"},{"BiliBli","娱乐"},{"生日蛋糕","餐饮·饮品甜点"},
     {"医院挂号费","医疗"},{"学术会议注册费","学习"},{"超市买充电头","购物"},{"共享单車","交通"},
     {"打羽毛球场地费","娱乐"},{"快递柜","居家"},{"MCDONALD'S","餐饮·午餐"}
   }){
     String actual=Smart.classify(t[0],12,false);
     if(!actual.equals(t[1]))throw new AssertionError(t[0]+" -> "+actual+" expected "+t[1]);
     n++;
   }
   for(String text:new String[]{"微信支付发来1条消息","微信支付发来 2 条消息","微信支付发来１条消息"}){
     Rule.Result r=Rule.notification("微信","微信",text,true);
     if(!r.prompt||r.cents!=0)throw new AssertionError(text);
     n++;
   }
   for(String text:new String[]{"群聊发来1条消息","微信支付助手发来1条消息","你收到1条消息","同事：微信支付发来1条消息","微信支付发来1条消息，请点击","微信支付发来0条消息"}){
     Rule.Result r=Rule.notification("微信","微信",text,true);
     if(r.prompt||r.cents!=0)throw new AssertionError(text);
     n++;
   }
   for(String[] t:new String[][]{
     {"自行车","交通"},{"修自行车","交通"},{"哈啰共享单车","交通"},{"电瓶车充电","交通"},
     {"坐地铁","交通"},{"打羽毛球","娱乐"},{"酒店","居家"},{"药店买药","医疗"},
     {"洗衣液","购物"},{"买耳机","购物"},{"复印资料","学习"},{"吃米粉","餐饮·午餐"},
     {"冰美式","餐饮·饮品甜点"},{"电影票","娱乐"},{"买手机","购物"},{"猫粮","居家"}
   }){
     if(!Smart.classify(t[0],12,false).equals(t[1]))throw new AssertionError(t[0]);
     n++;
   }
   for(String[] t:new String[][]{
     {"山姆","购物"},{"200 山姆","购物"},{"晚饭吃肯德基","餐饮·晚餐"},{"地铁","交通"},
     {"瑞幸咖啡","餐饮·饮品甜点"},{"医院","医疗"},{"宽带","通讯"},{"书店","学习"},
     {"看电影","娱乐"},{"吃 kFc","餐饮·晚餐"},{"不知道","其他"},{"中饭","餐饮·午餐"}
   }){
     if(!Smart.classify(t[0],19,false).equals(t[1]))throw new AssertionError(t[0]);
     n++;
   }
   if(!Smart.classify("KFC",9,false).equals("餐饮·早餐")||!Smart.classify("工资",9,true).equals("工资"))throw new AssertionError();
   if(!Rule.notification("微信","微信支付","支付凭证",true).prompt||
      !Rule.notification("微信","微信","微信支付：支付凭证",true).prompt||
      Rule.notification("微信","微信","微信支付：你收到一条消息",true).prompt||
      Rule.notification("支付宝","交易提醒","你有一笔１２．８０元的支出，点击领３元话费券。",true).cents!=1280)throw new AssertionError();
   String[][] ignored={
     {"微信","微信","微信支付：支付成功 12元"},
     {"微信","小明","支付成功 12元"},
     {"微信","微信支付","你收到了一条消息"},
     {"微信","微信支付","付款成功后可领3元券"},
     {"微信","微信支付","支付成功可领10元"},
     {"微信","微信支付","支付凭证设置已更新"},
     {"微信","微信支付","支付成功，领3元券"},
     {"微信","微信支付","收款成功 12元"},
     {"微信","微信支付","支付失败 13元"},
     {"支付宝","支付宝","你有一张20元优惠券"},
     {"支付宝","交易提醒","交易提醒"},
     {"支付宝","支付宝","扣款成功率达到99%"},
     {"支付宝","生活号","支付成功 ¥50"},
     {"支付宝","交易提醒","你有一笔5元的收入"},
     {"支付宝","交易提醒","你有一笔支出待确认"},
     {"支付宝","支付宝","退款到账 5元"},
     {"支付宝","支付宝","支付成功，到账5元"},
     {"支付宝","支付宝","本月累计已支付100元"}
   };
   for(String[] t:ignored){
     Rule.Result r=Rule.notification(t[0],t[1],t[2],false);
     if(r.prompt||r.cents!=0)throw new AssertionError(t[2]);
     n++;
   }
   String[][] scenarios={
     {"微信","微信支付","支付成功，金额已隐藏，领3元券","true"},
     {"微信","微信支付","支付凭证","true"},
     {"微信","微信支付","付款成功 15元 优惠3元","true"},
     {"支付宝","交易提醒","你有一笔***元的支出，点击领5元话费券","true"},
     {"支付宝","支付宝","扣款成功，查看详情","true"},
     {"微信","朋友","支付成功","false"},
     {"微信","微信支付","支付失败，请重新付款","false"},
     {"微信","微信支付","收款成功","false"},
     {"支付宝","支付宝","支付成功，已退款","false"},
     {"支付宝","支付宝","支付成功 ¥10.00","false"},
     {"微信","微信支付","支付成功，领取福利","false"},
     {"支付宝","交易提醒","你有一笔20.30元的支出，领2元券","false"}
   };
   for(String[] item:scenarios){
     boolean ask=Rule.notification(item[0],item[1],item[2],false).prompt;
     if(ask!=Boolean.parseBoolean(item[3]))throw new AssertionError(item[2]);
     n++;
   }
   reminder("你有一笔28.19元的支出，点击领3元话费券。使用花呗支付，确认收货的订单请及时还款。",2819);
   reminder("你有一笔23.45元的支出，点击领3元流量红包。",2345);
   reminder("您有一笔1,234.50元的支出，点击领取8.88元话费红包！",123450);
   reminder("你有一笔5.50元的支出，点击领3元流量红包。该笔已退款",0);
   reminder("你有一笔8元的支出，交易失败。点击领3元流量红包。",0);
   reminder("你有一笔9元的支出，点击领3元流量红包。交易已取消",0);
   reminder("你有一笔10元的支出，发红包给好友。",0);
   reminder("你有一笔8元的支出，转账给好友。点击领3元流量红包。",0);
   reminder("点击领3元流量红包。",0);
   reminder("你收到一笔5元的红包。",0);
   for(String suffix:new String[]{"红包","返你红包88元","收到18元惊喜红包","红包已到账","邀请好友分享红包",
       "最高可领100元","点击领取福利","红包领取失败","可用余额500元","付款码消费，收款方：地铁",
       "抽奖活动赠送红包，购物券15.25元","赠送10元通讯补贴","试试全新促销形式，立即抢888元"})
     reminder("你有一笔16.80元的支出，"+suffix,1680);
   reminder("支出金额：29.90元，红包已到账",2990);
   reminder("支付成功，实付 3.01 元，节日红包50元",301);
   reminder("已支付19.90元，红包最高50元",1990);
   reminder("你有一笔19.90元的支出，交易已失败，红包已到账",0);
   reminder("本周支出金额：60元，领红包",0);
   reminder("你有一笔红包待领取，点击领88元",0);
   reminder("支付成功可领取8元红包",0);
   reminder("收到好友发来的红包20元",0);
   reminder("你有一笔12.34元的支出，另有一笔退款",0);
   reminder("您有一笔 1,230.40 元的支出。",123040);
   reminder("你有一笔1元的支出",100);
   reminder("你有一笔0.00元的支出，领5元券",0);
   reminder("你有一笔5元的支出，已退款",0);
   reminder("你有一笔5元的支出待确认",0);
   reminder("你有一笔3元的收入，点击领5元券",0);
   reminder("你有一笔12.345元的支出",0);
   reminder("你有一笔99元的支出，交易失败",0);
   if(Rule.notification("微信","交易提醒","你有一笔3元的支出",false).cents!=0)throw new AssertionError();
   check("微信支付\n支付凭证 你已向咖啡店付款12.80元",false,1280);
   check("支付宝 支付成功 ¥1,280.09",false,128009);
   check("微信支付\n你向早餐店付款9.50元",false,950);
   check("付款成功\n￥\n8.00\n完成",true,800);
   check("支付成功\n咖啡店\n￥１２．８０\n完成",true,1280);
   check("支付成功\n¥12.80\n优惠 ¥0.00\n完成",true,1280);
   check("支付成功\n优惠 ¥0.00\n¥12.80\n完成",true,1280);
   check("支付成功\n¥0.00\n完成",true,0);
   check("支付成功\n32.6 元\n完成",true,3260);
   check("支付成功\n32.6 元",true,0);
   for(int i=0;i<2;i++){
     for(int m=0;m<5;m++){
       Rule.Result r=Rule.simulate(i,m,"12.80");
       if(r.cents!=(m<2?1280:0)||r.reason.isEmpty())throw new AssertionError(r.reason);
       n++;
     }
   }
   check("支付成功 12元 退款12元",false,0);
   check("收款成功 6元",false,0);
   check("已支付 6元 优惠1元",false,0);
   check("支付成功 12.899元",false,0);
   check("待支付 ￥22",false,0);
   check("有人说支付成功\n¥12",true,0);
   check("支付成功 订单号12345678",false,0);
   if(Rule.channel("other")!=null||!"餐饮".equals(Rule.category("咖啡店"))||!"其他".equals(Smart.classify(null,12,false)))throw new AssertionError();
   if(!"".equals(Csv.cell(null))||!"普通".equals(Csv.cell("普通")))throw new AssertionError();
   if(!"\"a,b\"".equals(Csv.cell("a,b"))||!"\"say \"\"hi\"\"\"".equals(Csv.cell("say \"hi\"")))throw new AssertionError();
   if(!"\"line1\nline2\"".equals(Csv.cell("line1\nline2")))throw new AssertionError();
   if(!"'=SUM(A1)".equals(Csv.text("=SUM(A1)"))||!"'+1".equals(Csv.text("+1"))||!"'-优惠".equals(Csv.text("-优惠"))||!"'@cmd".equals(Csv.text("@cmd"))||!"' =1+1".equals(Csv.text(" =1+1"))||!"\"'\n=cmd\"".equals(Csv.text("\n=cmd")))throw new AssertionError();
   try{
     java.io.ByteArrayOutputStream buf=new java.io.ByteArrayOutputStream();
     java.io.Writer out=Csv.utf8(buf);
     Csv.writeHeader(out);
     java.text.SimpleDateFormat df=Csv.format("yyyy-MM-dd"),tf=Csv.format("HH:mm:ss"),ff=Csv.format("yyyy-MM-dd HH:mm:ss");
     df.setTimeZone(java.util.TimeZone.getTimeZone("GMT+8"));
     tf.setTimeZone(java.util.TimeZone.getTimeZone("GMT+8"));
     ff.setTimeZone(java.util.TimeZone.getTimeZone("GMT+8"));
     long ts=1798620000000L;
     out.write(Csv.row(1,-1280,"餐饮·晚餐","KFC, \"炸鸡\"","微信",ts,ts+1000,0,Csv.uuid(),Csv.uuid(),df,tf,ff));
     out.write("\r\n");
     out.write(Csv.row(2,100000,"工资","","手动",ts,0,0,Csv.uuid(),Csv.uuid(),df,tf,ff));
     out.write("\r\n");
     out.flush();
     String csv=new String(buf.toByteArray(),java.nio.charset.StandardCharsets.UTF_8);
     if(!csv.startsWith("\uFEFF"+Csv.HEADER+"\r\n"))throw new AssertionError("missing BOM/header");
     if(!csv.contains("1,2026-12-30,16:40:00,支出,12.80,-12.80,餐饮,餐饮·晚餐,微信,\"KFC, \"\"炸鸡\"\"\",2026-12-30 16:40:01,否,2,"))throw new AssertionError(csv);
     if(!csv.contains("2,2026-12-30,16:40:00,收入,1000.00,1000.00,工资,工资,手动,,,否,2,"))throw new AssertionError(csv);
     n+=4;
   }catch(java.io.IOException e){throw new AssertionError(e);}
   reminder("实付10元（免密支付）",1000);
   reminder("已支付10元(商户:地铁)",1000);
   for(String tail:new String[]{"支付3笔领红包","消费10积分兑好礼","累计消费500元","本月累计支出金额500元"})
     reminder("你有一笔12.80元的支出，"+tail,1280);
   for(String text:new String[]{"实付10元、另付5元","实付10元，还需支付￥5","已支付10元，再付 2.50 元",
       "支出10元，另需支付1,500元","付款成功10元，另支付5元","实付10元、5元","实付10元，您有一笔5元的支出",
       "支付成功 12.80元，优惠 0.01元","支付成功 12.80元；优惠 ￥1"}){
     Rule.Result r=Rule.notification("支付宝","交易提醒",text,false);
     if(!r.prompt||r.known()||r.cents!=0)throw new AssertionError(text);
     n++;
   }
   reminder("已支付10元、支付5元",0);
   for(String tail:new String[]{"(失败)","（取消）","(未完成)"}){
     Rule.Result r=Rule.notification("支付宝","付款成功","已支付10元"+tail,false);
     if(r.cents!=0||r.prompt)throw new AssertionError(tail);
     n++;
   }
   for(String title:new String[]{"支付宝支付助手","扣款提醒","自动扣款","消费提醒","免密支付"}){
     Rule.Result r=Rule.notification("支付宝",title,"实付0元（抵扣）",false);
     if(!r.known()||!r.prompt||r.cents!=0)throw new AssertionError(title);
     n++;
   }
   Memo.Index index=new Memo.Index(java.util.Arrays.asList(
     new Memo.Entry("Tea","餐饮",-1200,1),new Memo.Entry("ＴＥＡ","购物",0,2),
     new Memo.Entry("tea","工资",800,3),new Memo.Entry("骑行","交通",0,4)));
   Memo.Stat tea=index.suggest("tea",-1,1,5).get(0);
   if(tea.count!=2||tea.avgCents()!=1200||!"购物".equals(index.learnedCategory("Tea",-1))||
      !"工资".equals(index.learnedCategory("tea",1))||index.suggest("骑",-1,1,5).get(0).avgCents()!=0||
      !"交通".equals(index.learnedCategory("骑行",-1)))throw new AssertionError("Memo.Index");
   n++;
   // Memo normalization, local aggregation, ranking & learned category tests
   if(!"kfc".equals(Memo.normalize("  ＫＦＣ！ "))||!"7-11".equals(Memo.normalize("7-11"))||!"".equals(Memo.normalize("  ")))
     throw new AssertionError("Memo.normalize failed");
   long nowTs=1798620000000L;
   java.util.List<Memo.Entry> memoEntries=java.util.Arrays.asList(
     new Memo.Entry("楼下老王面馆","餐饮·午餐",-2200,nowTs-1000),
     new Memo.Entry("楼下老王面馆","餐饮·午餐",-2400,nowTs-86400000L),
     new Memo.Entry("KFC","餐饮·晚餐",-3500,nowTs-2*86400000L),
     new Memo.Entry("kfc","餐饮·午餐",-3100,nowTs-3*86400000L),
     new Memo.Entry("KFC","餐饮·晚餐",-3900,nowTs-4*86400000L),
     new Memo.Entry("月薪到账","工资",1500000,nowTs-5*86400000L)
   );
   java.util.List<Memo.Stat> expTop=Memo.suggest(memoEntries,"",-1,5,nowTs);
   if(expTop.size()!=2||!"KFC".equals(expTop.get(0).label)||expTop.get(0).count!=3||!"餐饮·晚餐".equals(expTop.get(0).topCategory))
     throw new AssertionError("Memo.suggest exp ranking failed");
   if(!"餐饮·午餐".equals(Memo.learnedCategory(memoEntries,"楼下老王面馆",-1)))
     throw new AssertionError("Memo.learnedCategory failed");
   if(!Memo.learnedCategory(memoEntries,"月薪到账",-1).isEmpty()||!"工资".equals(Memo.learnedCategory(memoEntries,"月薪到账",1)))
     throw new AssertionError("Memo sign isolation failed");
   java.util.List<Memo.Stat> qMatch=Memo.suggest(memoEntries,"楼下",-1,5,nowTs);
   if(qMatch.size()!=1||!"楼下老王面馆".equals(qMatch.get(0).label)||qMatch.get(0).avgCents()!=2300)
     throw new AssertionError("Memo prefix match failed");
   // Password-free (免密支付), auto-debit & 0-yuan payment rules
   String[][] autoPositive={
     {"支付宝","交易提醒","你有一笔1.50元的免密支出，商户名称：哈啰单车","150","false","交通"},
     {"支付宝","支付宝","免密支付成功，实付1.50元","150","false","其他"},
     {"支付宝","交易提醒","你在哈啰单车通过免密支付付款1.50元","150","false","交通"},
     {"支付宝","支付宝通知","自动扣款成功，扣款金额15.00元","1500","false","其他"},
     {"支付宝","支付宝","已为您自动扣款¥12.80","1280","false","其他"},
     {"支付宝","交易提醒","先享后付扣款成功，实付 28.50 元","2850","false","其他"},
     {"支付宝","支付宝","【免密支付】你已向瑞幸咖啡付款18.00元","1800","false","餐饮"},
     {"微信","微信支付","免密支付成功，实付¥2.00","200","false","其他"},
     {"支付宝","支付宝","行程已结束，本次自动扣款 2.50 元","250","false","其他"},
     // 0-yuan payments MUST trigger confirmation prompt (prompt=true) with category preserved
     {"支付宝","交易提醒","你有一笔0.00元的支出，点击领5元券","0","true","其他"},
     {"支付宝","支付宝","免密支付成功，实付0.00元","0","true","其他"},
     {"支付宝","交易提醒","你在哈啰单车通过免密支付付款0.00元","0","true","交通"},
     {"支付宝","支付宝通知","免密支付 0元，商户：青桔单车","0","true","交通"},
     {"支付宝","免密支付","本次免密扣款0.00元","0","true","其他"},
     {"支付宝","交易提醒","信用支付扣款 0.00 元，哈啰单车","0","true","交通"},
     {"支付宝","支付宝","哈啰单车行程已结束，本次免密扣款¥0.00","0","true","交通"},
     {"微信","微信支付","自动扣款成功 0.00元","0","true","其他"},
     {"支付宝","支付宝","免密支付成功，点击查看详情","0","true",""}
   };
   for(String[] t:autoPositive){
     Rule.Result r=Rule.notification(t[0],t[1],t[2],false);
     if(r.cents!=Long.parseLong(t[3])||r.prompt!=Boolean.parseBoolean(t[4])||(!t[5].isEmpty()&&!t[5].equals(r.category)))
       throw new AssertionError(t[2]+" -> cents="+r.cents+" prompt="+r.prompt+" cat="+r.category+" reason="+r.reason);
     n++;
   }
   String[][] autoIgnored={
     {"支付宝","支付宝","你已开通哈啰单车免密支付"},
     {"支付宝","支付宝通知","免密支付签约成功"},
     {"支付宝","支付宝","已关闭免密支付服务"},
     {"支付宝","支付宝","明日将为您自动扣款15元"},
     {"支付宝","支付宝","免密扣款失败，请检查余额"},
     {"支付宝","交易提醒","你有一笔0.00元的支出，已退款"},
     {"支付宝","支付宝","开通免密支付立减5元"},
     {"支付宝","支付宝","免密支付已取消"},
     {"支付宝","交易提醒","你在淘宝使用免密支付付款12元，交易已关闭"},
     {"支付宝","订单物流","已骑行 5 分钟"},
     {"支付宝","支付宝","订单已完成，感谢使用"},
     {"支付宝","支付宝","免密支付成功可领3元红包"}
   };
   for(String[] t:autoIgnored){
     Rule.Result r=Rule.notification(t[0],t[1],t[2],false);
     if(r.cents!=0||r.prompt)throw new AssertionError("should ignore: "+t[2]+" -> "+r.reason);
     n++;
   }
   n+=5;
   System.out.println(n+" cases passed");
 }
}
