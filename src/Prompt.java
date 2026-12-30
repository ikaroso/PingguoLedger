package cn.muyu.ledger;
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
 private static AlertDialog dialog;
 private static long showing;
 private static Context app;
 static void init(Context context){app=context.getApplicationContext();}
 static boolean enabled(Context c){return c.getSharedPreferences("options",0).getBoolean("prompt",true);}
 static void resume(Home h){
   init(h);foreground=h;
   main.postDelayed(()->{if(foreground==h)show(false,false);},400);
 }
 static void pause(Home h){
   if(foreground==h)foreground=null;
   if(dialog!=null&&dialog.getOwnerActivity()==h)dialog.dismiss();
 }
 static void later(){main.postDelayed(()->{refresh();show(false,false);},4200);}
 private static String previewSource="微信";
 private static final Runnable previewTask=()->show(true,true);
 static void previewLater(Context c,int channel){
   previewSource=channel==0?"微信":"支付宝";
   init(c);main.removeCallbacks(previewTask);
   if(enabled(app))main.postDelayed(previewTask,4200);
 }
 static void refresh(){
   if(foreground!=null)foreground.web.evaluateJavascript("window.refresh && refresh()",null);
 }
 static void sync(){
   main.post(()->{
     if(app==null)return;
     if(dialog!=null&&showing>0){
       Book.Item item=Book.of(app).next();
       if(item==null||item.id!=showing)dialog.dismiss();
     }
     refresh();
   });
 }
 static void show(boolean manual,boolean preview){
   if(app==null||dialog!=null||(!manual&&!enabled(app)))return;
   Home home=preview&&Settings.canDrawOverlays(app)?null:foreground;
   if(home==null&&(!Settings.canDrawOverlays(app)||app.getSystemService(KeyguardManager.class).isDeviceLocked()
       ||!app.getSystemService(PowerManager.class).isInteractive()))return;
   Book book=Book.of(app);
   Book.Item item=preview?new Book.Item(-1,previewSource,System.currentTimeMillis()):book.next();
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
   AlertDialog.Builder builder=new AlertDialog.Builder(context,android.R.style.Theme_Material_Light_Dialog_Alert);
   Context themed=builder.getContext();
   int dp=Math.round(20*app.getResources().getDisplayMetrics().density);
   LinearLayout form=new LinearLayout(themed);
   form.setOrientation(LinearLayout.VERTICAL);form.setPadding(dp,dp/2,dp,0);
   TextView info=new TextView(themed);
   info.setText(item.source+" · "+new SimpleDateFormat("MM月dd日 HH:mm",Locale.CHINA).format(new Date(item.stamp))+
     (preview?"\n小窗预览，不会写入账本":"\n付款金额未能确认，请核对后填写。"));
   info.setTextColor(0xff47675e);info.setTextSize(15);form.addView(info);
   EditText value=new EditText(themed);
   value.setHint("¥  0.00");value.setTextSize(28);value.setTextColor(0xff135e4d);
   value.setSingleLine();value.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL);
   form.addView(value);
   Spinner category=new Spinner(themed);
   ArrayAdapter<String> adapter=new ArrayAdapter<>(themed,android.R.layout.simple_spinner_item,
     new String[]{"自动分类","餐饮","交通","购物","居家","娱乐","医疗","学习","其他"});
   adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
   category.setAdapter(adapter);form.addView(category,-1,dp*2);
   EditText note=new EditText(themed);
   note.setHint("备注（选填）");note.setSingleLine();note.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(80)});
   form.addView(note);
   Calendar when=Calendar.getInstance();when.setTimeInMillis(item.stamp);
   TextView hint=new TextView(themed);
   hint.setTextColor(0xff135e4d);form.addView(hint);
   note.addTextChangedListener(new android.text.TextWatcher(){
     public void beforeTextChanged(CharSequence s,int start,int count,int after){}
     public void onTextChanged(CharSequence s,int start,int before,int count){}
     public void afterTextChanged(android.text.Editable text){
       String guess=Smart.classify(text.toString(),when.get(Calendar.HOUR_OF_DAY),false);
       hint.setText(text.length()==0?"":"备注建议 · "+guess);
     }
   });
   ScrollView scroll=new ScrollView(themed);scroll.addView(form);
   AlertDialog d=builder.setTitle("曼波记账 · "+(preview?"模拟补记":"补记支出")).setView(scroll)
     .setNegativeButton("稍后",null).setNeutralButton("忽略",null).setPositiveButton(preview?"关闭预览":"保存",null).create();
   if(home!=null)d.setOwnerActivity(home);
   else d.getWindow().setType(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY);
   d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
   d.setOnDismissListener(x->{if(dialog==d){dialog=null;showing=0;}});
   try{d.show();}catch(RuntimeException e){Diagnostics.log(item.source,false,"小窗不可用，请打开账本补记");return;}
   dialog=d;showing=item.id;
   if(home==null)main.postDelayed(()->{if(dialog==d)d.dismiss();},preview?20000:60000);
   for(int which:new int[]{-1,-2,-3})d.getButton(which).setTextColor(0xff135e4d);
   if(preview)return;
   d.getButton(-3).setOnClickListener(v->finish(d,book,item,0,"",""));
   d.getButton(-1).setOnClickListener(v->{
     String raw=value.getText().toString().trim();
     if(!raw.matches("[0-9]{1,7}(\\.[0-9]{1,2})?")||new BigDecimal(raw).signum()<=0){
       value.setError("请输入正数，最多两位小数");return;
     }
     String memo=note.getText().toString().trim();
     String chosen=category.getSelectedItemPosition()==0?Smart.classify(memo,when.get(Calendar.HOUR_OF_DAY),false):category.getSelectedItem().toString();
     finish(d,book,item,new BigDecimal(raw).movePointRight(2).longValueExact(),chosen,memo);
   });
 }
 private static void finish(AlertDialog d,Book book,Book.Item item,long cents,String category,String note){
   try{
     boolean ok=book.resolve(item,cents,category,note);
     d.dismiss();refresh();
     Toast.makeText(app,!ok?"该记录已处理":cents>0?"已补记":"已忽略",Toast.LENGTH_SHORT).show();
     if(foreground!=null)main.postDelayed(()->show(false,false),350);
   }catch(RuntimeException e){Toast.makeText(app,"保存失败，请检查存储空间",Toast.LENGTH_SHORT).show();}
 }
}
