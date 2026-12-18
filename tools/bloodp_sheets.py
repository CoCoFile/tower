# 피의 대사제 도트화: 초록 키잉 → 프레임 자르기 → 몸 키 맞춤 → 1px 도트(이진 알파, 192색) → 셀 시트
import numpy as np, sys, json
from PIL import Image
from scipy import ndimage
SRC = 'art/units/피의 대사제_boss/'   # 저장소 루트에서 실행: python3 tools/bloodp_sheets.py assets/units/wolf_blood_priestess/
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/tower/assets/units/wolf_blood_priestess/'
TARGET = 240            # move 0번 컷 몸 키(촉수 끝~살점 바닥)
def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.maximum(r, b)
    gd = g - m                                   # 초록 우세도
    alpha = np.clip(1 - (gd - 25) / 60.0, 0, 1)  # gd<25 불투명, >85 투명
    g2 = np.where(gd > 0, np.minimum(g, m + 6), g)   # 디스필
    rgb = np.stack([r, g2, b], -1).clip(0, 255).astype(np.uint8)
    return rgb, alpha
def clean(alpha):
    # 작은 조각(워터마크 별 등) 제거: 큰 덩어리만
    m = alpha > 0.5
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=3))
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.zeros(n + 1, bool); keep[1:] = sizes > 1500
    return alpha * keep[lab], [(i + 1, int(s)) for i, s in enumerate(sizes) if s <= 1500]
def split(alpha, n, fixed=False):
    W = alpha.shape[1]; cols = (alpha > 0.5).sum(0) > 0
    if fixed:
        xs = np.where(cols)[0]; x0, x1 = xs[0], xs[-1] + 1; w = (x1 - x0) / n
        return [(int(x0 + i * w), int(x0 + (i + 1) * w)) for i in range(n)]
    segs = []; i = 0
    while i < W:
        if cols[i]:
            j = i
            while j < W and cols[j]: j += 1
            segs.append([i, j]); i = j
        else: i += 1
    while len(segs) > n:                          # 가장 좁은 틈부터 합침
        gaps = [segs[k + 1][0] - segs[k][1] for k in range(len(segs) - 1)]
        k = int(np.argmin(gaps)); segs[k] = [segs[k][0], segs[k + 1][1]]; del segs[k + 1]
    while len(segs) < n:                          # 붙어 있는 컷: 가장 넓은 덩어리를 가운데 근처의 가장 얇은 열에서 자름
        k = max(range(len(segs)), key=lambda q: segs[q][1] - segs[q][0]); a0, a1 = segs[k]
        cnt = (alpha[:, a0:a1] > 0.5).sum(0); lo, hi = int((a1 - a0) * 0.3), int((a1 - a0) * 0.7)
        c = a0 + lo + int(np.argmin(cnt[lo:hi])); segs[k] = [a0, c]; segs.insert(k + 1, [c, a1])
    assert len(segs) == n, (len(segs), n)
    return [tuple(s) for s in segs]
def bbox(al):
    ys, xs = np.where(al > 0.5); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
SHEETS = {   # 이름: (컷 수, 기준 컷, 고정 간격, x 보정 px(출력 기준))
  'move': (8, 0, False, 0), 'sweep': (10, 0, False, 0), 'slam': (8, 7, False, 0),
  'absorb': (10, 0, False, 0), 'phase2': (8, 0, False, 0), 'death': (8, 0, False, 0),
}
def process(name, n, ref, fixed, xfix, report):
    rgb, al = key(SRC + name + '.png'); al, dropped = clean(al)
    segs = split(al, n, fixed)
    frames = []
    for (x0, x1) in segs:
        a = al[:, x0:x1].copy()
        if fixed:                                   # 고정 간격: 칸 밖으로 넘친 옆 컷 조각 제거(가장 큰 덩어리 기준)
            lab, k = ndimage.label(ndimage.binary_dilation(a > 0.5, iterations=4))
            if k > 1:
                sz = ndimage.sum(a > 0.5, lab, range(1, k + 1)); a = a * (lab == (int(np.argmax(sz)) + 1))
        frames.append((x0, a))
    # 바닥선: 기준 컷의 살점 바닥 (death는 0번 컷 = 낫 떨어지기 전)
    gx0, ga = frames[ref]; bx0, by0, bx1, by1 = bbox(ga)
    ground = by1; body = by1 - by0
    s = TARGET / body
    out = []
    for i, (x0, a) in enumerate(frames):
        ys, xs = np.where(a > 0.5)
        band = (ys > ground - body * 0.22) & (ys < ground - body * 0.03)     # 살점 덩어리 띠
        ax = float(np.median(xs[band])) if band.sum() > 50 else float(np.median(xs))
        X0, Y0, X1, Y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        out.append(dict(x0=x0, a=a, ax=ax, bb=(X0, Y0, X1, Y1)))
    # 셀 크기 (출력 px)
    L = max(o['ax'] - o['bb'][0] for o in out) * s; R = max(o['bb'][2] - o['ax'] for o in out) * s
    half = int(np.ceil(max(L, R) + abs(xfix))) + 2
    top = max(ground - o['bb'][1] for o in out) * s; bot = max(0, max(o['bb'][3] - ground for o in out)) * s
    pad = int(np.ceil(bot)) + 1; CH = int(np.ceil(top)) + pad + 2; CW = half * 2
    sheet = Image.new('RGBA', (CW * n, CH), (0, 0, 0, 0))
    for i, o in enumerate(out):
        X0, Y0, X1, Y1 = o['bb']
        crop_rgb = rgb[Y0:Y1, o['x0'] + X0:o['x0'] + X1]; crop_a = o['a'][Y0:Y1, X0:X1]
        im = Image.fromarray(np.dstack([crop_rgb, (crop_a * 255).astype(np.uint8)]), 'RGBA')
        # 미리곱 후 축소 (가장자리 초록 번짐 방지)
        pre = np.asarray(im).astype(np.float32); pre[..., :3] *= pre[..., 3:4] / 255
        w2, h2 = max(1, round((X1 - X0) * s)), max(1, round((Y1 - Y0) * s))
        ch = [Image.fromarray(pre[..., c].astype(np.float32), 'F').resize((w2, h2), Image.BOX if s < 1 else Image.LANCZOS) for c in range(4)]
        A = np.clip(np.asarray(ch[3]), 0, 255); C = np.stack([np.asarray(c) for c in ch[:3]], -1)
        C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
        tile = Image.fromarray(np.dstack([C.astype(np.uint8), np.where(A > 110, 255, 0).astype(np.uint8)]), 'RGBA')
        px = i * CW + half + round((X0 - o['ax']) * s) + xfix
        py = CH - pad - round((ground - Y0) * s)
        sheet.alpha_composite(tile, (px, py))
    # 192색 양자화 (불투명 픽셀만)
    arr = np.asarray(sheet).copy(); m = arr[..., 3] > 0
    q = Image.fromarray(arr[..., :3]).quantize(192, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    arr[..., :3] = np.where(m[..., None], np.asarray(q), 0)
    Image.fromarray(arr).save(OUT + name + '.png')
    report[name] = dict(frames=n, cell=[CW, CH], pad=pad, scale=round(s, 3), srcBody=int(body), dropped=dropped)
    return s, ground
import os; os.makedirs(OUT, exist_ok=True)
rep = {}
for k, v in SHEETS.items(): process(k, *v, rep)
# base: 1컷, 워터마크 제거, 몸 키 240
rgb, al = key(SRC + 'base.png'); al, dr = clean(al)
X0, Y0, X1, Y1 = bbox(al); s = TARGET / (Y1 - Y0)
im = Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)])[Y0:Y1, X0:X1], 'RGBA')
pre = np.asarray(im).astype(np.float32); pre[..., :3] *= pre[..., 3:4] / 255
w2, h2 = round((X1 - X0) * s), TARGET
ch = [Image.fromarray(pre[..., c], 'F').resize((w2, h2), Image.BOX) for c in range(4)]
A = np.asarray(ch[3]); C = np.stack([np.asarray(c) for c in ch[:3]], -1); C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
arr = np.dstack([C.astype(np.uint8), np.where(A > 110, 255, 0).astype(np.uint8)]); m = arr[..., 3] > 0
q = Image.fromarray(arr[..., :3]).quantize(192, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB'); arr[..., :3] = np.where(m[..., None], np.asarray(q), 0)
Image.fromarray(arr).save(OUT + 'base.png'); rep['base'] = dict(size=[w2, h2], scale=round(s, 3), dropped=dr)
print(json.dumps(rep, ensure_ascii=False))
# base 기준점 맞춤: 살점 중심(90px)을 가운데로 → 왼쪽 23px 여백 (bp.py 실행 후 한 번)
_i = Image.open(OUT + 'base.png')
if _i.width == 203: _c = Image.new('RGBA', (226, 240)); _c.paste(_i, (23, 0)); _c.save(OUT + 'base.png')
