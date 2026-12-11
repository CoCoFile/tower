# 쥐 전사(갓 쓴 선비) 새 시트: 초록 배경 빼기 → 프레임 나누기 → 갓 챙 너비로 크기 맞춤 → 발 기준선 맞춤
from PIL import Image
import numpy as np
from scipy import ndimage as nd
BRIM=118   # 갓 챙 너비(px)
def load(p, gem=True):
    a=np.array(Image.open(p).convert('RGB')).astype(int)
    g=a[...,1]-np.maximum(a[...,0],a[...,2]); fg=g<60
    H,W=fg.shape
    if gem: fg[int(H*0.85):,int(W*0.9):]=False
    lab,n=nd.label(fg); sz=nd.sum(fg,lab,range(1,n+1))
    return a,fg,lab,sz
def frames(a,fg,lab,sz,cents):
    n=len(sz); out=[]
    objs=nd.find_objects(lab); asg={}
    for i,sl in enumerate(objs):
        if sz[i]<60: continue
        xs=np.where(lab[sl]==i+1)[1]+sl[1].start; asg[i+1]=int(np.argmin([abs(xs.mean()-c) for c in cents]))
    for f in range(len(cents)):
        ids=[k for k,v in asg.items() if v==f]; out.append(np.isin(lab,ids))
    return out
def brim(a,m):
    mx=a.max(2); dark=m&(mx<75)
    ys,xs=np.where(m); top=ys.min(); h=ys.max()-top
    best=(0,0,0)
    for y in range(top,top+int(h*0.55)):
        row=np.where(dark[y])[0]
        if len(row)>best[0]: best=(len(row),row.min(),row.max())
    return best[2]-best[1], (best[1]+best[2])/2
def cut(a,m,ink=False,dust_y=None):
    ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    sub=a[y0:y1,x0:x1].copy(); mm=m[y0:y1,x0:x1]
    gg=sub[...,1]; lim=np.maximum(sub[...,0],sub[...,2]); sub[...,1]=np.where(gg>lim+10,lim+10,gg)
    rgba=np.zeros(sub.shape[:2]+(4,),np.uint8); rgba[...,:3]=sub; rgba[...,3]=mm*255
    if ink:
        r,g,b=[sub[...,i] for i in range(3)]; br=(r+g+b)/3; mxx=np.maximum(np.maximum(r,g),b); mnn=np.minimum(np.minimum(r,g),b)
        blue=(b-r>22)&(br>105)
        yy=np.arange(y0,y1)[:,None]; dust=(br>150)&((mxx-mnn)<70)&(yy>(dust_y or 10**9))
        im_=mm&(blue|dust); k=np.clip((br-100)/155,0,1)
        rgba[...,0]=np.where(im_,18,rgba[...,0]); rgba[...,1]=np.where(im_,16,rgba[...,1]); rgba[...,2]=np.where(im_,22,rgba[...,2])
        rgba[...,3]=np.where(im_,(120+135*k).astype(np.uint8),rgba[...,3])
    return Image.fromarray(rgba),(x0,y0,x1,y1)
def build(name,items,cw,ch,pad,out):
    """items: (img, bbox, scale, anchorx(src), groundY(src))"""
    sheet=Image.new('RGBA',(cw*len(items),ch))
    for i,(im,bb,k,ax,gy) in enumerate(items):
        w,h=max(1,round(im.width*k)),max(1,round(im.height*k)); im2=im.resize((w,h),Image.LANCZOS)
        px=i*cw+cw/2-(ax-bb[0])*k; py=(ch-pad)-(gy-bb[1])*k
        sheet.alpha_composite(im2,(int(round(px)),int(round(py)))) if px>=0 and py>=0 else sheet.paste(im2,(int(round(px)),int(round(py))),im2)
    sheet.save(out); print(name,sheet.size,len(items))
    return sheet
def series(path,cents,sel,ground='own',ink=(),dust_y=None,gem=True):
    a,fg,lab,sz=load(path,gem); ms=frames(a,fg,lab,sz,cents)
    bottoms=[np.where(m)[0].max() for m in ms]; gsheet=int(np.median(bottoms))
    ks=[]; res=[]
    for i in sel:
        m=ms[i]; bw,bx=brim(a,m); im,bb=cut(a,m,ink=i in ink,dust_y=dust_y)
        res.append((im,bb,bw,bx,bottoms[i],gsheet))
    kmed=BRIM/np.median([r[2] for r in res])   # 시트 안에서는 한 배율 (프레임마다 갓 각도가 달라 흔들림 방지)
    return [(im,bb,kmed,bx,(bot if ground=='own' else gs)) for im,bb,bw,bx,bot,gs in res]
if __name__=='__main__':
    import os; os.makedirs('out',exist_ok=True)
    CW,CH,PAD=230,230,10
    base=series('base_src.png',[1000],[0])
    build('base',base,CW,CH,PAD,'out/base.png')
    walk=series('walk_src.png',[214,641,1069,1580,1996,2424,2839],range(7),ground='sheet')
    build('walk',walk,CW,CH,PAD,'out/walk.png')   # ※ 이 7장은 사실 도약 그림 → assets/units/warrior/dodge.png는 칸 320×260으로 (2026-12-11, 230칸이면 꼬리·칼이 옆 칸으로 넘침)
    leapC=[202,606,927,1319,1699,2091,2519,2875]
    leap=series('leap_src.png',leapC,range(8),ground='sheet',ink=(4,5),dust_y=860)
    build('leap',leap,300,330,PAD,'out/leap.png')
    hit=series('leap_src.png',leapC,[3,4,5,6],ground='sheet',ink=(4,5),dust_y=860)
    build('attack',hit,300,330,PAD,'out/attack.png')
    st=series('stance_src.png',[321,832,1319,1794,2281,2780],[2,3,4,5])
    d1=series('dash_src.webp',[220,629,1700,2056,2430,2847],[0,1,5])
    build('stance',st+d1,CW,CH,PAD,'out/stance.png')
