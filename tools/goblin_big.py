import sys, math, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pixgen import *
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets')
# 레퍼런스 스타일: 진한 초록, 옆으로 넓은 둥근 머리, 분홍 속귀, 작은 점 눈, 아래 송곳니 2개, 짧은 몸 + 갈색 바지
PAL={
 'skin':((88,158,56),(62,120,40),(118,186,76),False),
 'skin2':((70,132,46),(54,104,36),(70,132,46),True),
 'ear':((240,150,150),(220,120,130),(240,150,150),True),
 'pants':((128,82,52),(98,60,36),(150,102,66),False),
 'eye':((24,20,22),(24,20,22),(24,20,22),True),
 'tusk':((250,248,236),(250,248,236),(250,248,236),True),
 'wood':((150,96,56),(116,70,40),(176,120,74),False),
 'steel':((180,190,200),(130,140,152),(220,228,236),False),
}
def goblin(bob=0, legL=(0,0), legR=(0,0), arm=20, lean=0, blink=False):
    cv=Canvas(34,30); ox=2+lean; oy=1+bob
    # 다리·발
    cv.rect(ox+11+legL[0],oy+23+legL[1],3,3,'skin2')
    cv.rect(ox+16+legR[0],oy+23+legR[1],3,3,'skin')
    # 몸통 + 바지
    cv.rect(ox+10,oy+16,10,5,'skin')
    cv.rect(ox+10,oy+20,10,4,'pants')
    cv.rect(ox+8,oy+17,2,4,'skin2')                  # 뒷팔
    def weapon():
        hx,hy=ox+21,oy+19; a=math.radians(arm)
        ux,uy=math.cos(a),math.sin(a); nx,ny=-uy,ux
        ex,ey=hx+ux*4,hy+uy*4
        cv.line(hx,hy,ex,ey,'wood',2)
        # 식칼 날 (손잡이 끝에서 앞으로, 한쪽으로 넓게)
        p=[(ex,ey),(ex+ux*5,ey+uy*5),(ex+ux*5+nx*3.5,ey+uy*5+ny*3.5),(ex+nx*3.5,ey+ny*3.5)]
        cv.poly(p,'steel')
        cv.rect(hx-1,hy-1,3,3,'skin')                 # 손
    behind = arm < -140
    if behind: weapon()
    # 귀 (옆으로, 분홍 속귀)
    cv.poly([(ox+8,oy+8),(ox+0,oy+11),(ox+8,oy+14)],'skin')
    cv.poly([(ox+22,oy+8),(ox+30,oy+11),(ox+22,oy+14)],'skin')
    cv.rect(ox+4,oy+10,3,2,'ear'); cv.rect(ox+24,oy+10,3,2,'ear')
    # 머리 (옆으로 넓게)
    cv.ellipse(ox+15,oy+10,8.6,7,'skin')
    # 얼굴 (살짝 오른쪽)
    if blink:
        cv.px(ox+14,oy+11,'eye'); cv.px(ox+19,oy+11,'eye')
    else:
        cv.rect(ox+14,oy+10,1,2,'eye'); cv.rect(ox+19,oy+10,1,2,'eye')
    cv.px(ox+15,oy+14,'tusk'); cv.px(ox+19,oy+14,'tusk')
    if not behind: weapon()
    return render(cv,PAL)
idle=[goblin(0), goblin(1), goblin(1), goblin(0,blink=True)]
walk=[goblin(0,(1,-1),(-1,0)), goblin(1), goblin(0,(-1,0),(1,-1)), goblin(1)]
attack=[goblin(0,arm=-110,lean=-1), goblin(0,arm=-30), goblin(1,arm=40,lean=1), goblin(0,arm=25)]
for n,fr in [('idle',idle),('walk',walk),('attack',attack)]: sheet(fr,1).save(f'{OUT}/goblin_{n}.png')
