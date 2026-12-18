# 엉겨 붙은 짐승 도트화 (2026-12-18): 정리된 시트(칸 672px, 몸 크기 동일)를 초록 키잉 → ×0.625(칸 420px, 몸 길이 약 400px) → 1px 도트(이진 알파, 192색)
#  바닥선 두 종류: walk·run 472/512, 나머지 600/640 — 둘 다 바닥선 아래 40px라 축소 후 pad 25로 같음 (칸 가운데·바닥선 기준 그대로)
#  base.png = walk 첫 컷(바닥선 아래 pad를 잘라 발이 아래끝), idle2.png = phase2.png를 같은 방식으로 자른 2페이즈 멈춤 자세
#  base_old·grid*_raw·dying은 안 씀. 저장소 루트에서: python3 tools/tangled_sheets.py [원본 폴더] [출력 폴더]
import numpy as np, sys, json, os
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/units/엉겨 붙은 짐승_boss/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/units/wolf_tangled_boss/'
CW0, CW = 672, 420
def conv(name, n, ground, rep):
    a = np.asarray(Image.open(SRC + name + '.png').convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gd = g - np.maximum(r, b)
    al = np.clip(1 - (gd - 30) / 60.0, 0, 1)
    a[..., 1] = np.where(gd > 0, np.minimum(g, np.maximum(r, b) + 6), g)
    H0 = a.shape[0]; s = CW / CW0; H = round(H0 * s)
    pre = np.dstack([a * al[..., None], al * 255])
    out = np.zeros((H, CW * n, 4), np.uint8)
    for k in range(n):
        cell = np.ascontiguousarray(pre[:, k * CW0:(k + 1) * CW0])
        ch = [np.asarray(Image.fromarray(np.ascontiguousarray(cell[..., c]), 'F').resize((CW, H), Image.BOX)) for c in range(4)]
        A = ch[3]; C = np.stack(ch[:3], -1); C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
        out[:, k * CW:(k + 1) * CW, :3] = C; out[:, k * CW:(k + 1) * CW, 3] = np.where(A > 110, 255, 0)
    m = out[..., 3] > 0
    q = Image.fromarray(out[..., :3]).quantize(192, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    out[..., :3] = np.where(m[..., None], np.asarray(q), 0)
    pad = H - round(ground * s)
    rep[name] = dict(frames=n, cell=[CW, H], pad=pad, srcGround=ground)
    return out, pad
os.makedirs(OUT, exist_ok=True); rep = {}
SHEETS = [('walk', 8, 472), ('run', 8, 472), ('bite', 2, 600), ('sweep', 2, 600), ('thrash', 2, 600), ('crash', 2, 600), ('tear', 2, 600), ('phase2', 1, 600), ('death', 3, 600)]
for name, n, gy in SHEETS:
    out, pad = conv(name, n, gy, rep)
    if name == 'walk': Image.fromarray(out[:out.shape[0] - pad, :CW]).save(OUT + 'base.png')
    if name == 'phase2': Image.fromarray(out[:out.shape[0] - pad, :CW]).save(OUT + 'idle2.png')
    else: Image.fromarray(out).save(OUT + name + '.png')
print(json.dumps(rep, ensure_ascii=False))
