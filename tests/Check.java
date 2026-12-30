package cn.muyu.ledger;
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
 public static void main(String[] args){
   reminder("你有一笔28.19元的支出，点击领3元话费券。使用花呗支付，确认收货的订单请及时还款。",2819);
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
   if(Rule.channel("other")!=null||!"餐饮".equals(Rule.category("咖啡店")))throw new AssertionError();
   System.out.println(n+" cases passed");
 }
}
