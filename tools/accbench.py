import asyncio, json, sys
from playwright.async_api import async_playwright
# 허수아비 측정: Lv7 전사, 오토·방어, 1층 맵에 고블린 6마리(HP 매우 큼, 공격 안 함, 이동 안 함) 40초 동안 준 피해
JS = r"""
(accs) => {
  Game.toTitle(); localStorage.setItem('tower.meta','{"gold":0,"up":{}}'); Meta.d=null;
  Game.start('warrior',{q:'smash',e:'spin',dodge:'roll',support:'mukhyang'}); Game.setMode('def'); G.accAuto=true;
  const p=G.player; while(p.lv<7) levelUp(p); p.pendingPicks=0; p.hp=p.maxHp;
  for (const id of accs) addAccessory(p,id);
  G.enemies=[]; G.hazards=[];
  const pos=[[3,3],[4,3.2],[3.3,4.1],[5,4.5],[4.2,5.2],[2.5,5]];
  for (const [x,y] of pos){ const e=createEnemy('goblin',5); e.x=x; e.y=y; e.hp=e.maxHp=1e7; e.atk=0; e.spd=0; e.data=Object.assign({},e.data,{exp:0}); e.exp=0; G.enemies.push(e); }
  p.x=6; p.y=6; G.state='play';
  let t=0; const T=40;
  while(t<T){ Game.update(1/60); t+=1/60; if(G.state==='pick'){HUD.choosePick&&0;} if(G.state!=='play') G.state='play'; p.hp=p.maxHp; }
  let d=0; for(const e of G.enemies) d+=e.maxHp-e.hp;
  return Math.round(d/T);
}
"""
async def main():
    sets=json.loads(sys.argv[1])
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/tower/index.html'); await pg.wait_for_timeout(500)
        out={}
        for name,accs in sets.items():
            vals=[await pg.evaluate(JS, accs) for _ in range(3)]
            out[name]=round(sum(vals)/3)
            print(name, out[name], vals, flush=True)
        print('ERR', errs[:3])
        await b.close()
asyncio.run(main())
