# 무구 아이콘: 3×3 초록 배경 시트 → assets/items/<id>.png (128, 투명, 디스필, 워터마크 제거)
import numpy as np, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
ids = ['arms_sword','arms_spear','arms_axe','arms_hammer','arms_shield','arms_whetstone','arms_duel_mark','arms_armory_key','arms_master']
r, g, b = im[...,0], im[...,1], im[...,2]
spill = g - np.maximum(r, b)                      # 초록이 얼마나 넘치나
alpha = np.clip(1 - (spill - 30) / 90, 0, 1)      # 30 이하면 불투명, 120 이상이면 투명
# 디스필: 초록이 다른 채널보다 넘치는 만큼 깎음 (가장자리 초록 기운 제거, 푸른 잔광은 b가 커서 유지)
g2 = np.where(spill > 0, np.maximum(r, b) + np.minimum(spill, 0) , g)
g2 = np.minimum(g, np.maximum(r, b) * 1.0 + 0)    # g를 max(r,b) 이하로
rgb = np.stack([r, np.where(spill > 0, g2, g), b], -1)
# 반투명 가장자리는 배경 초록이 섞여 있으니 un-premultiply 대신 위 디스필로 충분
A = (alpha * 255).astype(np.uint8)
# 워터마크(오른쪽 아래 반짝이)
A[int(H*0.865):int(H*0.91), int(W*0.865):int(W*0.91)] = 0
rgba = np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), A])
cw, ch = W / 3, H / 3
for i, id_ in enumerate(ids):
    cx, cy = i % 3, i // 3
    cell = rgba[int(cy*ch):int((cy+1)*ch), int(cx*cw):int((cx+1)*cw)].copy()
    a = cell[...,3]
    # 작은 먼지 정리: 알파 아주 낮은 픽셀 0
    cell[...,3] = np.where(a < 12, 0, a)
    ys, xs = np.where(cell[...,3] > 40)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    pad = 6
    x0, y0 = max(0, x0-pad), max(0, y0-pad); x1, y1 = min(cell.shape[1]-1, x1+pad), min(cell.shape[0]-1, y1+pad)
    c = Image.fromarray(cell[y0:y1+1, x0:x1+1], 'RGBA')
    s = 122 / max(c.size)
    c = c.convert('RGBa').resize((max(1, round(c.size[0]*s)), max(1, round(c.size[1]*s))), Image.LANCZOS).convert('RGBA')
    o = Image.new('RGBA', (128, 128), (0,0,0,0)); o.alpha_composite(c, ((128-c.size[0])//2, (128-c.size[1])//2))
    o.save(f'{out}/{id_}.png')
    print(id_, c.size)
