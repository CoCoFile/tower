# 먹힌 석상 도트화 (2026-12-18): 정리된 시트(칸 376px, 몸 높이 약 395px)를 초록 키잉 → ×228/376(몸 약 240px) 축소 → 1px 도트(이진 알파, 160색)
#  칸 가운데·바닥선 기준은 원본 그대로 (walk3·death 바닥선 472/512, slam 600/640 → 축소 후 둘 다 아래 여백 24px = pad)
#  walk.png·walk2.png는 다리 순서가 틀린 예비본, *_raw.png는 정리 전 원본이라 안 씀. base.png = walk3 첫 컷 (멈춤 자세)
#  저장소 루트에서: python3 tools/statue_sheets.py [원본 폴더] [출력 폴더]
import numpy as np, sys, json, os
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/units/먹힌 석상/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/units/wolf_statue/'
CW0, CW = 376, 228
def conv(src, n, ground, rep, name):
    a = np.asarray(Image.open(SRC + src).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gd = g - np.maximum(r, b)
    al = np.clip(1 - (gd - 30) / 60.0, 0, 1)
    a[..., 1] = np.where(gd > 0, np.minimum(g, np.maximum(r, b) + 6), g)   # 디스필
    H0 = a.shape[0]; s = CW / CW0; H = round(H0 * s)
    pre = np.dstack([a * al[..., None], al * 255])
    out = np.zeros((H, CW * n, 4), np.uint8)
    for k in range(n):
        cell = pre[:, k * CW0:(k + 1) * CW0]
        ch = [np.asarray(Image.fromarray(np.ascontiguousarray(cell[..., c]), 'F').resize((CW, H), Image.BOX)) for c in range(4)]
        A = ch[3]; C = np.stack(ch[:3], -1); C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
        out[:, k * CW:(k + 1) * CW, :3] = C; out[:, k * CW:(k + 1) * CW, 3] = np.where(A > 110, 255, 0)
    m = out[..., 3] > 0
    q = Image.fromarray(out[..., :3]).quantize(160, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    out[..., :3] = np.where(m[..., None], np.asarray(q), 0)
    Image.fromarray(out).save(OUT + name + '.png')
    pad = H - round(ground * s)
    rep[name] = dict(frames=n, cell=[CW, H], pad=pad, scale=round(s, 4), srcGround=ground)
    return out
os.makedirs(OUT, exist_ok=True); rep = {}
w = conv('walk3.png', 8, 472, rep, 'walk')
conv('slam.png', 10, 600, rep, 'slam')
conv('death.png', 8, 472, rep, 'death')
Image.fromarray(w[:rep['walk']['cell'][1] - rep['walk']['pad'], :CW]).save(OUT + 'base.png'); rep['base'] = 'walk 첫 컷 (바닥선 아래 pad를 잘라 발이 그림 아래끝)'
print(json.dumps(rep, ensure_ascii=False))
