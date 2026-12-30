package cn.pingguo.ledger;
import java.io.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;

final class Csv {
 static final String HEADER="编号,日期,时间,收支类型,金额(元),净变动(元),一级分类,完整分类,支付渠道,备注,记录时间";
 static String cell(String value){
   if(value==null||value.isEmpty())return "";
   boolean quote=false;
   for(int i=0;i<value.length();i++){
     char c=value.charAt(i);
     if(c==','||c=='"'||c=='\n'||c=='\r'){quote=true;break;}
   }
   return quote?"\""+value.replace("\"","\"\"")+"\"":value;
 }
 static String text(String value){
   if(value==null||value.isEmpty())return "";
   char first=value.charAt(0);
   String trimmed=value.trim();
   char lead=trimmed.isEmpty()?first:trimmed.charAt(0);
   if(first=='\t'||first=='\r'||first=='\n'||lead=='='||lead=='+'||lead=='-'||lead=='@')value="'"+value;
   return cell(value);
 }
 static String money(long cents){return BigDecimal.valueOf(cents,2).toPlainString();}
 static String row(long id,long cents,String category,String note,String source,long stamp,long created,
                   SimpleDateFormat dateFmt,SimpleDateFormat timeFmt,SimpleDateFormat fullFmt){
   String cat=category==null?"":category;
   int dot=cat.indexOf('·');
   String mainCat=dot>=0?cat.substring(0,dot):cat;
   boolean income=cents>0;
   Date when=new Date(stamp);
   String createdText=created>0?fullFmt.format(new Date(created)):"";
   return id+","+dateFmt.format(when)+","+timeFmt.format(when)+","+(income?"收入":"支出")+","+
     money(Math.abs(cents))+","+money(cents)+","+text(mainCat)+","+text(cat)+","+
     text(source)+","+text(note)+","+createdText;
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
}
