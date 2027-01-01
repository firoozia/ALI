"""The text of the guide. Each mark is (what to point at on the picture, bold words, explanation[, side])."""
from reportlab.lib.colors import white
from reportlab.lib.units import mm

START, IN, OUT, CUT, STOCK, REP, REQ, PRINT, SET, SHEET, HELP = (
    "1  Getting started", "2  Receiving goods", "3  Shipping out", "4  Cutting film", "5  Stock", "6  Reports and sending",
    "7  Requests and admin approval", "8  Labels and printing", "9  Settings", "10  Google Sheet", "11  Quick help")


def cover(g, b):
    c = g.c
    g.page += 1
    c.setFillColor(b.DARK); c.rect(0, 0, b.W, b.H, stroke=0, fill=1)
    c.setFillColor(b.GREEN); c.rect(0, b.H - 96 * mm, b.W, 96 * mm, stroke=0, fill=1)
    c.setFillColor(white); c.setFont("R-Bold", 40); c.drawString(20 * mm, b.H - 44 * mm, "Zinax Stock")
    c.setFont("R-Regular", 18); c.drawString(20 * mm, b.H - 56 * mm, "Illustrated user guide")
    c.setFont("R-Regular", 11); c.drawString(20 * mm, b.H - 66 * mm, "App version 2.22.3")
    s = b.Shot("home")
    b.draw_shot(c, s, [], b.W - 98 * mm, b.H - 78 * mm, 78 * mm)
    st = b.style(11.5, white, lead=1.45)
    y = b.H - 112 * mm
    y = b.para(c, "<b>How to read this guide</b>", b.style(14, white, "R-Bold"), 20 * mm, y, 74 * mm) - 4 * mm
    y = b.para(c, "The pictures are the real screens of the app. A numbered pointer marks the button or field, and the same number beside the picture says what it does.", st, 20 * mm, y, 74 * mm) - 4 * mm
    y = b.para(c, "The names, invoices, codes and quantities on the pictures are made up.", st, 20 * mm, y, 74 * mm) - 4 * mm
    b.para(c, "The app can also show its menus in Persian or Arabic (see Settings). This guide uses the English words.", st, 20 * mm, y, 74 * mm)
    b.badge(c, 23 * mm, 84 * mm, 1); b.para(c, "a pointer like this is explained next to the picture", b.style(10.5, white), 28 * mm, 86.3 * mm, 62 * mm)
    g.end()


def contents(g, b):
    c = g.c
    y = g.start("Contents", None)
    y = b.para(c, "Contents", b.H1, ML := b.ML, y, 100 * mm) - 5 * mm
    chapters = {}
    for ch, title, page, key in g.toc: chapters.setdefault(ch, []).append((title, page, key))
    cw = (b.W - b.ML - b.MR - 10 * mm) / 2
    total = sum(len(v) + 1.9 for v in chapters.values())
    top, x, used = y, ML, 0
    for ch, rows in chapters.items():
        if x == ML and used + (len(rows) + 1.9) / 2 > total / 2: x, y = ML + cw + 10 * mm, top
        c.setFillColor(b.GREEN); c.setFont("R-Bold", 11.5); c.drawString(x, y - 4 * mm, ch)
        c.setStrokeColor(b.LINE); c.line(x, y - 5.8 * mm, x + cw, y - 5.8 * mm)
        y -= 11 * mm
        for title, page, key in rows:
            c.setFillColor(b.DARK); c.setFont("R-Regular", 9.8); c.drawString(x + 2 * mm, y, title)
            c.setFillColor(b.GREY); c.drawRightString(x + cw, y, str(page))
            c.linkAbsolute("", key, (x, y - 1.6 * mm, x + cw, y + 4 * mm), Border="[0 0 0]")
            y -= 6 * mm
        y -= 4 * mm; used += len(rows) + 1.9
    g.check("Contents", y)
    g.end()


def write(g, b):
    cover(g, b)
    contents(g, b)

    # ---- 1 ------------------------------------------------------------------------------------------------------
    g.two(START, "Signing in", "Every person has a name and a PIN, so each ship-out, cut and move is saved with the name of who did it.", [
        dict(title="Unlock the app", shot="lock", marks=[
            ("Omar", "Your name.", "Tap it first."),
            ("PIN for", "Your PIN.", "4 to 6 digits."),
            ("Unlock", "Unlock.", "If you turned on fingerprint or face for yourself, the phone asks for that instead."),
            ("Sync to get", "New colleague not listed?", "This button brings new users from the Google Sheet."),
        ]),
        dict(title="Forgot your PIN", shot="lock-forgot", marks=[
            ("Sara · Admin", "Whose PIN", "should change."),
            ("Admin code", "Admin code.", "The code the sheet's script shows when <b>setup</b> is run. Only admins should have it. Internet is needed."),
            (("New PIN (4", "New PIN again"), "The new PIN,", "twice. Then <b>Save PIN</b>."),
        ]),
    ], note="The app locks when you leave it and after some minutes without use (an admin sets this). Opening the camera, WhatsApp or the file list does not lock it. An admin can also give you a new PIN in Settings, Users.")

    g.one(START, "The Home page", "Everything starts here. The large buttons are the work of every day; the list under them opens the other pages.", "home", [
        ("Sync now", "Sync now.", "Sends your work to the Google Sheet and brings the work of other phones. It also runs by itself.", "L"),
        ("Lock", "Lock", "the app or change the user.", "R"),
        ("Settings", "Settings", "of this phone and the warehouse.", "R"),
        (("=Sara", "=Synced"), "Who, printer, sync.", "The signed-in user, the chosen printer and the last sync. Work not yet sent shows as an orange message under it.", "L"),
        ("2 low stock", "Warnings.", "Here: two products are at or under their minimum. Tap to see them.", "L"),
        ("Scan a label", "Scan a label.", "Scan any Zinax label to see it, then ship, cut, move or reprint it."),
        ("Ship out", "Ship out", "goods to a customer."),
        ("Cut", "Cut", "metres from a roll."),
        ("Stock", "Stock.", "Everything you have, by code and place."),
        ("Receive", "Receive", "a shipment and print its labels."),
        ("Move by scan", "Move by scan,", "stock count, reports and requests. The orange number shows requests that wait for an answer."),
        ("Send stock list", "Send stock list", "by WhatsApp, as an Excel file or a text message."),
        ("Google Sheet", "Google Sheet.", "Opens the sheet itself."),
    ])

    g.two(START, "Warnings, and the Home page of a user", None, [
        dict(title="Messages on Home", shot="home-alerts", until=.48, marks=[
            ("New version", "New version.", "Tap to download it, then open the file to install. Your data stays. Do not uninstall the old app."),
            ("2 low stock", "Low stock.", "Products to order. See chapter 5."),
            ("Phone B", "A phone has not synced", "for 2 days or more (admins see this). Open the app on that phone with internet on."),
        ]),
        dict(title="What a user sees", shot="home-user", marks=[
            ("Move", "Move", "is here in place of Receive, for a user who may not receive goods."),
            ("My requests", "My requests.", "The undo and delete requests you sent, and the answers of the admin."),
        ]),
    ], note="<b>User or Admin?</b> A user ships out, cuts, moves, counts, reprints and sends reports. Undo, delete, damage and corrections of a user wait for an admin. Receiving needs an admin, or a user with <b>Can receive</b> turned on. Warehouse settings are for admins.")

    g.one(START, "Scan a label: one page for every roll", "Tap <b>Scan a label</b> on Home and point the camera at the QR code. You see what the roll is, what is left, and everything that ever happened to it.", "scan", [
        ("OPEN", "OPEN", "means the roll was cut before."),
        ("65 m of 120 m", "What is left", "of the full length, and above it the product and its place.", "R"),
        ("Ship out", "Ship out", "this roll.", "L"),
        ("Cut", "Cut", "from this roll.", "R"),
        ("Move", "Move", "it to another place.", "L"),
        ("Reprint", "Reprint", "its label, for example when it is torn or dirty.", "R"),
        (("Cut · 12 m", "2027-01-01"), "History,", "newest first: received, moved, cut, shipped, damaged, corrected. Each line has the customer, the invoice, the time and the person.", "R"),
        (("Place", "Received by", "Showroom", "Sara"), "Details.", "Where it is, when it came and who received it."),
        ("Or type", "No camera?", "Type the label ID printed on the label."),
        ("Scan next", "Scan next", "opens the camera for another label."),
    ], width=78)

    # ---- 2 ------------------------------------------------------------------------------------------------------
    g.one(IN, "The Receive page", "All the ways to bring goods into stock are on one page.", "receive-home", [
        ("CN-270102", "Latest shipment", "and how many of its packages have a label."),
        ("Continue", "Continue", "labelling where you stopped.", "L"),
        ("Check", "Check", "what is still missing.", "R"),
        ("Receive by scan", "Receive by scan.", "For cartons that came with Zinax labels already on them, from the supplier."),
        ("Import a packing", "Import a packing list.", "Start here when a new container comes."),
        ("Print by hand", "Print by hand.", "For goods without a list, one product at a time."),
        ("All shipments", "All shipments", "from before, with their progress."),
    ], note="<b>The usual order:</b> import the packing list, label the goods pallet by pallet, then check the shipment.")

    g.two(IN, "Import a packing list", "Do this once for every shipment. The other phones get the list by sync.", [
        dict(title="Choose the file", shot="import", marks=[
            ("Shipment name", "Name", "of the shipment, for example the container number."),
            ("PVC film", "Product family.", "Used only when the file has no Category column."),
            ("Choose Excel", "Choose the file", "the supplier sent (Excel or CSV). The app reads the pallets, codes, lengths and weights and shows them before saving."),
        ]),
        dict(title="All shipments", shot="shipments", marks=[
            ("Import packing list", "Import", "another list."),
            ("2027-01-01", "Progress:", "pallets, and packages already labelled."),
            ("Receive", "Receive", "goes on with this shipment.", "L"),
            ("Check", "Check", "compares it with the list.", "R"),
        ]),
    ], note="Film packing lists are read as they come. For other goods use a table with the columns <b>Pallet, Category, Code, Size, Qty, Unit, Packs</b>. One line with Packs 10 and Qty 200 makes 10 labels of 200 each.")

    g.one(IN, "Label a pallet", "Open the shipment, choose the pallet in front of you and print one label for every package. Each label has the real length of its own roll.", "receive", [
        ("Pallet 2", "The pallet", "you are working on. A tick means the pallet is finished.", "L"),
        ("Find a code", "Find a code:", "shows on which pallets it is."),
        (("Warehouse 1", "Showroom"), "Put away in.", "Choose the place first. All labels you print after that get this place."),
        ("Print 6", "Print", "all labels of this code. Stick one on each roll."),
        ("This pallet has fewer", "Fewer rolls than the list says?", "Print only the number you really have."),
        ("Reprint", "Reprint.", "Already labelled; the same labels can be printed again."),
        ("Pallet 2 not", "Still to print", "on this pallet, so nothing is forgotten."),
        ("+ Add an item", "Not on the list?", "Add and label it here."),
        ("Check shipment", "Check shipment", "when all pallets are done."),
    ], width=80)

    g.two(IN, "Fewer rolls, and checking the shipment", None, [
        dict(title="A smaller number", shot="receive-fewer", marks=[
            ("Labels to print", "How many", "rolls are really on the pallet."),
            ("Print", "Print.", "The others stay open as missing."),
        ]),
        dict(title="Shipment check", shot="check", marks=[
            ("11 / 27", "Labelled", "of all packages on the list."),
            ("Missing", "Result.", "Green <b>All correct</b> when everything is labelled."),
            (("104", "115"), "What is missing,", "code by code: expected and labelled."),
            ("Share report", "Share report", "with the supplier or your office, by WhatsApp or e-mail."),
        ]),
    ], pic=70)

    g.two(IN, "Print by hand", "For goods without a packing list, and for old rolls that never had a label.", [
        dict(title="New goods", shot="manual", marks=[
            ("PVC film", "Product group", "of the goods.", "L"),
            ("Item code", "Code.", "Type the first digits and known codes appear.", "R"),
            ("PVC film · 0.30", "Known code.", "Tap it: size, quantity and unit are filled in.", "R"),
            ("Qty per roll", "Quantity", "in one package.", "L"),
            ("Labels (", "How many labels,", "one for each package.", "L"),
            ("Warehouse 1", "Place", "where you put them.", "L"),
            ("Print 2 labels", "Print.", "The goods are now in stock."),
        ]),
        dict(title="A roll that is already cut", shot="manual-open", marks=[
            ("Left now", "Left now:", "the metres on the roll today. Measure them.", "L"),
            ("Already cut", "Already cut.", "Tick this.", "L"),
            ("Original length", "Original length", "of the full roll."),
            ("Print 1 label", "Print.", "The roll is saved as OPEN, and Cut offers it first."),
        ]),
    ])

    g.two(IN, "Scan many labels in one go", "In <b>Receive by scan</b>, <b>Move by scan</b> and <b>Stock count</b> the camera stays open. Point it at one label after another and tap Done at the end.", [
        dict(title="Receive labelled cartons", shot="receive-scan", marks=[
            ("Hinges August", "The list", "these cartons belong to. An admin imports it once.", "L"),
            ("3 of 8", "Progress:", "how many are received.", "R"),
            ("Warehouse 2", "Place", "for the cartons you scan now.", "R"),
            ("Scan cartons", "Scan cartons", "opens the camera."),
            ("Show 5 cartons", "Not received:", "shows the cartons still missing."),
        ]),
        dict(title="The camera", shot="camera", marks=[
            ("Moving to", "What a scan does", "now: here, moving to Warehouse 2.", "R"),
            (("ZX-270101-A0004", "101 · 120 m"), "Result of the last scan.", "Green: done. Orange: already scanned. Red: a problem. Each has its own sound.", "R"),
            ("Done", "Done", "when you have finished."),
        ]),
    ], note="A label that stays in front of the camera counts once. A maker's barcode on the carton is not taken for a Zinax label. On phones with a flash, the light button at the top helps on dark shelves.")

    # ---- 3 ------------------------------------------------------------------------------------------------------
    g.one(OUT, "Ship out", "For whole packages. For a length cut from a roll, use <b>Cut</b>.", "ship", [
        ("Scan label", "Scan the label", "of the roll, or type its ID in the field under it."),
        (("101", "120 m", "Left on this roll"), "Check", "that it is the right roll: code, size and what is left.", "R"),
        ("Warehouse 1", "Its place", "in the warehouse.", "L"),
        ("m to ship", "Quantity.", "Filled in with the whole roll; change it for a part."),
        ("Customer", "Customer.", "Type a few letters and choose. A new name is added to the library by itself."),
        ("Invoice no.", "Invoice number,", "if you have one. You can search for it later in Reports."),
        ("Confirm ship out", "Confirm.", "The stock goes down at once."),
        ("Move to another", "Only moving it?", "Use this. Nothing leaves the stock."),
        ("Return", "Return:", "goods that come back from a customer.", "R"),
        ("Report", "Report", "of what was shipped.", "R"),
    ], note="If an older roll of the same code is in stock, the app says so. Send the older one first when you can.")

    g.two(OUT, "Correct a ship-out, and reserved rolls", "Scan the label again to see what was taken from it.", [
        dict(title="Undo or print again", shot="ship-open", until=.5, marks=[
            (("Taken from this label", "2026-12-30"), "Taken from this label:", "every ship-out and cut, with customer and person.", "L"),
            ("Label", "Label", "prints that customer label again.", "R"),
            ("Undo", "Undo", "a wrong entry. A user sends this to the admin.", "R"),
        ]),
        dict(title="A reserved roll", shot="ship-reserved", until=.62, marks=[
            (("Reserved", "Reserved for"), "Reserved.", "This roll is kept for a customer. Ship it to somebody else only if they agree. When it goes to that customer, the reservation ends by itself."),
        ]),
    ], note="<b>What Undo does.</b> Undo of a whole package puts it back under the same label. A cut piece cannot be joined to its roll again, so Undo of a cut makes a <b>new open roll</b> with its own label. The Google Sheet keeps both the entry and the undo, with names.", pic=70)

    g.two(OUT, "Goods returned by a customer", "Ship out, then <b>Return</b> at the top.", [
        dict(title="1. What came back", shot="return-pick", marks=[
            ("Customer", "Customer", "who brings it back."),
            ("101 0.30 × 1400 · 12 m", "Tap the ship-out or cut", "the goods came from."),
        ]),
        dict(title="2. How much", shot="return", marks=[
            ("Quantity returned", "Quantity.", "Not more than the customer took."),
            ("Reason", "Reason,", "if you want to keep it."),
            ("Showroom", "Place", "where you put it.", "R"),
            ("Record return", "Record return.", "A whole roll comes back under its own label. A cut piece becomes a new open roll, and its label prints."),
        ]),
    ], pic=70)

    # ---- 4 ------------------------------------------------------------------------------------------------------
    g.one(CUT, "Choose the roll", "Tap <b>Cut</b> on Home. The app helps you finish open rolls first, so fewer short ends are left.", "cut-pick", [
        ("Scan roll", "Scan the roll", "if it is already in your hand.", "R"),
        ("Colour code", "Colour code.", "Or type it here.", "R"),
        ("=OPEN", "OPEN", "rolls are orange and come first, the smallest at the top. FULL rolls are green.", "L"),
        ("=Suggested", "Suggested.", "The roll to use first. Tap it to go on.", "R"),
        ("=65 m", "Metres left", "on the roll.", "R"),
        ("=Showroom", "Where it is", "now.", "L"),
    ], note="If a code has more than one size, size buttons appear under the code.")

    g.one(CUT, "Cut and print the customer label", "Fill in who it is for and how long. The app does the calculation and prints the label for the piece.", "cut", [
        ("Change roll", "Change roll", "if this is the wrong one.", "R"),
        ("Joint", "Joint:", "the film is joined in the middle of the roll. See the page on joints.", "R"),
        ("Customer", "Customer.", "It is printed large on the label."),
        ("Invoice no.", "Invoice number,", "if you have one."),
        ("Length", "Length", "to cut.", "L"),
        ("cm", "Metres or centimetres.", "Decimals such as 18.5 are fine.", "R"),
        (("Left on this roll", "46.5 m"), "What will be left", "after the cut."),
        ("✂ Cut", "Cut and print.", "The cut is saved and the customer label prints."),
        ("Print remainder", "Remainder label.", "A new OPEN label with the metres left, for the roll itself."),
        ("Report damage", "Report damage", "if part of the film is bad."),
    ])

    g.two(CUT, "Short ends and damaged film", None, [
        dict(title="When little is left", shot="cut-end", marks=[
            ("Give the whole roll", "Give all of it", "to this customer. The label shows the full length."),
            ("Cut as asked, write off", "Write the end off", "as waste. It is saved under Waste."),
            ("Cut as asked, keep", "Keep the end", "in stock as an open roll."),
        ]),
        dict(title="Report damage", shot="damage", marks=[
            ("Damaged length", "Damaged length,", "in m or cm.", "L"),
            ("Whole roll", "Whole roll", "if all of it is bad.", "L"),
            (("Torn", "Other"), "Reason", "why it is bad.", "R"),
            ("Next", "Next", "shows a summary to confirm. Then a DAMAGED label prints for the bad piece.", "R"),
        ]),
    ], note="The app asks about the end when less than 3 m would be left. An admin changes this limit in Settings, Cutting and customers. Damage is also on every roll in Stock. The damage report of a user waits for the admin.", pic=72)

    g.two(CUT, "A joint in the roll, and the history", "Some rolls are made of two pieces. Split them in the app, so nobody cuts over the joint.", [
        dict(title="Split the roll", shot="joint", marks=[
            ("Length up to", "Length up to the joint,", "measured from the open end."),
            (("Joint", "Other"), "Reason", "for the split."),
            ("This roll: 114", "Result:", "two rolls. The total stays the same."),
            ("Split roll", "Split roll.", "The labels of both rolls print."),
        ]),
        dict(title="Seen later in the history", shot="scan", until=.68, marks=[
            (("Cut · 12 m", "2026-12-30"), "Every cut", "of the roll, with customer, invoice, time and person. A split is listed here too.", "R"),
        ]),
    ], pic=70)

    # ---- 5 ------------------------------------------------------------------------------------------------------
    g.one(STOCK, "The Stock list", "One card for each code, with everything you need to find it.", "stock", [
        ("Search code", "Search", "a code, size, label ID or colour name.", "L"),
        ("Scan label", "Scan", "a label to find it in the list.", "R"),
        ("PVC film (23)", "Groups.", "Show only film, edge banding, glue, tools and so on.", "L"),
        ("Open rolls (4)", "Open rolls.", "Only rolls that were cut before.", "L"),
        ("Warehouse 1", "Places.", "Only what is in one place. Groups, places and search work together.", "R"),
        ("47 packages", "Total", "of what the list shows now."),
        ("=7 full", "Full and open rolls,", "and all metres of the code together.", "R"),
        ("=PVC film · 0.30 × 1400 · White", "Group, size and colour", "of the code.", "R"),
        ("=Warehouse 1  ·  7", "How many are where:", "place, packages, metres.", "L"),
        ("=Low stock", "Low stock.", "The code is at or under its minimum.", "L"),
        ("Count", "Count", "the stock.", "R"),
        ("Move by scan", "Move by scan:", "see the page on moving many rolls.", "R"),
    ], width=84)

    g.one(STOCK, "Open a code: all its rolls", "Tap a card to open it, then tap a roll.", "stock-open", [
        ("Move all 8", "All rolls of this code:", "move, correct or delete them together.", "L"),
        (("Warehouse 1#2", "7 rolls"), "One block for each place,", "with its total.", "R"),
        ("Waiting for admin", "Waiting for admin.", "A user asked to delete this roll.", "L"),
        ("=OPEN", "An open roll.", "The bar shows how much is left.", "R"),
        (("Move", "✂ Cut"), "Move, Reprint, Remainder, Cut.", "Remainder prints an OPEN label with the metres left.", "L"),
        (("History", "Edit#2"), "History, Reserve, Damage, Edit.", "See the next pages.", "L"),
        ("Delete", "Delete", "a label that was made by mistake. To take out goods that left, use Ship out.", "L"),
    ] , width=78)

    g.two(STOCK, "Open rolls and tools", None, [
        dict(title="Only open rolls", shot="stock-rolls", marks=[
            ("Open rolls (4)", "Open rolls", "turned on: everything that should be used up first. Tap again to turn it off.", "L"),
            ("=0 full", "Open", "is always orange.", "R"),
        ]),
        dict(title="Tools and drawer slides", shot="stock-tools", until=.78, marks=[
            ("Tools (13)", "Tools.", "Move the row of groups to the left to find it.", "R"),
            ("13 packages", "Counted by model,", "because one name has many models."),
            ("=1/2 6", "The model", "is large under the name: it is the only thing that differs.", "R"),
            ("=Showroom  ·  6", "Pieces", "in each place.", "R"),
        ]),
    ], pic=70)

    g.two(STOCK, "Move or reserve a roll", "Open the code, tap the roll, then Move or Reserve.", [
        dict(title="Move", shot="stock-move", marks=[
            (("Warehouse 1", "Showroom"), "New place.", "Tap one.", "R"),
            ("Or type", "Or type", "a place that is not on the list.", "L"),
            ("Save", "Save.", "The move is saved with your name."),
        ]),
        dict(title="Reserve for a customer", shot="stock-reserve", marks=[
            ("Customer", "Customer", "the roll is kept for."),
            ("Reserve", "Reserve.", "All phones see it, and Ship out and Cut warn for other customers. <b>Release</b> on the same roll frees it.", "R"),
        ]),
    ], pic=72)

    g.two(STOCK, "Move many rolls, and correct mistakes", None, [
        dict(title="Move by scan", shot="move-scan", marks=[
            ("Showroom", "Move to:", "choose the place once.", "R"),
            ("Scan rolls", "Scan", "roll after roll. Each one is moved at once."),
            ("Or type", "Or type", "the label ID."),
            ("Move back", "Move back", "if you scanned the wrong roll.", "R"),
        ]),
        dict(title="Edit", shot="stock-edit", marks=[
            ("Joint ·", "Joint.", "Split a roll with a joint."),
            (("PVC film", "Vacuum glue", "Tools"), "Group", "of the product.", "R"),
            (("Code", "Unit"), "Code, size and unit.", "Quantity and history stay as they are."),
            ("Next", "Next.", "Confirm, then print new labels if the code, size or unit changed.", "R"),
        ]),
    ], note="Edit on a roll corrects that roll; Edit at the top of the card corrects all rolls of the code. Every correction is saved in Reports, Edited, with the old and the new value.", pic=70)

    g.one(STOCK, "Stock count", "Check that the shelves and the app say the same. Count one place at a time. You can stop and go on later; the count stays on the phone.", "count", [
        ("Showroom", "Place to count.", "Choose it first.", "R"),
        ("Scan labels", "Scan every label", "in this place, one after another."),
        ("Found 13", "Found:", "scanned, out of what the app expects here.", "L"),
        ("Extra 1", "Extra:", "here on the shelf, but the app has it in another place.", "L"),
        ("Move here", "Move here", "corrects the place.", "R"),
        ("Missing 2", "Missing:", "the app says it is here, but nobody scanned it. First look in the other places.", "L"),
        ("Remove 2", "Remove missing", "only when they are really gone. For a user this waits for the admin."),
        ("Send count", "Send the result", "by WhatsApp."),
        ("Finish and", "Finish.", "The result is saved in the Counts tab of the Google Sheet, and the list is empty for the next count."),
    ])

    g.two(STOCK, "Low stock", "Give a product a minimum and the app tells you when to order.", [
        dict(title="What to order", shot="low", marks=[
            ("268.5 m of", "In stock", "and the minimum.", "R"),
            ("4 rolls left", "How much is short.", "Products that are finished are red and come first.", "L"),
            ("Send the list", "Send the list", "by WhatsApp for your order."),
            ("Set minimums", "Set minimums", "opens the products (admin)."),
        ]),
        dict(title="Set the minimum (admin)", shot="product-edit", marks=[
            ("Minimum stock", "Minimum stock,", "in the unit of the product. Leave it empty for no warning."),
            ("Save", "Save", "the product.", "R"),
        ]),
    ], note="Low stock also shows on Home, on the card in Stock and in the stock list you send. Admins get a notification once, until the product is filled up again.", pic=72)

    # ---- 6 ------------------------------------------------------------------------------------------------------
    g.one(REP, "Reports", "Who did what, when and for which customer.", "reports", [
        (("All", "Cuts"), "What to show.", "All, or one kind: ship-outs, cuts, waste, damage, returns, joints, received, deleted, moved, edited.", "L"),
        (("Today", "Last 7 days"), "Period.", "Today, yesterday, 7 days, this month, or your own dates from the calendar.", "R"),
        ("Search customer", "Search", "a customer, invoice, code or label ID.", "R"),
        ("All users", "Person.", "Only the work of one user.", "L"),
        (("Cuts#2", "42 m", "2 packages"), "Totals.", "Tap a line to see only that kind.", "R"),
        ("Edited · 1", "Every entry,", "newest first, with time, person and customer.", "R"),
    ] , note="Yellow entries were undone and are not in the totals. Red entries were deleted from stock. At the end of the list are <b>Send Excel</b> and <b>Send as text</b>. They send exactly what you filtered.", width=82)

    g.two(REP, "Cuts by customer, and sending the stock list", None, [
        dict(title="Cuts of today", shot="reports-cuts", marks=[
            (("3 packages", "42 m"), "Total", "of the period.", "R"),
            (("Bahar Design", "1 cut · 101", "12 m"), "By customer:", "metres, codes and invoice of each.", "L"),
            ("Undone in", "Undone.", "Cancelled entries, not counted above.", "L"),
            ("Send Excel", "Send Excel:", "a file with what you see here.", "L"),
            ("Send as text", "Send as text:", "a WhatsApp message.", "R"),
            ("Sync to include", "Sync first", "to include the other phones.", "R"),
        ]),
        dict(title="Send stock list (Home)", shot="home-send", marks=[
            ("Excel file", "Excel file", "with the whole stock."),
            ("Text message", "Text message", "with the stock and what was shipped and cut today."),
        ]),
    ], pic=68, note="The app opens WhatsApp with the message ready; you choose the group and send it. A daily reminder can be set in Settings.")

    # ---- 7 ------------------------------------------------------------------------------------------------------
    g.two(REQ, "Ask an admin (users)", "Undo, delete, damage and corrections of a user need an admin. Nothing changes until an admin says yes.", [
        dict(title="Send the request", shot="ask-admin", marks=[
            ("Reason", "Reason.", "A short reason helps the admin."),
            ("Send to admin", "Send to admin.", "The admin gets a notification, and you get the answer.", "R"),
            ("Admin is here", "Admin is here:", "if an admin stands next to you.", "L"),
        ]),
        dict(title="Approve on the same phone", shot="admin-here", marks=[
            ("Sara · Admin", "The admin", "chooses their name.", "L"),
            ("PIN of Sara", "The admin types the PIN.", "This works without internet.", "R"),
            ("Approve and undo", "Approve.", "It is done at once.", "R"),
        ]),
    ], pic=72)

    g.one(REQ, "Answer requests (admins)", "Home, then <b>Requests</b>. Or answer from the notification on your phone.", "requests", [
        (("Delete ZX", "Omar · 2027"), "What is asked,", "by whom, when and why.", "R"),
        ("Approve", "Approve.", "The change is made now, in your name.", "L"),
        ("Reject", "Reject.", "Nothing changes, and the user is told.", "R"),
        ("Answered", "Answered", "requests stay in the list with the name of the admin.", "L"),
        ("Sync now", "Sync now", "if you expect a request that is not here yet."),
    ], note="Approve and Reject need internet, so that two admins cannot answer the same request twice. While the app is open a request arrives in about 20 seconds; when it is closed it can take up to 15 minutes. For faster notifications set the battery use of the app to <b>Unrestricted</b> in Android.")

    # ---- 8 ------------------------------------------------------------------------------------------------------
    labels(g, b)

    g.one(PRINT, "Printer and labels", "Settings, Printer and labels. First pair the printer once in the Bluetooth settings of Android (the code is usually 0000 or 1234).", "settings-printer", [
        ("Change", "Choose the printer", "you paired.", "R"),
        ("Print test label", "Test label.", "Prints one to check the setup.", "L"),
        ("Calibrate", "Calibrate", "after every new paper roll, or when blank labels come out.", "R"),
        ("Label size", "Label size.", "Must be the same as the paper."),
        ("QR size on rolls", "QR size on rolls.", "A smaller QR for a narrow roll edge."),
        ("Print quality", "Print quality:", "darkness and speed."),
        (("Cut>", "Labels of both"), "Print by itself.", "Which labels print without asking: after a cut, ship-out, damage report, undo of a cut, or split. When one is off, a print button appears instead.", "L"),
    ])

    g.two(PRINT, "Label size and QR size", None, [
        dict(title="Label size", shot="settings-label", marks=[
            (("58 × 39", "60 × 40", "100 × 70"), "Ready sizes.", "Tap the size of your paper.", "L"),
            (("Width", "Height"), "Your own size", "in mm."),
            ("Label preview", "Preview", "of a roll label and a customer label."),
            ("Gap mm", "Gap", "between two labels, usually 2 mm."),
        ]),
        dict(title="QR size on rolls", shot="settings-qr", marks=[
            (("100%", "55%", "50%"), "Size", "of the QR code. 70% is a good start for a narrow edge. Print a test and scan it.", "L"),
            (("PVC film", "Vacuum glue", "Tools"), "Groups", "that print with this size.", "R"),
            ("Print test", "Test", "on a real roll.", "L"),
        ]),
    ], pic=70)

    g.two(PRINT, "While printing", "After the last label the app asks if all of them came out.", [
        dict(title="Did all labels print?", shot="print-done", marks=[
            ("Yes, all", "Yes,", "if every label is good.", "R"),
            ("Reprint from", "Reprint from", "if the paper ran out or a label came out blank.", "L"),
        ]),
        dict(title="Reprint the rest", shot="print-from", marks=[
            ("Reprint from label", "First bad label.", "With 3, label 3 and all after it print again.", "L"),
            ("Reprint", "Reprint", "from that label on.", "R"),
        ]),
    ], note="<b>Cancel</b> stops a running print. If the printer is off, the app waits about 8 seconds and then tells you. The goods are saved also when printing fails; print the label later with <b>Reprint</b>.", pic=72)

    g.one(PRINT, "Print quality", "Change these only when the labels do not look right.", "settings-quality", [
        ("Darkness", "Darkness.", "For pale or broken codes try 10 to 12."),
        (("2", "5"), "Speed.", "Slower is sharper; try 2 or 3.", "R"),
        ("Rotate label>", "Rotate", "if labels come out upside down."),
        ("Invert>", "Invert", "if black and white are changed over."),
        ("Print test", "Test", "after every change.", "L"),
    ], note="A white line through every label means the print head is dirty. Switch the printer off and clean the head with alcohol.", width=72)

    # ---- 9 ------------------------------------------------------------------------------------------------------
    g.one(SET, "The Settings page", "Tap the gear on Home. Users see the first two blocks; the others are for admins.", "settings", [
        ("Sara", "You:", "PIN, fingerprint, lock."),
        ("Printer and labels", "Printer and labels.", "See chapter 8."),
        ("Appearance", "Appearance and language:", "colours, and English, Persian or Arabic."),
        ("Daily stock", "Daily stock reminder:", "a notification to send the stock list."),
        ("Products and", "Products and groups:", "codes, sizes, colour names and minimums."),
        ("Places", "Places", "where goods are kept."),
        ("Cutting and", "Cutting and customers:", "the short-end limit and the customer names."),
        ("Users and", "Users and security:", "people, PINs and the lock."),
        ("Google Sheet", "Google Sheet and phones:", "the connection and the other phones."),
    ])

    g.two(SET, "Your PIN, colours and language", "These belong to this phone only.", [
        dict(title="My PIN and lock", shot="settings-me", marks=[
            ("Change my PIN", "Change my PIN.", "You need the old one.", "L"),
            ("Lock / switch", "Lock", "or hand the phone to another user.", "R"),
            ("Unlock with>", "Fingerprint or face.", "One person for each phone (Android 9 or newer)."),
        ]),
        dict(title="Appearance and language", shot="settings-look", marks=[
            (("Theme 1", "Theme 2"), "Two looks:", "Teal and Emerald."),
            (("English", "العربية"), "Language.", "Menus and messages change to Persian or Arabic. Numbers, codes and printed labels stay the same.", "R"),
        ]),
    ], pic=70)

    g.two(SET, "Daily reminder and places", None, [
        dict(title="Daily stock reminder", shot="settings-reminder", marks=[
            ("Daily reminder to>", "On or off.", "The reminder of this phone.", "L"),
            (("Hour", "Save time"), "Time", "of the notification. Then Save time."),
            ("Send the reminder>", "Excel file", "or text message.", "L"),
            ("Send stock", "Send now", "without waiting.", "L"),
        ]),
        dict(title="Places", shot="settings-places", marks=[
            ("Remove", "Remove", "a place from the buttons. The goods stay as they are.", "R"),
            (("New location", "Add"), "New place,", "for example Warehouse 2 - Floor 1."),
        ]),
    ], note="WhatsApp does not let apps post to a group by themselves. At the set time the phone shows a notification: tap it, choose WhatsApp and then the group.", pic=70)

    looks(g, b)

    g.two(SET, "Cutting limit and customers", None, [
        dict(title="Cutting and customers", shot="settings-cutting", marks=[
            ("Short end", "Short end.", "The app asks what to do when less than this would be left. 0 means never ask.", "L"),
            ("Customers library", "Customers library:", "the list beside this."),
        ]),
        dict(title="Customers", shot="customers", marks=[
            (("New customer", "Add"), "Add", "a customer. New names from Cut and Ship out come here by themselves."),
            ("Search", "Search", "a name."),
            ("Rename", "Rename", "a wrong name.", "R"),
            ("Remove", "Remove:", "not suggested any more. Old reports keep the name.", "R"),
        ]),
    ], pic=70)

    g.two(SET, "Users and security (admin)", None, [
        dict(title="Lock and users", shot="settings-security", until=.62, marks=[
            ("Users", "Users:", "the list of people."),
            ("Lock when>", "Lock when leaving", "the app.", "L"),
            ("Lock after", "Lock after", "minutes without use. 0 means never."),
        ]),
        dict(title="Add a user", shot="user-add", marks=[
            ("Name", "Name", "shown on the sign-in page and in reports."),
            (("User", "Admin"), "User or Admin.", "Only give Admin to people who may approve and change settings.", "L"),
            ("Can receive>", "Can receive goods", "and print new labels.", "L"),
            (("PIN (4", "PIN again"), "First PIN,", "twice. The person can change it later."),
        ]),
    ], note="In the list of users, <b>Edit</b> changes the name, the role and <b>Can receive</b>, or turns a user off; <b>PIN</b> gives a new PIN. At least one active admin always stays.", pic=70)

    g.two(SET, "Products and groups (admin)", "The list of what you sell. It fills in the details in Print by hand and adds the colour name in Stock.", [
        dict(title="Products", shot="products", marks=[
            ("Add product", "Add product", "that is not on the list.", "R"),
            ("101 · White", "Tap a product", "to change its size, usual quantity, colour name or minimum.", "L"),
            ("=8 rolls", "In stock", "now.", "R"),
            ("Show removed>", "Show removed", "products too.", "L"),
        ]),
        dict(title="Groups", shot="groups", marks=[
            ("Add group", "Add group:", "name, usual unit, and what one package is called.", "R"),
            ("PVC film", "Tap a group", "to rename or remove it. The goods in stock stay.", "L"),
        ]),
    ], note="<b>Save</b> on a product can also correct the labels already in stock. If the code, size or unit changes, the app offers to print new labels.", pic=70)

    g.one(SET, "Google Sheet and phones (admin)", "Connects the phone to the sheet and shows if all phones are up to date.", "settings-sheet", [
        (("Web app URL", "Token"), "Address and token", "of the sheet's script. Enter them once on every phone. Keep the token private."),
        ("Last sheet backup", "Last backup", "of the sheet. It is made every night."),
        ("Sync now", "Sync now", "with the sheet.", "L"),
        ("Open sheet", "Open the sheet", "in Google Sheets.", "R"),
        (("Phone A", "Phone B"), "Phones:", "the user, app version and last sync of each one."),
        ("Device letter", "Letter of this phone.", "It is part of every new label ID. <b>Each phone must have its own letter</b>, or two labels could get the same ID. The app warns if two phones share one."),
    ])

    # ---- 10 -----------------------------------------------------------------------------------------------------
    sheet(g, b)
    # ---- 11 -----------------------------------------------------------------------------------------------------
    helps(g, b)


def labels(g, b):
    c = g.c
    top = g.start(PRINT, "The labels")
    top = b.para(c, "Every package has its own label with its own ID. The QR code holds that ID. Customer and DAMAGED labels have no QR code, because that piece is no longer in stock.", b.INTRO, b.ML, top, b.W - b.ML - b.MR) - 6 * mm
    cells = [
        ("roll", "Roll label", "Printed when goods are received: code, size, quantity and label ID."),
        ("tool", "Tool label", "The model is under the name, one label for each piece."),
        ("open", "OPEN label", "For a roll that was cut: the metres left now. Stick it over the old label."),
        ("small-qr", "Small QR", "The same roll label with the QR at 70%, for a narrow roll edge."),
        ("customer", "Customer label", "For the cut or shipped piece: customer, code, length, invoice, date and number."),
        ("damaged", "DAMAGED label", "For the bad piece: length, code and reason."),
    ]
    gap, w = 10 * mm, 74 * mm
    h = w * 312 / 464
    x0 = b.ML + 7 * mm
    for i, (name, title, text) in enumerate(cells):
        x, y = x0 + (i % 2) * (w + gap), top - (i // 2) * (h + 23 * mm)
        c.drawImage(b.ImageReader(f"{b.PICS}/label-{name}.png"), x, y - h, w, h)
        c.setStrokeColor(b.HexColor("#8FA89C")); c.setLineWidth(.9); c.roundRect(x - 1 * mm, y - h - 1 * mm, w + 2 * mm, h + 2 * mm, 1.6 * mm)
        b.para(c, f"<b>{title}.</b> {text}", b.BODY, x, y - h - 3 * mm, w)
    y = top - 3 * (h + 23 * mm) + 2 * mm
    y = b.draw_note(c, "<b>Label ID, for example ZX-270101-A0004:</b> the date it was made (year, month, day), the letter of the phone, and a number.", b.ML, y, b.W - b.ML - b.MR)
    g.check("labels", y); g.end()


def looks(g, b):
    c = g.c
    top = g.start(SET, "How the app can look")
    top = b.para(c, "The same Home page in the second look, in Persian and in Arabic. The buttons stay in the same places, so one guide is enough for everybody.", b.INTRO, b.ML, top, b.W - b.ML - b.MR) - 6 * mm
    w, gap = 54 * mm, 8 * mm
    for i, (name, title) in enumerate([("home-teal", "Theme 1 · Teal"), ("home-fa", "Persian"), ("home-ar", "Arabic")]):
        x = b.ML + i * (w + gap)
        b.para(c, title, b.H2, x, top, w)
        b.draw_shot(c, b.Shot(name), [], x, top - 8 * mm, w)
    g.end()


def sheet(g, b):
    c = g.c
    wide = b.W - b.ML - b.MR
    y = g.start(SHEET, "What is in the Google Sheet")
    y = b.para(c, "The phones keep working without internet. When the connection is back, they send everything to one Google Sheet and get the work of the others.", b.INTRO, b.ML, y, wide) - 4 * mm
    y = g.table(b.ML, y, [40 * mm, wide - 40 * mm], [
        ("Tab", "What it holds"),
        ("<b>Stock</b>", "Summary by group and code: packages, full and open, total, places, minimum. Made by the script; do not edit."),
        ("<b>By location</b>", "The stock of each place."),
        ("<b>Items</b>", "One row for every label. This is the tab to correct things in."),
        ("<b>Movements</b>", "Everything that happened: received, shipped, cut, moved, undone, corrected, with time, person and phone."),
        ("<b>Out by day</b>", "What left the warehouse each day."),
        ("<b>Cuts</b>", "Cuts, waste, damage and returns, with customer and invoice. Newest at the top."),
        ("<b>Low stock</b>", "Products at or under their minimum."),
        ("<b>Products, Groups</b>", "The product list. Minimums can be filled in here for many products at once (column MinQty)."),
        ("<b>Customers, Users</b>", "Customer library; people and their roles."),
        ("<b>Requests</b>", "Every request and its answer."),
        ("<b>Counts</b>", "Results of the stock counts."),
        ("<b>Shipments, Expected</b>", "Imported packing lists."),
        ("<b>Devices</b>", "Each phone with its user, app version and last sync."),
    ]) - 5 * mm
    y = b.para(c, "Correct something in the sheet", b.H2, b.ML, y, wide) - 2.5 * mm
    for t in ("Open the tab <b>Items</b> and change the code, size, quantity, remaining, place or reservation of a roll. The phones get it at the next sync.",
              "To take a package out of stock, set <b>Remaining</b> to 0. Do not delete rows.",
              "Do not type in the columns <b>Check</b> and <b>Applied</b>; the script fills them.",
              "Add new goods with the app, so that they have a label."):
        c.setFillColor(b.GREEN); c.circle(b.ML + 1.6 * mm, y - 2 * mm, .8 * mm, stroke=0, fill=1)
        y = b.para(c, t, b.BODY, b.ML + 5 * mm, y, wide - 5 * mm) - 1.5 * mm
    y = b.draw_note(c, "<b>Backup.</b> Every night a copy of the whole sheet goes to the folder <b>Zinax Stock Backups</b> in Google Drive. Copies are kept for 30 days, and one of each month for 12 months. Share the sheet only with admins.", b.ML, y - 2 * mm, wide)
    g.check("sheet", y); g.end()


def helps(g, b):
    c = g.c
    wide = b.W - b.ML - b.MR
    y = g.start(HELP, "What do I do when ...") - 1 * mm
    y = g.table(b.ML, y, [68 * mm, wide - 68 * mm], [
        ("Situation", "Do this"),
        ("I shipped or cut the wrong thing", "Ship out, scan the label again, tap <b>Undo</b>. Or Reports, the same entry, <b>Undo</b>."),
        ("The customer brings something back", "Ship out, <b>Return</b>."),
        ("The roll is in another place than the app says", "Scan a label, <b>Move</b>. For many rolls use <b>Move by scan</b>."),
        ("The label is torn or lost", "Scan a label or Stock, open the roll, <b>Reprint</b>."),
        ("An open roll shows the old length on its label", "Stock, open the roll, <b>Remainder</b>. Stick the new label over the old one."),
        ("An old cut roll has no label", "Receive, Print by hand, tick <b>Already cut</b>."),
        ("Part of the film is torn or dirty", "Cut or Stock, <b>Damage</b>. Stick the DAMAGED label on the bad piece."),
        ("There is a joint in the roll", "Cut, <b>Joint</b>, or Stock, Edit, <b>Joint</b>."),
        ("The code or size on a label is wrong", "Stock, open the roll, <b>Edit</b>, then print the new label."),
        ("Blank labels come out", "Settings, Printer and labels, <b>Calibrate printer</b>. Check the label size and the gap."),
        ("The print is pale, or the QR does not scan", "Print quality: darkness 10 to 12, speed 2 or 3. Clean the print head."),
        ("The printer does not print", "Is it on, with paper, and near the phone? Is Bluetooth on? Choose it again in Printer and labels."),
        ("Another phone does not show my work", "Tap <b>Sync now</b> on your phone, then on the other one. Both need internet."),
        ("No internet", "Go on working. Everything is saved on the phone and sent later."),
        ("A new version is offered", "Sync first, then tap the message on Home and install over the old app. <b>Do not uninstall</b>: work not yet sent would be lost."),
        ("The app closed by itself", "Open it again. Home offers to share the error report; send it to the person who looks after the app."),
    ]) - 5 * mm
    y = b.para(c, "Three habits that keep the stock right", b.H2, b.ML, y, wide) - 2.5 * mm
    for i, t in enumerate(("Scan at the moment the goods leave, not at the end of the day.", "After a cut, put the new OPEN label on the roll.", "Open the app on every phone once a day with internet on.")):
        b.badge(c, b.ML + 2.6 * mm, y - 2.2 * mm, i + 1)
        y = b.para(c, t, b.BODY, b.ML + 8 * mm, y, wide - 8 * mm) - 2.4 * mm
    g.check("help", y); g.end()
