import sys, math, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pixgen import *
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets')
# 작은 버전: 머리가 몸의 대부분, 큰 검은 눈, 분홍 귀끝, 붉은 허리천, 붉은 손잡이 단검
PAL={
 'skin':((124,184,72),(92,146,54),(152,206,96),False),
 'skin2':((104,166,64),(84,136,50),(104,166,64),True),
 'ear':((230,140,150),(230,140,150),(230,140,150),True),
 'cloth':((140,64,62),(108,44,44),(166,88,82),False),
 'eye':((22,18,24),(22,18,24),(22,18,24),True),
 'blade':((222,228,236),(170,178,190),(250,250,255),False),
 'grip':((160,40,50),(160,40,50),(160,40,50),True),
}
def goblin(bob=0, legL=0, legR=0, arm=-55, lean=0, blink=False):
    cv=Canvas(24,20); ox=2+lean; oy=1+bob
    cv.rect(ox+8,oy+14+legL,1,2,'skin2'); cv.rect(ox+11,oy+14+legR,1,2,'skin')  # 다리
    cv.rect(ox+8,oy+10,4,3,'skin')                                               # 몸
    cv.rect(ox+7,oy+12,6,2,'cloth')                                              # 허리천
    cv.px(ox+7,oy+11,'skin2')                                                    # 뒷팔
    def knife():
        hx,hy=ox+13,oy+11; a=math.radians(arm); ux,uy=math.cos(a),math.sin(a)
        cv.line(hx,hy,hx+ux*1.5,hy+uy*1.5,'grip',1)
        cv.line(hx+ux*2,hy+uy*2,hx+ux*6,hy+uy*6,'blade',1)
        cv.px(hx,hy,'skin')
    behind=arm<-140
    if behind: knife()
    # 귀: 옆으로 길게, 끝은 분홍
    cv.poly([(ox+5,oy+5),(ox+0,oy+7),(ox+5,oy+8)],'skin'); cv.px(ox+1,oy+7,'ear'); cv.px(ox+2,oy+7,'ear')
    cv.poly([(ox+15,oy+5),(ox+20,oy+7),(ox+15,oy+8)],'skin'); cv.px(ox+19,oy+7,'ear'); cv.px(ox+18,oy+7,'ear')
    cv.ellipse(ox+10,oy+6,6,4.6,'skin')                                          # 큰 머리
    if blink:
        cv.rect(ox+8,oy+7,2,1,'eye'); cv.rect(ox+11,oy+7,2,1,'eye')
    else:
        cv.rect(ox+8,oy+6,2,2,'eye'); cv.rect(ox+11,oy+6,2,2,'eye')
    if not behind: knife()
    return render(cv,PAL)
idle=[goblin(0), goblin(1), goblin(1), goblin(0,blink=True)]
walk=[goblin(0,-1,0), goblin(1), goblin(0,0,-1), goblin(1)]
attack=[goblin(0,arm=-120,lean=-1), goblin(0,arm=-60), goblin(1,arm=20,lean=1), goblin(0,arm=-20)]
for n,fr in [('idle',idle),('walk',walk),('attack',attack)]: sheet(fr,1).save(f'{OUT}/goblin_{n}.png')
