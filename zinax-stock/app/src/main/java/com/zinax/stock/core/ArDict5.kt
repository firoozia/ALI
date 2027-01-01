package com.zinax.stock.core

/** Messages and errors from the data layer, printer and sync, request summaries, report lines. */
internal object ArDict5 {
    const val TEXT = """
Enter the customer ⇒ أدخل العميل
Unknown label {} ⇒ ملصق غير معروف {}
{} was already shipped ⇒ سبق إخراج {}
Enter a quantity above zero ⇒ أدخل كمية أكبر من الصفر
Only {} {} left on {} ⇒ تبقّى {1} {2} فقط على {3}
Enter a length above zero ⇒ أدخل طولاً أكبر من الصفر
Only {} left on {} ⇒ تبقّى {1} فقط على {2}
Short end ⇒ طرف قصير
Ship-out not found ⇒ لم يُعثر على الإخراج
Only ship-outs, cuts, waste and damage reports can be undone ⇒ يمكن التراجع فقط عن الإخراج والقطع والهدر وتقارير التلف
This was already undone ⇒ سبق التراجع عن هذا
Label {} not found ⇒ لم يُعثر على الملصق {}
{} was deleted ⇒ تم حذف {}
Pick a reason ⇒ اختر سبباً
Enter a code ⇒ أدخل الرمز
Enter a unit ⇒ أدخل الوحدة
Enter a name ⇒ أدخل الاسم
{} {} is already in {} ⇒ {1} {2} موجود أصلاً في {3}
There is already a group called {} ⇒ توجد مجموعة باسم {} بالفعل
Other cannot be removed ⇒ لا يمكن حذف «أخرى»
PIN must be {} to {} digits ⇒ يجب أن يكون الرمز السري من {1} إلى {2} أرقام
There is already a user called {} ⇒ يوجد مستخدم باسم {} بالفعل
User not found ⇒ لم يُعثر على المستخدم
Keep at least one active admin ⇒ أبقِ مديراً نشطاً واحداً على الأقل
Already waiting for an admin ⇒ بانتظار المدير بالفعل
Nothing in stock to delete ⇒ لا شيء في المخزون للحذف
Nothing would change ⇒ لن يتغير شيء
Request not found ⇒ لم يُعثر على الطلب
{}'s change has not reached this phone yet. Sync and try again. ⇒ لم يصل تغيير {} إلى هذا الهاتف بعد. زامن وحاول مرة أخرى.
The damage details did not reach this phone. Update the Apps Script and sync. ⇒ لم تصل تفاصيل التلف إلى هذا الهاتف. حدّث Apps Script وزامن.
The new values did not reach this phone. Update the Apps Script to 2.1.0 and sync. ⇒ لم تصل القيم الجديدة إلى هذا الهاتف. حدّث Apps Script إلى الإصدار 2.1.0 وزامن.
Unknown request ⇒ طلب غير معروف
Undo {} {} of {} ({}) ⇒ تراجع عن {1} {2} من {3} ({4})
Undo {} {} of {} ({}) to {} ⇒ تراجع عن {1} {2} من {3} ({4}) إلى {5}
Undo {} {} of {} ({}) (done by {}) ⇒ تراجع عن {1} {2} من {3} ({4}) (نفّذه {5})
Undo {} {} of {} ({}) to {} (done by {}) ⇒ تراجع عن {1} {2} من {3} ({4}) إلى {5} (نفّذه {6})
{} (done by {}) ⇒ {1} (نفّذه {2})
Damage {} of {} ({}): {} ⇒ تلف {1} من {2} ({3}): {4}
Delete {} labels of {} ⇒ حذف {1} ملصق من {2}
Edit {}: {} ⇒ تعديل {1}: {2}
Edit {} labels of {}: {} ⇒ تعديل {1} ملصق من {2}: {3}
Category {} → {} ⇒ الفئة {1} → {2}
Code {} → {} ⇒ الرمز {1} → {2}
Size {} → {} ⇒ المقاس {1} → {2}
Unit {} → {} ⇒ الوحدة {1} → {2}
{} package ⇒ {} طرد
{} packages ⇒ {} طرد
{} ({} cut) ⇒ {1} ({2} قطع)
Allow Nearby devices (Bluetooth) for Zinax Stock in Android settings. ⇒ اسمح بإذن «الأجهزة القريبة (بلوتوث)» لزيناكس ستوك من إعدادات أندرويد.
This phone has no Bluetooth. ⇒ هذا الهاتف ليس فيه بلوتوث.
Turn on Bluetooth and try again. ⇒ شغّل البلوتوث وحاول مرة أخرى.
Printer not found. Check it is on, in range and not printing for another phone. ⇒ لم تُوجد الطابعة. تأكد أنها تعمل وفي النطاق ولا تطبع لهاتف آخر.
No printer selected. Pick the XP-420B in Settings. ⇒ لم تُختر طابعة. اختر XP-420B من الإعدادات.
No printer selected. Pick the XP-420B first. ⇒ لم تُختر طابعة. اختر XP-420B أولاً.
Printing cancelled. ⇒ أُلغيت الطباعة.
Printing failed. ⇒ فشلت الطباعة.
Wait until printing has finished. ⇒ انتظر حتى تنتهي الطباعة.
Calibrating: the printer feeds a few labels and stops at the start of one. Then print a test label. ⇒ جارٍ المعايرة: تسحب الطابعة بضعة ملصقات وتتوقف عند بداية ملصق. بعدها اطبع ملصقاً تجريبياً.
Could not reach the printer. ⇒ تعذر الوصول إلى الطابعة.
Add the web app URL and token in Settings to sync. ⇒ أضف رابط تطبيق الويب والتوكن في الإعدادات للمزامنة.
Add the web app URL and token first. ⇒ أضف رابط تطبيق الويب والتوكن أولاً.
Unknown action ⇒ إجراء غير معروف
Update the Apps Script to version 1.9.0 and deploy a new version first. ⇒ حدّث Apps Script إلى الإصدار 1.9.0 وانشر نسخة جديدة أولاً.
Wrong admin code ⇒ رمز المدير خاطئ
Wrong token. Copy it again from the Apps Script log. ⇒ التوكن خاطئ. انسخه من جديد من سجل Apps Script.
The web app asks for a Google sign-in. In Apps Script set the deployment's "Who has access" to Anyone. ⇒ يطلب تطبيق الويب تسجيل الدخول إلى Google. في Apps Script اجعل «Who has access» للنشر Anyone.
The web app did not return data. Check the Web app URL in Settings and deploy a new version of the script. ⇒ لم يُرجع تطبيق الويب بيانات. تحقق من رابط تطبيق الويب في الإعدادات وانشر نسخة جديدة من السكربت.
Web app not found (404). In Apps Script open Deploy → Manage deployments, copy the Web app URL of the active deployment and paste it in Settings → Google Sheet. ⇒ لم يُعثر على تطبيق الويب (404). في Apps Script افتح Deploy ← Manage deployments وانسخ رابط تطبيق الويب للنشر النشط والصقه في الإعدادات ← Google Sheet.
No access to the web app ({}). The deployment must run as Me with "Who has access" set to Anyone. ⇒ لا يوجد وصول إلى تطبيق الويب ({}). يجب أن يعمل النشر بصفة Me وأن يكون «Who has access» على Anyone.
Google is busy (429). The app tries again by itself in a minute. ⇒ Google مشغول (429). يعيد التطبيق المحاولة تلقائياً بعد دقيقة.
Google had a problem ({}). The app tries again by itself in a minute. ⇒ حدثت مشكلة في Google ({}). يعيد التطبيق المحاولة تلقائياً بعد دقيقة.
The web app answered with error {} ⇒ ردّ تطبيق الويب بالخطأ {}
Bad request ⇒ طلب غير صالح
Receive by scan ⇒ الاستلام بالمسح
No supplier-labelled list yet. Import the carton labels file with Receive → Import a packing list first, then wait for it to sync to the other phones. ⇒ لا توجد قائمة بملصقات المورّد بعد. استورد ملف ملصقات الكراتين عبر «استلام البضاعة ← استيراد قائمة تعبئة» أولاً ثم انتظر مزامنتها مع الهواتف الأخرى.
{} of {} cartons received ⇒ {1} من {2} كرتون تم استلامها
Scan cartons ⇒ مسح الكراتين
Not in any imported list. Check the list was imported and synced. ⇒ غير موجود في أي قائمة مستوردة. تأكد من استيراد القائمة ومزامنتها.
already received ⇒ تم استلامه سابقاً
Hide cartons not received ⇒ إخفاء الكراتين غير المستلمة
Show {} cartons not received ⇒ عرض {} كرتون غير مستلمة
Count ⇒ جرد
Stock count ⇒ جرد المخزون
Place to count ⇒ مكان الجرد
{}: {} packages in the app ⇒ {1}: {2} طرد في التطبيق
Scan labels ⇒ مسح الملصقات
already counted ⇒ تم عدّه سابقاً
not in this phone ⇒ غير موجود في هذا الهاتف
recorded as shipped ⇒ مسجّل كمشحون
recorded as deleted ⇒ مسجّل كمحذوف
recorded in {} ⇒ مسجّل في {}
Found {} of {} ⇒ وُجد {1} من {2}
All found ⇒ وُجد الكل
Extra {} ⇒ زائد {}
Missing {} ⇒ مفقود {}
Move here ⇒ نقل إلى هنا
Look for missing packages in other places first: scanning them there shows them as extra. Remove only those that are really gone. ⇒ ابحث عن الطرود المفقودة في الأماكن الأخرى أولاً: مسحها هناك يظهرها كزائدة. احذف فقط ما فُقد فعلاً.
Remove {} missing from stock ⇒ حذف {} مفقود من المخزون
Send count result ⇒ إرسال نتيجة الجرد
Finish and start a new count ⇒ إنهاء وبدء جرد جديد
Start a new count? ⇒ بدء جرد جديد؟
The {} labels scanned in {} will be cleared. ⇒ سيتم مسح {1} ملصق ممسوح في {2}.
Start new count ⇒ بدء جرد جديد
Finish this count? ⇒ إنهاء هذا الجرد؟
Send the result first if you need it. The scanned list will be cleared. ⇒ أرسل النتيجة أولاً إذا احتجتها. سيتم مسح قائمة المسح.
Finish ⇒ إنهاء
Remove {} missing ⇒ حذف {} مفقود
Use this only for packages that are really gone. They leave stock and stay in the Items tab of the sheet marked VOID. ⇒ استخدمه فقط للطرود المفقودة فعلاً. تخرج من المخزون وتبقى في ورقة Items بعلامة VOID.
History ⇒ السجل
Shipped out ⇒ تم الشحن
Left ⇒ المتبقي
Place ⇒ المكان
Shipment ⇒ الشحنة
Pallet ⇒ المنصة
Received by ⇒ استلمه
Scan a label ⇒ مسح ملصق
Label history ⇒ سجل الملصق
Scan a label to see its history ⇒ امسح ملصقاً لرؤية سجله
{} is not in this phone. Sync and scan again. ⇒ {} غير موجود في هذا الهاتف. زامن وامسح مجدداً.
open ⇒ مفتوح
No history on this phone yet. Sync to get it. ⇒ لا يوجد سجل في هذا الهاتف بعد. زامن للحصول عليه.
Undone by {} ⇒ أُلغي بواسطة {}
phone {} ⇒ الهاتف {}
No sheet backup yet. In Apps Script run setup once to start the nightly backup. ⇒ لا توجد نسخة احتياطية للورقة بعد. في Apps Script شغّل setup مرة واحدة لبدء النسخ الليلي.
Last sheet backup {} ⇒ آخر نسخة احتياطية للورقة {}
more than 2 days ago ⇒ منذ أكثر من يومين
{} low stock ⇒ {} نقص مخزون
Low stock ⇒ نقص المخزون
Low stock: {} ⇒ نقص المخزون: {}
Low stock · min {} ⇒ نقص المخزون · الحد الأدنى {}
{} products have a minimum ⇒ {} منتج له حد أدنى
{} at or under it ⇒ {} عند الحد أو أقل
No minimums yet. Set Minimum stock on each product in Settings → Products & groups, or fill the MinQty column of the Products tab in the sheet. ⇒ لا توجد حدود دنيا بعد. حدّد Minimum stock لكل منتج في الإعدادات ← Products & groups، أو املأ عمود MinQty في ورقة Products.
Everything is above its minimum ⇒ كل المنتجات فوق الحد الأدنى
{} of min {} ⇒ {1} من الحد الأدنى {2}
Out of stock ⇒ نفد من المخزون
{} {} left ⇒ متبقٍّ {1} {2}
short {} ⇒ النقص {}
Send the list ⇒ إرسال القائمة
Set minimums in Products ⇒ تحديد الحدود الدنيا في Products
Minimum stock in {} (optional) ⇒ الحد الأدنى للمخزون بـ {} (اختياري)
At or under this the product shows as low stock. ⇒ عند هذا الحد أو أقل يظهر المنتج كنقص في المخزون.
New version {} ⇒ إصدار جديد {}
tap to download (now {}) ⇒ اضغط للتنزيل (الحالي {})
available ⇒ متاح
Phone {} not synced {} days ⇒ الهاتف {1} لم يُزامن منذ {2} أيام
Phones ⇒ الهواتف
Phone {} ⇒ الهاتف {}
Phone {} (this phone) ⇒ الهاتف {} (هذا الهاتف)
last sync {} ⇒ آخر مزامنة {}
Customer return ⇒ مرتجع من العميل
Return ⇒ إرجاع
Returns ⇒ المرتجعات
returned ⇒ أُرجع
Returned by customer ⇒ أرجعه العميل
No ship-outs or cuts for this customer on this phone. ⇒ لا توجد شحنات أو قصّات لهذا العميل على هذا الهاتف.
What came back from? ⇒ من أي شحنة أُرجع؟
Choose the customer, then the ship-out or cut the material came from. ⇒ اختر العميل ثم الشحنة أو القصّة التي جاءت منها المادة.
Quantity returned ({}) ⇒ الكمية المرتجعة ({})
Record return ⇒ تسجيل الإرجاع
Choose another ⇒ اختيار آخر
Returned as new open roll {} ⇒ أُرجع كلفة مفتوحة جديدة {}
printing its label ⇒ جارٍ طباعة الملصق
{} is back in stock with its own label ⇒ {} عاد إلى المخزون بملصقه نفسه
Only {} of this can still come back ⇒ يمكن إرجاع {} فقط من هذا
Only ship-outs and cuts can be returned ⇒ يمكن إرجاع الشحنات والقصّات فقط
This was undone already ⇒ تم إلغاء هذا مسبقاً
Reserve ⇒ حجز
Release ⇒ إلغاء الحجز
Reserved ⇒ محجوز
Reservation ⇒ الحجز
Reserved for ⇒ محجوز لـ
Reserved for {} ⇒ محجوز لـ {}
Reserve {} ⇒ حجز {}
Released (was {}) ⇒ أُلغي الحجز (كان {})
Others see it is set aside and are warned before shipping or cutting it. ⇒ يرى الآخرون أنه محجوز ويُنبَّهون قبل شحنه أو قصّه.
Reserved for {}. Ship it to someone else only if they agree. ⇒ محجوز لـ {}. اشحنه لغيره فقط بموافقته.
Reserved for {}. Cut it for someone else only if they agree. ⇒ محجوز لـ {}. اقطعه لغيره فقط بموافقته.
The result is saved to the Counts tab of the sheet. The scanned list will be cleared. ⇒ تُحفظ النتيجة في ورقة Counts. سيتم مسح قائمة المسح.
Amount changed in the sheet ⇒ تغيّرت الكمية في الورقة
{} min {} ⇒ {1} الحد الأدنى {2}
min {} ⇒ الحد الأدنى {}
Joint · split this roll in two ⇒ وصلة · قسمة هذه اللفة إلى اثنتين
Joint in {} ⇒ وصلة في {}
Joint ⇒ وصلة
Joints ⇒ الوصلات
split off ⇒ فُصل
Short piece ⇒ قطعة قصيرة
What is it? ⇒ ما هو؟
Length up to the joint ({}) ⇒ الطول حتى الوصلة ({})
{} on this roll ⇒ {} على هذه اللفة
Enter the length up to the joint. It becomes a new open roll with its own label and the rest stays on this roll. Nothing leaves stock. ⇒ أدخل الطول حتى الوصلة. تصبح لفة مفتوحة جديدة بملصقها ويبقى الباقي على هذه اللفة. لا يخرج شيء من المخزون.
This roll: {} ⇒ هذه اللفة: {}
New roll: {} ⇒ لفة جديدة: {}
Must be shorter than {} ⇒ يجب أن يكون أقصر من {}
Split roll ⇒ قسمة اللفة
Roll split ⇒ تمت قسمة اللفة
Stick each label on its roll. ⇒ ألصق كل ملصق على لفته.
Print both labels ⇒ طباعة الملصقين
Printing {} labels ⇒ طباعة {} ملصقات
printing {} labels ⇒ جارٍ طباعة {} ملصقات
Split {} ⇒ قسمة {}
Split {}: {} left ⇒ قسمة {1}: متبقٍّ {2}
new roll {} ⇒ لفة جديدة {}
The piece must be shorter than the {} on {} ⇒ يجب أن تكون القطعة أقصر من {1} على {2}
Piece split off (joint) ⇒ فُصلت قطعة (وصلة)
Split from another roll ⇒ مفصولة من لفة أخرى
Print both labels automatically when a roll is split at a joint ⇒ طباعة الملصقين تلقائياً عند قسمة لفة عند وصلة
Could not split ⇒ تعذّرت القسمة
QR size on rolls ⇒ حجم رمز QR على اللفات
For rolls with a narrow edge: on the roll and OPEN labels of the groups chosen below the QR prints smaller, in the middle of the label's height, so it sits flat on the edge and scans. The code, size, amount and label ID stay where they are. ⇒ للفات ذات الحافة الضيقة: على ملصق اللفة وملصق OPEN للمجموعات المختارة أدناه يُطبع رمز QR أصغر في منتصف ارتفاع الملصق، ليستقر مستوياً على الحافة ويُمسح. الرمز والمقاس والكمية ورقم الملصق تبقى في أماكنها.
Full size: the QR at the top right, as on other labels. ⇒ الحجم الكامل: رمز QR أعلى اليمين كبقية الملصقات.
{}%: QR {}, in the middle of the label's height. ⇒ {1}%: رمز QR {2}، في منتصف ارتفاع الملصق.
Groups printed at this size ⇒ المجموعات التي تُطبع بهذا الحجم
Very small: if the phone struggles to scan, go up to 60%. ⇒ صغير جداً: إذا صعب المسح على الهاتف، ارفعه إلى 60%.
Tap a roll for its actions ⇒ اضغط على اللفة لإظهار إجراءاتها
full ⇒ كاملة
of {} ⇒ من {}
Search code, size, label ID or colour ⇒ بحث بالرمز أو المقاس أو رقم الملصق أو اللون
Nothing found ⇒ لم يُعثر على شيء
Nothing in stock on this phone. Sync to get it. ⇒ لا يوجد مخزون على هذا الهاتف. قم بالمزامنة للحصول عليه.
Check the spelling, or look in all groups and places. ⇒ تحقق من الكتابة، أو ابحث في كل المجموعات والأماكن.
Show all stock ⇒ عرض كل المخزون
All sizes ⇒ كل المقاسات
No size ⇒ بلا مقاس
Not synced yet ⇒ لم تتم المزامنة بعد
Synced {} ⇒ تمت المزامنة {}
For a customer ⇒ لعميل
Metres from a roll ⇒ أمتار من لفة
Shipments, labels ⇒ الشحنات والملصقات
Scan rolls to a place ⇒ نقل اللفات بالمسح
{} waiting ⇒ {} قيد الانتظار
Send stock list ⇒ إرسال قائمة المخزون
The Google Sheet is not set up yet. An admin does it in Settings. ⇒ لم يتم إعداد جدول جوجل بعد. يقوم المدير بذلك من الإعدادات.
Excel file ⇒ ملف إكسل
The whole stock ⇒ المخزون بالكامل
Text message ⇒ رسالة نصية
Stock, and today's ship-outs and cuts ⇒ المخزون، وشحنات وقصّات اليوم
Its history, and ship, cut or move it ⇒ سجلّه، وشحنه أو قصّه أو نقله
My PIN and lock ⇒ رمزي والقفل
Printer and labels ⇒ الطابعة والملصقات
Label size ⇒ مقاس الملصق
Print quality ⇒ جودة الطباعة
Appearance and language ⇒ المظهر واللغة
Daily stock reminder ⇒ تذكير المخزون اليومي
Places ⇒ الأماكن
Cutting and customers ⇒ القص والعملاء
Google Sheet and phones ⇒ جدول جوجل والهواتف
Sync ⇒ المزامنة
Products and groups ⇒ المنتجات والمجموعات
{} groups ⇒ {} مجموعات
1 place ⇒ مكان واحد
{} places ⇒ {} أماكن
Never asks about a short end ⇒ لا يسأل أبدًا عن نهاية اللفة
Asks when less than {} is left ⇒ يسأل عندما يتبقى أقل من {}
Locks after {} min without use ⇒ يُقفل بعد {} دقيقة دون استخدام
Locks when leaving the app ⇒ يُقفل عند مغادرة التطبيق
Does not lock by itself ⇒ لا يُقفل تلقائيًا
PIN, fingerprint, lock ⇒ الرمز، البصمة، القفل
Warehouse ⇒ المستودع
Management ⇒ الإدارة
Chosen ⇒ مختارة
Choose one below ⇒ اختر واحدة من الأسفل
Change ⇒ تغيير
gap {} mm ⇒ الفراغ {} mm
Full size ⇒ الحجم الكامل
Darkness {} ⇒ الدكنة {}
Speed {} ⇒ السرعة {}
Print automatically after ⇒ الطباعة تلقائيًا بعد
Customer label ⇒ ملصق العميل
Damage report ⇒ تقرير التلف
DAMAGED label ⇒ ملصق DAMAGED
Undo of a cut ⇒ التراجع عن قص
OPEN label for the new roll ⇒ ملصق OPEN للفة الجديدة
Split at a joint ⇒ التقسيم عند الوصلة
Labels of both rolls ⇒ ملصقا اللفتين
Latest shipment ⇒ آخر شحنة
Open shipment ⇒ فتح الشحنة
Continue ⇒ متابعة
Check ⇒ تدقيق
Other ways to receive ⇒ طرق أخرى للاستلام
Cartons the supplier already labelled ⇒ كراتين وضع المورّد ملصقاتها
Import a packing list ⇒ استيراد قائمة تعبئة
Excel or CSV file ⇒ ملف إكسل أو CSV
One item without a list ⇒ صنف واحد بدون قائمة
Earlier ⇒ السابقة
All shipments ⇒ كل الشحنات
Scan next ⇒ المسح التالي
Details ⇒ التفاصيل
Emerald ⇒ زمردي
Teal ⇒ فيروزي
The camera stays open: point it at one label after another, then tap Done. ⇒ تبقى الكاميرا مفتوحة: وجّهها إلى الملصقات واحدًا تلو الآخر ثم اضغط «تم».
Moving to {} ⇒ النقل إلى {}
Counting {} ⇒ جرد {}
Receiving ⇒ جارٍ الاستلام
{} moved ⇒ تم نقل {}
Done ⇒ تم
Light ⇒ الضوء
Not a Zinax label ⇒ ليس ملصق زيناكس
Point at one label after another ⇒ وجّه الكاميرا إلى ملصق تلو الآخر
Allow the camera so the app can scan labels. ⇒ اسمح بالكاميرا ليتمكن التطبيق من مسح الملصقات.
Allow camera ⇒ السماح بالكاميرا
Answering a request needs internet, so two admins do not do it twice. Try again when this phone can sync. ⇒ الرد على الطلب يحتاج إلى الإنترنت حتى لا ينفذه مديران مرتين. حاول مجددًا عندما يتمكن هذا الهاتف من المزامنة.
Another admin is answering this request now ⇒ مدير آخر يرد على هذا الطلب الآن
Checking with the sheet… ⇒ جارٍ التحقق من الشيت…
The customer already returned some of this. Take the rest back with Return. ⇒ أعاد العميل جزءًا من هذا بالفعل. استرجع الباقي عبر Return.
Two phones use letter {} ⇒ هاتفان يستخدمان الحرف {}
Two phones can print the same label ID. Ask an admin to change the letter of one of them. ⇒ قد يطبع هاتفان رقم الملصق نفسه. اطلب من المدير تغيير حرف أحدهما.
Two phones use letter {} and can print the same label ID. On one of them choose a letter that is not in this list. ⇒ هاتفان يستخدمان الحرف {} وقد يطبعان رقم الملصق نفسه. اختر على أحدهما حرفًا غير موجود في هذه القائمة.
More was taken than was left ⇒ أُخذ أكثر من المتبقي
"""
}
