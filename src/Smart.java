package cn.muyu.ledger;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

final class Smart {
 private static final String[][] groups={
   {"医疗","医院|诊所|挂号|药店|药房|买药|大药房|体检|牙科|口腔|医保|门诊|看病|疫苗"},
   {"交通","加油|充电桩|地铁|公交|滴滴|打车|高铁|火车|机票|航班|出租车|停车|过路费|过桥费|高速费|顺风车|单车|骑行|12306|网约车|中石化|中石油"},
   {"居家","房租|水费|电费|燃气费|物业|宽带|话费|维修|家政|供暖|暖气|网费|租金|水电"},
   {"学习","学费|教材|书店|课程|培训|考试费|网课|文具|学习|买书|报名费"},
   {"娱乐","电影|影院|演唱会|音乐会|门票|游戏|电竞|网吧|剧本杀|健身|游乐园|台球|ktv|steam|球馆|视频会员"},
   {"餐饮","餐厅|饭店|食堂|早餐|早饭|早点|午餐|午饭|中饭|晚餐|晚饭|夜宵|宵夜|下午茶|聚餐|外卖|饿了么|点餐|吃饭|火锅|烧烤|烤肉|炒饭|炸鸡|拉面|面馆|小吃|串串|麻辣烫|汉堡|披萨|比萨|寿司|饺子|包子|海底捞|肯德基|麦当劳|必胜客|华莱士|塔斯汀|沙县|兰州牛肉面|螺蛳粉|黄焖鸡|kfc|mcdonald|subway三明治"},
   {"购物","山姆|sam'?sclub|沃尔玛|盒马|超市|便利店|商场|商城|商店|淘宝|天猫|京东|拼多多|唯品会|得物|闲鱼|屈臣氏|优衣库|名创优品|永辉|大润发|胖东来|全家便利|罗森|7-11|711便利|宜家|costco|开市客|买菜|菜市场|水果店|零食|网购|日用品|衣服|鞋子|数码"},
   {"饮品","咖啡|奶茶|星巴克|瑞幸|库迪|蜜雪|霸王茶姬|喜茶|奈雪|茶百道|古茗|沪上阿姨|luckin|starbucks|饼干店|蛋糕|甜品|面包店|饮料"},
   {"餐饮","餐费|饭钱|餐饮|吃了|吃个|小馆|餐馆|美团外卖|饭馆|盒饭|饭堂"}
 };
 private static final Pattern[] patterns=new Pattern[groups.length];
 static {for(int i=0;i<groups.length;i++)patterns[i]=Pattern.compile(groups[i][1]);}
 private static final String[][] meals={
   {"早餐","早饭","早点"},{"午餐","午饭","中饭"},{"晚餐","晚饭"},{"夜宵","宵夜"},{"下午茶"}
 };
 static String classify(String raw,int hour,boolean income){
   String s=Normalizer.normalize(raw,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).replaceAll("\\s+","");
   if(income){
     if(s.matches(".*(奖金|年终奖|绩效奖|提成).*"))return "奖金";
     if(s.matches(".*(兼职|副业|稿费|接单).*"))return "兼职";
     if(s.matches(".*(工资|薪水|薪资|发薪|月薪).*"))return "工资";
     return "其他";
   }
   for(String[] meal:meals)for(String word:meal)if(s.contains(word))return "餐饮·"+meal[0];
   for(int i=0;i<patterns.length;i++)if(patterns[i].matcher(s).find()){
     String c=groups[i][0];
     if(c.equals("饮品"))return "餐饮·饮品甜点";
     if(!c.equals("餐饮"))return c;
     if(hour<0||hour>23)return c;
     return "餐饮·"+(hour<5||hour>=22?"夜宵":hour<11?"早餐":hour<15?"午餐":hour<17?"下午茶":"晚餐");
   }
   return "其他";
 }
}
