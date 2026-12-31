"""큰 제목에 쓰는 둥근 글꼴(주아, OFL 1.1)에서 화면에 나오는 글자만 모아 파일 하나로 만든다.
실행: npm run build && python3 scripts/gen/round.py <jua-korean-400-normal.woff2> <jua-latin-400-normal.woff2>   (@fontsource/jua 꾸러미의 files 폴더에 있다)
여기 없는 글자(사용자가 적은 이름 등)는 한글과 영문·숫자를 합친 public/fonts/round/jua.woff2가 맡는다."""
import glob, html, io, re, sys
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont


def plain(path):
    f = TTFont(path); f.flavor = None; b = io.BytesIO(); f.save(b); b.seek(0); return b


def named(font):
    for n in font['name'].names:
        if n.nameID in (1, 3, 4, 6, 16):
            n.string = 'pickboxRound' if n.nameID == 6 else 'pickbox Round'
    font.flavor = 'woff2'
    return font


whole = io.BytesIO(); Merger().merge([plain(p) for p in sys.argv[1:]]).save(whole)
whole.seek(0); named(TTFont(whole)).save('public/fonts/round/jua.woff2'); whole.seek(0)

PAGES = ['index.html', 'solo/index.html', 'overlap/index.html', 'book/index.html', 'example/index.html', 'r/index.html', 'c/index.html']
text = ''.join(open(f'dist/{p}', encoding='utf8').read() for p in PAGES if glob.glob(f'dist/{p}'))
text = html.unescape(re.sub(r'<style.*?</style>', '', text, flags=re.S))
chars = {ord(c) for c in text if ord(c) > 32} | set(range(0x20, 0x7F))
font = TTFont(whole)
chars &= set(font.getBestCmap())
s = subset.Subsetter(subset.Options(flavor='woff2', layout_features=['kern', 'ccmp'], notdef_outline=True))
s.populate(unicodes=chars)
s.subset(font)
named(font).save('public/fonts/pickbox-round.woff2')
runs = []
for c in sorted(chars):
    if runs and c == runs[-1][1] + 1:
        runs[-1][1] = c
    else:
        runs.append([c, c])
rng = ', '.join(f'U+{a:x}' if a == b else f'U+{a:x}-{b:x}' for a, b in runs)
open('public/fonts/pickbox-round.css', 'w').write(
    "/* 주아(OFL 1.1, LICENSE-Jua.txt). 큰 제목과 선물 이름에만 쓴다. scripts/gen/round.py가 만든다 */\n"
    "@font-face { font-family: 'pickbox Round'; font-style: normal; font-weight: 400; font-display: swap; src: url('/fonts/round/jua.woff2') format('woff2'); unicode-range: U+20-7e, U+3131-3163, U+ac00-d7a3; }\n"
    f"@font-face {{ font-family: 'pickbox Round'; font-style: normal; font-weight: 400; font-display: swap; src: url('/fonts/pickbox-round.woff2') format('woff2'); unicode-range: {rng}; }}\n")
print(len(chars), '글자')
