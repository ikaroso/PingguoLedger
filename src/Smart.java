package cn.pingguo.ledger;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

final class Smart {
 private static final String[][] groups={
   // Specific goods and services outrank venue names and marketplaces.
   {"交通","停车费|泊车费|过路费|高速通行|代驾费|机场大巴|车票|火车票|公交卡充值|网约车|骑行卡|骑行月卡|地铁卡|加油站|" +
     "补胎|电动车充电|修车费|地铁票|共享单车|叫车|打车|打的去"},
   {"医疗","挂号费|诊疗费|医药费|处方药|检查费|手术费|化验费|治疗费|配药|验光|洗牙|种牙|购药|买药"},
   {"居家","宠物美容|宠物洗护"},
   {"交通","汽车美容"},
   {"餐饮","鸡蛋饼|鸡蛋面|猪肉饭|猪肉包|猪肉饺"},
   {"饮品","水果茶|水果汁"},
   {"购物","水果刀|鞋柜|鞋架"},
   {"服饰","服饰|衣服|衣裳|衣裤|服装|买衣(?!架)|裤子|秋裤|内裤|内衣|鞋|袜|帽子|羽绒服|棉服|外套|夹克|短袖|衬衫|裙子|毛衣|围巾|手套|骑行服|泳衣|球衣|穿戴|优衣库|优衣裤|森马|海澜之家|耐克|阿迪|迪卡侬|新百伦|斐乐|安踏|李宁|uniqlo|adidas|nike|zara"},
   {"食品","食品|食材|生鲜|买菜|菜市场|菜场|菜钱|水果(?!刀)|百果园|蔬菜|鸡蛋|猪肉|买肉|牛肉干|大米|食用油|酱油|调味品|零食|朴朴|盒马鲜生|斤苹果|良品铺子|三只松鼠|来伊份"},
   {"投资","投资|理财|定投|(?<!公积)基金|股票|炒股|证券|国债|逆回购|黄金积存|积存金|黄金etf|(?<![a-z])etf(?![a-z])|余额宝转入|理财通|天天基金|蚂蚁财富|同花顺|东方财富|雪球基金|富途|期货|期权|外汇"},
   {"购物","美妆|化妆品|护肤|面膜|防晒|洗护|洗发水|沐浴露|洗面奶|牙膏|牙刷|卫生巾|护手霜|护发素|沐浴乳|香水|香皂|屈臣氏|sephora"},
   {"通讯","通讯|话费(?!券|红包)|手机费|流量|宽带|网费|中国移动|中国电信|中国联通|移动充值|电信充值|套餐费|网盘会员|云存储|icloud"},
   {"购物","咖啡机|咖啡杯|咖啡豆|奶茶杯|自行车头盔|骑行头盔|手机支架|充电线|手机充电器|耳机套|保护套|鼠标垫|网球拍|" +
     "羽毛球拍|瑜伽垫|游泳镜|帐篷|游戏手柄|游戏机|游戏本|打印机|扫描仪|洗衣机|洗衣液|" +
     "洗衣粉|面包机|电饭锅|电饭煲|保温杯|冰箱|电视机|空调机|显示屏|咖啡壶|矿泉水桶|电影周边"},
   {"学习","教辅|词典|字典|习题集|练习册|辅导书|参考书|试卷|学习机|培训费|辅导费|补课费|家教费|课时费|材料费|书费|书款|" +
     "学分费|文印|印刷|装订|扫描件|会议注册费|版面费|实验耗材|学术会议|学而思|粉笔公考|新东方|得到课程|樊登读书|" +
     "多邻国|考公|考编|考证费|普通话考试|托业|驾考题库|notebook教材|coursera|udemy|duolingo"},
   {"居家","修空调|空调清洗|水管维修|家电维修|修手机|修电脑|修理费|网线安装|公摊电费|取暖费|水电煤|燃气充值|房屋租赁|房屋中介|" +
     "租金押金|管理费|保姆|钟点工|" +
     "宠物寄养|宠物店|遛狗|狗罐头|猫罐头|猫条|猫爬架|寄快递|寄包裹|" +
     "快递柜|丰巢|跑腿费|闪送|邮政快递|圆通速递|韵达快递|申通快递|极兔速递"},
   {"交通","哈罗出行|哈啰出行|哈喽单车|美团骑车|小蓝车|共享助力|共享电车|租单车|骑车|自行車|電動車|计程车|网召车|打个车|" +
     "打了车|叫出租|打滴|花小猪|高德叫车|萝卜快跑|神州专车|携程机票|机场快线|南方航空|东方航空|中国国航|春秋航空|" +
     "铁路客票|绿皮车|磁悬浮|轨道交通|乘车码|乘车费|长途车|客运站|公交充值|车船费|的费|路桥费|燃油费|高速公路|换机油|" +
     "汽车维修|保养费|轮胎|充换电|道路救援|uber|lyft|taxi|metrocard|subwayticket|" +
     "didi出行|hellobike"},
   {"餐饮","校内食堂|伙食费|学校餐卡|充饭卡|饭卡充值|吃的|吃顿饭|下馆子|点外卖|堂食|团餐|盖码饭|烧腊|快餐店|猪脚饭|煲仔饭|" +
     "石锅拌饭|炒面|炒粉|意面|刀削面|热干面|担担面|牛肉粉|酸辣粉|凉皮|凉面|麻辣香锅|烤冷面|煎饼果子|手抓饼|臭豆腐|" +
     "关东煮|炸串|烧鸟|鸡排|鸡公煲|冒菜|麻辣烫|杨国福|张亮麻辣|麻辣拌|小龙虾|烤肉饭|米糕|肠粉|汤包|生煎|蒸饺|" +
     "小笼|锅贴|灌饼|牛杂|羊肉汤|羊肉串|鱼粉|酸汤鱼|石锅鱼|米饭|卤味|黄焖鸡|烤鸡|炸酱面|冷面|寿喜锅|麻辣锅|串串|" +
     "茶餐厅|麦当当|麦当劳|麦当佬|金拱门|啃德基|肯得基|肯德鸡|疯狂星期四|麦辣|板烧|华莱士|塔斯汀|海底捞|巴奴|呷哺|" +
     "小肥羊|太二|绿茶餐厅|外婆家|老娘舅|乡村基|真功夫|永和大王|袁记云饺|沙县小吃|九毛九|汉堡王|五芳斋|萨利亚|和府捞面|" +
     "味千拉面|麦德堡|麦斯堡|必胜客|必胜客宅急送|达美乐|尊宝比萨|麦当劳叔叔|麦满分|mcdonalds|mcdonald|" +
     "pizzahut|dominos|burgerking|tacobell|shake.?shack|restaurant|" +
     "takeaway|doordash|ubereats|饿了吗"},
   {"饮品","饮品|咖啡厅|瑞辛|瑞幸|星巴克|星吧克|星冰乐|库迪|库蒂咖啡|柠季|喜茶|茶百道|茶颜|茶话弄|霸王茶姬|霸王茶鸡|" +
     "古茗|蜜雪|密雪冰城|沪上阿姨|奈雪|奈雪的茶|益禾堂|甜啦啦|一点点|小鹿茶|乐乐茶|茶救星球|阿嬷手作|书亦烧仙草|" +
     "杨枝甘露|燕麦拿铁|生椰|手冲|冰拿铁|美式加冰|冰红茶|气泡美式|脏脏包|提拉米苏|泡芙|蛋糕店|甜甜圈|酸梅汤|可口可乐|" +
     "百事|雪碧|脉动|东鹏特饮|农夫山泉|怡宝|元气森林|巴黎贝甜|好利来|鲍师傅|茶汤会|一芳水果茶|coffee|cafe|" +
     "espresso|cappuccino|latte|americano|mixue|luckin|starbucks|heytea|" +
     "chagee|teamilk|milktea"},
   {"娱乐","桌游店|电玩厅|娃娃机|密室逃脱|轰趴|ktv|卡拉ok|夜店|音乐厅|舞台剧|漫展|livehouse|旅游团|游乐场|" +
     "公园门票|动物园|海洋馆|温泉|汗蒸|足浴|足疗|剧场|话剧票|音乐会门票|电影票|猫眼|淘票票|万达影城|影城|影票|" +
     "腾讯体育|咪咕视频|网飞|奈飞|网易云会员|音乐会员|芒果会员|哔站|b站会员|大会员|爱奇艺会员|优酷会员|qq会员|" +
     "qq音乐|视频订阅|游戏充值|点券|原神|王者荣耀|英雄联盟|崩铁|王者点券|健身卡|场地费|羽球|球场|羽毛球馆|健身课|" +
     "私教课|跳舞|舞蹈课|跑步机月卡|露营地|钓鱼|射箭|攀岩|滑板场|bilibili|netflix|spotify|disneyplus|" +
     "youtubepremium|epicgames|nintendo|playstation|switchonline"},
   {"医疗","卫生院|卫生所|社区医院|卫生服务中心|药材|中药|西药|国大药房|益丰大药房|老百姓大药房|大参林|海王星辰|同仁堂|" +
     "一心堂|美团买药|京东健康|阿里健康|眼科|牙科|牙齿矫正|矫正器|牙套|视力检查|隐形眼镜|体检中心|针灸|拔罐|康复科|" +
     "ct检查|核磁|彩超|拍片|消炎药|止痛药|创可贴|碘伏|维生素|处方|医疗费|挂水|打针|输液|配眼镜|pharmacy|" +
     "clinic|hospital"},
   {"购物","山母会员店|山姆会员|沃尔马|沃尔玛|河马鲜生|麦德龙|奥乐齐|胖东来|华联超市|华润万家|物美|永辉|" +
     "美团优选|美团闪购|大润发|酱料|原材料|" +
     "全家便利|美宜佳|小卖铺|杂货铺|小超市|便利蜂|711便利|seveneleven|familymart|" +
     "lawson|walmart|costco|amazon|宜家家居|小米商城|苹果官网|电商|天貓|淘寶|淘宝|拼夕夕|" +
     "拼多多|京东自营|抖音商城|快手小店|得物|唯品会|小红书店铺|苏宁易购|闲鱼|咸鱼二手|无印良品|名创|" +
     "雨伞|" +
     "首饰|戒指|垃圾袋|抽纸|毛巾|枕头|电池|电源|插线板|" +
     "电脑配件|散热器|机械键盘|路由器|存储卡|充电头|手机膜|钢化膜|智能手环|蓝牙音箱|笔记本电脑|网卡|固态硬盘|麦克风|" +
     "摄像头|游戏光盘|玩偶|乐高|盲盒|手办|饰品|鲜花|礼盒|" +
     "ikea|taobao|tmall|pinduoduo|samsclub|jd商城"},
   {"交通","自行车|脚踏车|小黄车|青桔|哈啰|哈罗单车|摩拜|助力车|共享电单车|电瓶车|电动单车|电动车|电驴|小牛电动|小电驴|" +
     "摩托车|公交卡|公交车|公共汽车|巴士|客车|动车票|城际|列车|轻轨|过江轮渡|船票|出行|打的士|的士|出租汽车|车费|" +
     "路费|高德打车|曹操出行|嘀嗒|t3打车|快车|专车|租车|代驾|泊车|车位|etc通行|通行费|充电费|充电站|油费|" +
     "汽油|柴油|洗车|汽车保养|车险|修车|驾校|驾照"},
   {"医疗","眼镜店|药品|药局|药膏|药水|感冒药|布洛芬|牙医|拔牙|牙齿|理疗|推拿|康复|抽血|化验|住院|急诊|中医|体温计|" +
     "消毒液|口罩|健康检查|宠物医院"},
   {"居家","房贷|月租|租房|公寓|住宿费|宾馆|酒店|民宿|天然气|煤气|供水|供电|电力|电网|热水费|网租|" +
     "保洁|清洁费|开锁|搬家|装修|家具|厨具|窗帘|床单|床垫|洗衣(?!液|粉|机)|" +
     "干洗|快递费|邮费|寄件|顺丰|中通快递|菜鸟裹裹|猫粮|狗粮|猫砂|宠物用品"},
   {"学习","书籍|买书|图书|书本|当当网|电子书|微信读书|知识付费|培训班|学习资料|资料费|学杂费|补习|考研|雅思|托福|四六级|" +
     "考证|网校|报名考试|辅导班|自习室|打印|复印|论文|期刊|科研|实验材料|钢笔|铅笔|作业本|教材费|幼儿园|学校缴费"},
   {"娱乐","羽毛球|乒乓球|网球|篮球|足球|桌球|保龄球|游泳|滑雪|滑冰|瑜伽|健身房|运动场|露营|爬山|景区|旅游|旅行|度假|" +
     "乐园|水族馆|博物馆|音乐节|展览|话剧|剧院|演出|脱口秀|密室|桌游|电竞|上网费|网咖|酒吧|清吧|唱歌|棋牌|电玩|" +
     "抓娃娃|点卡|皮肤充值|氪金|月卡游戏|腾讯视频|爱奇艺|优酷|哔哩哔哩|b站大会员|网易云音乐|芒果tv|switch游戏|" +
     "xbox"},
   {"饮品","冰美式|拿铁|卡布奇诺|美式咖啡|摩卡|茶饮|果茶|柠檬水|果汁|酸奶|鲜奶|牛奶|可乐|汽水|矿泉水|瓶装水|气泡水|" +
     "冰淇淋|冰激凌|雪糕|甜点|茶颜悦色|一点点奶茶|书亦|coco都可|幸运咖|manner|cotti|tim[s]?咖啡|" +
     "蜜雪冰城|茉莉奶白"},
   {"餐饮","吃面|吃粉|牛排|牛肉面|烤鸭|烤鱼|串串香|过桥米线|米粉|河粉|酸菜鱼|牛肉饭|盖饭|盖浇饭|便当|快餐|简餐|自助餐|" +
     "小炒|面条|泡面|馄饨|云吞|抄手|米线|沙拉|煎饼|油条|豆浆|粥铺|小笼包|肉夹馍|兰州拉面|烧麦|水饺|面包店|烘焙|" +
     "蛋挞|麦辣鸡腿堡|m记|麦记|德克士|塔斯丁|萨莉亚|西贝|老乡鸡|吉野家|小杨生煎|美团点餐|饭团|烤串|家常菜|日料|" +
     "料理|披萨|pizza"},
   {"购物","购物|逛街|百货|商贸|零售|批发|杂货|小卖部|小卖店|礼物|礼品|" +
     "纸巾|卫生纸|厨房用品|玩具|母婴|" +
     "背包|箱包|手表|耳机|键盘|鼠标|显示器|显卡|硬盘|内存条|充电宝|充电器|数据线|手机壳|买手机|" +
     "买电脑|平板电脑|相机|镜头|家电|小米之家|华为商城|苹果商店|muji|京东到家|小象超市|" +
     "全家超市|便利购|711超市|家乐福|苏宁|考拉海购"},
   {"医疗","医院|诊所|挂号|药店|药房|大药房|体检|口腔|医保|门诊|看病|疫苗"},
   {"交通","汽车加油|充电桩|地铁|公交|滴滴|高铁|火车|机票|航班|出租车|停车|过桥费|高速费|顺风车|单车|骑行|12306|" +
     "中石化|中石油"},
   {"居家","房租|水费|电费|燃气费|物业|维修|家政|供暖|暖气|租金|水电"},
   {"学习","学费|教材|书店|课程|培训|考试费|网课|文具|学习|报名费"},
   {"娱乐","电影|影院|演唱会|音乐会|门票|游戏|网吧|剧本杀|健身|游乐园|台球|steam|球馆|视频会员"},
   {"餐饮","餐厅|饭店|食堂|早餐|早饭|早点|午餐|午饭|中饭|晚餐|晚饭|夜宵|宵夜|下午茶|聚餐|外卖|饿了么|点餐|吃饭|火锅|" +
     "烧烤|烤肉|炒饭|炸鸡|拉面|面馆|小吃|汉堡|比萨|寿司|饺子|包子|肯德基|沙县|兰州牛肉面|螺蛳粉|kfc|subway三明治"},
   {"购物","山姆|sam'?sclub|盒马|超市|便利店|商场|商城|商店|天猫|京东|名创优品|罗森|7-11|宜家|开市客|" +
     "网购|日用品|数码"},
   {"饮品","咖啡|奶茶|饼干店|蛋糕|甜品|饮料"},
   {"餐饮","餐费|饭钱|餐饮|吃了|吃个|小馆|餐馆|美团外卖|饭馆|盒饭|饭堂"}
 };
 private static final Pattern[] patterns=new Pattern[groups.length];
 static {for(int i=0;i<groups.length;i++)patterns[i]=Pattern.compile(groups[i][1]);}
 private static final String[][] meals={
   {"早餐","早饭","早点","早膳"},{"午餐","午饭","中饭"},{"晚餐","晚饭"},{"夜宵","宵夜","夜市小吃"},{"下午茶"}
 };
 // Restrict one-edit matching to distinctive names. Short and ambiguous terms require exact matches.
 private static final String[][] fuzzy={
   {"交通","共享单车","哈啰出行","滴滴出行","花小猪打车","高德打车","中国石化","中国石油","铁路12306","hellobike"},
   {"饮品","瑞幸咖啡","星巴克咖啡","蜜雪冰城","霸王茶姬","茉莉奶白","茶颜悦色","沪上阿姨","奈雪的茶","库迪咖啡","starbucks","luckin","coffee","chagee","mixue","americano","cappuccino","espresso"},
   {"购物","无印良品","山姆会员店","名创优品","永辉超市","华润万家","苏宁易购","拼多多","沃尔玛","家乐福","walmart","costco","pinduoduo","taobao","samsclub","familymart","amazon"},
   {"服饰","uniqlo","adidas"},{"食品","盒马鲜生","美团买菜","叮咚买菜"},{"购物","屈臣氏"},{"投资","天天基金","蚂蚁财富","东方财富"},
   {"餐饮","肯德基","麦当劳","海底捞","汉堡王","必胜客","沙县小吃","兰州拉面","杨国福麻辣烫","永和大王","mcdonalds","pizzahut","burgerking","dominos"},
   {"娱乐","哔哩哔哩","腾讯视频","网易云音乐","爱奇艺","万达影城","bilibili","netflix","spotify","playstation"},
   {"学习","新华书店","新东方教育","duolingo","coursera"},
   {"医疗","益丰大药房","国大药房","老百姓大药房","海王星辰"},
   {"通讯","中国电信","中国移动","中国联通"},{"居家","顺丰速运","菜鸟裹裹"}
 };
 static boolean near(String a,String b){
   int n=a.length(),m=b.length();
   if(Math.abs(n-m)>1||Math.min(n,m)<3)return false;
   int i=0;
   while(i<n&&i<m&&a.charAt(i)==b.charAt(i))i++;
   if(i==m||i==n)return true;
   if(n==m&&i+1<n&&a.charAt(i)==b.charAt(i+1)&&a.charAt(i+1)==b.charAt(i))
     return a.regionMatches(i+2,b,i+2,n-i-2);
   if(Math.min(n,m)==3&&n==m&&a.charAt(0)!=b.charAt(0))return false;
   int x=i+(n>=m?1:0),y=i+(m>=n?1:0);
   return a.regionMatches(x,b,y,n-x);
 }
 private static final Pattern bonus=Pattern.compile(".*(奖金|年终奖|绩效奖|提成|分红|奖学金|全勤奖|项目奖|季度奖|绩效|年终|中奖|助学金|竞赛奖|奖励金).*");
 private static final Pattern sideJob=Pattern.compile(".*(兼职|副业|稿费|接单|劳务费|外快|家教费|设计费|翻译费|钟点工|咨询费|讲课费|代课费|家教|稿酬|外包|兼职费|实习收入).*");
 private static final Pattern salary=Pattern.compile(".*(工资|薪水|薪资|发薪|月薪|薪酬|底薪|实习津贴|加班费|薪金|发工资|基本薪|工资卡|salary|payroll|补发工资|岗位津贴|薪资到账).*");
 private static final Pattern transit=Pattern.compile("加油|打的|公交|乘车|出门坐车|骑车|骑单车|加油钱|单车费|地铁费|滴滴|加油卡|拼车");
 private static final Pattern food=Pattern.compile("面包|快餐|吃饭|干饭|饭|早茶|吃肉|外卖|麻辣烫|食物|午膳|晚膳|吃喝|麦当老|啃德鸡|k记|金拱门|沙县");
 private static final Pattern shopping=Pattern.compile("山母|山姆店|小卖店|超市|购物袋|购物消费|百货|买东西|衣食用品|淘宝买的|京东购物|数码产品|711|7eleven");
 private static final Pattern prefix=Pattern.compile("^(?:今天|昨天|刚刚|在|去|到|买了|吃了|喝了|吃|喝|买|逛|骑)");
 private static final Pattern suffix=Pattern.compile("(?:旗舰店|官方店|门店|分店|外送|消费|付款|一杯)$");
 private static final Pattern space=Pattern.compile("[\\s\\p{Z}]+");
 private static final Pattern latinSeparator=Pattern.compile("(?<=[a-z])[._·-](?=[a-z])");
 private static final Pattern punctuation=Pattern.compile("[()（）【】#·,，:：]");
 private static String approximate(String s){
   if(s.length()>24)return "其他";
   String name=suffix.matcher(prefix.matcher(s).replaceFirst("")).replaceFirst("");
   String match=null;
   for(String[] group:fuzzy)for(int k=1;k<group.length;k++){
     String known=group[k];
     if(known.length()==3&&name.length()!=3)continue;
     if(near(name,known)){
       if(match!=null&&!group[0].equals(match))return "其他";
       match=group[0];
     }
   }
   return match==null?"其他":match;
 }
 static String classify(String raw,int hour,boolean income){
   if(raw==null)return "其他";
   String s=space.matcher(Normalizer.normalize(raw,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)).replaceAll("");
   s=punctuation.matcher(latinSeparator.matcher(s).replaceAll("")).replaceAll("");
   if(income){
     if(bonus.matcher(s).matches())return "奖金";
     if(sideJob.matcher(s).matches())return "兼职";
     if(salary.matcher(s).matches())return "工资";
     return "其他";
   }
   for(String[] meal:meals)for(String word:meal)if(s.contains(word))return "餐饮·"+meal[0];
   if(transit.matcher(s).matches())return "交通";
   if(food.matcher(s).matches())return detail("餐饮",hour);
   if(shopping.matcher(s).matches())return "购物";
   for(int i=0;i<patterns.length;i++)if(patterns[i].matcher(s).find())return detail(groups[i][0],hour);
   return detail(approximate(s),hour);
 }
 private static String detail(String c,int hour){
   if(c.equals("饮品"))return "餐饮·饮品甜点";
   if(!c.equals("餐饮")||hour<0||hour>23)return c;
   return "餐饮·"+(hour<5||hour>=22?"夜宵":hour<11?"早餐":hour<15?"午餐":hour<17?"下午茶":"晚餐");
 }
}
