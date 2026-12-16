# 고블린 킹 시트 정렬: 프레임마다 왕좌 왼쪽 아래(다리+팔걸이 해골)를 base 그림과 맞춰 크기·위치를 base 기준으로 통일
import numpy as np, cv2, sys
from PIL import Image
B=np.array(Image.open('assets/units/goblin_king/base.png'))
def rgbbg(a): al=a[...,3:4]/255.0; return (a[...,:3]*al+80*(1-al)).astype(np.uint8)
TX,TY=15,150; tpl=rgbbg(B[TY:258, TX:95])
def fit(img, scales):
    best=None
    for s in scales:
        t=cv2.resize(tpl,None,fx=s,fy=s,interpolation=cv2.INTER_AREA)
        r=cv2.matchTemplate(img,t,cv2.TM_CCOEFF_NORMED); _,mv,_,ml=cv2.minMaxLoc(r)
        if best is None or mv>best[0]: best=(mv,s,ml)
    return best
def fix(name, n, top, bot):
    S=np.array(Image.open(f'assets/units/goblin_king/{name}.png')); w=S.shape[1]//n
    frames=[S[:, i*w:(i+1)*w] for i in range(n)]
    ss=[fit(rgbbg(f), np.arange(0.8,1.25,0.01))[1] for f in frames]; s=float(np.median(ss))
    W=B.shape[1]; H=B.shape[0]+top+bot
    out=np.zeros((H, W*n, 4), np.uint8)
    for i,f in enumerate(frames):
        _,_,(mx,my)=fit(rgbbg(f), [s])
        k=1/s; big=cv2.resize(f, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
        # premultiplied 없이 키운 뒤 알파 정리
        big[...,3]=np.where(big[...,3]>110,255,0)
        ox=TX-round(mx*k); oy=TY+top-round(my*k)
        cell=np.zeros((H,W,4),np.uint8)
        x0,y0=max(0,ox),max(0,oy); x1,y1=min(W,ox+big.shape[1]),min(H,oy+big.shape[0])
        cell[y0:y1,x0:x1]=big[y0-oy:y1-oy, x0-ox:x1-ox]
        out[:, i*W:(i+1)*W]=cell
        print(name,i,'scale',round(s,3),'off',ox,oy)
    Image.fromarray(out).save(f'assets/units/goblin_king/{name}.png')
    print(name,'size',out.shape[1],out.shape[0],'pad',bot)
fix('attack',8, 100, 12)
fix('death',8, 40, 14)
