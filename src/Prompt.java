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
 private static Home foreground;
 private static Dialog dialog;
 private static long showing;
 private static volatile Context app;
 private static EditText shownValue;
 private static Spinner shownCategory;
 private static TextView shownInfo;
 private static SharedPreferences options(){return app.getSharedPreferences("options",0);}
 static boolean review(){return options().getBoolean("review",true);}
 static int delay(){return options().getInt("delayMs",200);}
 static int timeout(){return options().getInt("timeoutMs",0);}
 static void configure(boolean review,int wait,int close){
   options().edit().putBoolean("review",review).putInt("delayMs",Math.max(0,Math.min(60000,wait)))
     .putInt("timeoutMs",Math.max(0,Math.min(600000,close))).apply();
   main.post(()->show(false,false));
 }
 static String amount(long cents){return BigDecimal.valueOf(cents,2).toPlainString();}
 private static void select(Spinner spinner,String category){
   for(int i=0;i<spinner.getCount();i++)if(category.equals(spinner.getItemAtPosition(i)))spinner.setSelection(i);
 }
 static void updated(long id){
   main.post(()->{
     if(dialog!=null&&showing==id){
       Inbox.Item item=Book.of(app).item(id);
       if(item!=null&&shownValue.length()==0){
         shownValue.setText(amount(item.cents));
         if(shownCategory.getSelectedItemPosition()==0)select(shownCategory,item.category);
         shownInfo.setText(info(item,false));
       }
     }
     refresh();
   });
 }
 static String info(Inbox.Item item,boolean preview){
   return item.source+" · "+new SimpleDateFormat("MM月dd日 HH:mm",Locale.CHINA).format(new Date(item.stamp))+
     (preview?"\n小窗预览，不会写入账本":item.cents>0?"\n已填入识别结果，请核对后确认。":"\n付款金额未能确认，请核对后填写。");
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
 static void resume(Home h){
   init(h);foreground=h;
   main.post(()->{
     if(foreground!=h)return;
     if(dialog!=null&&showing>0&&dialog.getOwnerActivity()==null&&!dialog.getWindow().getDecorView().hasWindowFocus()){
       Dialog stale=dialog;
       dialog=null;showing=0;shownValue=null;shownCategory=null;shownInfo=null;
       stale.dismiss();
     }
     show(false,false);
   });
 }
 static void pause(Home h){
   if(foreground==h)foreground=null;
   if(dialog!=null&&dialog.getOwnerActivity()==h)dialog.dismiss();
 }
 static void later(long id){
   // The handler already measured the delay. Do not gate the same event on wall-clock time again.
   main.postDelayed(()->{refresh();attempt(-id,0,false);},delay());
 }
 static void resumeQueue(){main.post(()->show(false,false));}
 private static void attempt(long key,int retry,boolean test){
   if(app==null||(!test&&!enabled(app)))return;
   Inbox.Item item=test?sample:Book.of(app).item(key);
   if(item==null)return;
   String source=test?"后台测试":item.source;
   if(dialog!=null){
     if(showing!=item.id)Diagnostics.popup(source,"有其他窗口，排队等待");
     return;
   }
   if(foreground==null){
     if(app.getSystemService(KeyguardManager.class).isDeviceLocked()||
        !app.getSystemService(PowerManager.class).isInteractive()){
       Diagnostics.popup(source,"屏幕锁定或熄屏，等待解锁");
       return;
     }
     if(!Settings.canDrawOverlays(app)){
       Diagnostics.popup(source,"后台无法使用悬浮窗，请检查权限");
     }else{
       try{show(false,test,key);}
       catch(RuntimeException e){Diagnostics.popup(source,"后台弹窗失败 · "+e.getClass().getSimpleName());}
     }
   }else show(false,test,key);
   if(dialog==null){
     if(retry<2)main.postDelayed(()->attempt(key,retry+1,test),retry==0?1200:3000);
     else Diagnostics.popup(source,"未能打开窗口，请在首页处理");
   }
 }
 static void backgroundTest(Home h){
   if(dialog!=null)return;
   sample=new Inbox.Item(-1,"支付宝",System.currentTimeMillis(),1280,"购物",true);
   h.moveTaskToBack(true);
   main.removeCallbacks(previewTask);
   main.postDelayed(()->attempt(-1,0,true),3000);
 }
 private static Inbox.Item sample;
 static void preview(){
   sample=new Inbox.Item(-1,"支付宝",System.currentTimeMillis(),review()?1280:0,"购物",review());
   show(true,true);
 }
 private static final Runnable previewTask=()->show(true,true);
 static void previewLater(Context c,int channel,Rule.Result result){
   sample=new Inbox.Item(-1,channel==0?"微信":"支付宝",System.currentTimeMillis(),result.cents,result.category,review());
   init(c);main.removeCallbacks(previewTask);
   if(enabled(app))main.postDelayed(previewTask,delay());
 }
 static void refresh(){
   if(foreground!=null)foreground.web.evaluateJavascript("window.refresh && refresh()",null);
 }
 static void sync(){
   main.post(()->{
     if(app==null)return;
     if(dialog!=null&&showing>0){
       Inbox.Item item=Book.of(app).item(showing);
       if(item==null||item.id!=showing)dialog.dismiss();
     }
     refresh();
   });
 }
 static void show(boolean manual,boolean preview){show(manual,preview,0);}
 private static android.graphics.drawable.GradientDrawable round(int color,int radius){
   android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();
   bg.setColor(color);bg.setCornerRadius(radius);return bg;
 }
 private static TextView label(Context c,String text,int color,int size,boolean bold){
   TextView t=new TextView(c);t.setText(text);t.setTextColor(color);t.setTextSize(size);
   if(bold)t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
   return t;
 }
 static void show(boolean manual,boolean preview,long id){
   if(app==null||dialog!=null||(!manual&&!enabled(app)))return;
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
     android.view.Display display=app.getSystemService(android.hardware.display.DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
     if(display==null)return;
     context=app.createDisplayContext(display).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,null);
   }
   Dialog d=new Dialog(context,android.R.style.Theme_Material_Light_Dialog_NoActionBar);
   if(home!=null)d.setOwnerActivity(home);
   else d.getWindow().setType(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY);
   Context themed=d.getContext();
   int dp=Math.round(20*app.getResources().getDisplayMetrics().density);
   int ink=0xff15392f,green=0xff11614e;
   FrameLayout stack=new FrameLayout(themed);
   LinearLayout form=new LinearLayout(themed);
   form.setOrientation(LinearLayout.VERTICAL);form.setPadding(dp,dp*5/4,dp,dp);
   form.setBackground(round(0xfffffdf8,dp*5/4));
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
   TextView spent=label(themed,"本月已支出    ¥ "+amount(book.monthSpent()),green,15,true);
   spent.setBackground(round(0xffe2f3e6,dp/2));spent.setPadding(dp*2/3,dp/2,dp/2,dp/2);
   LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(-1,-2);
   sp.topMargin=dp/2;sp.bottomMargin=dp/3;
   form.addView(spent,sp);
   TextView info=new TextView(themed);
   info.setText(info(item,preview));
   info.setTextColor(0xff47675e);info.setTextSize(13);form.addView(info);
   EditText value=new EditText(themed);
   value.setTextSize(28);value.setTextColor(0xff135e4d);value.setHintTextColor(0xff93a8a0);
   value.setBackground(null);value.setPadding(dp/4,dp/3,dp/3,dp/3);
   value.setSingleLine();value.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL);
   if(item.cents>0)value.setText(amount(item.cents));
   LinearLayout cash=new LinearLayout(themed);
   cash.setGravity(Gravity.CENTER_VERTICAL);
   cash.setBackground(round(0xfff2f5f0,dp*2/3));cash.setPadding(dp*2/3,dp/6,dp/2,dp/6);
   cash.addView(label(themed,"¥ ",green,22,true));value.setHint("0.00");
   cash.addView(value,new LinearLayout.LayoutParams(0,-2,1));
   LinearLayout.LayoutParams fieldGap=new LinearLayout.LayoutParams(-1,-2);
   fieldGap.topMargin=dp/2;
   form.addView(cash,fieldGap);
   Spinner category=new Spinner(themed);
   ArrayAdapter<String> adapter=new ArrayAdapter<>(themed,android.R.layout.simple_spinner_item,
     new String[]{"自动分类","餐饮","交通","购物","居家","娱乐","医疗","学习","其他"});
   adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
   category.setAdapter(adapter);if(item.cents>0)select(category,item.category);
   category.setBackground(round(0xfff2f5f0,dp*2/3));category.setPadding(dp/2,0,dp/2,0);
   LinearLayout.LayoutParams spinGap=new LinearLayout.LayoutParams(-1,dp*11/5);
   spinGap.topMargin=dp/2;
   form.addView(category,spinGap);
   EditText note=new EditText(themed);
   note.setHint("备注（选填）");note.setHintTextColor(0xff8fa39b);note.setTextColor(ink);
   note.setBackground(round(0xfff2f5f0,dp*2/3));note.setPadding(dp*2/3,dp/2,dp*2/3,dp/2);
   note.setSingleLine();note.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(80)});
   form.addView(note,fieldGap);
   Calendar when=Calendar.getInstance();when.setTimeInMillis(item.stamp);
   TextView hint=new TextView(themed);
   hint.setTextColor(0xff135e4d);hint.setPadding(dp/4,dp/3,0,0);form.addView(hint);
   note.addTextChangedListener(new android.text.TextWatcher(){
     public void beforeTextChanged(CharSequence s,int start,int count,int after){}
     public void onTextChanged(CharSequence s,int start,int before,int count){}
     public void afterTextChanged(android.text.Editable text){
       String guess=Smart.classify(text.toString(),when.get(Calendar.HOUR_OF_DAY),false);
       hint.setText(text.length()==0?"":"备注建议 · "+guess);
     }
   });
   LinearLayout actions=new LinearLayout(themed);
   actions.setGravity(Gravity.CENTER_VERTICAL);
   TextView ignore=label(themed,"忽略",0xffa04d3c,15,false);
   TextView later=label(themed,"稍后",0xff516b61,15,false);
   TextView confirm=label(themed,preview?"模拟确认":"确认记账",0xffffffff,16,true);
   confirm.setBackground(round(green,dp*2));
   for(TextView action:new TextView[]{ignore,later,confirm}){
     action.setGravity(Gravity.CENTER);action.setOnClickListener(v->d.dismiss());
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
   d.setOnDismissListener(x->{
     if(dialog==d){
       dialog=null;showing=0;shownValue=null;shownCategory=null;shownInfo=null;
       if(!preview)book.defer(item.id);
       main.post(()->show(false,false));
     }
   });
   String origin=preview?"后台测试":item.source;
   try{d.show();}catch(RuntimeException e){Diagnostics.popup(origin,"小窗不可用 · "+e.getClass().getSimpleName());return;}
   dialog=d;showing=item.id;
   if(!preview||id<0){
     View decor=d.getWindow().getDecorView();
     boolean[] focused={false};
     decor.getViewTreeObserver().addOnWindowFocusChangeListener(hasFocus->{
       if(hasFocus&&!focused[0]&&dialog==d){
         focused[0]=true;
         Diagnostics.popup(origin,home==null?"后台悬浮窗已获得焦点":"已在应用内打开");
       }
     });
     main.postDelayed(()->{
       if(dialog==d&&!focused[0]&&!decor.hasWindowFocus())
         Diagnostics.popup(origin,"窗口未获得焦点，请在首页核对");
     },1600);
   }
   shownValue=value;shownCategory=category;shownInfo=info;
   int close=timeout();
   boolean[] interacting={false};
   form.setOnTouchListener((view,event)->{interacting[0]=true;return false;});
   for(View field:new View[]{value,note,category})field.setOnTouchListener((view,event)->{interacting[0]=true;return false;});
   if(close>0&&(!manual||preview))main.postDelayed(()->{
     if(dialog==d&&!interacting[0])d.dismiss();
   },close);
   if(!preview)ignore.setOnClickListener(v->{
     try{
       boolean ignored=book.resolve(item,0,"","");
       d.dismiss();refresh();
       Toast.makeText(app,ignored?"已忽略":"该记录已处理",Toast.LENGTH_SHORT).show();
     }catch(RuntimeException e){hint.setText("操作失败，请重试");}
   });
   confirm.setOnClickListener(v->{
     String raw=value.getText().toString().trim();
     if(!raw.matches("[0-9]{1,7}(\\.[0-9]{1,2})?")||new BigDecimal(raw).signum()<=0){
       value.setError("请输入正数，最多两位小数");return;
     }
     String memo=note.getText().toString().trim();
     String chosen=category.getSelectedItemPosition()==0?Smart.classify(memo,when.get(Calendar.HOUR_OF_DAY),false):category.getSelectedItem().toString();
     long cents=new BigDecimal(raw).movePointRight(2).longValueExact();
     confirm.setEnabled(false);
     if(!preview){
       try{
         if(!book.resolve(item,cents,chosen,memo)){
           d.dismiss();refresh();Toast.makeText(app,"该记录已处理",Toast.LENGTH_SHORT).show();return;
         }
       }catch(RuntimeException e){
         confirm.setEnabled(true);hint.setTextColor(0xffa04d3c);
         hint.setText("保存失败，请检查存储空间后重试");return;
       }
     }
     interacting[0]=true;
     showing=0;
     receipt(d,form,scroll,book,item,cents,chosen,memo,preview,dp);
     if(!preview)refresh();
   });
 }
 static void success(String title,long cents,String category,String note){
   String msg=title+"  −¥"+amount(cents)+"\n"+(note.trim().isEmpty()?category:note.trim());
   main.post(()->{
     if(app!=null&&!app.getSystemService(KeyguardManager.class).isDeviceLocked())
       Toast.makeText(app,msg,Toast.LENGTH_LONG).show();
   });
 }
 private static void receipt(Dialog d,LinearLayout form,ScrollView scroll,Book book,Inbox.Item item,
                             long cents,String category,String note,boolean preview,int dp){
   Context context=form.getContext();
   android.view.inputmethod.InputMethodManager keyboard=context.getSystemService(android.view.inputmethod.InputMethodManager.class);
   if(keyboard!=null)keyboard.hideSoftInputFromWindow(form.getWindowToken(),0);
   form.removeAllViews();
   form.setGravity(Gravity.CENTER_HORIZONTAL);
   int green=0xff11614e;
   TextView status=label(context,preview?"✓  模拟成功 · 未入账":"✓  记账成功",green,17,true);
   status.setBackground(round(0xffe2f3e6,dp));status.setPadding(dp,dp/3,dp,dp/3);
   form.addView(status);
   TextView amountView=label(context,"−¥"+amount(cents),0xff15392f,30,true);
   amountView.setPadding(0,dp/2,0,dp/4);form.addView(amountView);
   TextView detail=label(context,note.isEmpty()?category:note,0xff15392f,17,true);
   detail.setGravity(Gravity.CENTER);detail.setMaxLines(3);
   detail.setEllipsize(android.text.TextUtils.TruncateAt.END);form.addView(detail);
   String source=item.source+(note.isEmpty()?"":" · "+category);
   TextView summary=label(context,source+"     本月已支出 ¥"+amount(book.monthSpent()),0xff47675e,14,false);
   summary.setGravity(Gravity.CENTER);summary.setPadding(0,dp/2,0,0);form.addView(summary);
   form.setOnClickListener(v->d.dismiss());
   scroll.scrollTo(0,0);
   status.announceForAccessibility(status.getText()+" "+amountView.getText()+" "+detail.getText());
   main.postDelayed(()->{if(dialog==d)d.dismiss();},3000);
 }
}
