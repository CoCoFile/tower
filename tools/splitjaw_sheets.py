# 갈라진 늑대 도트화 (2026-12-18): 초록 키잉 → 빈칸 기준 자르기 → 몸 길이(가로) 맞춤 → 1px 도트(이진 알파, 160색)
#  네 발 짐승이라 키가 아니라 몸 길이(첫 컷 가로 폭)를 LEN px에 맞춤. pounce는 깨진 컷(인덱스 6)을 빼고 7컷
#  base.png는 run 첫 컷을 그대로 씀 (멈춰 있을 때 run 첫 컷, 배율 기준도 같은 칸)
#  저장소 루트에서: python3 tools/splitjaw_sheets.py [원본 폴더] [출력 폴더]
import numpy as np, sys, json, os
from PIL import Image
from scipy import ndimage
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/units/갈라진 늑대/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/units/wolf_splitjaw/'
LEN = 240
def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gd = g - np.maximum(r, b)
    alpha = np.clip(1 - (gd - 25) / 60.0, 0, 1)
    m = alpha > 0.5
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=3))
    if n:
        sz = ndimage.sum(m, lab, range(1, n + 1)); keep = np.zeros(n + 1, bool); keep[1:] = sz > 600
        alpha *= keep[lab]                                # 워터마크(오른쪽 아래 반짝이) 등 작은 조각 제거
    g2 = np.where(gd > 0, np.minimum(g, np.maximum(r, b) + 6), g)
    return np.stack([r, g2, b], -1).clip(0, 255).astype(np.uint8), alpha
def split(alpha, n):
    cols = (alpha > 0.5).sum(0) > 0; W = len(cols); segs = []; i = 0
    while i < W:
        if cols[i]:
            j = i
            while j < W and cols[j]: j += 1
            segs.append([i, j]); i = j
        else: i += 1
    while len(segs) > n:
        gaps = [segs[k + 1][0] - segs[k][1] for k in range(len(segs) - 1)]; k = int(np.argmin(gaps))
        segs[k] = [segs[k][0], segs[k + 1][1]]; del segs[k + 1]
    while len(segs) < n:
        k = max(range(len(segs)), key=lambda q: segs[q][1] - segs[q][0]); a0, a1 = segs[k]
        cnt = (alpha[:, a0:a1] > 0.5).sum(0); lo, hi = int((a1 - a0) * 0.3), int((a1 - a0) * 0.7)
        c = a0 + lo + int(np.argmin(cnt[lo:hi])); segs[k] = [a0, c]; segs.insert(k + 1, [c, a1])
    return segs
def bbox(a):
    ys, xs = np.where(a > 0.5); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
def build(name, n, drop, rep):
    rgb, al = key(SRC + name + '.png')
    segs = [s for i, s in enumerate(split(al, n)) if i not in drop]
    fr = [(x0, al[:, x0:x1]) for x0, x1 in segs]
    b0 = bbox(fr[0][1]); s = LEN / (b0[2] - b0[0]); ground = b0[3]
    info = []
    for x0, a in fr:
        ys, xs = np.where(a > 0.5); info.append((x0, a, float(np.median(xs)), bbox(a)))   # 기준점: 몸 질량 가운데 x, 바닥선은 첫 컷 발끝
    half = int(np.ceil(max(max(ax - b[0], b[2] - ax) for _, _, ax, b in info) * s)) + 2
    top = int(np.ceil(max(ground - b[1] for *_, b in info) * s)); pad = int(np.ceil(max(0, max(b[3] - ground for *_, b in info)) * s)) + 1
    CW, CH = half * 2, top + pad + 2
    sheet = Image.new('RGBA', (CW * len(fr), CH), (0, 0, 0, 0))
    for i, (x0, a, ax, (bx0, by0, bx1, by1)) in enumerate(info):
        crop = np.dstack([rgb[by0:by1, x0 + bx0:x0 + bx1], (a[by0:by1, bx0:bx1] * 255).astype(np.uint8)]).astype(np.float32)
        crop[..., :3] *= crop[..., 3:4] / 255
        w2, h2 = max(1, round((bx1 - bx0) * s)), max(1, round((by1 - by0) * s))
        rs = Image.BOX if s < 1 else Image.LANCZOS
        ch = [np.asarray(Image.fromarray(crop[..., c], 'F').resize((w2, h2), rs)) for c in range(4)]
        A = np.clip(ch[3], 0, 255); C = np.stack(ch[:3], -1); C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
        tile = Image.fromarray(np.dstack([C.astype(np.uint8), np.where(A > 110, 255, 0).astype(np.uint8)]), 'RGBA')
        sheet.alpha_composite(tile, (i * CW + half + round((bx0 - ax) * s), CH - pad - round((ground - by0) * s)))
    arr = np.asarray(sheet).copy(); m = arr[..., 3] > 0
    q = Image.fromarray(arr[..., :3]).quantize(160, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    arr[..., :3] = np.where(m[..., None], np.asarray(q), 0)
    Image.fromarray(arr).save(OUT + name + '.png')
    rep[name] = dict(frames=len(fr), dropped=sorted(drop), cell=[CW, CH], pad=pad, scale=round(s, 3), srcLen=int(b0[2] - b0[0]))
    return CW, CH
os.makedirs(OUT, exist_ok=True); rep = {}
CW, CH = build('run', 8, set(), rep)
build('pounce', 8, {6}, rep)
build('death', 6, set(), rep)
Image.open(OUT + 'run.png').crop((0, 0, CW, CH - rep['run']['pad'])).save(OUT + 'base.png')   # 멈춤 = run 첫 컷 (정지 그림은 pad가 안 먹으니 바닥선 아래를 잘라 발이 아래끝)
rep['base'] = dict(size=[CW, CH], note='run 첫 컷')
print(json.dumps(rep, ensure_ascii=False))
