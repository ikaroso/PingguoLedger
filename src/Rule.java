package cn.pingguo.ledger;
import java.util.regex.*;
import java.math.BigDecimal;

class Rule {
 static final int DIAG_MAX=400;
 private static String cleanDiagnostic(String raw){
   if(raw==null)return "";
   StringBuilder out=new StringBuilder();
   int end=0;
   for(int i=0;i<raw.length();i++){
     char c=raw.charAt(i);
     if(c=='\r'||c=='\n'){
       if(end>0){out.setLength(end);out.append('\n');}
       continue;
     }
     if(c=='\t')c=' ';
     if(c<32||c==127)continue;
     boolean space=Character.isWhitespace(c)||Character.isSpaceChar(c);
     if(space&&(out.length()==0||out.charAt(out.length()-1)=='\n'))continue;
     out.append(c);
     if(!space)end=out.length();
   }
   return out.substring(0,end);
 }
 static String clipDiagnostic(String raw){
   String text=cleanDiagnostic(raw);
   if(text.length()<=DIAG_MAX)return text;
   String suffix="…（共 "+text.length()+" 字）";
   int end=DIAG_MAX-suffix.length();
   if(Character.isHighSurrogate(text.charAt(end-1)))end--;
   while(end>0&&(Character.isWhitespace(text.charAt(end-1))||Character.isSpaceChar(text.charAt(end-1))))end--;
   return text.substring(0,end)+suffix;
 }
 static String formatNotification(String title,String body,boolean message){
   title=cleanDiagnostic(title).replace('\n',' ');
   body=cleanDiagnostic(body);
   if(title.isEmpty()&&body.isEmpty())return "";
   String header=title.isEmpty()?"":"标题："+title+(message?" [消息]":"")+"\n";
   return clipDiagnostic(header+"正文："+(body.isEmpty()?"（空）":body));
 }
 static String channel(String pkg){
   if("com.tencent.mm".equals(pkg)) return "微信";
   if("com.eg.android.AlipayGphone".equals(pkg)) return "支付宝";
   return null;
 }
 static final Pattern reject=Pattern.compile("收款成功|已收款|收到|入账|退款|退回|失败|撤销|待支付|验证码|红包|转账|请求付款|测试消息");
 static final Pattern paid=Pattern.compile("支付成功|付款成功|已成功支付|成功付款|已付款|已支付|扣款成功|成功扣款|你已向.{1,35}付款|支出提醒|消费成功|支付凭证|免密支付|免密扣款|自动扣款|先享后付扣款|信用支付扣款|乘车扣款|已为您代扣");
 static final String num="([0-9]{1,7}(?:\\.[0-9]{1,2})?)";
 static final Pattern money=Pattern.compile("[¥￥]\\s*"+num+"(?![0-9.]|,\\d)|(?<![0-9.\\-])(?<!\\d,)"+num+"\\s*元");
 static final class Result {
   final long cents;
   final boolean prompt;
   final String reason,category;
   boolean known(){return cents>0||(cents==0&&prompt&&!category.isEmpty());}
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
 private static final String boundary="(?=[。!;、()\\s]|,(?!\\d)|$)";
 private static final Pattern expense=Pattern.compile("^(?:你|您)有一笔\\s*"+debitNumber+"\\s*元的(?:免密|自动)?(?:支出|扣款|付款|消费)"+boundary);
 private static final Pattern labeled=Pattern.compile("^(?:(?:免密|自动)?(?:支付|付款|扣款)成功[,!。\\s]*)?(?:你|您)?(?:本次)?(?:已支出|实际支出|支出金额|实付金额|扣款金额|实付|支出)\\s*:?\\s*¥?\\s*"+debitNumber+"\\s*元?"+boundary);
 private static final Pattern direct=Pattern.compile("^(?:你|您)?(?:已支付|已付款|支付成功|付款成功|扣款成功|已成功支付|已自动扣款|已为您自动扣款|已为您代扣)\\s*:?\\s*¥?\\s*"+debitNumber+"\\s*元?"+boundary);
 private static final Pattern autoDebit=Pattern.compile("^(?:【[^】]{1,16}】\\s*)?(?:[^,。!\\n]{0,36}?)(?:已)?(?:通过|使用)?(?:为您)?(?:支付宝|微信)?(?:免密支付|免密扣款|自动扣款|先享后付|信用支付|信用免密|免密代扣|自动代扣|乘车扣款)(?:成功|完成)?(?:[,!。:\\s]*(?:向[^,。!\\n]{1,30})?(?:本次)?(?:付款|支付|扣款|实付|支出|消费|金额))?\\s*:?\\s*(?:¥\\s*"+debitNumber+"(?:\\s*元)?|"+debitNumber+"\\s*元)"+boundary);
 private static final Pattern contract=Pattern.compile("(?:开通|签约|解约|关闭|取消).{0,16}(?:免密|自动扣款|自动代扣|代扣)|免密.{0,6}(?:开通|签约|解约|关闭|暂停|额度|设置|服务提醒|权限)|即将(?:自动)?扣款|将于.{1,14}(?:自动)?扣款|明日将.{0,6}(?:自动)?扣款|预授权|押金冻结|已解冻");
 private static final Pattern status=Pattern.compile("退款|退回|冲正|撤销|待支付|待确认|尚未完成|未支付|未付款|已取消|交易关闭|已关闭|(?:支付|付款|扣款|交易|支出)(?:已)?失败|(?:^|[,;。!(、\\s])(?:失败|取消|未完成)");
 private static final Pattern excludedType=Pattern.compile("转账给|向.{1,24}转账|(?:交易类型|业务类型|用途)\\s*:?\\s*(?:转账|红包)|发(?:送|出)?(?:了)?红包给|(?:^|[,;。!(、\\s])(?:微信|支付宝)?(?:转账|发红包)(?:$|[,;。!()、\\s])|验证码|测试消息");
 private static final String secondAmount="(?:¥\\s*\\d|"+debitNumber+"\\s*元)";
 private static final Pattern multiple=Pattern.compile(
   "(?:你|您)有一笔\\s*"+debitNumber+"\\s*元的(?:免密|自动)?(?:支出|扣款|付款|消费)"+
   "|(?:另付|另需支付|另支付|再付|还需支付)\\s*:?\\s*"+secondAmount+
   "|\\n\\s*(?:(?:\\[[1-9][0-9]*条\\]|【[1-9][0-9]*条】)\\s*)?(?:微信支付\\s*:?\\s*)?(?:已支付|已付款|支付成功|付款成功|扣款成功|实付|支出|扣款|付款|支付)(?:成功|金额)?\\s*:?\\s*"+secondAmount+
   "|^[,;、()\\s]+(?:(?:实付|付款|支付|支出|扣款|消费)(?:成功|金额)?\\s*:?\\s*)?"+secondAmount);
 private static final Pattern discountTail=Pattern.compile("^[,;、(\\s]*优惠");
 private static final Pattern merchantField=Pattern.compile("(?:商户名称|商户|收款方|交易对方)\\s*:\\s*([^,;。!\\n]{1,60})");
 private static final Pattern successTitle=Pattern.compile("(?m)^(支付成功|付款成功|扣款成功)[！! ]*$");
 private static final Pattern thousands=Pattern.compile("(?<=\\d),(?=\\d{3}(?:\\D|$))");
 private static final Pattern validAmount=Pattern.compile(num);
 private static final Pattern promoTail=Pattern.compile("(?s).*(?:券|红包|福利|抽奖|促销|满减).*");
 private static final Pattern wxMessages=Pattern.compile("微信支付\\s*发来\\s*[1-9][0-9]*\\s*条消息");
 private static final Pattern wxLead=Pattern.compile("^(?:(?:\\[[1-9][0-9]*条\\]|【[1-9][0-9]*条】)\\s*)?(?:微信支付(?:\\s*:\\s*|\\s+))?");
 private static final Pattern wxVoucher=Pattern.compile("^(?:(?:\\[[1-9][0-9]*条\\]|【[1-9][0-9]*条】)\\s*)?微信支付[:：]\\s*(?:微信)?(?:支付|付款)凭证\\s*$");
 private static final Pattern wxTitle=Pattern.compile("微信支付|微信支付凭证|微信支付\\s*[-·]\\s*(?:支付|扣款)成功");
 private static final Pattern aliTitle=Pattern.compile("交易提醒|支付宝|支付宝支付助手|支付成功|付款成功|支出提醒|支付宝通知|免密支付|自动扣款|扣款提醒|消费提醒");
 private static final Pattern messageTitle=Pattern.compile("微信支付|微信支付凭证|支付宝支付助手|交易提醒");
 private static final Pattern maskedDebit=Pattern.compile("(?s)^(?:你|您)有一笔[\\s*＊¥￥]+元的支出.*");
 private static final Pattern paidTitle=Pattern.compile("支付成功|付款成功|微信支付凭证|微信支付\\s*[-·]\\s*(?:支付|扣款)成功");
 private static final Pattern benefits=Pattern.compile("(?s).*(优惠券|话费券|代金券|立减|返现|余额|积分|领\\s*\\d+元|元券).*");
 private static final Pattern discounted=Pattern.compile("(?s).*(?:成功|已付款|已支付|免密支付|免密扣款|自动扣款)[\\s:：,，]*(?:实付|支付金额|扣款金额)?[\\s:：]*[¥￥]?\\d+(?:\\.\\d{1,2})?元?.*");
 private static final Pattern directedWx=Pattern.compile("(?s)^微信支付\\s+你?向.{1,35}付款.*");
 private static final Pattern pageExit=Pattern.compile("(?s).*(完成|返回商家|查看账单|返回商户|付款方式).*");
 private static final Pattern simulationAmount=Pattern.compile("[0-9]{1,7}(\\.[0-9]{1,2})?");
 private static Result debit(String body){
   Matcher field=expense.matcher(body);
   int g1=1,g2=2;
   if(!field.find()){
     field=labeled.matcher(body);
     if(!field.find()){
       field=direct.matcher(body);
       if(!field.find()){
         field=autoDebit.matcher(body);
         if(!field.find())return null;
         if(field.group(1)==null){g1=3;g2=4;}
       }
     }
   }
   String matched=field.group(0);
   if(!matched.contains("¥")&&!matched.contains("元"))return null;
   String tail=body.substring(field.end());
   if(status.matcher(matched).find()||status.matcher(tail).find()||excludedType.matcher(tail).find())
     return new Result("退款、未完成交易或非消费类型，已忽略");
   if(multiple.matcher(tail).find())return uncertain("同一通知有多笔支出");
   if(field.pattern()==direct&&discountTail.matcher(tail).find()&&money.matcher(tail).find())
     return uncertain("有优惠，请确认实际支出");
   String amount=field.group(g1).replace(",","")+(field.group(g2)==null?"":field.group(g2));
   if(!validAmount.matcher(amount).matches())return new Result("支出金额无效");
   String category=category(matched);
   Matcher merchant=merchantField.matcher(body);
   if(merchant.find())category=category(merchant.group(1));
   else if(("其他".equals(category)||"购物".equals(category))&&!tail.isEmpty()&&!promoTail.matcher(tail).matches()){
     String specific=category(tail);
     if(!"其他".equals(specific))category=specific;
   }
   if("其他".equals(category)&&(body.contains("淘宝")||body.contains("天猫")||body.contains("确认收货")))category="购物";
   BigDecimal val=new BigDecimal(amount);
   if(val.signum()==0)return new Result(0,"0 元支付，待核对",category,true);
   if(val.signum()<0)return new Result("支出金额无效");
   return new Result(val.movePointRight(2).longValueExact(),"已提取明确支出金额",category);
 }
 static final Pattern hidden=Pattern.compile("金额.{0,3}(?:隐藏|不可见|保密)|[¥￥]\\s*[*＊]+|[*＊]+元");
 static final Pattern invalid=Pattern.compile("取消|关闭|未支付|未付款|未完成|待确认|付款码|收款|到账|还款成功|待付款|安全提醒|优惠活动|领取福利");
 static final Pattern promotion=Pattern.compile("支付成功后|付款成功后|成功即可|成功可领|支付成功可|支付成功有|支付成功得|有机会|领福利|限时|促销|支付攻略|支付有礼|消费满|满减|抽奖|周报|月报|汇总|笔支出合计|累计|教程|示例|模拟|如何|如果|若您|是否|尚未|失败|成功率|成功通知设置|提醒设置");
 static final Pattern completed=Pattern.compile("^(?:【[^】]{1,16}】\\s*)?(?:微信支付[：: ]*)?(?:你|您)?(?:在[^\\n]{1,30})?(?:已)?(?:通过|使用)?(?:免密(?:支付|扣款)|自动(?:扣款|代扣)|先享后付(?:扣款|支付)|信用(?:免密|支付)|已成功支付|支付成功|付款成功|已付款|已支付|扣款成功|成功扣款|消费成功|成功付款)(?=$|[\\s，。！!,:：¥￥0-9])");
 static final Pattern autoEvidence=Pattern.compile("(?:免密支付|免密扣款|自动扣款|先享后付扣款|信用免密|信用支付扣款|乘车扣款)(?:成功|完成)?");
 static final Pattern directed=Pattern.compile("^(?:【[^】]{1,16}】\\s*)?(?:你|您)(?:已)?向[^\\n]{1,35}付款(?=$|[\\s，。！!,:：¥￥0-9])");
 static final Pattern voucher=Pattern.compile("^(?:微信)?(?:支付|付款)凭证(?:$|[：:，\\s].*)",Pattern.DOTALL);
 static Result uncertain(String reason){return new Result(0,reason,"",true);}
 static Result notification(String src,String title,String body,boolean message){
   title=title.trim();body=java.text.Normalizer.normalize(body,java.text.Normalizer.Form.NFKC).trim();
   if("微信".equals(src)&&"微信".equals(title)&&wxMessages.matcher(body).matches())
     return uncertain("微信支付发来消息，支出金额待填写");
   if("微信".equals(src)&&"微信".equals(title)&&wxVoucher.matcher(body).matches()){
     return uncertain("微信支付凭证无金额");
   }
   boolean wx="微信".equals(src);
   if(!(wx?wxTitle.matcher(title).matches():
        "支付宝".equals(src)&&aliTitle.matcher(title).matches()))
     return new Result("非支付来源标题，已忽略");
   if(message&&!messageTitle.matcher(title).matches())return new Result("聊天消息，已忽略");
   if(body.length()>5000)return new Result("内容过长，已跳过");
   if(wx)body=wxLead.matcher(body).replaceFirst("").trim();
   if(contract.matcher(body).find())return new Result("免密签约或提醒消息，已忽略");
   Result debit=debit(body);
   if(debit!=null)return debit;
   if(reject.matcher(body).find()||invalid.matcher(body).find())
     return new Result("未确认支出，已忽略");
   if(promotion.matcher(body).find())return new Result("活动或汇总消息，已忽略");
   boolean maskedExpense=!wx&&title.equals("交易提醒")&&maskedDebit.matcher(body).matches();
   boolean evidence=maskedExpense||completed.matcher(body).find()||directed.matcher(body).find()||
       autoEvidence.matcher(body).find()||(wx&&voucher.matcher(body).matches())||
       paidTitle.matcher(title).matches();
   if(!evidence)return new Result("缺少明确的付款凭证，已忽略");
   if(hidden.matcher(body).find())return uncertain("金额已隐藏");
   if(benefits.matcher(body).matches()){
     if((completed.matcher(body).find()||autoEvidence.matcher(body).find())&&discounted.matcher(body).matches())
       return uncertain("有优惠或余额，请确认实际支出");
     return new Result("含优惠或余额，无法确认支出");
   }
   Result parsed=inspect(title+"\n"+body,false);
   if(parsed.cents>0||parsed.prompt)return parsed;
   return uncertain(parsed.reason);
 }
 static long parse(String s,boolean page){return inspect(s,page).cents;}
 private static final Pattern zeroPacket=Pattern.compile("红包(?=[ \\t:]*[¥￥]?[ \\t]*0(?:\\.0{1,2})?(?:元|\\s|$))");
 private static final Pattern discountZero=Pattern.compile("(?:优惠|立减|折扣|抵扣|满减|红包|积分)(?:金额)?[ \\t:]*$");
 static Result inspect(String s,boolean page){
   if(s==null||s.length()>5000)return new Result("内容过长，已跳过");
   s=java.text.Normalizer.normalize(s,java.text.Normalizer.Form.NFKC);
   s=thousands.matcher(s).replaceAll("").trim();
   if(reject.matcher(s.contains("红包")?zeroPacket.matcher(s).replaceAll("优惠"):s).find()||contract.matcher(s).find())return new Result("包含退款、转账等排除词");
   if(!paid.matcher(s).find()&&!directedWx.matcher(s).matches())return new Result("缺少付款成功提示");
   if(page && !successTitle.matcher(s).find())return new Result("缺少独立的成功标题");
   if(page && !pageExit.matcher(s).matches())return new Result("未找到完成或返回入口");
   Matcher m=money.matcher(s);
   long found=0;
   boolean seenZero=false;
   while(m.find()){
     long amount=new BigDecimal(m.group(1)!=null?m.group(1):m.group(2)).movePointRight(2).longValueExact();
     if(amount==0){
       if(!discountZero.matcher(s).region(Math.max(0,m.start()-32),m.start()).find())seenZero=true;
       continue;
     }
     if(found!=0 && amount!=found)return new Result("存在多个金额，请手动核对");
     found=amount;
   }
   if(found>0&&seenZero)return uncertain("存在多个金额，请手动核对");
   if(found>0)return new Result(found,"识别成功",category(s));
   if(seenZero)return new Result(0,"0 元支付，待核对",category(s),true);
   return new Result("未找到有效人民币金额");
 }
 static Result simulate(int channel,int mode,String amount){
   if(amount==null||!simulationAmount.matcher(amount).matches())return new Result("金额格式有误");
   String src=channel==0?"微信":"支付宝";
   if(channel==1&&mode==0)return notification(src,"交易提醒","你有一笔"+amount+"元的支出，点击领3元话费券。确认收货后查看订单。",false);
   if(channel==0&&mode==3)return notification(src,"微信","微信支付发来1条消息",true);
   if(mode==1)return inspect((channel==0?"支付成功":"付款成功")+"\n地铁\n￥"+amount+"\n完成",true);
   String body=mode==2?"退款成功 "+amount+"元":mode==3?"支付成功 金额已隐藏":
      mode==4?"支付成功 "+amount+"元 优惠 "+(new BigDecimal(amount).compareTo(new BigDecimal("0.01"))==0?"0.02":"0.01")+"元":
      channel==0?"你已向咖啡店付款"+amount+"元":"超市 支付成功 ￥"+amount;
   return notification(src,channel==0?"微信支付":"支付宝",body,false);
 }
 private static final Pattern[] words={
   Pattern.compile("餐|饭|咖啡|奶茶|面馆|外卖|小吃|烧烤"),
   Pattern.compile("地铁|公交|滴滴|打车|停车|加油|火车"),
   Pattern.compile("服饰|衣服|鞋履"),Pattern.compile("食品|生鲜|买菜"),
   Pattern.compile("投资|理财|定投|(?<!公积)基金|股票|证券"),Pattern.compile("通讯|宽带"),
   Pattern.compile("超市|商城|便利店|淘宝|京东"),
   Pattern.compile("房租|水费|电费|物业"),
   Pattern.compile("电影|游戏|娱乐"),
   Pattern.compile("药房|医院|门诊"),
   Pattern.compile("书店|课程|学费")};
 private static final String[] names={"餐饮","交通","服饰","食品","投资","通讯","购物","居家","娱乐","医疗","学习"};
 static String category(String s){
   String guess=Smart.classify(s,-1,false);
   int dot=guess.indexOf('·');if(dot>=0)guess=guess.substring(0,dot);
   if(!guess.equals("其他"))return guess;
   for(int i=0;i<words.length;i++)if(words[i].matcher(s).find())return names[i];
   return "其他";
 }
}
