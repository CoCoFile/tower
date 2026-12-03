"""작은 도트 스프라이트 생성기: 부위를 색 번호로 찍고 → 외곽선·명암 자동"""
import numpy as np
from PIL import Image

class Canvas:
    def __init__(s,w,h): s.w,s.h=w,h; s.c=np.zeros((h,w),dtype=object); s.c[:]=None
    def px(s,x,y,col):
        if 0<=x<s.w and 0<=y<s.h: s.c[y,x]=col
    def rect(s,x,y,w,h,col):
        for yy in range(y,y+h):
            for xx in range(x,x+w): s.px(xx,yy,col)
    def ellipse(s,cx,cy,rx,ry,col):
        for yy in range(int(cy-ry)-1,int(cy+ry)+2):
            for xx in range(int(cx-rx)-1,int(cx+rx)+2):
                if ((xx+0.5-cx)/rx)**2+((yy+0.5-cy)/ry)**2<=1: s.px(xx,yy,col)
    def poly(s,pts,col):
        xs=[p[0] for p in pts]; ys=[p[1] for p in pts]
        for yy in range(int(min(ys)),int(max(ys))+1):
            for xx in range(int(min(xs)),int(max(xs))+1):
                if inside(xx+0.5,yy+0.5,pts): s.px(xx,yy,col)
    def line(s,x0,y0,x1,y1,col,w=1):
        n=int(max(abs(x1-x0),abs(y1-y0))*2)+1
        for i in range(n+1):
            t=i/n; x=x0+(x1-x0)*t; y=y0+(y1-y0)*t
            for dx in range(w):
                for dy in range(w): s.px(int(round(x))+dx-w//2,int(round(y))+dy-w//2,col)

def inside(x,y,pts):
    c=False; n=len(pts)
    for i in range(n):
        x1,y1=pts[i]; x2,y2=pts[(i+1)%n]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c

def render(cv,pal,outline=(22,18,20)):
    """색 이름 → RGB, 아래·오른쪽 가장자리는 어둡게, 위·왼쪽은 밝게, 바깥 1px 외곽선"""
    h,w=cv.h,cv.w; img=np.zeros((h+2,w+2,4),'uint8')
    filled=np.zeros((h+2,w+2),bool)
    for y in range(h):
        for x in range(w):
            k=cv.c[y,x]
            if k is None: continue
            base,dark,light,flat=pal[k]
            col=base
            if not flat:
                below=cv.c[y+1,x] if y+1<h else None
                right=cv.c[y,x+1] if x+1<w else None
                above=cv.c[y-1,x] if y>0 else None
                if below!=k or right!=k: col=dark
                elif above!=k: col=light
            img[y+1,x+1,:3]=col; img[y+1,x+1,3]=255; filled[y+1,x+1]=True
    # 외곽선
    from scipy import ndimage
    ring=ndimage.binary_dilation(filled)&~filled
    img[ring,:3]=outline; img[ring,3]=255
    return img

def sheet(frames,scale):
    h,w=frames[0].shape[:2]
    out=Image.new('RGBA',(w*len(frames),h))
    for i,f in enumerate(frames): out.paste(Image.fromarray(f,'RGBA'),(i*w,0))
    return out.resize((out.width*scale,out.height*scale),Image.NEAREST)
