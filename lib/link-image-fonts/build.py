"""Rebuilds the fonts for lib/link-image.tsx. Needs fonttools and a folder with the variable
Noto Sans SC, TC and Arabic files (NotoSansSC.ttf, NotoSansTC.ttf, NotoSansArabic.ttf):

    python3 lib/link-image-fonts/build.py <folder>     (from the root of the repository)

One file per script, each with Geist's Latin letters and the script's own, so that a line of
text comes from one font. Two things are changed for the image renderer:
- Kerning is stored as a plain list of pairs, which lib/font-widths.ts can read. The renderer
  kerns letters but leaves kerning out when it measures, so lines are measured there instead.
- U+2009 is a copy of the space. The renderer places every word after a normal space by its own
  wrong measure and leaves uneven gaps. It draws a line joined with U+2009 in one go.
"""
import json, sys, tempfile, unicodedata
from io import BytesIO
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables._k_e_r_n import KernTable_format_0
from fontTools.varLib.instancer import instantiateVariableFont

OUT = 'lib/link-image-fonts'
GEIST = 'node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf'
LATIN = [*range(0x20, 0x250), *range(0x1EA0, 0x1EFA), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]
KERNED = [*range(0x21, 0x7F), 0x2013, 0x2019]


def kerning(font):
    """Every pair of common letters and how far it moves, from the font's own lookups."""
    gpos, cmap, pairs = font['GPOS'].table, font.getBestCmap(), {}
    lookups = {i for r in gpos.FeatureList.FeatureRecord if r.FeatureTag == 'kern' for i in r.Feature.LookupListIndex}
    names = [cmap[c] for c in KERNED if c in cmap]
    for i in sorted(lookups):
        seen = set()
        for sub in gpos.LookupList.Lookup[i].SubTable:
            for a in names:
                if a not in sub.Coverage.glyphs:
                    continue
                if sub.Format == 1:
                    found = {r.SecondGlyph: r.Value1 for r in sub.PairSet[sub.Coverage.glyphs.index(a)].PairValueRecord}
                else:
                    row = sub.Class1Record[sub.ClassDef1.classDefs.get(a, 0)].Class2Record
                    found = {b: row[sub.ClassDef2.classDefs.get(b, 0)].Value1 for b in names}
                for b in names:
                    # The first subtable that knows a pair has the last word.
                    if b in found and (a, b) not in seen:
                        seen.add((a, b))
                        pairs[a, b] = pairs.get((a, b), 0) + (getattr(found[b], 'XAdvance', 0) or 0)
    return {pair: value for pair, value in pairs.items() if value}


def cut(font, letters):
    options = subset.Options()
    options.layout_features, options.hinting, options.notdef_outline = [], False, True
    options.drop_tables += ['GPOS', 'GSUB', 'GDEF', 'STAT', 'BASE', 'vhea', 'vmtx', 'gasp']
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=letters)
    cutter.subset(font)
    data = BytesIO()
    font.save(data)
    data.seek(0)
    return data


def words(locale):
    share = json.load(open(f'messages/meta/{locale}.json'))['share']
    ui = json.load(open(f'messages/ui/{locale}.json'))
    return {ord(c) for c in ''.join([*share.values(), ui['weekdaysShort'], ui['closedDay'], ui['allDay']]) if ord(c) >= 0x600 and not 0x2000 <= ord(c) < 0x2070}


def script(folder, name, letters, **axes):
    return cut(instantiateVariableFont(TTFont(f'{folder}/{name}.ttf'), {'wght': 600, **axes}), letters)


def joined(letters):
    """The shapes lib/arabic-shape.ts picks for these letters."""
    forms = [c for c in range(0xFE80, 0xFEFD) if {ord(x) for x in unicodedata.normalize('NFKC', chr(c))} <= letters]
    return forms + [c for c in letters if not 0x621 <= c <= 0x64A]


def build(out, extra=None):
    geist = TTFont(GEIST)
    pairs, ascent, descent = kerning(geist), geist['hhea'].ascent, geist['hhea'].descent
    latin = cut(geist, LATIN)
    if extra:
        with tempfile.NamedTemporaryFile(suffix='.ttf') as one, tempfile.NamedTemporaryFile(suffix='.ttf') as two:
            for file, data in ((one, latin), (two, extra)):
                file.write(data.read())
                file.flush()
            font = Merger().merge([one.name, two.name])
    else:
        font = TTFont(latin)
    for table in font['cmap'].tables:
        table.cmap[0x2009] = table.cmap[0x20]
    # Same line for every script.
    font['hhea'].ascent, font['hhea'].descent, font['hhea'].lineGap = ascent, descent, 0
    font['OS/2'].sTypoAscender, font['OS/2'].sTypoDescender, font['OS/2'].sTypoLineGap = ascent, descent, 0
    table = KernTable_format_0()
    table.version, table.coverage, table.apple, table.tupleIndex, table.kernTable = 0, 1, False, None, pairs
    kern = newTable('kern')
    kern.version, kern.kernTables = 0, [table]
    font['kern'] = kern
    font['name'].names = []
    for number, text in {0: 'Geist (c) 2024 The Geist Project Authors. Noto Sans (c) 2014-2021 Adobe and 2022 The Noto Project Authors.', 1: 'Thriftly Preview', 2: 'SemiBold', 4: 'Thriftly Preview SemiBold', 6: 'ThriftlyPreview-SemiBold', 13: 'SIL Open Font License 1.1', 14: 'https://openfontlicense.org'}.items():
        font['name'].setName(text, number, 3, 1, 0x409)
    font.save(f'{OUT}/{out}.ttf')
    print(out, len(font.getBestCmap()), 'letters', len(pairs), 'pairs')


folder = sys.argv[1]
build('latin')
build('arabic', script(folder, 'NotoSansArabic', joined(words('ar') | {ord(c) for c in '٠١٢٣٤٥٦٧٨٩،'}), wdth=100))
build('chinese-simplified', script(folder, 'NotoSansSC', words('zh-Hans')))
build('chinese-traditional', script(folder, 'NotoSansTC', words('zh-Hant')))
