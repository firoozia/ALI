package com.zinax.stock.core

/** Messages and errors from the data layer, printer and sync, request summaries, report lines. */
internal object FaDict5 {
    const val TEXT = """
Enter the customer ⇒ مشتری را وارد کنید
Unknown label {} ⇒ لیبل {} شناخته نشد
{} was already shipped ⇒ {} قبلاً خارج شده بود
Enter a quantity above zero ⇒ مقداری بیشتر از صفر وارد کنید
Only {} {} left on {} ⇒ فقط {1} {2} روی {3} مانده است
Enter a length above zero ⇒ طولی بیشتر از صفر وارد کنید
Only {} left on {} ⇒ فقط {1} روی {2} مانده است
Short end ⇒ ته رول کوتاه
Ship-out not found ⇒ خروج پیدا نشد
Only ship-outs, cuts, waste and damage reports can be undone ⇒ فقط خروج، برش، دورریز و گزارش خرابی قابل لغو است
This was already undone ⇒ این قبلاً لغو شده است
Label {} not found ⇒ لیبل {} پیدا نشد
{} was deleted ⇒ {} حذف شده بود
Pick a reason ⇒ یک دلیل انتخاب کنید
Enter a code ⇒ کد را وارد کنید
Enter a unit ⇒ واحد را وارد کنید
Enter a name ⇒ نام را وارد کنید
{} {} is already in {} ⇒ {1} {2} از قبل در {3} هست
There is already a group called {} ⇒ از قبل گروهی به نام {} هست
Other cannot be removed ⇒ «سایر» را نمی‌شود حذف کرد
PIN must be {} to {} digits ⇒ رمز باید {1} تا {2} رقم باشد
There is already a user called {} ⇒ از قبل کاربری به نام {} هست
User not found ⇒ کاربر پیدا نشد
Keep at least one active admin ⇒ دست‌کم یک مدیر فعال باید بماند
Already waiting for an admin ⇒ قبلاً منتظر مدیر است
Nothing in stock to delete ⇒ چیزی در موجودی برای حذف نیست
Nothing would change ⇒ چیزی عوض نمی‌شود
Request not found ⇒ درخواست پیدا نشد
{}'s change has not reached this phone yet. Sync and try again. ⇒ تغییر {} هنوز به این گوشی نرسیده. همگام‌سازی کنید و دوباره امتحان کنید.
The damage details did not reach this phone. Update the Apps Script and sync. ⇒ جزئیات خرابی به این گوشی نرسید. Apps Script را به‌روز کنید و همگام‌سازی کنید.
The new values did not reach this phone. Update the Apps Script to 2.1.0 and sync. ⇒ مقدارهای جدید به این گوشی نرسید. Apps Script را به نسخه‌ی 2.1.0 به‌روز کنید و همگام‌سازی کنید.
Unknown request ⇒ درخواست ناشناخته
Undo {} {} of {} ({}) ⇒ لغو {1} {2} از {3} ({4})
Undo {} {} of {} ({}) to {} ⇒ لغو {1} {2} از {3} ({4}) برای {5}
Undo {} {} of {} ({}) (done by {}) ⇒ لغو {1} {2} از {3} ({4}) (انجام‌شده توسط {5})
Undo {} {} of {} ({}) to {} (done by {}) ⇒ لغو {1} {2} از {3} ({4}) برای {5} (انجام‌شده توسط {6})
{} (done by {}) ⇒ {1} (انجام‌شده توسط {2})
Damage {} of {} ({}): {} ⇒ خرابی {1} از {2} ({3}): {4}
Delete {} labels of {} ⇒ حذف {1} لیبل از {2}
Edit {}: {} ⇒ ویرایش {1}: {2}
Edit {} labels of {}: {} ⇒ ویرایش {1} لیبل از {2}: {3}
Category {} → {} ⇒ دسته {1} → {2}
Code {} → {} ⇒ کد {1} → {2}
Size {} → {} ⇒ سایز {1} → {2}
Unit {} → {} ⇒ واحد {1} → {2}
{} package ⇒ {} بسته
{} packages ⇒ {} بسته
{} ({} cut) ⇒ {1} ({2} برش)
Allow Nearby devices (Bluetooth) for Zinax Stock in Android settings. ⇒ در تنظیمات اندروید دسترسی «دستگاه‌های اطراف (بلوتوث)» را به زیناکس استوک بدهید.
This phone has no Bluetooth. ⇒ این گوشی بلوتوث ندارد.
Turn on Bluetooth and try again. ⇒ بلوتوث را روشن کنید و دوباره امتحان کنید.
Printer not found. Check it is on, in range and not printing for another phone. ⇒ پرینتر پیدا نشد. مطمئن شوید روشن است، در برد است و برای گوشی دیگری چاپ نمی‌کند.
No printer selected. Pick the XP-420B in Settings. ⇒ پرینتری انتخاب نشده. XP-420B را در تنظیمات انتخاب کنید.
No printer selected. Pick the XP-420B first. ⇒ پرینتری انتخاب نشده. اول XP-420B را انتخاب کنید.
Printing cancelled. ⇒ چاپ لغو شد.
Printing failed. ⇒ چاپ ناموفق بود.
Wait until printing has finished. ⇒ صبر کنید تا چاپ تمام شود.
Calibrating: the printer feeds a few labels and stops at the start of one. Then print a test label. ⇒ در حال کالیبره: پرینتر چند لیبل جلو می‌برد و سر یک لیبل می‌ایستد. بعد یک لیبل آزمایشی چاپ کنید.
Could not reach the printer. ⇒ به پرینتر وصل نشد.
Add the web app URL and token in Settings to sync. ⇒ برای همگام‌سازی آدرس وب‌اپ و توکن را در تنظیمات وارد کنید.
Add the web app URL and token first. ⇒ اول آدرس وب‌اپ و توکن را وارد کنید.
Unknown action ⇒ عملیات ناشناخته
Update the Apps Script to version 1.9.0 and deploy a new version first. ⇒ اول Apps Script را به نسخه‌ی 1.9.0 به‌روز کنید و یک نسخه‌ی جدید Deploy کنید.
Wrong admin code ⇒ کد مدیر اشتباه است
Wrong token. Copy it again from the Apps Script log. ⇒ توکن اشتباه است. دوباره از لاگ Apps Script کپی کنید.
The web app asks for a Google sign-in. In Apps Script set the deployment's "Who has access" to Anyone. ⇒ وب‌اپ ورود با گوگل می‌خواهد. در Apps Script گزینه‌ی «Who has access» را روی Anyone بگذارید.
The web app did not return data. Check the Web app URL in Settings and deploy a new version of the script. ⇒ وب‌اپ داده‌ای برنگرداند. آدرس وب‌اپ را در تنظیمات بررسی کنید و یک نسخه‌ی جدید از اسکریپت Deploy کنید.
Web app not found (404). In Apps Script open Deploy → Manage deployments, copy the Web app URL of the active deployment and paste it in Settings → Google Sheet. ⇒ وب‌اپ پیدا نشد (404). در Apps Script به Deploy ← Manage deployments بروید، آدرس وب‌اپ همان Deployment فعال را کپی کنید و در تنظیمات ← گوگل‌شیت بگذارید.
No access to the web app ({}). The deployment must run as Me with "Who has access" set to Anyone. ⇒ دسترسی به وب‌اپ نیست ({}). Deployment باید با «Me» اجرا شود و «Who has access» روی Anyone باشد.
Google is busy (429). The app tries again by itself in a minute. ⇒ گوگل مشغول است (429). برنامه یک دقیقه‌ی دیگر خودش دوباره امتحان می‌کند.
Google had a problem ({}). The app tries again by itself in a minute. ⇒ گوگل مشکل داشت ({}). برنامه یک دقیقه‌ی دیگر خودش دوباره امتحان می‌کند.
The web app answered with error {} ⇒ وب‌اپ با خطای {} پاسخ داد
Bad request ⇒ درخواست نامعتبر
Shipment name ⇒ نام محموله
Manual ⇒ دستی
{} of {} ⇒ {1} از {2}
Delete {} ⇒ حذف {}
Receive by scan ⇒ ورود با اسکن
No supplier-labelled list yet. Import the carton labels file with Receive → Import a packing list first, then wait for it to sync to the other phones. ⇒ هنوز لیستی با لیبل تأمین‌کننده نیست. ابتدا فایل لیبل کارتن‌ها را از «ورود کالا ← وارد کردن پکینگ لیست» وارد کنید و منتظر همگام‌سازی با گوشی‌های دیگر بمانید.
{} of {} cartons received ⇒ {1} از {2} کارتن دریافت شد
Scan cartons ⇒ اسکن کارتن‌ها
Not in any imported list. Check the list was imported and synced. ⇒ در هیچ لیست واردشده‌ای نیست. بررسی کنید لیست وارد و همگام شده باشد.
already received ⇒ قبلاً دریافت شده
Hide cartons not received ⇒ پنهان کردن کارتن‌های دریافت‌نشده
Show {} cartons not received ⇒ نمایش {} کارتن دریافت‌نشده
Count ⇒ شمارش
Stock count ⇒ انبارگردانی
Place to count ⇒ مکان شمارش
{}: {} packages in the app ⇒ {1}: {2} بسته در اپ
Scan labels ⇒ اسکن لیبل‌ها
already counted ⇒ قبلاً شمرده شده
not in this phone ⇒ در این گوشی نیست
recorded as shipped ⇒ ثبت‌شده به‌عنوان خارج‌شده
recorded as deleted ⇒ ثبت‌شده به‌عنوان حذف‌شده
recorded in {} ⇒ ثبت‌شده در {}
Found {} of {} ⇒ {1} از {2} پیدا شد
All found ⇒ همه پیدا شد
Extra {} ⇒ اضافه {}
Missing {} ⇒ گمشده {}
Move here ⇒ انتقال به اینجا
Look for missing packages in other places first: scanning them there shows them as extra. Remove only those that are really gone. ⇒ اول بسته‌های گمشده را در مکان‌های دیگر بگردید؛ اسکن آن‌ها در آنجا به‌عنوان اضافه نشان داده می‌شود. فقط آن‌هایی را حذف کنید که واقعاً نیستند.
Remove {} missing from stock ⇒ حذف {} گمشده از موجودی
Send count result ⇒ ارسال نتیجه شمارش
Finish and start a new count ⇒ پایان و شروع شمارش جدید
Start a new count? ⇒ شمارش جدید شروع شود؟
The {} labels scanned in {} will be cleared. ⇒ {1} لیبل اسکن‌شده در {2} پاک می‌شود.
Start new count ⇒ شروع شمارش جدید
Finish this count? ⇒ این شمارش تمام شود؟
Send the result first if you need it. The scanned list will be cleared. ⇒ اگر نتیجه را لازم دارید اول آن را بفرستید. فهرست اسکن‌شده پاک می‌شود.
Finish ⇒ پایان
Remove {} missing ⇒ حذف {} گمشده
Use this only for packages that are really gone. They leave stock and stay in the Items tab of the sheet marked VOID. ⇒ فقط برای بسته‌هایی که واقعاً نیستند. از موجودی خارج می‌شوند و در برگه Items شیت با علامت VOID می‌مانند.
History ⇒ تاریخچه
Shipped out ⇒ خارج شد
Left ⇒ باقی‌مانده
Place ⇒ محل
Shipment ⇒ محموله
Pallet ⇒ پالت
Received by ⇒ دریافت توسط
Scan a label ⇒ اسکن لیبل
Label history ⇒ تاریخچه لیبل
Scan a label to see its history ⇒ برای دیدن تاریخچه، لیبل را اسکن کنید
{} is not in this phone. Sync and scan again. ⇒ {} در این گوشی نیست. همگام‌سازی کنید و دوباره اسکن کنید.
open ⇒ باز
No history on this phone yet. Sync to get it. ⇒ هنوز تاریخچه‌ای در این گوشی نیست. برای دریافت، همگام‌سازی کنید.
Undone by {} ⇒ لغو شده توسط {}
phone {} ⇒ گوشی {}
No sheet backup yet. In Apps Script run setup once to start the nightly backup. ⇒ هنوز پشتیبانی از شیت گرفته نشده. در Apps Script یک بار setup را اجرا کنید تا پشتیبان شبانه شروع شود.
Last sheet backup {} ⇒ آخرین پشتیبان شیت {}
more than 2 days ago ⇒ بیش از 2 روز پیش
{} low stock ⇒ {} کمبود موجودی
Low stock ⇒ کمبود موجودی
Low stock: {} ⇒ کمبود موجودی: {}
Low stock · min {} ⇒ کمبود موجودی · حداقل {}
{} products have a minimum ⇒ {} کالا حداقل دارد
{} at or under it ⇒ {} در حد یا زیر آن
No minimums yet. Set Minimum stock on each product in Settings → Products & groups, or fill the MinQty column of the Products tab in the sheet. ⇒ هنوز حداقلی تعیین نشده. در Settings ← Products & groups برای هر کالا Minimum stock را بزنید، یا ستون MinQty برگه Products شیت را پر کنید.
Everything is above its minimum ⇒ همه کالاها بالای حداقل هستند
{} of min {} ⇒ {1} از حداقل {2}
Out of stock ⇒ تمام شده
{} {} left ⇒ {1} {2} مانده
short {} ⇒ کسری {}
Send the list ⇒ ارسال فهرست
Set minimums in Products ⇒ تعیین حداقل‌ها در Products
Minimum stock in {} (optional) ⇒ حداقل موجودی به {} (اختیاری)
At or under this the product shows as low stock. ⇒ در این مقدار یا کمتر، کالا کمبود موجودی نشان داده می‌شود.
New version {} ⇒ نسخه جدید {}
tap to download (now {}) ⇒ برای دانلود بزنید (نسخه فعلی {})
available ⇒ موجود
Phone {} not synced {} days ⇒ گوشی {1} {2} روز همگام نشده
Phones ⇒ گوشی‌ها
Phone {} ⇒ گوشی {}
Phone {} (this phone) ⇒ گوشی {} (همین گوشی)
last sync {} ⇒ آخرین همگام‌سازی {}
Customer return ⇒ برگشت از مشتری
Return ⇒ برگشت
Returns ⇒ برگشتی‌ها
returned ⇒ برگشت داده شد
Returned by customer ⇒ برگشت از مشتری
No ship-outs or cuts for this customer on this phone. ⇒ برای این مشتری در این گوشی خروج یا برشی نیست.
What came back from? ⇒ از کدام خروج برگشته؟
Choose the customer, then the ship-out or cut the material came from. ⇒ مشتری را انتخاب کنید، بعد خروج یا برشی که کالا از آن آمده.
Quantity returned ({}) ⇒ مقدار برگشتی ({})
Record return ⇒ ثبت برگشت
Choose another ⇒ انتخاب دیگری
Returned as new open roll {} ⇒ به‌عنوان رول باز جدید {} برگشت
printing its label ⇒ در حال چاپ لیبل
{} is back in stock with its own label ⇒ {} با همان لیبل به موجودی برگشت
Only {} of this can still come back ⇒ فقط {} از این قابل برگشت است
Only ship-outs and cuts can be returned ⇒ فقط خروج و برش قابل برگشت است
This was undone already ⇒ این قبلاً لغو شده است
Reserve ⇒ رزرو
Release ⇒ آزاد کردن
Reserved ⇒ رزرو شده
Reservation ⇒ رزرو
Reserved for ⇒ رزرو برای
Reserved for {} ⇒ رزرو برای {}
Reserve {} ⇒ رزرو {}
Released (was {}) ⇒ آزاد شد (قبلاً {})
Others see it is set aside and are warned before shipping or cutting it. ⇒ دیگران می‌بینند که کنار گذاشته شده و پیش از خروج یا برش هشدار می‌گیرند.
Reserved for {}. Ship it to someone else only if they agree. ⇒ رزرو برای {}. فقط با موافقت او برای کس دیگری خارج کنید.
Reserved for {}. Cut it for someone else only if they agree. ⇒ رزرو برای {}. فقط با موافقت او برای کس دیگری برش بزنید.
The result is saved to the Counts tab of the sheet. The scanned list will be cleared. ⇒ نتیجه در برگه Counts شیت ذخیره می‌شود. فهرست اسکن‌شده پاک می‌شود.
Amount changed in the sheet ⇒ مقدار در شیت تغییر کرد
{} min {} ⇒ {1} حداقل {2}
min {} ⇒ حداقل {}
Joint · split this roll in two ⇒ جوینت · تقسیم این رول به دو رول
Joint in {} ⇒ جوینت در {}
Joint ⇒ جوینت
Joints ⇒ جوینت‌ها
split off ⇒ جدا شد
Short piece ⇒ تکه کوتاه
What is it? ⇒ چیست؟
Length up to the joint ({}) ⇒ طول تا جوینت ({})
{} on this roll ⇒ {} روی این رول
Enter the length up to the joint. It becomes a new open roll with its own label and the rest stays on this roll. Nothing leaves stock. ⇒ طول تا جوینت را وارد کنید. این تکه یک رول باز جدید با لیبل خودش می‌شود و بقیه روی همین رول می‌ماند. چیزی از موجودی کم نمی‌شود.
This roll: {} ⇒ این رول: {}
New roll: {} ⇒ رول جدید: {}
Must be shorter than {} ⇒ باید کوتاه‌تر از {} باشد
Split roll ⇒ تقسیم رول
Roll split ⇒ رول تقسیم شد
Stick each label on its roll. ⇒ هر لیبل را روی رول خودش بچسبانید.
Print both labels ⇒ چاپ هر دو لیبل
Printing {} labels ⇒ چاپ {} لیبل
printing {} labels ⇒ در حال چاپ {} لیبل
Split {} ⇒ تقسیم {}
Split {}: {} left ⇒ تقسیم {1}: {2} مانده
new roll {} ⇒ رول جدید {}
The piece must be shorter than the {} on {} ⇒ تکه باید کوتاه‌تر از {1} روی {2} باشد
Piece split off (joint) ⇒ تکه جدا شد (جوینت)
Split from another roll ⇒ جدا شده از رول دیگر
Print both labels automatically when a roll is split at a joint ⇒ چاپ خودکار هر دو لیبل هنگام تقسیم رول در جوینت
Could not split ⇒ تقسیم انجام نشد
QR size on rolls ⇒ اندازه QR روی رول
For rolls with a narrow edge: on the roll and OPEN labels of the groups chosen below the QR prints smaller, in the middle of the label's height, so it sits flat on the edge and scans. The code, size, amount and label ID stay where they are. ⇒ برای رول‌هایی که لبه باریک دارند: روی لیبل رول و لیبل OPEN گروه‌های انتخاب‌شده در زیر، QR کوچک‌تر و در وسط ارتفاع لیبل چاپ می‌شود تا صاف روی لبه بنشیند و اسکن شود. کد، سایز، مقدار و شماره لیبل سر جای خودشان می‌مانند.
Full size: the QR at the top right, as on other labels. ⇒ اندازه کامل: QR بالا سمت راست، مثل بقیه لیبل‌ها.
{}%: QR {}, in the middle of the label's height. ⇒ {1}%: QR {2}، در وسط ارتفاع لیبل.
Groups printed at this size ⇒ گروه‌هایی که با این اندازه چاپ می‌شوند
Very small: if the phone struggles to scan, go up to 60%. ⇒ خیلی کوچک است: اگر گوشی سخت اسکن کرد، تا 60% بالا ببرید.
Tap a roll for its actions ⇒ برای کارهای هر رول روی آن بزنید
full ⇒ کامل
of {} ⇒ از {}
Search code, size, label ID or colour ⇒ جستجوی کد، سایز، شناسه‌ی لیبل یا رنگ
Nothing found ⇒ چیزی پیدا نشد
Nothing in stock on this phone. Sync to get it. ⇒ روی این گوشی موجودی نیست. برای گرفتن آن همگام‌سازی کنید.
Check the spelling, or look in all groups and places. ⇒ املای کد را بررسی کنید، یا در همه‌ی گروه‌ها و محل‌ها بگردید.
Show all stock ⇒ نمایش همه‌ی موجودی
All sizes ⇒ همه‌ی سایزها
No size ⇒ بدون سایز
Not synced yet ⇒ هنوز همگام نشده
Synced {} ⇒ همگام شد {}
For a customer ⇒ برای مشتری
Metres from a roll ⇒ چند متر از یک رول
Shipments, labels ⇒ محموله‌ها و لیبل‌ها
Scan rolls to a place ⇒ بردن رول‌ها با اسکن
{} waiting ⇒ {} در انتظار
Send stock list ⇒ ارسال فهرست موجودی
The Google Sheet is not set up yet. An admin does it in Settings. ⇒ گوگل‌شیت هنوز تنظیم نشده است. مدیر آن را در تنظیمات انجام می‌دهد.
Excel file ⇒ فایل اکسل
The whole stock ⇒ کل موجودی
Text message ⇒ پیام متنی
Stock, and today's ship-outs and cuts ⇒ موجودی، و خروج‌ها و برش‌های امروز
Its history, and ship, cut or move it ⇒ تاریخچه، خروج، برش یا جابه‌جایی آن
My PIN and lock ⇒ پین و قفل من
Printer and labels ⇒ پرینتر و لیبل‌ها
Label size ⇒ سایز لیبل
Print quality ⇒ کیفیت چاپ
Appearance and language ⇒ ظاهر و زبان
Daily stock reminder ⇒ یادآور روزانه‌ی موجودی
Places ⇒ محل‌ها
Cutting and customers ⇒ برش و مشتری‌ها
Google Sheet and phones ⇒ گوگل‌شیت و گوشی‌ها
Sync ⇒ همگام‌سازی
Products and groups ⇒ محصول‌ها و گروه‌ها
{} groups ⇒ {} گروه
1 place ⇒ 1 محل
{} places ⇒ {} محل
Never asks about a short end ⇒ هیچ‌وقت درباره‌ی ته رول نمی‌پرسد
Asks when less than {} is left ⇒ وقتی کمتر از {} بماند می‌پرسد
Locks after {} min without use ⇒ بعد از {} دقیقه بی‌کاری قفل می‌شود
Locks when leaving the app ⇒ با خروج از برنامه قفل می‌شود
Does not lock by itself ⇒ خودش قفل نمی‌شود
PIN, fingerprint, lock ⇒ پین، اثر انگشت، قفل
Warehouse ⇒ انبار
Management ⇒ مدیریت
Chosen ⇒ انتخاب شده
Choose one below ⇒ یکی را از پایین انتخاب کنید
Change ⇒ تغییر
gap {} mm ⇒ فاصله {} mm
Full size ⇒ اندازه‌ی کامل
Darkness {} ⇒ تیرگی {}
Speed {} ⇒ سرعت {}
Print automatically after ⇒ چاپ خودکار بعد از
Customer label ⇒ لیبل مشتری
Damage report ⇒ گزارش خرابی
DAMAGED label ⇒ لیبل DAMAGED
Undo of a cut ⇒ لغو برش
OPEN label for the new roll ⇒ لیبل OPEN برای رول جدید
Split at a joint ⇒ تقسیم از محل اتصال
Labels of both rolls ⇒ لیبل هر دو رول
Latest shipment ⇒ آخرین محموله
Open shipment ⇒ باز کردن محموله
Continue ⇒ ادامه
Check ⇒ بررسی
Other ways to receive ⇒ راه‌های دیگر ورود
Cartons the supplier already labelled ⇒ کارتن‌هایی که تأمین‌کننده لیبل زده
Import a packing list ⇒ وارد کردن پکینگ لیست
Excel or CSV file ⇒ فایل اکسل یا CSV
One item without a list ⇒ یک کالا بدون لیست
Earlier ⇒ قبلی‌ها
All shipments ⇒ همه‌ی محموله‌ها
Scan next ⇒ اسکن بعدی
Details ⇒ جزئیات
Emerald ⇒ زمردی
Teal ⇒ فیروزه‌ای
The camera stays open: point it at one label after another, then tap Done. ⇒ دوربین باز می‌ماند: آن را روی لیبل‌ها یکی پس از دیگری بگیرید و بعد «تمام» را بزنید.
Moving to {} ⇒ انتقال به {}
Counting {} ⇒ شمارش {}
Receiving ⇒ ورود کالا
{} moved ⇒ {} منتقل شد
Done ⇒ تمام
Light ⇒ چراغ
Not a Zinax label ⇒ لیبل زیناکس نیست
Point at one label after another ⇒ لیبل‌ها را یکی پس از دیگری جلوی دوربین بگیرید
Allow the camera so the app can scan labels. ⇒ دسترسی دوربین را بدهید تا برنامه لیبل‌ها را اسکن کند.
Allow camera ⇒ اجازه‌ی دوربین
Answering a request needs internet, so two admins do not do it twice. Try again when this phone can sync. ⇒ پاسخ به درخواست اینترنت لازم دارد تا دو مدیر یک کار را دو بار انجام ندهند. وقتی این گوشی توانست همگام شود دوباره امتحان کنید.
Another admin is answering this request now ⇒ مدیر دیگری همین حالا در حال پاسخ به این درخواست است
Checking with the sheet… ⇒ در حال بررسی با شیت…
The customer already returned some of this. Take the rest back with Return. ⇒ مشتری قبلاً بخشی از این را برگردانده است. بقیه را با Return پس بگیرید.
Two phones use letter {} ⇒ دو گوشی حرف {} را دارند
Two phones can print the same label ID. Ask an admin to change the letter of one of them. ⇒ دو گوشی ممکن است شناسه‌ی لیبل یکسان چاپ کنند. از مدیر بخواهید حرف یکی از آن‌ها را عوض کند.
Two phones use letter {} and can print the same label ID. On one of them choose a letter that is not in this list. ⇒ دو گوشی حرف {} را دارند و ممکن است شناسه‌ی لیبل یکسان چاپ کنند. روی یکی از آن‌ها حرفی انتخاب کنید که در این فهرست نیست.
More was taken than was left ⇒ بیشتر از باقی‌مانده برداشته شده
"""
}
