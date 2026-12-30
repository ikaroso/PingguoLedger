package cn.muyu.ledger;
public class Check {
 static int n;
 static void check(String s,boolean page,long want){
   if(Rule.parse(s,page)!=want)throw new AssertionError(s);
   n++;
 }
 public static void main(String[] args){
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
