package cn.pingguo.ledger;
import android.app.*;
import android.content.*;
import android.os.*;
import android.provider.Settings;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import java.math.BigDecimal;
import java.text.SimpleDateFormat;
import java.util.*;

final class Prompt {
 private static final Handler main=new Handler(Looper.getMainLooper());
 private static final int[] RETRY_MS={1500,2500,4000,6000,10000};
 private static final String CHANNEL_ID="pending_bill";
 private static Home foreground;
 private static Dialog dialog;
 private static long showing;
 private static volatile Context app;
 private static EditText shownValue;
 private static Spinner shownCategory;
 private static TextView shownInfo;
 private static volatile Runnable retryTask;
 static boolean hasRetry(){return retryTask!=null;}
 private static long retryKey;
 private static int retryNext;
 private static boolean retryTest;

 private static SharedPreferences options(){return app.getSharedPreferences("options",0);}
 static boolean review(){return options().getBoolean("review",true);}
 static int delay(){return options().getInt("delayMs",200);}
 static int timeout(){return options().getInt("timeoutMs",0);}
 static void configure(boolean review,int wait,int close){
   options().edit().putBoolean("review",review).putInt("delayMs",Math.max(0,Math.min(60000,wait)))
     .putInt("timeoutMs",Math.max(0,Math.min(600000,close))).apply();
   main.post(()->attempt(0,0,false));
 }
 static String amount(long cents){return BigDecimal.valueOf(cents,2).toPlainString();}
 static String displayAmount(long cents){
   return String.format(Locale.US,"%,.2f",BigDecimal.valueOf(cents,2));
 }
 private static boolean isDark(Context c){
   return (c.getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;
 }
 private static android.graphics.drawable.Drawable ripple(int color,android.graphics.drawable.Drawable content,int radius){
   return new android.graphics.drawable.RippleDrawable(
     android.content.res.ColorStateList.valueOf(color),content,round(0xffffffff,radius));
 }
 private static void select(Spinner spinner,String category){
   if(category==null)return;
   String target=category.split("·")[0];
   for(int i=0;i<spinner.getCount();i++)if(target.equals(spinner.getItemAtPosition(i)))spinner.setSelection(i);
 }
 static void updated(long id){
   main.post(()->{
     if(dialog!=null&&showing==id){
       Inbox.Item item=Book.of(app).item(id);
       if(item!=null&&shownValue!=null&&shownCategory!=null&&shownInfo!=null&&shownValue.length()==0){
         shownValue.setText(amount(item.cents));
         if(shownCategory.getSelectedItemPosition()==0)select(shownCategory,item.category);
         shownInfo.setText(info(item,false));
       }
     }else if(dialog==null&&app!=null){
       attempt(-id,0,false);
     }
     refresh();
   });
 }
 static String info(Inbox.Item item,boolean preview){
   boolean zeroKnown=!preview&&item.cents==0&&item.known;
   return item.source+" · "+new SimpleDateFormat("MM月dd日 HH:mm",Locale.CHINA).format(new Date(item.stamp))+
     (preview?"\n小窗预览，不会写入账本":item.cents>0?"\n已填入识别结果，请核对后确认。":zeroKnown?"\n已识别为 0 元免密或抵扣支付，确认可留痕，或修改金额/忽略。":"\n付款金额未能确认，请核对后填写。");
 }
 static synchronized void init(Context context){
   app=context.getApplicationContext();
   SharedPreferences p=options();
   if(!p.getBoolean("timingV16",false)){
     SharedPreferences.Editor e=p.edit().putBoolean("timingV16",true);
     // Older mode switches also persisted the previous default pair.
     if(p.getInt("delayMs",4200)==4200&&p.getInt("timeoutMs",60000)==60000)
       e.remove("delayMs").remove("timeoutMs");
     e.apply();
   }
   if(!p.getBoolean("timingV161",false)){
     SharedPreferences.Editor e=p.edit().putBoolean("timingV161",true);
     if(p.getInt("delayMs",-1)==1000)e.remove("delayMs");
     e.apply();
   }
   if(!p.getBoolean("timingV162",false)){
     SharedPreferences.Editor e=p.edit().putBoolean("timingV162",true);
     if(p.getInt("delayMs",-1)==250)e.remove("delayMs");
     e.apply();
   }
   if(!p.getBoolean("reviewV169",false)){
     p.edit().putBoolean("reviewV169",true).remove("review").apply();
   }
 }
 static boolean enabled(Context c){return review()||c.getSharedPreferences("options",0).getBoolean("prompt",true);}
 private static void clearRetry(){
   if(retryTask!=null){main.removeCallbacks(retryTask);retryTask=null;}
   retryKey=0;retryNext=0;retryTest=false;
 }
 private static void scheduleRetry(long key,int retry,boolean test){
   clearRetry();
   if(retry>=RETRY_MS.length)return;
   retryKey=key;retryNext=retry+1;retryTest=test;
   retryTask=()->{
     retryTask=null;
     attempt(key,retry+1,test);
   };
   main.postDelayed(retryTask,RETRY_MS[retry]);
 }
 static void nudge(){
   if(app==null)return;
   main.post(()->{
     if(dialog!=null||foreground!=null||retryTask==null)return;
     long key=retryKey;int next=retryNext;boolean test=retryTest;
     clearRetry();
     retryKey=key;retryNext=next;retryTest=test;
     retryTask=()->{
       retryTask=null;
       attempt(key,next,test);
     };
     main.postDelayed(retryTask,250);
   });
 }
 static void resume(Home h,long reviewId,boolean suppress){
   init(h);foreground=h;
   main.post(()->{
     if(foreground!=h)return;
     clearRetry();
     if(dialog!=null&&showing>0&&dialog.getOwnerActivity()==null&&!dialog.getWindow().getDecorView().hasWindowFocus()){
       Dialog stale=dialog;
       dialog=null;showing=0;shownValue=null;shownCategory=null;shownInfo=null;
       try{stale.dismiss();}catch(RuntimeException ignored){}
     }
     if(suppress)return;
     if(reviewId>0)show(true,false,reviewId,0);
     else show(false,false,0,0);
   });
 }
 static boolean receiptVisible(){return dialog!=null&&showing==0;}
 static void pause(Home h){
   if(foreground==h)foreground=null;
   dismissOwned(h);
 }
 static void dismissOwned(Home h){
   if(dialog!=null&&dialog.getOwnerActivity()==h)dialog.dismiss();
 }
 static void later(long id){
   // The handler already measured the delay. Do not gate the same event on wall-clock time again.
   main.postDelayed(()->{refresh();attempt(-id,0,false);},delay());
 }
 static void resumeQueue(){
   if(app==null)return;
   main.postDelayed(()->attempt(0,0,false),350);
 }
 private static int noticeId(long itemId){return 10000+(int)(Math.abs(itemId)%10000);}
 static void cancelNotice(long itemId){
   if(app==null||itemId<=0)return;
   try{
     NotificationManager nm=app.getSystemService(NotificationManager.class);
     if(nm!=null)nm.cancel(noticeId(itemId));
   }catch(RuntimeException ignored){}
 }
 private static boolean notifyFallback(Inbox.Item item){
   if(app==null||item==null||item.id<=0)return false;
   try{
     NotificationManager nm=app.getSystemService(NotificationManager.class);
     if(nm==null||!nm.areNotificationsEnabled())return false;
     if(nm.getNotificationChannel(CHANNEL_ID)==null){
       NotificationChannel ch=new NotificationChannel(CHANNEL_ID,"付款待确认提醒",NotificationManager.IMPORTANCE_HIGH);
       ch.setDescription("悬浮窗被支付页或系统暂屏蔽时发送顶部提醒");
       ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
       nm.createNotificationChannel(ch);
     }
     int icon=app.getResources().getIdentifier("ic_notice","drawable",app.getPackageName());
     if(icon==0)icon=android.R.drawable.ic_dialog_info;
     Intent open=new Intent(app,Home.class)
       .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP)
       .putExtra("review_id",item.id);
     PendingIntent pi=PendingIntent.getActivity(app,noticeId(item.id),open,
       PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
     Notification pub=new Notification.Builder(app,CHANNEL_ID)
       .setSmallIcon(icon).setColor(0xff135e4d)
       .setContentTitle("苹果小账本").setContentText("有 1 笔付款待确认").build();
     String title=item.cents>0?"待确认支出 · ¥ "+displayAmount(item.cents):item.known?"待确认 0 元支付 · "+item.source:item.source+" · 金额待补充";
     String body=item.source+(item.category.isEmpty()?"":" · "+item.category)+"，点击立即确认记账";
     Notification n=new Notification.Builder(app,CHANNEL_ID)
       .setSmallIcon(icon).setColor(0xff135e4d)
       .setContentTitle(title).setContentText(body)
       .setCategory(Notification.CATEGORY_REMINDER)
       .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(pub)
       .setOnlyAlertOnce(true).setAutoCancel(true).setContentIntent(pi).build();
     nm.notify(noticeId(item.id),n);
     return true;
   }catch(RuntimeException e){return false;}
 }
 private static void attempt(long key,int retry,boolean test){
   if(app==null||(!test&&!enabled(app)))return;
   Inbox.Item item=test?sample:Book.of(app).item(key);
   if(item==null){clearRetry();return;}
   String source=test?"后台测试":item.source;
   if(dialog!=null){
     if(showing!=item.id)Diagnostics.popup(source,"有其他窗口，排队等待");
     return;
   }
   if(foreground==null){
     if(app.getSystemService(KeyguardManager.class).isDeviceLocked()||
        !app.getSystemService(PowerManager.class).isInteractive()){
       boolean sent=!test&&notifyFallback(item);
       Diagnostics.popup(source,sent?"屏幕锁定或熄屏，已发提醒并等待解锁":"屏幕锁定或熄屏，等待解锁");
       return;
     }
     if(!Settings.canDrawOverlays(app)){
       boolean sent=!test&&notifyFallback(item);
       Diagnostics.popup(source,sent?"后台无悬浮窗权限，已发横幅通知提醒":"后台无法使用悬浮窗，请检查权限");
       if(retry<1)scheduleRetry(key,retry,test);
       return;
     }
     try{show(false,test,key,retry);}
     catch(RuntimeException e){Diagnostics.popup(source,"后台弹窗失败 · "+e.getClass().getSimpleName());}
   }else show(false,test,key,retry);
   if(dialog==null){
     boolean sent=!test&&notifyFallback(item);
     if(retry<RETRY_MS.length){
       Diagnostics.popup(source,"窗口打开受阻，稍后重试 ("+(retry+1)+"/"+RETRY_MS.length+")");
       scheduleRetry(key,retry,test);
     }else{
       Diagnostics.popup(source,sent?"未能打开悬浮窗，已发通知提醒（也可回首页处理）":"未能打开窗口，请在首页处理");
     }
   }
 }
 static void backgroundTest(Home h){
   if(dialog!=null)return;
   sample=new Inbox.Item(-1,"支付宝",System.currentTimeMillis(),1280,"购物",true,true);
   h.moveTaskToBack(true);
   main.removeCallbacks(previewTask);
   clearRetry();
   main.postDelayed(()->attempt(-1,0,true),3000);
 }
 private static Inbox.Item sample;
 static void preview(){
   sample=new Inbox.Item(-1,"支付宝",System.currentTimeMillis(),review()?1280:0,"购物",review(),review());
   show(true,true,0,0);
 }
 private static final Runnable previewTask=()->show(true,true,0,0);
 static void previewLater(Context c,int channel,Rule.Result result){
   sample=new Inbox.Item(-1,channel==0?"微信":"支付宝",System.currentTimeMillis(),result.cents,result.category,review(),result.known());
   init(c);main.removeCallbacks(previewTask);
   if(enabled(app))main.postDelayed(previewTask,delay());
 }
 static void refresh(){
   if(foreground!=null&&!receiptVisible())foreground.web.evaluateJavascript("window.syncResume && syncResume()",null);
 }
 static void sync(){
   main.post(()->{
     if(app==null)return;
     if(dialog!=null&&showing>0){
       Inbox.Item item=Book.of(app).item(showing);
       if(item==null||item.id!=showing){cancelNotice(showing);dialog.dismiss();}
     }
     refresh();
   });
 }
 static void show(boolean manual,boolean preview){show(manual,preview,0,0);}
 static void show(boolean manual,boolean preview,long id){show(manual,preview,id,0);}
 private static android.graphics.drawable.GradientDrawable round(int color,int radius){
   android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();
   bg.setColor(color);bg.setCornerRadius(radius);return bg;
 }
 private static TextView label(Context c,String text,int color,int size,boolean bold){
   TextView t=new TextView(c);t.setText(text);t.setTextColor(color);t.setTextSize(size);
   if(bold)t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
   return t;
 }
 static void show(boolean manual,boolean preview,long id,int retry){
   if(app==null||dialog!=null||(!manual&&!preview&&!enabled(app)))return;
   Home home=preview&&Settings.canDrawOverlays(app)?null:foreground;
   if(home==null&&(!Settings.canDrawOverlays(app)||app.getSystemService(KeyguardManager.class).isDeviceLocked()
       ||!app.getSystemService(PowerManager.class).isInteractive()))return;
   Book book=Book.of(app);
   Inbox.Item item=preview?sample:book.item(id);
   if(item==null){
     if(manual)Toast.makeText(app,"暂无可处理的记录，请稍后再试",Toast.LENGTH_SHORT).show();
     return;
   }
   Context context=home!=null?home:app;
   if(home==null&&Build.VERSION.SDK_INT>=30){
     try{
       android.view.Display display=app.getSystemService(android.hardware.display.DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
       if(display!=null)context=app.createDisplayContext(display).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,null);
     }catch(RuntimeException ignored){context=app;}
   }
   boolean dark=isDark(context);
   Dialog d=new Dialog(context,dark?android.R.style.Theme_Material_Dialog_NoActionBar:android.R.style.Theme_Material_Light_Dialog_NoActionBar);
   if(home!=null)d.setOwnerActivity(home);
   else{
     d.getWindow().setType(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY);
     d.getWindow().addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
   }
   Context themed=d.getContext();
   int dp=Math.round(20*app.getResources().getDisplayMetrics().density);
   int cardBg=dark?0xff1a2622:0xfffffdf8,fieldBg=dark?0xff24342f:0xfff2f5f0,badgeBg=dark?0xff1f3b32:0xffe2f3e6;
   int ink=dark?0xffe6f1ec:0xff15392f,sub=dark?0xff92a89f:0xff47675e,green=dark?0xff4fc09b:0xff11614e;
   int btnInk=dark?0xff0c241c:0xffffffff,dangerInk=dark?0xfff07a69:0xffa04d3c,rippleTint=dark?0x33ffffff:0x22135e4d;
   FrameLayout stack=new FrameLayout(themed);
   LinearLayout form=new LinearLayout(themed);
   form.setOrientation(LinearLayout.VERTICAL);form.setPadding(dp,dp*5/4,dp,dp);
   form.setBackground(round(cardBg,dp*5/4));
   FrameLayout.LayoutParams card=new FrameLayout.LayoutParams(-1,-2);
   card.topMargin=dp*2;
   stack.addView(form,card);
   ImageView pup=new ImageView(themed);
   try(java.io.InputStream in=app.getAssets().open("pup.webp")){
     pup.setImageBitmap(android.graphics.BitmapFactory.decodeStream(in));
   }catch(java.io.IOException ignored){}
   stack.addView(pup,new FrameLayout.LayoutParams(dp*6,dp*3,Gravity.TOP|Gravity.CENTER_HORIZONTAL));
   String heading=preview?"模拟确认":item.review?"确认支出":"补记支出";
   form.addView(label(themed,"苹果小账本  ·  "+heading,ink,19,true));
   LinearLayout spentRow=new LinearLayout(themed);
   spentRow.setGravity(Gravity.CENTER_VERTICAL);
   spentRow.setBackground(round(badgeBg,dp/2));spentRow.setPadding(dp*2/3,dp/2,dp*2/3,dp/2);
   spentRow.addView(label(themed,"本月已支出",green,14,false),new LinearLayout.LayoutParams(0,-2,1));
   spentRow.addView(label(themed,"¥ "+displayAmount(book.monthSpent()),green,16,true));
   LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(-1,-2);
   sp.topMargin=dp/2;sp.bottomMargin=dp/3;
   form.addView(spentRow,sp);
   TextView info=new TextView(themed);
   info.setText(info(item,preview));
   info.setTextColor(sub);info.setTextSize(13);form.addView(info);
   EditText value=new EditText(themed);
   value.setTextSize(28);value.setTextColor(green);value.setHintTextColor(dark?0xff637b72:0xff93a8a0);
   value.setBackground(null);value.setPadding(dp/4,dp/3,dp/3,dp/3);
   value.setSingleLine();value.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL);
   if(item.known)value.setText(amount(item.cents));
   LinearLayout cash=new LinearLayout(themed);
   cash.setGravity(Gravity.CENTER_VERTICAL);
   cash.setBackground(round(fieldBg,dp*2/3));cash.setPadding(dp*2/3,dp/6,dp/2,dp/6);
   cash.addView(label(themed,"¥ ",green,22,true));value.setHint("0.00");
   cash.addView(value,new LinearLayout.LayoutParams(0,-2,1));
   LinearLayout.LayoutParams fieldGap=new LinearLayout.LayoutParams(-1,-2);
   fieldGap.topMargin=dp/2;
   form.addView(cash,fieldGap);
   Spinner category=new Spinner(themed);
   ArrayAdapter<String> adapter=new ArrayAdapter<>(themed,android.R.layout.simple_spinner_item,
     new String[]{"自动分类","餐饮","交通","购物","居家","服饰","食品","学习","通讯","娱乐","医疗","投资","其他"});
   adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
   category.setAdapter(adapter);if(item.known)select(category,item.category);
   category.setBackground(round(fieldBg,dp*2/3));category.setPadding(dp/2,0,dp/2,0);
   LinearLayout.LayoutParams spinGap=new LinearLayout.LayoutParams(-1,dp*11/5);
   spinGap.topMargin=dp/2;
   form.addView(category,spinGap);
   EditText note=new EditText(themed);
   note.setHint("备注（选填）");note.setHintTextColor(dark?0xff6c847b:0xff8fa39b);note.setTextColor(ink);
   note.setBackground(round(fieldBg,dp*2/3));note.setPadding(dp*2/3,dp/2,dp*2/3,dp/2);
   note.setSingleLine();note.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(80)});
   form.addView(note,fieldGap);
   HorizontalScrollView chipBar=new HorizontalScrollView(themed);
   chipBar.setHorizontalScrollBarEnabled(false);
   LinearLayout chipRow=new LinearLayout(themed);
   chipRow.setOrientation(LinearLayout.HORIZONTAL);
   chipBar.addView(chipRow);
   LinearLayout.LayoutParams chipGap=new LinearLayout.LayoutParams(-1,-2);
   chipGap.topMargin=dp/3;
   form.addView(chipBar,chipGap);
   Calendar when=Calendar.getInstance();when.setTimeInMillis(item.stamp);
   TextView hint=new TextView(themed);
   hint.setTextColor(green);hint.setPadding(dp/4,dp/3,0,0);form.addView(hint);
   boolean[] manualCat={false};
   boolean[] touchedCat={false};
   boolean[] interacting={false};
   Runnable[] refreshChips={null};
   Runnable updateHint=()->{
     hint.setTextColor(green);
     String memo=note.getText().toString().trim();
     if(memo.isEmpty()){hint.setText("");return;}
     String learned=book.memoCategory(memo,-1);
     String guess=!learned.isEmpty()?learned:Smart.classify(memo,when.get(Calendar.HOUR_OF_DAY),false);
     boolean autoApply=category.getSelectedItemPosition()==0||(!manualCat[0]&&!"其他".equals(guess));
     String tag=!learned.isEmpty()?(autoApply?"历史习惯 · ":"历史常用 · "):(autoApply?"将自动归类 · ":"备注建议 · ");
     hint.setText(tag+guess);
   };
   refreshChips[0]=()->{
     chipRow.removeAllViews();
     String typed=note.getText().toString().trim();
     List<Memo.Stat> cands=book.memoIndex().suggest(typed,-1,6,System.currentTimeMillis());
     boolean any=false;
     for(Memo.Stat st:cands){
       if(!typed.isEmpty()&&st.label.equalsIgnoreCase(typed))continue;
       any=true;
       TextView chip=label(themed,st.label,green,12,false);
       chip.setBackground(ripple(rippleTint,round(badgeBg,dp),dp));
       chip.setPadding(dp*2/3,dp/4,dp*2/3,dp/4);
       chip.setOnClickListener(cv->{
         interacting[0]=true;
         note.setText(st.label);
         note.setSelection(st.label.length());
         if(!manualCat[0]&&!"其他".equals(st.topCategory))select(category,st.topCategory);
         updateHint.run();
       });
       LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-2,-2);
       cp.rightMargin=dp/3;
       chipRow.addView(chip,cp);
     }
     chipBar.setVisibility(any?View.VISIBLE:View.GONE);
   };
   refreshChips[0].run();
   category.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
     public void onItemSelected(AdapterView<?> p,View v,int pos,long id){
       if(touchedCat[0])manualCat[0]=pos!=0;
       updateHint.run();
     }
     public void onNothingSelected(AdapterView<?> p){}
   });
   note.addTextChangedListener(new android.text.TextWatcher(){
     public void beforeTextChanged(CharSequence s,int start,int count,int after){}
     public void onTextChanged(CharSequence s,int start,int before,int count){}
     public void afterTextChanged(android.text.Editable text){updateHint.run();refreshChips[0].run();}
   });
   LinearLayout actions=new LinearLayout(themed);
   actions.setGravity(Gravity.CENTER_VERTICAL);
   TextView ignore=label(themed,"忽略",dangerInk,15,false);
   TextView later=label(themed,"稍后",sub,15,false);
   TextView confirm=label(themed,preview?"模拟确认":"确认记账",btnInk,16,true);
   ignore.setBackground(ripple(rippleTint,null,dp));
   later.setBackground(ripple(rippleTint,null,dp));
   confirm.setBackground(ripple(0x33ffffff,round(green,dp*2),dp*2));
   boolean[] focused={home!=null};
   boolean[] closedByUser={false},enteringLedger={false};
   for(TextView action:new TextView[]{ignore,later,confirm}){
     action.setGravity(Gravity.CENTER);
     action.setOnClickListener(v->{closedByUser[0]=true;d.dismiss();});
     actions.addView(action,new LinearLayout.LayoutParams(0,dp*5/2,action==confirm?2:1));
   }
   actions.setPadding(0,dp/2,0,0);form.addView(actions);
   ScrollView scroll=new ScrollView(themed);scroll.addView(stack);
   d.setContentView(scroll);
   d.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0));
   d.getWindow().setDimAmount(0.42f);
   d.getWindow().setLayout(Math.min(app.getResources().getDisplayMetrics().widthPixels-dp*2,dp*20),WindowManager.LayoutParams.WRAP_CONTENT);
   d.setCanceledOnTouchOutside(true);
   d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
   String origin=preview?"后台测试":item.source;
   long retryTarget=preview?-1:-item.id;
   d.setOnDismissListener(x->{
     if(dialog==d){
       boolean receipt=receiptVisible();
       dialog=null;showing=0;shownValue=null;shownCategory=null;shownInfo=null;
       if(!preview){
         if(focused[0]||closedByUser[0]){
           book.defer(item.id);
           cancelNotice(item.id);
         }else{
           boolean sent=notifyFallback(item);
           if(retry<RETRY_MS.length){
             Diagnostics.popup(origin,sent?"系统关闭了未显示的小窗，已发通知并重试":"系统关闭了未显示的小窗，稍后重试");
             scheduleRetry(retryTarget,retry,false);
           }else{
             Diagnostics.popup(origin,sent?"系统关闭了未显示的小窗，已发通知提醒（也可回首页处理）":"系统关闭了未显示的小窗，请在首页处理");
           }
           return;
         }
       }
       if(enteringLedger[0])return;
       if(receipt)refresh();
       main.post(()->attempt(0,0,false));
     }
   });
   try{d.show();}catch(RuntimeException e){Diagnostics.popup(origin,"小窗不可用 · "+e.getClass().getSimpleName());return;}
   dialog=d;showing=item.id;
   if(!preview&&item.id>0&&home!=null)cancelNotice(item.id);
   if(!preview||id<0){
     View decor=d.getWindow().getDecorView();
     decor.getViewTreeObserver().addOnWindowFocusChangeListener(hasFocus->{
       if(hasFocus&&!focused[0]&&dialog==d){
         focused[0]=true;
         clearRetry();
         if(!preview&&item.id>0)cancelNotice(item.id);
         Diagnostics.popup(origin,home==null?"后台悬浮窗已获得焦点":"已在应用内打开");
       }
     });
     if(decor.hasWindowFocus()&&!focused[0]){
       focused[0]=true;clearRetry();
       if(!preview&&item.id>0)cancelNotice(item.id);
       Diagnostics.popup(origin,home==null?"后台悬浮窗已获得焦点":"已在应用内打开");
     }
     if(home==null&&!focused[0]){
       main.postDelayed(()->{
         if(dialog==d&&!focused[0]&&!decor.hasWindowFocus()){
           dialog=null;showing=0;shownValue=null;shownCategory=null;shownInfo=null;
           try{d.dismiss();}catch(RuntimeException ignored){}
           boolean sent=!preview&&notifyFallback(item);
           if(retry<RETRY_MS.length){
             Diagnostics.popup(origin,(sent?"悬浮窗被暂屏蔽，已发通知并将重试 (":"悬浮窗未获焦点，将自动重试 (")+(retry+1)+"/"+RETRY_MS.length+")");
             scheduleRetry(retryTarget,retry,preview);
           }else{
             Diagnostics.popup(origin,sent?"悬浮窗多次未获焦点，已发横幅通知提醒（也可回首页处理）":"窗口未获得焦点，请检查后台弹出界面权限");
           }
         }
       },1400);
     }
   }
   shownValue=value;shownCategory=category;shownInfo=info;
   int close=timeout();
   form.setOnTouchListener((view,event)->{interacting[0]=true;return false;});
   for(View field:new View[]{value,note})field.setOnTouchListener((view,event)->{interacting[0]=true;return false;});
   category.setOnTouchListener((view,event)->{interacting[0]=true;touchedCat[0]=true;return false;});
   if(close>0&&(!manual||preview))main.postDelayed(()->{
     if(dialog==d&&!interacting[0]&&focused[0]){closedByUser[0]=true;d.dismiss();}
   },close);
   if(!preview)ignore.setOnClickListener(v->{
     closedByUser[0]=true;
     try{
       boolean ignored=book.resolve(item,false,0,"","");
       d.dismiss();refresh();
       Toast.makeText(app,ignored?"已忽略":"该记录已处理",Toast.LENGTH_SHORT).show();
     }catch(RuntimeException e){hint.setText("操作失败，请重试");}
   });
   confirm.setOnClickListener(v->{
     String raw=value.getText().toString().trim();
     if(!raw.matches("[0-9]{1,7}(\\.[0-9]{1,2})?")){
       value.setError("请输入有效金额，最多两位小数");return;
     }
     String memo=note.getText().toString().trim();
     int hour=when.get(Calendar.HOUR_OF_DAY);
     String learned=memo.isEmpty()?"":book.memoCategory(memo,-1);
     String smartGuess=!learned.isEmpty()?learned:Smart.classify(memo,hour,false);
     String chosen;
     if(category.getSelectedItemPosition()==0){
       chosen=smartGuess;
     }else if(!manualCat[0]&&!memo.isEmpty()){
       chosen=!"其他".equals(smartGuess)?smartGuess:category.getSelectedItem().toString();
     }else{
       chosen=category.getSelectedItem().toString();
     }
     long cents=new BigDecimal(raw).movePointRight(2).longValueExact();
     confirm.setEnabled(false);confirm.setAlpha(0.55f);
     if(!preview){
       try{
         if(!book.resolve(item,true,cents,chosen,memo)){
           closedByUser[0]=true;d.dismiss();refresh();Toast.makeText(app,"该记录已处理",Toast.LENGTH_SHORT).show();return;
         }
       }catch(RuntimeException e){
         confirm.setEnabled(true);confirm.setAlpha(1f);hint.setTextColor(dangerInk);
         hint.setText("保存失败，请检查存储空间后重试");return;
       }
     }
     closedByUser[0]=true;
     interacting[0]=true;
     showing=0;
     receipt(d,form,scroll,book,item,cents,chosen,memo,preview,dp,dark,enteringLedger);
   });
 }
 static void success(String title,long cents,String category,String note){
   String msg=title+"  −¥"+displayAmount(cents)+"\n"+(note.trim().isEmpty()?category:note.trim());
   main.post(()->{
     if(app!=null&&!app.getSystemService(KeyguardManager.class).isDeviceLocked())
       Toast.makeText(app,msg,Toast.LENGTH_LONG).show();
   });
 }
 private static void receipt(Dialog d,LinearLayout form,ScrollView scroll,Book book,Inbox.Item item,
                             long cents,String category,String note,boolean preview,int dp,boolean dark,boolean[] enteringLedger){
   Context context=form.getContext();
   android.view.inputmethod.InputMethodManager keyboard=context.getSystemService(android.view.inputmethod.InputMethodManager.class);
   if(keyboard!=null)keyboard.hideSoftInputFromWindow(form.getWindowToken(),0);
   form.removeAllViews();
   form.setGravity(Gravity.CENTER_HORIZONTAL);
   int green=dark?0xff4fc09b:0xff11614e,badgeBg=dark?0xff1f3b32:0xffe2f3e6;
   int ink=dark?0xffe6f1ec:0xff15392f,sub=dark?0xff92a89f:0xff47675e;
   TextView status=label(context,preview?"✓  模拟成功 · 未入账":"✓  记账成功",green,17,true);
   status.setBackground(round(badgeBg,dp));status.setPadding(dp,dp/3,dp,dp/3);
   form.addView(status);
   TextView amountView=label(context,(cents>0?"−¥":"¥")+displayAmount(cents),ink,30,true);
   amountView.setPadding(0,dp/2,0,dp/4);form.addView(amountView);
   TextView detail=label(context,note.isEmpty()?category:note,ink,17,true);
   detail.setGravity(Gravity.CENTER);detail.setMaxLines(3);
   detail.setEllipsize(android.text.TextUtils.TruncateAt.END);form.addView(detail);
   String source=item.source+(note.isEmpty()?"":" · "+category);
   TextView summary=label(context,source+" · 本月已支出 ¥"+displayAmount(book.monthSpent()),sub,14,false);
   summary.setGravity(Gravity.CENTER);summary.setPadding(0,dp/2,0,0);form.addView(summary);
   LinearLayout actions=new LinearLayout(context);
   actions.setGravity(Gravity.CENTER_VERTICAL);
   actions.setPadding(0,dp,0,0);
   TextView close=label(context,"关闭",sub,15,false);
   TextView enter=label(context,"进入小账本",dark?0xff092c22:0xffffffff,16,true);
   close.setBackground(ripple(0x22888888,null,dp*2));
   enter.setBackground(ripple(0x33ffffff,round(green,dp*2),dp*2));
   for(TextView button:new TextView[]{close,enter}){
     button.setGravity(Gravity.CENTER);
     actions.addView(button,new LinearLayout.LayoutParams(0,dp*5/2,button==enter?2:1));
   }
   form.addView(actions,new LinearLayout.LayoutParams(-1,-2));
   close.setOnClickListener(v->d.dismiss());
   enter.setOnClickListener(v->{
     enteringLedger[0]=true;
     d.dismiss();
     long stamp=preview?-1L:item.stamp;
     if(foreground!=null){foreground.openLedger(stamp);return;}
     try{
       app.startActivity(new Intent(app,Home.class)
         .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP)
         .putExtra("open_ledger",true).putExtra("bill_stamp",stamp));
     }catch(RuntimeException e){Toast.makeText(app,"请手动打开小账本",Toast.LENGTH_SHORT).show();}
   });
   scroll.scrollTo(0,0);
   status.announceForAccessibility(status.getText()+" "+amountView.getText()+" "+detail.getText());
 }
}
