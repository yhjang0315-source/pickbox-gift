"""3x3로 그린 선물 그림 한 장을 아홉 개로 잘라 배경을 지우고 public/gifts/<키>.webp 로 저장한다.
쓰는 법: python3 scripts/images/cut-icons.py <장 번호 1~11> <그림 파일>"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SHEETS = {
    '1': 'c-neck c-calf c-sleep c-light c-pillow c-warm c-hot c-tea c-herb',
    '2': 'c-coffee c-wine c-makgeolli c-ginseng c-vitamin c-quilt c-fruit c-fry c-damp',
    '3': 'c-dust c-hike c-chair c-bag c-skin c-scent m-choco m-solid m-fan',
    '5': 'f-paper f-light f-decor f-plant f-robot f-bowl f-spoon f-pot f-pan',
    '6': 'f-capsule f-glass f-whisky f-hand f-candle f-music f-pen f-read f-ring',
    '7': 'f-scarf f-tumbler k-cuddle k-clothes k-wear k-lotion k-block k-sound k-ride',
    '8': 'k-all k-doll k-magnet k-first k-figure k-board k-game k-style k-lamp',
    '9': 'fm-highball fm-drip fm-espresso fm-rug fm-poster fm-oil fm-tissue fm-korbowl fm-knife',
    '10': 'fm-turntable fm-ink fm-photo fm-silk fm-stand fm-kombucha km-organic km-bath km-wood',
    '11': 'km-hit km-five km-brain km-code km-desk',
    '4': 'm-stick m-gun m-towel m-blender m-dark m-neckpillow v-spark m-grain gift',
}

def cut(sheet, path, out='public/gifts', size=320):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(float)
    rgb, al = a[..., :3].copy(), a[..., 3] / 255
    if al.min() > .5:  # 투명하지 않으면 초록 배경을 지운다
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        over = g - np.maximum(r, b)
        al = np.clip((150 - over) / 90, 0, 1)
        rgb[..., 1] = np.where(al < 1, np.minimum(g, np.maximum(r, b)), g)  # 가장자리에 밴 초록 빼기
    solid = nd.binary_dilation(al > .5, iterations=max(2, a.shape[1] // 250))
    lab, n = nd.label(solid)
    H, W = al.shape
    owner = np.full(n + 1, -1)
    if n:  # 덩어리마다 무게 중심이 든 칸의 것으로 친다. 칸을 조금 넘어온 그림도 잘리지 않는다
        for i, ((y, x), area) in enumerate(zip(nd.center_of_mass(solid, lab, range(1, n + 1)), nd.sum(solid, lab, range(1, n + 1))), 1):
            if area > H * W * .0002: owner[i] = min(2, int(y * 3 / H)) * 3 + min(2, int(x * 3 / W))
    os.makedirs(out, exist_ok=True)
    for i, key in enumerate(SHEETS[sheet].split()):
        m = owner[lab] == i
        if not m.any(): raise SystemExit(f'{key} 칸이 비었어요')
        ys, xs = np.where(m); box = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)
        im = np.dstack([rgb[box], (al * m)[box] * 255]).clip(0, 255).astype('uint8')
        im = Image.fromarray(im, 'RGBA'); s = (size - 12) / max(im.size)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        c = Image.new('RGBA', (size, size)); c.paste(im, ((size - im.width) // 2, (size - im.height) // 2)); c.save(f'{out}/{key}.webp', quality=86, method=6)
    print('저장', SHEETS[sheet])

if __name__ == '__main__': cut(sys.argv[1], sys.argv[2])
