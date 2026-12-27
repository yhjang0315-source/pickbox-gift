"""자주 쓰는 화면의 글자만 모아 글꼴 파일 하나로 만든다. 첫 방문에 글꼴 조각을 열여섯 개씩 받지 않게 한다.
실행: npm run build && python3 scripts/gen/font.py <PretendardVariable.ttf>   (pip install fonttools brotli)
Pretendard는 OFL이고 이름이 예약돼 있어, 줄인 파일은 다른 이름(pickbox Sans)으로 부른다. 여기 없는 글자는 Pretendard 조각이 맡는다."""
import glob, html, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont

PAGES = ['index.html', 'solo/index.html', 'overlap/index.html', 'book/index.html', 'example/index.html', 'r/index.html']
text = ''.join(open(f'dist/{p}', encoding='utf8').read() for p in PAGES if glob.glob(f'dist/{p}'))
text = html.unescape(re.sub(r'<style.*?</style>', '', text, flags=re.S))
chars = {ord(c) for c in text if ord(c) > 32} | set(range(0x20, 0x7F))
font = TTFont(sys.argv[1])
chars &= set(font.getBestCmap())
opt = subset.Options(flavor='woff2', layout_features=['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum'], notdef_outline=True)
s = subset.Subsetter(opt)
s.populate(unicodes=chars)
s.subset(font)
for n in font['name'].names:
    if n.nameID in (1, 3, 4, 6, 16, 25):
        n.string = 'pickboxSans' if n.nameID in (6, 25) else 'pickbox Sans'
font.flavor = 'woff2'
font.save('public/fonts/pickbox-sans.woff2')
runs = []
for c in sorted(chars):
    if runs and c == runs[-1][1] + 1:
        runs[-1][1] = c
    else:
        runs.append([c, c])
rng = ', '.join(f'U+{a:x}' if a == b else f'U+{a:x}-{b:x}' for a, b in runs)
open('public/fonts/pickbox-sans.css', 'w').write(f"/* Pretendard(OFL 1.1, LICENSE.txt)에서 자주 쓰는 글자만 모아 이름을 바꾼 글꼴. scripts/gen/font.py가 만든다 */\n@font-face {{ font-family: 'pickbox Sans'; font-weight: 45 920; font-display: swap; src: url(/fonts/pickbox-sans.woff2) format('woff2'); unicode-range: {rng}; }}\n")
print(len(chars), '글자')
