package cn.pingguo.ledger;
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
   final boolean prompt;
   final String reason,category;
   Result(String reason){this(0,reason,"");}
   Result(long cents,String reason,String category){
     this(cents,reason,category,false);
   }
   Result(long cents,String reason,String category,boolean prompt){
     this.prompt=prompt;this.cents=cents;this.reason=reason;this.category=category;
   }
 }
 // Only a completed debit with its own amount may outrank unrelated text.
 private static final String debitNumber="([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,7})(\\.[0-9]{1,2})?";
 private static final String boundary="(?=[,。!;\\s]|$)";
 private static final Pattern expense=Pattern.compile("^(?:你|您)有一笔\\s*"+debitNumber+"\\s*元的支出"+boundary);
 private static final Pattern labeled=Pattern.compile("^(?:(?:支付|付款|扣款)成功[,!。\\s]*)?(?:你|您)?(?:已支出|实际支出|支出金额|实付金额|实付|支出)\\s*:?\\s*¥?\\s*"+debitNumber+"\\s*元"+boundary);
 private static final Pattern direct=Pattern.compile("^(?:你|您)?(?:已支付|已付款|支付成功|付款成功|扣款成功|已成功支付)\\s*:?\\s*¥?\\s*"+debitNumber+"\\s*元(?=[,。!;]|$)");
 private static final Pattern status=Pattern.compile("退款|退回|冲正|撤销|待支付|待确认|尚未完成|未支付|未付款|已取消|交易关闭|已关闭|(?:支付|付款|扣款|交易|支出)(?:已)?失败|(?:^|[,;。!\\s])(?:失败|取消|未完成)");
 private static final Pattern excludedType=Pattern.compile("转账给|向.{1,24}转账|(?:交易类型|业务类型|用途)\\s*:?\\s*(?:转账|红包)|发(?:送|出)?(?:了)?红包给|(?:^|[,;。!\\s])(?:微信|支付宝)?(?:转账|发红包)(?:$|[,;。!\\s])|验证码|测试消息");
 private static Result debit(String body){
   Matcher field=expense.matcher(body);
   if(!field.find()){
     field=labeled.matcher(body);
     if(!field.find()){
       field=direct.matcher(body);
       if(!field.find())return null;
     }
   }
   String tail=body.substring(field.end());
   if(status.matcher(tail).find()||excludedType.matcher(tail).find())
     return new Result("退款、未完成交易或非消费类型，已忽略");
   if(tail.matches("(?s).*(?:你|您)有一笔.{1,24}元的支出.*"))return uncertain("同一通知有多笔支出");
   String amount=field.group(1).replace(",","")+(field.group(2)==null?"":field.group(2));
   if(!amount.matches(num)||new BigDecimal(amount).signum()<=0)return new Result("支出金额无效");
   String category=body.contains("淘宝")||body.contains("天猫")||body.contains("确认收货")?"购物":"其他";
   Matcher merchant=Pattern.compile("(?:商户名称|商户|收款方|交易对方)\\s*:\\s*([^,;。!\\n]{1,60})").matcher(tail);
   if(merchant.find())category=category(merchant.group(1));
   return new Result(new BigDecimal(amount).movePointRight(2).longValueExact(),"已提取明确支出金额",category);
 }
 static final Pattern hidden=Pattern.compile("金额.{0,3}(?:隐藏|不可见|保密)|[¥￥]\\s*[*＊]+|[*＊]+元");
 static final Pattern invalid=Pattern.compile("取消|关闭|未支付|未付款|未完成|待确认|付款码|收款|到账|还款成功|待付款|安全提醒|优惠活动|领取福利");
 static final Pattern promotion=Pattern.compile("支付成功后|付款成功后|成功即可|成功可领|支付成功可|支付成功有|支付成功得|有机会|领福利|限时|促销|支付攻略|支付有礼|消费满|满减|抽奖|周报|月报|汇总|笔支出合计|累计|教程|示例|模拟|如何|如果|若您|是否|尚未|失败|成功率|成功通知设置|提醒设置");
 static final Pattern completed=Pattern.compile("^(?:微信支付[：: ]*)?(?:你|您)?(?:已成功支付|支付成功|付款成功|已付款|已支付|扣款成功|成功扣款|消费成功|成功付款)(?=$|[\\s，。！!,:：¥￥0-9])");
 static final Pattern directed=Pattern.compile("^(?:你|您)(?:已)?向[^\\n]{1,35}付款(?=$|[\\s，。！!,:：¥￥0-9])");
 static final Pattern voucher=Pattern.compile("^(?:微信)?(?:支付|付款)凭证(?:$|[：:，\\s].*)",Pattern.DOTALL);
 static Result uncertain(String reason){return new Result(0,reason,"",true);}
 static Result notification(String src,String title,String body,boolean message){
   title=title.trim();body=java.text.Normalizer.normalize(body,java.text.Normalizer.Form.NFKC).trim();
   if("微信".equals(src)&&"微信".equals(title)&&body.matches("微信支付\\s*发来\\s*[1-9][0-9]*\\s*条消息"))
     return uncertain("微信支付发来消息，支出金额待填写");
   if("微信".equals(src)&&"微信".equals(title)&&body.matches("^微信支付[:：]\\s*(?:微信)?(?:支付|付款)凭证\\s*$")){
     return uncertain("微信支付凭证无金额");
   }
   boolean wx="微信".equals(src);
   if(!(wx?title.matches("微信支付|微信支付凭证|微信支付\\s*[-·]\\s*支付成功"):
        "支付宝".equals(src)&&title.matches("交易提醒|支付宝|支付宝支付助手|支付成功|付款成功|支出提醒|支付宝通知")))
     return new Result("非支付来源标题，已忽略");
   if(message&&!title.matches("微信支付|微信支付凭证|支付宝支付助手|交易提醒"))return new Result("聊天消息，已忽略");
   if(body.length()>5000)return new Result("内容过长，已跳过");
   Result debit=debit(body);
   if(debit!=null)return debit;
   if(reject.matcher(body).find()||invalid.matcher(body).find())
     return new Result("未确认支出，已忽略");
   if(promotion.matcher(body).find())return new Result("活动或汇总消息，已忽略");
   boolean maskedExpense=!wx&&title.equals("交易提醒")&&body.matches("(?s)^(?:你|您)有一笔[\\s*＊¥￥]+元的支出.*");
   boolean evidence=maskedExpense||completed.matcher(body).find()||directed.matcher(body).find()||
       (wx&&voucher.matcher(body).matches())||title.matches("支付成功|付款成功|微信支付凭证|微信支付\\s*[-·]\\s*支付成功");
   if(!evidence)return new Result("缺少明确的付款凭证，已忽略");
   if(hidden.matcher(body).find())return uncertain("金额已隐藏");
   if(body.matches("(?s).*(优惠券|话费券|代金券|立减|返现|余额|积分|领\\s*\\d+元|元券).*")){
     if(completed.matcher(body).find()&&body.matches("(?s).*(?:成功|已付款|已支付)[\\s:：,，]*(?:实付|支付金额)?[\\s:：]*[¥￥]?\\d+(?:\\.\\d{1,2})?元.*"))
       return uncertain("有优惠或余额，请确认实际支出");
     return new Result("含优惠或余额，无法确认支出");
   }
   Result parsed=inspect(title+"\n"+body,false);
   if(parsed.cents>0)return parsed;
   return uncertain(parsed.reason);
 }
 static long parse(String s,boolean page){return inspect(s,page).cents;}
 static Result inspect(String s,boolean page){
   if(s==null||s.length()>5000)return new Result("内容过长，已跳过");
   s=java.text.Normalizer.normalize(s,java.text.Normalizer.Form.NFKC);
   s=s.replaceAll("(?<=\\d),(?=\\d{3}(?:\\D|$))","").trim();
   if(reject.matcher(s).find())return new Result("包含退款、转账等排除词");
   if(!paid.matcher(s).find()&&!s.matches("(?s)^微信支付\\s+你?向.{1,35}付款.*"))return new Result("缺少付款成功提示");
   if(page && !Pattern.compile("(?m)^(支付成功|付款成功|扣款成功)[！! ]*$").matcher(s).find())return new Result("缺少独立的成功标题");
   if(page && !s.matches("(?s).*(完成|返回商家|查看账单|返回商户|付款方式).*"))return new Result("未找到完成或返回入口");
   Matcher m=money.matcher(s);
   long found=0;
   while(m.find()){
     long amount=new BigDecimal(m.group(1)!=null?m.group(1):m.group(2)).movePointRight(2).longValueExact();
     if(amount==0)continue;
     if(found!=0 && amount!=found)return new Result("存在多个金额，请手动核对");
     found=amount;
   }
   return found==0?new Result("未找到有效人民币金额"):new Result(found,"识别成功",category(s));
 }
 static Result simulate(int channel,int mode,String amount){
   if(amount==null||!amount.matches("[0-9]{1,7}(\\.[0-9]{1,2})?"))return new Result("金额格式有误");
   String src=channel==0?"微信":"支付宝";
   if(channel==1&&mode==0)return notification(src,"交易提醒","你有一笔"+amount+"元的支出，点击领3元话费券。确认收货后查看订单。",false);
   if(channel==0&&mode==3)return notification(src,"微信","微信支付发来1条消息",true);
   if(mode==1)return inspect((channel==0?"支付成功":"付款成功")+"\n地铁\n￥"+amount+"\n完成",true);
   String body=mode==2?"退款成功 "+amount+"元":mode==3?"支付成功 金额已隐藏":
      mode==4?"支付成功 "+amount+"元 优惠 "+(new BigDecimal(amount).compareTo(new BigDecimal("0.01"))==0?"0.02":"0.01")+"元":
      channel==0?"你已向咖啡店付款"+amount+"元":"超市 支付成功 ￥"+amount;
   return notification(src,channel==0?"微信支付":"支付宝",body,false);
 }
 static String category(String s){
   String guess=Smart.classify(s,-1,false).split("·")[0];
   if(!guess.equals("其他"))return guess;
   String[] words={"餐|饭|咖啡|奶茶|面馆|外卖|小吃|烧烤","地铁|公交|滴滴|打车|停车|加油|火车","超市|商城|便利店|淘宝|京东","房租|水费|电费|物业","电影|游戏|娱乐","药房|医院|门诊","书店|课程|学费"};
   String[] names={"餐饮","交通","购物","居家","娱乐","医疗","学习"};
   for(int i=0;i<words.length;i++)if(Pattern.compile(words[i]).matcher(s).find())return names[i];
   return "其他";
 }
}
