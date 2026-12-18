# 60층 달의 제단 도트화 (2026-12-19): 교주·땅을 기는 늑대(빙의 무당 개)·SD 무당 개
#  교주: 칸 640×640, 바닥선 600 → ×0.5 (칸 320, 아래 여백 20 = pad)
#  땅을 기는 늑대: 칸 800×512, 바닥선 480 → ×0.6 (칸 480×307, 아래 여백 19 = pad)
#  SD 무당 개: 1024 원본 → ×0.25 (256), 바닥선은 그림 아래끝. bound_free = 사슬 중 몸 밖으로 뻗은 부분을 지운 것 (구출 직후)
#  각 base.png는 기본 컷(idle)에서 바닥선 아래를 잘라 발이 아래끝 (정지 그림은 pad를 안 씀)
#  저장소 루트에서: python3 tools/moonaltar_sheets.py [art/units 폴더] [assets/units 폴더]
import numpy as np, sys, json, os
from PIL import Image
from scipy import ndimage
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/units/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/units/'
def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gd = g - np.maximum(r, b)
    al = np.clip(1 - (gd - 30) / 60.0, 0, 1)
    a[..., 1] = np.where(gd > 0, np.minimum(g, np.maximum(r, b) + 6), g)
    return a, al
def shrink(a, al, W, H, colors, thr=110):
    pre = np.dstack([a * al[..., None], al * 255])
    ch = [np.asarray(Image.fromarray(np.ascontiguousarray(pre[..., c]), 'F').resize((W, H), Image.BOX)) for c in range(4)]
    A = ch[3]; C = np.stack(ch[:3], -1); C = np.where(A[..., None] > 1, C / np.maximum(A[..., None], 1) * 255, 0).clip(0, 255)
    return np.dstack([C, np.where(A > thr, 255, 0)]).astype(np.uint8)
def quant(out, colors):
    m = out[..., 3] > 0
    q = Image.fromarray(np.ascontiguousarray(out[..., :3])).quantize(colors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    out[..., :3] = np.where(m[..., None], np.asarray(q), 0); return out
def sheet(src, dst, n, cw0, ground, s, colors, rep):
    a, al = key(src); H0 = a.shape[0]; cw = round(cw0 * s); H = round(H0 * s)
    out = np.zeros((H, cw * n, 4), np.uint8)
    for k in range(n): out[:, k * cw:(k + 1) * cw] = shrink(a[:, k * cw0:(k + 1) * cw0], al[:, k * cw0:(k + 1) * cw0], cw, H, colors)
    out = quant(out, colors); Image.fromarray(out).save(dst)
    pad = H - round(ground * s); rep[os.path.basename(os.path.dirname(dst)) + '/' + os.path.basename(dst)] = dict(frames=n, cell=[cw, H], pad=pad)
    return out, pad, cw
rep = {}
L = OUT + 'wolf_cult_leader_boss/'; os.makedirs(L, exist_ok=True)
for name, n in [('idle', 1), ('swing', 2), ('chain', 2), ('cast', 1), ('drain', 1), ('stagger', 1), ('vanish', 1), ('death', 4)]:
    o, pad, cw = sheet(SRC + '교주_boss/' + name + '.png', L + name + '.png', n, 640, 600, 0.5, 160, rep)
    if name == 'idle': Image.fromarray(o[:o.shape[0] - pad, :cw]).save(L + 'base.png')
C = OUT + 'wolf_crawler_boss/'; os.makedirs(C, exist_ok=True)
for name, n in [('idle', 1), ('slash', 2), ('bite', 2), ('bell', 1), ('throw', 1), ('resist', 1), ('dash', 1), ('roar', 1), ('frenzy', 1), ('death', 2)]:
    o, pad, cw = sheet(SRC + '박수무당 개/' + name + '.png', C + name + '.png', n, 800, 480, 0.6, 192, rep)
    if name == 'idle': Image.fromarray(o[:o.shape[0] - pad, :cw]).save(C + 'base.png')
D = OUT + 'dog_shaman/'; os.makedirs(D, exist_ok=True)
for name in ['bound', 'base']:
    a, al = key(SRC + '박수무당 개/' + name + '.png')
    lab, nn = ndimage.label(al > 0.5); sz = ndimage.sum(al > 0.5, lab, range(1, nn + 1)); keep = np.zeros(nn + 1, bool); keep[1:] = sz > 300; al = al * keep[lab]   # 워터마크(반짝이) 제거
    o = quant(shrink(a, al, 256, 256, 128, thr=100), 128)
    ys, xs = np.where(o[..., 3] > 0); o = o[:ys.max() + 1]                      # 바닥선 = 그림 아래끝
    Image.fromarray(o).save(D + name + '.png'); rep['dog_shaman/' + name] = dict(size=[o.shape[1], o.shape[0]], top=int(ys.min()))
    if name == 'bound':
        m = o[..., 3] > 0
        ends = []                                                                  # 그림 끝까지 뻗은 사슬 끝 (코드에서 제단 기둥으로 이어 그림)
        for x in (0, o.shape[1] - 1):
            col = np.where(m[:, x])[0]
            if len(col):
                runs = np.split(col, np.where(np.diff(col) > 2)[0] + 1)
                for rr in runs: ends.append([x, int(rr.mean())])
        rep['dog_shaman/bound']['chainEnds'] = ends
        # 사슬 없는 버전(구출 직후): 몸 밖으로 뻗은 사슬만 지움 — 몸 폭(x 60~212) 밖과 오른쪽 아래 떨어진 무구를 지우고, 몸에 감긴 사슬은 남김
        f = o.copy(); f[:, :60] = 0; f[:, 213:] = 0
        Image.fromarray(f).save(D + 'bound_free.png')
print(json.dumps(rep, ensure_ascii=False))
