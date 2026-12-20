"""Regenerate the checked-in web fonts after a source update (fonttools[woff])."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
fonts = root / 'public' / 'fonts'
# Keep in sync with the corresponding CSS unicode-range. The original faces
# remain available as a fallback for characters outside the common ranges.
ranges = [(0x20, 0xFF), (0x300, 0x36F), (0x400, 0x52F), (0x2000, 0x206F), (0x20AC, 0x20BD), (0x2116, 0x2116)]
common = {i for start, end in ranges for i in range(start, end + 1)}
for name in ['Montserrat', 'RobotoCondensed-BlackItalic']:
    font = TTFont(fonts / (name + '.woff2'), recalcTimestamp=False)
    required = set(font.getBestCmap()) & common
    options = subset.Options()
    options.hinting = False
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes=common)
    sub.subset(font)
    dest = fonts / (name + '-common.woff2')
    font.save(dest)
    assert required <= set(TTFont(dest).getBestCmap())

icons = TTFont(root / 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf', recalcTimestamp=False)
icons.flavor = 'woff2'
icons.save(fonts / 'Ionicons-v1.woff2')
assert icons.getBestCmap() == TTFont(fonts / 'Ionicons-v1.woff2').getBestCmap()
