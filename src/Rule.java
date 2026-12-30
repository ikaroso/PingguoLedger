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
 static final class Result {
   final long cents;
   final String reason,category;
   Result(String reason){this(0,reason,"");}
   Result(long cents,String reason,String category){
     this.cents=cents;this.reason=reason;this.category=category;
   }
 }
 static final Pattern expense=Pattern.compile("^(?:你|您)有一笔\\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,7})(\\.[0-9]{1,2})?\\s*元的支出(?=[，,。！!；;\\s]|$)");
 static Result notification(String src,String title,String body,boolean message){
   if("支付宝".equals(src)&&"交易提醒".equals(title.trim())&&body.length()<=5000){
     Matcher m=expense.matcher(body.trim());
     if(m.find()){
       if(reject.matcher(body).find()||body.contains("已取消")||body.contains("待确认")||body.contains("尚未完成"))
         return new Result("交易可能未完成或已撤销");
       String amount=m.group(1).replace(",","")+(m.group(2)==null?"":m.group(2));
       if(amount.matches(num)&&new BigDecimal(amount).signum()>0)
         return new Result(new BigDecimal(amount).movePointRight(2).longValueExact(),"识别成功",
           body.contains("淘宝")||body.contains("天猫")||body.contains("确认收货")?"购物":"其他");
       return new Result("支出金额无效");
     }
   }
   if(message&&!title.matches("微信支付|微信支付凭证|支付宝支付助手"))return new Result("聊天消息，已忽略");
   if(src.equals("微信") && !title.matches("微信支付|微信支付凭证|微信|微信支付\\s*[-·]\\s*支付成功"))
     return new Result("未匹配微信支付标题");
   return inspect(title+"\n"+body,false);
 }
 static long parse(String s,boolean page){return inspect(s,page).cents;}
 static Result inspect(String s,boolean page){
   if(s.length()>5000)return new Result("内容过长，已跳过");
   s=s.replaceAll("(?<=\\d),(?=\\d{3}(?:\\D|$))","").trim();
   if(reject.matcher(s).find())return new Result("包含退款、转账等排除词");
   if(!paid.matcher(s).find()&&!s.matches("(?s)^微信支付\\s+你?向.{1,35}付款.*"))return new Result("缺少付款成功提示");
   if(page && !Pattern.compile("(?m)^(支付成功|付款成功|扣款成功)[！! ]*$").matcher(s).find())return new Result("缺少独立的成功标题");
   if(page && !s.matches("(?s).*(完成|返回商家|查看账单|返回商户|付款方式).*"))return new Result("未找到完成或返回入口");
   Matcher m=money.matcher(s);
   long found=0;
   while(m.find()){
     long amount=new BigDecimal(m.group(1)!=null?m.group(1):m.group(2)).movePointRight(2).longValueExact();
     if(found!=0 && amount!=found)return new Result("存在多个金额，请手动核对");
     found=amount;
   }
   return found==0?new Result("未找到有效人民币金额"):new Result(found,"识别成功",category(s));
 }
 static Result simulate(int channel,int mode,String amount){
   if(!amount.matches("[0-9]{1,7}(\\.[0-9]{1,2})?"))return new Result("金额格式有误");
   String src=channel==0?"微信":"支付宝";
   if(channel==1&&mode==0)return notification(src,"交易提醒","你有一笔"+amount+"元的支出，点击领3元话费券。确认收货后查看订单。",false);
   if(mode==1)return inspect((channel==0?"支付成功":"付款成功")+"\n地铁\n￥"+amount+"\n完成",true);
   String body=mode==2?"退款成功 "+amount+"元":mode==3?"支付成功 金额已隐藏":
      mode==4?"支付成功 "+amount+"元 优惠 "+(new BigDecimal(amount).compareTo(new BigDecimal("0.01"))==0?"0.02":"0.01")+"元":
      channel==0?"你已向咖啡店付款"+amount+"元":"超市 支付成功 ￥"+amount;
   return notification(src,channel==0?"微信支付":"支付宝",body,false);
 }
 static String category(String s){
   String[] words={"餐|饭|咖啡|奶茶|面馆|外卖|小吃|烧烤","地铁|公交|滴滴|打车|停车|加油|火车","超市|商城|便利店|淘宝|京东","房租|水费|电费|物业","电影|游戏|娱乐","药房|医院|门诊","书店|课程|学费"};
   String[] names={"餐饮","交通","购物","居家","娱乐","医疗","学习"};
   for(int i=0;i<words.length;i++)if(Pattern.compile(words[i]).matcher(s).find())return names[i];
   return "其他";
 }
}
