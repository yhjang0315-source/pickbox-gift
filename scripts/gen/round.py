"""큰 제목에 쓰는 둥근 글꼴(나눔스퀘어라운드 ExtraBold, OFL 1.1)에서 화면에 나오는 글자만 모아 파일 하나로 만든다.
실행: npm run build && python3 scripts/gen/round.py <NanumSquareRoundEB.ttf>   (네이버 글꼴 모음 hangeul.naver.com/font 에서 받는다)
OFL은 고친 글꼴에 원래 이름을 못 쓰게 하므로 이름을 pickbox Round로 바꾼다.
여기 없는 글자(사용자가 적은 이름 등)는 전체 글자를 담은 public/fonts/round/pickbox-round-all.woff2가 맡는다."""
import glob, html, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont


def named(font):
    for n in font['name'].names:
        if n.nameID in (1, 3, 4, 6, 16):
            n.string = 'pickboxRound' if n.nameID == 6 else 'pickbox Round'
    font.flavor = 'woff2'
    return font


named(TTFont(sys.argv[1])).save('public/fonts/round/pickbox-round-all.woff2')

PAGES = ['index.html', 'solo/index.html', 'overlap/index.html', 'book/index.html', 'example/index.html', 'r/index.html', 'c/index.html']
text = ''.join(open(f'dist/{p}', encoding='utf8').read() for p in PAGES if glob.glob(f'dist/{p}'))
text = html.unescape(re.sub(r'<style.*?</style>', '', text, flags=re.S))
chars = {ord(c) for c in text if ord(c) > 32} | set(range(0x20, 0x7F))
font = TTFont(sys.argv[1])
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
    "/* 나눔스퀘어라운드 ExtraBold(네이버, OFL 1.1, LICENSE-NanumSquareRound.txt). 큰 제목과 선물 이름에만 쓴다. scripts/gen/round.py가 만든다 */\n"
    "@font-face { font-family: 'pickbox Round'; font-style: normal; font-weight: 800; font-display: swap; src: url('/fonts/round/pickbox-round-all.woff2') format('woff2'); unicode-range: U+20-7e, U+3131-3163, U+ac00-d7a3; }\n"
    f"@font-face {{ font-family: 'pickbox Round'; font-style: normal; font-weight: 800; font-display: swap; src: url('/fonts/pickbox-round.woff2') format('woff2'); unicode-range: {rng}; }}\n")
print(len(chars), '글자')
