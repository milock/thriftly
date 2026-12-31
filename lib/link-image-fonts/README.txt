Subsets of Noto Sans SC, Noto Sans TC and Noto Sans Arabic at weight 600, for lib/link-image.tsx.
They hold only the letters used by the "share" strings in messages/meta and by the short
weekday, "Closed" and "Open 24 hours" words in messages/ui. A test fails when one is missing.
To rebuild one: fontTools.varLib.instancer (wght=600), then fontTools.subset with those letters.
The Arabic file holds the joined letter forms U+FE80 to U+FEFC that lib/arabic-shape.ts picks.

Noto Sans SC and TC: (c) 2014-2021 Adobe, with Reserved Font Name 'Source'.
Noto Sans Arabic: Copyright 2022 The Noto Project Authors (https://github.com/notofonts/arabic).
All three are licensed under the SIL Open Font License 1.1, see OFL.txt.
