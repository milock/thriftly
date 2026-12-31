Fonts for lib/link-image.tsx, one file per script, all made by build.py from Geist SemiBold and
Noto Sans SC, Noto Sans TC and Noto Sans Arabic at weight 600.

latin.ttf                 Geist's Latin letters, Vietnamese included
arabic.ttf                the same, and the joined letter forms that lib/arabic-shape.ts picks
chinese-simplified.ttf    the same, and the Chinese letters of our own words
chinese-traditional.ttf   the same, and the Chinese letters of our own words

The Arabic and Chinese letters are only those of the "share" strings in messages/meta and of the
weekday, "Closed" and "Open 24 hours" words in messages/ui. A test fails when one is missing:
run build.py again after changing those words.

Geist: Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font).
Noto Sans SC and TC: (c) 2014-2021 Adobe, with Reserved Font Name 'Source'.
Noto Sans Arabic: Copyright 2022 The Noto Project Authors (https://github.com/notofonts/arabic).
All are licensed under the SIL Open Font License 1.1, see OFL.txt.
