# 강격 아이콘: 3×3 초록 배경 시트 → assets/items/<id>.png (128, 투명, 가장자리 초록 빼기·디스필, 워터마크 제거)
#  python3 tools/strike_icons.py art/items/strike/sheet.png assets/items
import numpy as np, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
ids = ['strike_wrist', 'strike_weight', 'strike_band', 'strike_gong', 'strike_wedge', 'strike_crusher', 'strike_boots', 'strike_heart', 'strike_master']
bg = np.median(im[:40, :40].reshape(-1, 3), 0)                       # 배경 초록
r, g, b = im[..., 0], im[..., 1], im[..., 2]
spill = g - np.maximum(r, b)
alpha = np.clip(1 - (spill - 25) / 95, 0, 1)
# 반투명 가장자리: 배경 초록을 빼서 원래 색(주황 빛번짐)을 되살림
a3 = np.maximum(alpha, 0.05)[..., None]
un = (im - (1 - a3) * bg) / a3
rgb = np.where((alpha > 0.02)[..., None] & (alpha < 0.98)[..., None], un, im)
rgb = np.clip(rgb, 0, 255)
# 디스필: 초록이 빨강·파랑 중 큰 쪽보다 넘치지 않게
rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) * 1.0)
A = (alpha * 255).astype(np.uint8)
A[int(H * 0.865):int(H * 0.915), int(W * 0.865):int(W * 0.915)] = 0     # 워터마크
rgba = np.dstack([rgb.astype(np.uint8), A])
cw, ch = W / 3, H / 3
for i, id_ in enumerate(ids):
    cx, cy = i % 3, i // 3
    cell = rgba[int(cy * ch):int((cy + 1) * ch), int(cx * cw):int((cx + 1) * cw)].copy()
    cell[..., 3] = np.where(cell[..., 3] < 12, 0, cell[..., 3])
    ys, xs = np.where(cell[..., 3] > 40)
    pad = 6
    x0, y0 = max(0, xs.min() - pad), max(0, ys.min() - pad); x1, y1 = min(cell.shape[1] - 1, xs.max() + pad), min(cell.shape[0] - 1, ys.max() + pad)
    c = Image.fromarray(cell[y0:y1 + 1, x0:x1 + 1], 'RGBA')
    s = 122 / max(c.size)
    c = c.convert('RGBa').resize((max(1, round(c.size[0] * s)), max(1, round(c.size[1] * s))), Image.LANCZOS).convert('RGBA')
    o = Image.new('RGBA', (128, 128), (0, 0, 0, 0)); o.alpha_composite(c, ((128 - c.size[0]) // 2, (128 - c.size[1]) // 2))
    o.save(f'{out}/{id_}.png'); print(id_, c.size)
