package cn.muyu.ledger;
import java.util.regex.*;
import java.math.BigDecimal;

class Rule {
 static String channel(String pkg){
   if("com.tencent.mm".equals(pkg)) return "微信";
   if("com.eg.android.AlipayGphone".equals(pkg)) return "支付宝";
   return null;
 }
 static final Pattern reject=Pattern.compile("收款成功|已收款|收到|入账|退款|退回|失败|撤销|待支付|验证码|红包|转账|请求付款|测试消息");
 static final Pattern paid=Pattern.compile("支付成功|付款成功|已成功支付|成功付款|已付款|已支付|扣款成功|成功扣款|你已向.{1,35}付款|支出提醒|消费成功|支付凭证");
 static final String num="([0-9]{1,7}(?:\\.[0-9]{1,2})?)";
 static final Pattern money=Pattern.compile("[¥￥]\\s*"+num+"(?![0-9.])|(?<![0-9.\\-])"+num+"\\s*元");
 static long parse(String s,boolean page){
   s=s.replaceAll("(?<=\\d),(?=\\d{3}(?:\\D|$))","").trim();
   if(reject.matcher(s).find()||(!paid.matcher(s).find()&&!s.matches("(?s)^微信支付\\s+你?向.{1,35}付款.*")))return 0;
   if(page && !Pattern.compile("(?m)^(支付成功|付款成功|扣款成功)[！! ]*$").matcher(s).find())return 0;
   Matcher m=money.matcher(s);
   long found=0;
   while(m.find()){
     long amount=new BigDecimal(m.group(1)!=null?m.group(1):m.group(2)).movePointRight(2).longValueExact();
     if(found!=0 && amount!=found)return 0;
     found=amount;
   }
   return found;
 }
 static String category(String s){
   String[] words={"餐|饭|咖啡|奶茶|面馆|外卖|小吃|烧烤","地铁|公交|滴滴|打车|停车|加油|火车","超市|商城|便利店|淘宝|京东","房租|水费|电费|物业","电影|游戏|娱乐","药房|医院|门诊","书店|课程|学费"};
   String[] names={"餐饮","交通","购物","居家","娱乐","医疗","学习"};
   for(int i=0;i<words.length;i++)if(Pattern.compile(words[i]).matcher(s).find())return names[i];
   return "其他";
 }
}
