# 살점 고치 도트화 (2026-12-18): 초록 키잉 + 갈색 바닥 얼룩 제거 → 고정 간격 자르기 → 고치 높이 맞춤 → 1px 도트(이진 알파, 128색)
#  저장소 루트에서: python3 tools/cocoon_sheets.py [원본 폴더] [출력 폴더]
import numpy as np, sys, json, os
from PIL import Image
from scipy import ndimage
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/units/살점 고치/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/units/wolf_cocoon/'
TARGET = 144            # 고치 높이(뿌리 바닥~꼭대기) = 늑대 일반 몹 몸 키 240px의 60%
def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # 고치·뿌리는 붉은 계열(r > g). 초록 배경과 초록이 비치는 갈색 바닥 얼룩(g >= r)은 버림. 아주 어두운 윤곽선은 남김
    keep = ((r - g) > 10) | ((np.maximum(r, g) < 70) & (g <= r + 6))
    stain = ((r - g) < 0.3 * r) & ((g - b) > 15)          # 뿌리 아래 누런 갈색 바닥 얼룩 (뿌리는 분홍빛이라 b ≈ g)
    keep &= ~stain
    alpha = keep.astype(np.float32)
    lab, n = ndimage.label(ndimage.binary_dilation(keep, iterations=2))
    if n:
        sz = ndimage.sum(keep, lab, range(1, n + 1)); big = np.zeros(n + 1, bool); big[1:] = sz > 400
        alpha *= big[lab]                                # 워터마크·자잘한 얼룩 조각 제거
    g2 = np.minimum(g, np.maximum(r, b))                 # 디스필
    return np.stack([r, g2, b], -1).clip(0, 255).astype(np.uint8), alpha
def bbox(al):
    ys, xs = np.where(al > 0.5); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
def tiles(rgb, al, segs):
    out = []
    for (x0, x1) in segs:
        a = al[:, x0:x1].copy()
        lab, n = ndimage.label(ndimage.binary_dilation(a > 0.5, iterations=3))   # 칸 밖에서 넘어온 옆 컷 뿌리 조각 제거
        if n > 1:
            sz = ndimage.sum(a > 0.5, lab, range(1, n + 1)); a *= (lab == int(np.argmax(sz)) + 1)
        out.append((x0, a))
    return out
def build(name, rgb, al, n, report):
    W = al.shape[1]
    segs = [(round(i * W / n), round((i + 1) * W / n)) for i in range(n)] if n > 1 else [(0, W)]
    fr = tiles(rgb, al, segs)
    X0, Y0, X1, Y1 = bbox(fr[0][1]); ground = Y1; s = TARGET / (Y1 - Y0)
    info = []
    for x0, a in fr:
        ys, xs = np.where(a > 0.5); bx = bbox(a)
        band = (ys > ground - (Y1 - Y0) * 0.45) & (ys < ground - (Y1 - Y0) * 0.15)   # 고치 몸통 띠 (뿌리 위)
        ax = float(np.median(xs[band])) if band.sum() > 50 else float(np.median(xs))
        info.append((x0, a, ax, bx))
    half = int(np.ceil(max(max(ax - b[0], b[2] - ax) for _, _, ax, b in info) * s)) + 2
    top = int(np.ceil(max(ground - b[1] for *_, b in info) * s)); pad = int(np.ceil(max(0, max(b[3] - ground for *_, b in info)) * s)) + 1
    CW, CH = half * 2, top + pad + 2
    sheet = Image.new('RGBA', (CW * n, CH), (0, 0, 0, 0))
    for i, (x0, a, ax, (bx0, by0, bx1, by1)) in enumerate(info):
        crop = np.dstack([rgb[by0:by1, x0 + bx0:x0 + bx1], (a[by0:by1, bx0:bx1] * 255).astype(np.uint8)]).astype(np.float32)
        crop[..., :3] *= crop[..., 3:4] / 255
        w2, h2 = max(1, round((bx1 - bx0) * s)), max(1, round((by1 - by0) * s))
        ch = [np.asarray(Image.fromarray(crop[..., c], 'F').resize((w2, h2), Image.BOX)) for c in range(4)]
        A = ch[3]; C = np.stack(ch[:3], -1); C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
        tile = Image.fromarray(np.dstack([C.astype(np.uint8), np.where(A > 110, 255, 0).astype(np.uint8)]), 'RGBA')
        sheet.alpha_composite(tile, (i * CW + half + round((bx0 - ax) * s), CH - pad - round((ground - by0) * s)))
    arr = np.asarray(sheet).copy(); m = arr[..., 3] > 0
    q = Image.fromarray(arr[..., :3]).quantize(128, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    arr[..., :3] = np.where(m[..., None], np.asarray(q), 0)
    Image.fromarray(arr).save(OUT + name + '.png')
    report[name] = dict(frames=n, srcCell=round(W / n, 1), cell=[CW, CH], pad=pad, scale=round(s, 3))
os.makedirs(OUT, exist_ok=True); rep = {}
for name, n in [('base', 1), ('hatch', 6), ('destroy', 5)]:
    rgb, al = key(SRC + name + '.png'); build(name, rgb, al, n, rep)
print(json.dumps(rep, ensure_ascii=False))
