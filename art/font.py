# Lilita One'da olmayan Türkçe harfleri (ş Ş ğ Ğ İ) aynı ağırlıkta ekleyip "Orbit Display" adıyla tek dosyaya yazar (SIL OFL 1.1).
import math
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
f = TTFont('art/fonts/lilita-one-latin-400-normal.woff2')
f.flavor = None
gs = f.getGlyphSet(); cm = f.getBestCmap(); glyf = f['glyf']; hmtx = f['hmtx']
def box(n):
    b = BoundsPen(gs); gs[n].draw(b); return b.bounds
def add(ch, name, base, mark):
    base = cm[ord(base)]; pen = TTGlyphPen(None); rec = DecomposingRecordingPen(gs); gs[base].draw(rec); rec.replay(pen)
    x0, y0, x1, y1 = box(base); mark(pen, (x0 + x1) / 2, y0, y1)
    g = pen.glyph(); glyf[name] = g; g.recalcBounds(glyf); hmtx[name] = (hmtx[base][0], g.xMin); new[ord(ch)] = name
def cedilla(pen, cx, y0, y1):
    n = cm[0xB8]; a, b, c, d = box(n); rec = DecomposingRecordingPen(gs); gs[n].draw(rec)
    rec.replay(TransformPen(pen, (1, 0, 0, 1, cx - (a + c) / 2, min(0, y0 + 25 - d if d > y0 + 40 else 0))))
S = f['head'].unitsPerEm / 1000
def breve(pen, cx, y0, y1):
    R, r, k = 150 * S, 66 * S, .92; cy = y1 + 62 * S + R * k
    a = [math.pi * (1.02 + .96 * i / 14) for i in range(15)]
    pts = [(cx + R * math.cos(t), cy + R * k * math.sin(t)) for t in a][::-1] + [(cx + r * math.cos(t), cy + 22 * S + r * k * math.sin(t)) for t in a]
    pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
def dot(pen, cx, y0, y1):
    n = cm[ord('.')]; a, b, c, d = box(n); rec = DecomposingRecordingPen(gs); gs[n].draw(rec)
    rec.replay(TransformPen(pen, (.95, 0, 0, .95, cx - (a + c) / 2 * .95, y1 + 45 * S - b * .95)))
new = {}
order = list(f.getGlyphOrder())
for n in ('scedilla', 'Scedilla', 'gbreve', 'Gbreve', 'Idotaccent'): 
    if n not in order: order.append(n)
f.setGlyphOrder(order)
add('ş', 'scedilla', 's', cedilla); add('Ş', 'Scedilla', 'S', cedilla); add('ğ', 'gbreve', 'g', breve); add('Ğ', 'Gbreve', 'G', breve); add('İ', 'Idotaccent', 'I', dot)
for t in f['cmap'].tables:
    if t.isUnicode(): t.cmap.update(new)
for r in f['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = 'OrbitDisplay-Regular' if r.nameID in (3, 6) else 'Orbit Display'
h = f['hhea']; h.ascent = max(h.ascent, int(1000 * S))
f.flavor = 'woff2'; f.save('src/assets/fonts/orbit-display.woff2')
f.flavor = None; f.save('/tmp/w/orbit-display.ttf')
