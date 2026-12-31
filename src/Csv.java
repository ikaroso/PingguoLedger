package cn.pingguo.ledger;
import java.io.*;
import java.math.BigDecimal;
import java.text.SimpleDateFormat;
import java.util.*;
import java.nio.charset.*;
import java.time.*;
import java.time.format.*;
import java.util.regex.Pattern;

final class Csv {
 static final int MAX_BYTES=20*1024*1024;
 static final String LEGACY="编号,日期,时间,收支类型,金额(元),净变动(元),一级分类,完整分类,支付渠道,备注,记录时间";
 static final String HEADER=LEGACY+",置顶,格式版本,账本标识,账单UUID,交易时间戳毫秒,记录时间戳毫秒,原始时区,金额分,文本转义标记,置顶时间戳";
 static String uuid(){return UUID.randomUUID().toString();}
 static String cell(String value){
   if(value==null||value.isEmpty())return "";
   boolean quote=false;
   for(int i=0;i<value.length();i++){
     char c=value.charAt(i);
     if(c==','||c=='"'||c=='\n'||c=='\r'){quote=true;break;}
   }
   return quote?"\""+value.replace("\"","\"\"")+"\"":value;
 }
 static boolean protect(String value){
   if(value==null||value.isEmpty())return false;
   char first=value.charAt(0);
   String trimmed=value.trim();
   char lead=trimmed.isEmpty()?first:trimmed.charAt(0);
   return first=='\t'||first=='\r'||first=='\n'||lead=='='||lead=='+'||lead=='-'||lead=='@';
 }
 static String text(String value){
   return cell(protect(value)?"'"+value:value);
 }
 static String money(long cents){return BigDecimal.valueOf(cents,2).toPlainString();}
 static String row(long id,long cents,String category,String note,String source,long stamp,long created,long pin,String book,String uid,
                   SimpleDateFormat dateFmt,SimpleDateFormat timeFmt,SimpleDateFormat fullFmt){
   String cat=category==null?"":category;
   int dot=cat.indexOf('·');
   String mainCat=dot>=0?cat.substring(0,dot):cat;
   boolean income=cents>0;
   Date when=new Date(stamp);
   // Use the one exported UTC offset for both readable timestamps, even across DST.
   int offsetMs=dateFmt.getTimeZone().getOffset(stamp);
   if(fullFmt.getTimeZone().getOffset(created)!=offsetMs)fullFmt.setTimeZone(new SimpleTimeZone(offsetMs,"CSV"));
   String createdText=created>0?fullFmt.format(new Date(created)):"";
   int mask=(protect(mainCat)?1:0)|(protect(cat)?2:0)|(protect(source)?4:0)|(protect(note)?8:0);
   String offset=ZoneOffset.ofTotalSeconds(offsetMs/1000).getId();
   return id+","+dateFmt.format(when)+","+timeFmt.format(when)+","+(income?"收入":"支出")+","+
     money(Math.abs(cents))+","+money(cents)+","+text(mainCat)+","+text(cat)+","+
     text(source)+","+text(note)+","+createdText+","+(pin>0?"是":"否")+",2,"+book+","+uid+","+stamp+","+created+","+
     (offset.equals("Z")?"+00:00":offset)+","+cents+","+mask+","+pin;
 }
 static void writeHeader(Writer out) throws IOException {
   out.write('\uFEFF');
   out.write(HEADER);
   out.write("\r\n");
 }
 static SimpleDateFormat format(String pattern){
   return new SimpleDateFormat(pattern,Locale.CHINA);
 }
 static Writer utf8(OutputStream out){
   return new BufferedWriter(new OutputStreamWriter(out,StandardCharsets.UTF_8));
 }

 // Keep a bounded private copy so retries see the same bytes even with a non-seekable SAF stream.
 static void copy(InputStream in,File file)throws IOException{
   try(OutputStream out=new FileOutputStream(file)){
     byte[] buf=new byte[16384];int total=0,n;
     while((n=in.read(buf))!=-1){
       if((total+=n)>MAX_BYTES)throw new IOException("文件超过 20 MB");
       out.write(buf,0,n);
     }
   }
 }
 static Reader reader(File file,String charset)throws IOException{
   return new BufferedReader(new InputStreamReader(new FileInputStream(file),Charset.forName(charset).newDecoder()));
 }
 static String encoding(File file)throws IOException{
   try(Reader in=reader(file,"UTF-8")){
     char[] buf=new char[8192];
     while(in.read(buf)!=-1){}
     return "UTF-8";
   }catch(CharacterCodingException e){return "GB18030";}
 }
 static List<String> next(PushbackReader in)throws IOException{
   List<String> cells=new ArrayList<>(21);
   StringBuilder field=new StringBuilder();
   boolean quoted=false,closed=false;
   for(;;){
     int ch=in.read();
     if(quoted){
       if(ch<0)throw new IOException("引号未闭合");
       if(ch=='"'){quoted=false;closed=true;}
       else field.append((char)ch);
     }else if(ch<0||ch==','||ch=='\r'||ch=='\n'){
       if(ch<0&&!closed&&cells.isEmpty()&&field.length()==0)return null;
       cells.add(field.toString());
       if(cells.size()>21)throw new IOException("列数过多");
       if(ch!=','){
         if(ch=='\r'){int c=in.read();if(c>=0&&c!='\n')in.unread(c);}
         return cells;
       }
       field.setLength(0);closed=false;
     }else if(ch=='"'){
       if(closed)field.append('"');
       else if(field.length()!=0)throw new IOException("字段中存在未转义引号");
       quoted=true;closed=false;
     }else if(closed)throw new IOException("闭引号后存在多余字符");
     else field.append((char)ch);
     if(field.length()>4096)throw new IOException("字段过长");
   }
 }
 static final class Bill {
   long stamp,created,pinned,cents;
   String category,source,note,uid;
   boolean same(Bill b){
     return stamp==b.stamp&&created==b.created&&pinned==b.pinned&&cents==b.cents&&
       category.equals(b.category)&&source.equals(b.source)&&note.equals(b.note);
   }
   List<Object> key(){return Arrays.asList(stamp/1000,cents,category,source,note);}
 }
 interface Existing {
   Bill find(String uid);
   int count(Bill b);
 }
 static final class Conflict extends IllegalArgumentException {
   Conflict(String message){super(message);}
 }
 static void require(boolean ok,String message){if(!ok)throw new IllegalArgumentException(message);}
 static final Pattern CURRENCY=Pattern.compile("[¥￥,\\s]");
 static final Pattern MONEY=Pattern.compile("([+-]?)[¥￥]?\\s*(\\d{1,7}|\\d{1,3}(?:,\\d{3}){1,2})(?:\\.\\d{1,2})?");
 static long cents(String raw){
   String s=raw.trim();
   require(MONEY.matcher(s).matches(),"金额为空或格式错误");
   long n=new BigDecimal(CURRENCY.matcher(s).replaceAll("")).movePointRight(2).longValueExact();
   require(Math.abs(n)<=999999999,"金额超出范围");
   return n;
 }
 static long time(long n){require(n>=0&&n<=253402300799999L,"时间戳越界");return n;}
 static final DateTimeFormatter ISO=DateTimeFormatter.ofPattern("uuuu-MM-dd H:mm[:ss]").withResolverStyle(ResolverStyle.STRICT);
 static final DateTimeFormatter EXCEL=DateTimeFormatter.ofPattern("uuuu/M/d H:mm[:ss]").withResolverStyle(ResolverStyle.STRICT);
 static LocalDateTime date(String s){
   try{return LocalDateTime.parse(s,s.contains("/")?EXCEL:ISO);}
   catch(DateTimeException e){throw new IllegalArgumentException("日期或时间无效");}
 }
 static long local(LocalDateTime t){
   ZonedDateTime z=t.atZone(ZoneId.systemDefault());
   require(z.toLocalDateTime().equals(t),"本地时间无效");
   return time(z.toInstant().toEpochMilli());
 }
 static String identifier(String s){
   require(s.length()==36&&UUID.fromString(s).toString().equalsIgnoreCase(s),"UUID 无效");
   return s.toLowerCase(Locale.ROOT);
 }
 static Bill parse(List<String> f,int width){
   require(f.size()==width,"列数与表头不符");
   for(String s:f)require(s.indexOf(0)<0,"字段包含空字符");
   Bill b=new Bill();
   boolean v2=width==21;
   long amount=cents(f.get(4));
   b.cents=cents(f.get(5));
   String type=f.get(3).trim();
   require(type.equals("支出")||type.equals("收入"),"收支类型无效");
   if(amount!=Math.abs(b.cents)||!type.equals(b.cents>0?"收入":"支出")){
     if(v2)throw new Conflict("收支类型、金额与净变动不一致");
     throw new IllegalArgumentException("收支类型或金额符号错误");
   }
   LocalDateTime when=date(f.get(1).trim()+" "+f.get(2).trim());
   LocalDateTime recorded=f.get(10).trim().isEmpty()?null:date(f.get(10).trim());
   String p=width>11?f.get(11).trim():"";
   boolean pin=p.equals("是")||p.equals("1")||p.equalsIgnoreCase("true");
   require(pin||p.isEmpty()||p.equals("否")||p.equals("0")||p.equalsIgnoreCase("false"),"置顶标记无效");
   if(v2){
     require(f.get(12).equals("2"),"格式版本错误");
     identifier(f.get(13));b.uid=identifier(f.get(14));
     b.stamp=time(Long.parseLong(f.get(15)));b.created=time(Long.parseLong(f.get(16)));
     ZoneOffset zone=ZoneOffset.of(f.get(17));
     if(when.toEpochSecond(zone)!=b.stamp/1000)throw new Conflict("交易日期或时间与时间戳不一致");
     if(recorded==null?b.created!=0:recorded.toEpochSecond(zone)!=b.created/1000)
       throw new Conflict("记录时间与时间戳不一致");
     if(Long.parseLong(f.get(18))!=b.cents)throw new Conflict("金额分与可读金额不一致");
     int mask=Integer.parseInt(f.get(19));
     require(mask>=0&&mask<16,"文本转义标记无效");
     for(int i=0;i<4;i++){
       String value=f.get(6+i);
       if((mask&(1<<i))!=0){
         if(!value.startsWith("'")||!protect(value.substring(1)))throw new Conflict("防公式前缀不一致");
         f.set(6+i,value.substring(1));
       }else if(protect(value))throw new Conflict("缺少防公式前缀");
     }
     b.pinned=time(Long.parseLong(f.get(20)));
     if(pin!=(b.pinned>0))throw new Conflict("置顶状态与时间戳不一致");
   }else{
     b.stamp=local(when);b.created=recorded==null?b.stamp:local(recorded);
     b.pinned=pin?Math.max(1,b.created):0;
   }
   String main=f.get(6);
   b.category=f.get(7);b.source=f.get(8);b.note=f.get(9);
   if(!v2){
     main=main.trim();b.category=b.category.trim();b.source=b.source.trim();
   }
   if(b.source.trim().isEmpty())b.source="导入";
   require(!b.category.trim().isEmpty()&&b.category.length()<=12,"完整分类为空或超过 12 字");
   if(!main.isEmpty()&&!b.category.equals(main)&&!b.category.startsWith(main+"·"))
     throw new Conflict("一级分类与完整分类不一致");
   require(b.source.length()<=16,"渠道超过 16 字");
   require(b.note.length()<=80,"备注超过 80 字");
   return b;
 }
 static final class Batch {
   final String id=uuid();
   final List<Bill> add=new ArrayList<>();
   final List<String> issues=new ArrayList<>();
   String encoding;
   int version,total,duplicates,conflicts,errors,zero,pins,future;
   long out,in,start=Long.MAX_VALUE,end,revision;
   void issue(int line,String why,boolean conflict){
     if(conflict)conflicts++;else errors++;
     if(issues.size()<10)issues.add("第 "+line+" 行 · "+(conflict?"冲突":"错误")+" · "+why);
   }
   void append(Bill b,long now){
     add.add(b);
     if(b.cents>0)in+=b.cents;else out-=b.cents;
     if(b.cents==0)zero++;
     if(b.pinned>0)pins++;
     if(b.stamp>now)future++;
     start=Math.min(start,b.stamp);end=Math.max(end,b.stamp);
   }
 }
 static Batch read(File file,Existing db)throws IOException{
   if(file.length()>MAX_BYTES)throw new IOException("文件超过 20 MB");
   Batch batch=new Batch();
   batch.encoding=encoding(file);
   long now=System.currentTimeMillis();
   Map<String,Bill> seen=new HashMap<>();
   Map<List<Object>,Integer> remaining=new HashMap<>();
   try(PushbackReader in=new PushbackReader(reader(file,batch.encoding))){
     int first=in.read();if(first>=0&&first!='\ufeff')in.unread(first);
     List<String> header=next(in);
     if(header==null)throw new IOException("空文件");
     int width=header.size();
     String expected=width==21?HEADER:width==12?LEGACY+",置顶":LEGACY;
     if((width!=11&&width!=12&&width!=21)||!String.join(",",header).equals(expected))throw new IOException("无法识别 CSV 表头");
     batch.version=width==21?2:1;
     for(;;){
       List<String> fields;
       try{fields=next(in);}
       catch(CharacterCodingException e){throw new IOException("文件编码无效");}
       catch(IOException e){batch.total++;batch.issue(batch.total+1,e.getMessage(),false);break;}
       if(fields==null)break;
       if(++batch.total>100000)throw new IOException("超过 100000 条记录");
       try{
         Bill b=parse(fields,width);
         if(b.uid!=null){
           Bill old=seen.get(b.uid);
           if(old==null){
             old=db.find(b.uid);
             seen.put(b.uid,old==null?b:old);
           }
           if(old!=null){
             if(!old.same(b))throw new Conflict("相同 UUID 的账单内容不同");
             batch.duplicates++;continue;
           }
         }else{
           List<Object> key=b.key();
           Integer count=remaining.get(key);
           if(count==null){count=db.count(b);remaining.put(key,count);}
           if(count>0){remaining.put(key,count-1);batch.duplicates++;continue;}
           b.uid=uuid();
         }
         batch.append(b,now);
       }catch(Conflict e){batch.issue(batch.total+1,e.getMessage(),true);}
       catch(NumberFormatException|DateTimeException e){batch.issue(batch.total+1,"机器列数字或时区无效",false);}
       catch(IllegalArgumentException e){batch.issue(batch.total+1,e.getMessage(),false);}
     }
   }
   return batch;
 }
}
