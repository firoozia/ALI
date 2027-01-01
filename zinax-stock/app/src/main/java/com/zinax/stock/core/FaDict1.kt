package com.zinax.stock.core

/** Common words, Home, sign-in, users, approvals, requests, undo. */
internal object FaDict1 {
    const val TEXT = """
Cancel ⇒ انصراف
Close ⇒ بستن
Save ⇒ ذخیره
Add ⇒ افزودن
Edit ⇒ ویرایش
Delete ⇒ حذف
Back ⇒ بازگشت
Next ⇒ بعدی
Yes ⇒ بله
No ⇒ خیر
OK ⇒ تأیید
Search ⇒ جستجو
Clear ⇒ پاک کردن
All ⇒ همه
Show ⇒ نمایش
Retry ⇒ تلاش دوباره
Skip ⇒ رد کردن
Later ⇒ بعداً
Name ⇒ نام
Note ⇒ یادداشت
Reason ⇒ دلیل
Print ⇒ چاپ
Reprint ⇒ چاپ دوباره
Move ⇒ جابه‌جایی
Label ⇒ لیبل
Remainder ⇒ لیبل باقی‌مانده
Unlock ⇒ باز کردن قفل
Lock ⇒ قفل
Admin ⇒ مدیر
User ⇒ کاربر
Zinax Stock ⇒ زیناکس استوک
Receive ⇒ ورود کالا
Ship out ⇒ خروج کالا
Cut ⇒ برش
Stock ⇒ موجودی
Shipments ⇒ محموله‌ها
Reports ⇒ گزارش‌ها
Settings ⇒ تنظیمات
Requests ⇒ درخواست‌ها
My requests ⇒ درخواست‌های من
Requests ({}) ⇒ درخواست‌ها ({})
My requests ({}) ⇒ درخواست‌های من ({})
Sync now ⇒ همگام‌سازی
Send Excel ⇒ ارسال اکسل
Send as text ⇒ ارسال به‌صورت متن
Send report ⇒ ارسال گزارش
Only admins, or users allowed to receive, can do this ⇒ فقط مدیر یا کاربری که اجازه‌ی ورود کالا دارد می‌تواند این کار را انجام دهد
Daily {} ⇒ روزانه {}
Off ⇒ خاموش
The app closed unexpectedly ⇒ برنامه ناگهان بسته شد
The last time, Zinax Stock closed by itself. Send this report (for example on WhatsApp) so the problem can be fixed. ⇒ دفعه‌ی قبل برنامه خودش بسته شد. این گزارش را بفرستید (مثلاً در واتس‌اپ) تا مشکل برطرف شود.
It contains only the error, the phone model and the app version. ⇒ فقط شامل خطا، مدل گوشی و نسخه‌ی برنامه است.
Sync failed ⇒ همگام‌سازی ناموفق بود
Sync failed {} ⇒ همگام‌سازی ناموفق بود {}
Sync failed {}: {} ⇒ همگام‌سازی ناموفق بود {1}: {2}
Synced {} · sent {} change(s) ⇒ همگام شد {1} · {2} تغییر ارسال شد
Syncing… ⇒ در حال همگام‌سازی…
{} · Admin ⇒ {} · مدیر
{} · User ⇒ {} · کاربر
Printer: {} ⇒ پرینتر: {}
No printer ⇒ بدون پرینتر
{} to sync ⇒ {} مورد برای همگام‌سازی
Open a pallet, print labels ⇒ باز کردن پالت و چاپ لیبل
Admin only ⇒ فقط مدیر
Scan or type a label ⇒ اسکن یا تایپ لیبل
Metres for a customer ⇒ متراژ برای مشتری
{} packages ⇒ {} بسته
{} codes ⇒ {} کد
{} code ⇒ {} کد
{} models ⇒ {} مدل
{} model ⇒ {} مدل
{} open ⇒ {} باز
{} full ⇒ {} کامل
None yet ⇒ هنوز نیست
Out, cuts, waste, in, moved ⇒ خروج، برش، دورریز، ورود، جابه‌جایی
Last receive {} ⇒ آخرین ورود {}
WhatsApp {} ⇒ واتس‌اپ {}
Open Google Sheet ⇒ باز کردن گوگل‌شیت
Google Sheet (set up in Settings) ⇒ گوگل‌شیت (در تنظیمات راه‌اندازی شود)
Not available here ⇒ اینجا در دسترس نیست
No fingerprint or face set up on this phone ⇒ روی این گوشی اثر انگشت یا چهره تنظیم نشده است
Use PIN ⇒ استفاده از رمز
Unlock Zinax Stock ⇒ باز کردن قفل زیناکس استوک
Sign in as {} ⇒ ورود با نام {}
Locked. Pick your name and enter your PIN. ⇒ قفل است. نام خود را انتخاب و رمز را وارد کنید.
Fingerprint or face · {} ⇒ اثر انگشت یا چهره · {}
PIN for {} ⇒ رمز {}
PIN of {} ⇒ رمز {}
PIN ⇒ رمز
Wrong PIN ⇒ رمز اشتباه است
Too many wrong PINs. Wait 30 seconds. ⇒ رمز چند بار اشتباه وارد شد. ۳۰ ثانیه صبر کنید.
{} ({} s) ⇒ {1} ({2} ثانیه)
Forgot PIN? ⇒ رمز را فراموش کرده‌اید؟
Sync to get new users ⇒ همگام‌سازی برای گرفتن کاربران جدید
Set a new PIN ⇒ تعیین رمز جدید
Needs the admin code from the Apps Script log (run setup to see it) and internet. ⇒ به کد مدیر از لاگ Apps Script (برای دیدنش setup را اجرا کنید) و اینترنت نیاز دارد.
Admin code ⇒ کد مدیر
New PIN ({}–{} digits) ⇒ رمز جدید ({1} تا {2} رقم)
New PIN again ⇒ تکرار رمز جدید
Could not check the code ⇒ بررسی کد ممکن نشد
Save PIN ⇒ ذخیره‌ی رمز
Set up users ⇒ راه‌اندازی کاربران
From this version everyone signs in with a PIN. Admins approve undo and delete, receive goods and change settings. ⇒ از این نسخه همه با رمز وارد می‌شوند. مدیرها لغو و حذف را تأیید می‌کنند، کالا را وارد می‌کنند و تنظیمات را تغییر می‌دهند.
1. Google Sheet ⇒ ۱. گوگل‌شیت
Web app URL (…/exec) ⇒ آدرس وب‌اپ (…/exec)
Token ⇒ توکن
. No users in the sheet yet. ⇒ . هنوز کاربری در شیت نیست.
Get users from the sheet ⇒ گرفتن کاربران از شیت
If an admin already set up users on another phone, this is all you need. ⇒ اگر مدیری قبلاً روی گوشی دیگر کاربران را ساخته، همین کافی است.
2. Or create the first admin ⇒ ۲. یا اولین مدیر را بسازید
Your name ⇒ نام شما
PIN ({}–{} digits) ⇒ رمز ({1} تا {2} رقم)
PIN again ⇒ تکرار رمز
The PINs are not the same ⇒ دو رمز یکی نیستند
Admin code from the Apps Script log ⇒ کد مدیر از لاگ Apps Script
In Apps Script run setup once; the log shows the token and the admin code. ⇒ در Apps Script یک بار setup را اجرا کنید؛ لاگ توکن و کد مدیر را نشان می‌دهد.
Could not create the admin ⇒ ساخت مدیر ممکن نشد
Create admin and sign in ⇒ ساخت مدیر و ورود
Users ⇒ کاربران
Add user ⇒ افزودن کاربر
Edit {} ⇒ ویرایش {}
Shared with every phone and the Users tab of the sheet. Users can ship out, cut, move and print; ⇒ بین همه‌ی گوشی‌ها و تب Users شیت مشترک است. کاربران می‌توانند خروج، برش، جابه‌جایی و چاپ انجام دهند؛
their undo and delete wait for an admin. Turn on Can receive for users who receive goods. ⇒ لغو و حذف آن‌ها منتظر مدیر می‌ماند. برای کاربرانی که کالا وارد می‌کنند «اجازه‌ی ورود کالا» را روشن کنید.
can receive ⇒ اجازه‌ی ورود کالا
turned off ⇒ غیرفعال
Can receive goods and print labels ⇒ اجازه‌ی ورود کالا و چاپ لیبل
Active (can sign in) ⇒ فعال (می‌تواند وارد شود)
{} added. Tell them their PIN. ⇒ {} اضافه شد. رمزش را به او بگویید.
New PIN for {} ⇒ رمز جدید برای {}
PIN changed for {} ⇒ رمز {} عوض شد
PIN changed ⇒ رمز عوض شد
Current PIN ⇒ رمز فعلی
Current PIN is wrong ⇒ رمز فعلی اشتباه است
Admin approves now ⇒ مدیر همین حالا تأیید می‌کند
Ask an admin ⇒ درخواست از مدیر
Only an admin can do this. Nothing changes until an admin approves; they get a notification. ⇒ فقط مدیر می‌تواند این کار را بکند. تا مدیر تأیید نکند چیزی عوض نمی‌شود؛ برای او اعلان می‌رود.
Reason (optional) ⇒ دلیل (اختیاری)
No admin on this phone yet. Sync and try again. ⇒ هنوز مدیری روی این گوشی نیست. همگام‌سازی کنید و دوباره امتحان کنید.
Done, approved by {} ⇒ انجام شد، تأیید {}
 · new open roll {} ⇒  · رول باز جدید {}
Could not do it ⇒ انجام نشد
Approve and {} ⇒ تأیید و {}
Send to admin ⇒ ارسال به مدیر
Send instead ⇒ به‌جایش ارسال کن
Admin is here ⇒ مدیر اینجاست
Sent to the admins. It happens when one approves. ⇒ برای مدیرها فرستاده شد. وقتی یکی تأیید کند انجام می‌شود.
Sent to the admins. It happens when one approves ⇒ برای مدیرها فرستاده شد. وقتی یکی تأیید کند انجام می‌شود
Could not send ⇒ ارسال نشد
Already {} by {} ⇒ قبلاً توسط {2} {1} شد
approved ⇒ تأیید
rejected ⇒ رد
Undo and delete asked by users. Approving does it now, in your name. ⇒ لغو و حذفی که کاربران خواسته‌اند. با تأیید، همین حالا به نام شما انجام می‌شود.
Your undo and delete requests. ⇒ درخواست‌های لغو و حذف شما.
Undo and delete requests waiting for an admin, and their answers ⇒ درخواست‌های لغو و حذف منتظر مدیر و پاسخ آن‌ها
Waiting ({}) ⇒ منتظر ({})
Nothing waiting. ⇒ چیزی منتظر نیست.
Approve ⇒ تأیید
Reject ⇒ رد
Waiting for an admin ⇒ منتظر مدیر
Waiting for admin ⇒ منتظر مدیر
Answered ⇒ پاسخ داده‌شده
Approved ⇒ تأیید شد
Rejected ⇒ رد شد
Approved by {} ⇒ تأیید توسط {}
Rejected by {} ⇒ رد توسط {}
Approved and done ⇒ تأیید و انجام شد
Approved and done · new open roll {} ⇒ تأیید و انجام شد · رول باز جدید {}
Rejected ⇒ رد شد
Approve? ⇒ تأیید شود؟
Reject? ⇒ رد شود؟
This is done now, in your name. ⇒ این کار همین حالا به نام شما انجام می‌شود.
Note for {} (optional) ⇒ یادداشت برای {} (اختیاری)
Approval needed · {} ⇒ نیاز به تأیید · {}
Undo this {}? ⇒ این {} لغو شود؟
Undo {} ⇒ لغو {}
Undo ⇒ لغو
ship-out ⇒ خروج
cut ⇒ برش
write-off ⇒ دورریز
damage report ⇒ گزارش خرابی
undo ship-out ⇒ لغو خروج
undo cut ⇒ لغو برش
undo write-off ⇒ لغو دورریز
undo damage report ⇒ لغو گزارش خرابی
delete ⇒ حذف
save ⇒ ذخیره
report damage ⇒ ثبت خرابی
becomes a new open roll with its own label (printed after the undo) and leaves the reports. ⇒ به یک رول باز جدید با لیبل مخصوص خودش تبدیل می‌شود (بعد از لغو چاپ می‌شود) و از گزارش‌ها کنار می‌رود.
goes back into stock and leaves the reports. A part of a roll becomes a new open roll with its own label. ⇒ به موجودی برمی‌گردد و از گزارش‌ها کنار می‌رود. بخشی از یک رول به یک رول باز جدید با لیبل مخصوص خودش تبدیل می‌شود.
The sheet keeps the {} with an UNDO line showing who cancelled it. ⇒ شیت {} را با یک ردیف UNDO که نشان می‌دهد چه کسی لغوش کرده نگه می‌دارد.
"""
}
