"""Build Expo's static faces from the web sources. Requires fonttools[woff]."""
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
assets = root / 'assets' / 'fonts'
faces = {
    'Montserrat': {
        400: 'FestivalSans',
        500: 'FestivalSansMedium',
        600: 'FestivalSansSemiBold',
        700: 'FestivalSansBold',
        800: 'FestivalSansExtraBold',
        900: 'FestivalSansBlack',
    },
    'RobotoCondensed-BlackItalic': {900: 'FestivalDisplay'},
}

# Expo registers each iOS alias by the PostScript name stored in the TTF.
# Instancing outlines alone retains the variable font's default name for every weight.
outputs = {}
names = set()
for source, weights in faces.items():
    original = root / 'public' / 'fonts' / (source + '.woff2')
    font = TTFont(original, recalcTimestamp=False)
    font.flavor = None
    for weight, alias in weights.items():
        face = instantiateVariableFont(font, {'wght': weight}, updateFontNames=True)
        name = face['name'].getDebugName(6)
        if not name or name in names or face['OS/2'].usWeightClass != weight:
            raise ValueError(f'Invalid or duplicate font identity for {alias}: {name}')
        names.add(name)
        data = BytesIO()
        face.save(data)
        outputs[assets / (alias + '.ttf')] = data.getvalue()
        print(f'{alias} -> {name} ({weight})', flush=True)

for target, payload in outputs.items():
    if not target.exists() or target.read_bytes() != payload:
        target.write_bytes(payload)
