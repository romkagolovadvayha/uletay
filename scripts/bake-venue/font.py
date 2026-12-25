"""Subset the bundled Montserrat for map labels. Requires fonttools[woff]."""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[2]
font = TTFont(root / 'assets/fonts/Montserrat.woff2', recalcTimestamp=False)
# Buttons and canvas labels only use 700 and 800. Keep both as real weights.
options = subset.Options()
options.layout_features = ['kern', 'liga', 'locl', 'mark', 'mkmk']
options.name_IDs += [13, 14]  # Preserve license text and URL.
subsetter = subset.Subsetter(options=options)
# CMS labels, visitor pins, Latin and Cyrillic artist names and punctuation.
points = set()
for start, end in [(0x20, 0x024F), (0x0300, 0x036F), (0x0400, 0x052F),
                   (0x1E00, 0x1EFF), (0x2000, 0x206F), (0x20A0, 0x20CF),
                   (0x2100, 0x214F), (0x2190, 0x21FF), (0x2200, 0x22FF)]:
    points.update(range(start, end + 1))
subsetter.populate(unicodes=points)
subsetter.subset(font)
instantiateVariableFont(font, {'wght': (700, 800)}, inplace=True)
assert set(map(ord, 'АБЁёЯяABab0123456789–·№')) <= font.getBestCmap().keys()
font.save(root / 'venue/labels.woff2')
