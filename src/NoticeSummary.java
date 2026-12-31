package cn.pingguo.ledger;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Locale;

final class NoticeSummary {
 final String title,text,expanded;
 final int progress; // -1 means no budget

 static String amount(long cents){
   return String.format(Locale.US,"%,.2f",BigDecimal.valueOf(cents,2)).replace('-','−');
 }

 NoticeSummary(long monthOut,long monthInc,int monthCount,long todayOut,long budget,int pending){
   title="本月支出 ¥ "+amount(monthOut)+" · 今日 ¥ "+amount(todayOut);
   long net=monthInc-monthOut;
   String balance=(net<0?"−¥ ":"¥ ")+amount(Math.abs(net));
   String count=" · 共 "+monthCount+" 笔";
   String line;
   if(budget>0){
     // Compare before division so even one cent over 999% gets the suffix.
     BigInteger scaled=BigInteger.valueOf(monthOut).multiply(BigInteger.valueOf(100));
     BigInteger limit=BigInteger.valueOf(budget);
     boolean over=scaled.compareTo(limit.multiply(BigInteger.valueOf(999)))>0;
     int percent=over?999:scaled.divide(limit).intValue();
     progress=Math.min(100,percent);
     line="预算已用 "+percent+(over?"%+":"%")+" · ";
     if(monthOut<budget)line+="剩余 ¥ "+amount(budget-monthOut);
     else if(monthOut==budget)line+="已达到限额";
     else line+="超支 ¥ "+amount(monthOut-budget);
   }else{
     progress=-1;
     line="本月结余 "+balance+count;
   }
   text=line+(pending>0?" · 待确认 "+pending+" 笔":"");
   String detail=text;
   if(monthInc>0||(budget>0&&monthCount>0)){
     detail+="\n本月收入 ¥ "+amount(monthInc);
     if(budget>0)detail+=" · 结余 "+balance+count;
   }
   if(pending>0)detail+="\n有 "+pending+" 笔待确认付款，点击进入账本处理";
   expanded=detail;
 }
}
