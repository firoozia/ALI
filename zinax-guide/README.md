# Zinax Stock picture guide

Makes the English PDF guide of the app from its real screens, filled with made-up data.

1. `src/…/GuidePicturesTest.kt` opens every page and saves a picture plus the place of each text and button. The workflow **Zinax guide pictures** runs it on every change here and puts `guide-pictures.zip` in the release `zinax-guide-pictures`. After a change in the app itself, start that workflow by hand.
2. `python3 build.py PICTURES_DIR FONT_DIR OUT.pdf` draws the PDF (needs `reportlab`, `Pillow` and the Roboto fonts). It stops with a list when a button named in `content.py` is no longer on its picture, or a page overflows.

The text is in `content.py`.
