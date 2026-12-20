// ============================================================
// codex.js — 도감 (타이틀 화면 '📖 도감')
//  수집 기록은 이 브라우저에 저장 (localStorage tower.codex)
//   items[id] = 1 본 적 있음(레벨업 카드에 떴음) / 2 얻은 적 있음
//   mobs[kind] = { meet, kill }   skills[id] = 출발 때 고른 횟수   best = 최고 층   runs = 출발 횟수
// ============================================================
const Codex = {
  data: null,
  load() {
    if (this.data) return this.data;
    try { this.data = JSON.parse(localStorage.getItem('tower.codex')) || {}; } catch (e) { this.data = {}; }
    const d = this.data; d.items = d.items || {}; d.mobs = d.mobs || {}; d.skills = d.skills || {}; d.best = d.best || 0; d.runs = d.runs || 0; d.clears = d.clears || 0;
    if (typeof ACC_RENAMED !== 'undefined') for (const [o, n] of Object.entries(ACC_RENAMED)) {   // 2026-12-16: 없어진 장신구 기록은 이어받는 장신구로
      if (d.items[o]) { d.items[n] = Math.max(d.items[n] || 0, d.items[o]); delete d.items[o]; }
      if (d.maxed && d.maxed[o]) { d.maxed[n] = (+d.maxed[n] || 0) + (+d.maxed[o] || 0); delete d.maxed[o]; }
    }
    return d;
  },
  save() { try { localStorage.setItem('tower.codex', JSON.stringify(this.data)); } catch (e) { /* 저장 실패해도 게임은 계속 */ } if (typeof Cloud !== 'undefined') Cloud.queue(); },
  _t: 0,
  saveSoon() { clearTimeout(this._t); this._t = setTimeout(() => this.save(), 400); },   // 전투 중 잦은 기록은 모아서 저장

  seeItem(id) { const d = this.load(); if (!d.items[id]) { d.items[id] = 1; this.saveSoon(); } },
  getItem(id) { const d = this.load(); if (d.items[id] !== 2) { d.items[id] = 2; this.saveSoon(); } },
  meet(kind) { const d = this.load(), m = d.mobs[kind] = d.mobs[kind] || { meet: 0, kill: 0 }; if (!m.meet) { m.meet = 1; this.saveSoon(); } },
  kill(kind) { const d = this.load(), m = d.mobs[kind] = d.mobs[kind] || { meet: 1, kill: 0 }; m.meet = 1; m.kill++; this.saveSoon(); },
  startRun(p) {
    const d = this.load(); d.runs++;
    for (const st of p.skills || []) d.skills[st.id] = (d.skills[st.id] || 0) + 1;
    if (p.loadout) for (const k of ['dodge', 'support']) if (p.loadout[k]) d.skills[p.loadout[k]] = (d.skills[p.loadout[k]] || 0) + 1;
    this.save();
  },
  floor(n) { const d = this.load(); if (n > d.best) { d.best = n; this.saveSoon(); } },
  clear() { const d = this.load(); d.clears++; this.save(); },
};

// 도감에 실을 목록
function codexItems() { return ACCESSORIES.filter(a => ACTIVE_ELEMENTS.includes(a.el) || a.bond); }   // + 결속
const CODEX_MOBS = [
  { kind: 'goblin', lore: '탑의 원래 주인인 고블린. 다른 종족들에게 탑을 빼앗긴 뒤로는 아래층을 지키는 문지기 노릇을 하고 있다.', short: '몽둥이 근접, 예고 후 내려침', desc: '몽둥이를 든 기본 고블린. 몽둥이를 0.5초 들어 올렸다가(발밑 빨간 원) 내려친다 → 막기·회피 타이밍 연습 상대' },
  { kind: 'goblin_archer', lore: '무리에서 눈이 좋은 고블린만 활을 받는다. 화살촉은 동굴 바닥에서 주운 돌과 뼈를 갈아 만든다. 정면으로 맞서기보다 멀찍이 떨어져 쏘는 것을 좋아해서, 가까이 다가가면 허둥지둥 뒤로 물러난다.', short: '거리 두고 활, 옆으로 피하기', desc: '3.5칸 거리를 유지하며 활을 쏜다. 시위를 당기는 동안 점선으로 겨누고, 화살은 직선이라 옆으로 비켜서면 피할 수 있다' },
  { kind: 'goblin_shaman', lore: '탑의 기운을 읽는다는 늙은 고블린. 해골 지팡이로 초록 불꽃을 부리고, 쓰러진 동료의 뼈로 치유의 토템을 깎는다. 무리의 정신적 지주라 샤먼이 있는 한 고블린들은 물러서지 않는다. 고블린 킹에게 왕관을 씌운 것도 샤먼들이라는 소문이 있다.', short: '마법탄 + 치유 토템 + 소환', desc: '초록 마법탄을 쏘고, 옆에 치유의 토템을 세운다(동시에 1개). HP 60%·30%에서 고블린 2마리씩 불러낸다. 토템부터 부수자. 전장(5층 고블린 제단): 멈춰 서서 영혼 불꽃을 나선으로 쏘고, "제단의 심판"으로 제단 한쪽 절반을 통째로 터뜨린다(초록 반쪽 → 반대편으로)' },
  { kind: 'heal_totem', lore: '샤먼이 땅에 박아 깨우는 뒤틀린 나무. 가지에 매달린 해골은 탑에서 쓰러진 고블린들의 것이고, 그들의 남은 기운으로 동료의 상처를 메운다. 샤먼의 주문이 끊기면 그대로 말라 부서진다.', short: '주변 고블린 회복', desc: '샤먼이 세우는 나무 토템. 솟아난 뒤 1초마다 주변 4칸 고블린의 HP를 채운다. 샤먼 처치 시 함께 파괴' },
  { kind: 'goblin_king', lore: '원래 이 탑의 주인이던 고블린들의 왕. 영웅을 납치한 종족들이 힘으로 탑을 빼앗고 고블린을 문지기 개처럼 부리자, 분노한 왕은 자신의 종족과 황금의 주술을 바쳐 탑 안의 모든 자를 탑에 묶어 버렸다.', short: '왕좌 고정 · 낙인·호령·위엄', desc: '20층 보스. 왕좌에서 움직이지 않는다. 지팡이를 들면 저주 낙인(플레이어 자리에 보라 원이 차례로 터짐)·왕의 호령(맵 뒤쪽에서 부하 입장)을 쓰고, 가까이 붙으면 왕좌의 위엄(금색 큰 원 → 충격파·넉백). HP 50%에서 홉고블린 근위대장을 부르고 근위대장이 살아 있는 동안 무적 보호막' },
  { kind: 'hob_guard', lore: '고블린 킹이 가장 아끼는 호위. 족장 가운데 가장 강한 자를 골라 금빛 갑주를 입히고 왕좌 곁에 세웠다. 왕이 위험해질 때만 모습을 드러내며, 숨이 붙어 있는 한 왕에게 어떤 칼날도 닿지 못하게 한다.', short: '킹의 보호막 · 홉고블린 패턴', desc: '고블린 킹이 HP 50%에서 부르는 금빛 홉고블린. 찍기·휘두르기·지진·함성을 그대로 쓰고, 살아 있는 동안 킹은 피해를 받지 않는다. 먼저 쓰러뜨리자' },
  { kind: 'royal_guard', lore: '킹이 무리에서 가려 뽑아 금빛 갑옷을 입힌 고블린들. 평소엔 알현실 문 앞을 지키다가 왕이 부르면 왕좌 앞으로 달려 나온다. 금을 두른 만큼 보통 고블린보다 단단하다.', short: '근위대 · 단단한 고블린', desc: '고블린 킹이 HP 50%에서 근위대장과 함께 부르는 금빛 고블린. 고블린처럼 몽둥이로 때리지만 더 단단하다' },
  { kind: 'royal_shaman', lore: '왕관을 씌운 샤먼들 가운데 킹 곁에 남은 자. 금빛 로브를 걸치고 왕좌 옆에서 왕의 적에게 저주의 불꽃을 쏜다. 토템을 깎을 줄 알지만 알현실 바닥에는 박지 않는다.', short: '근위대 · 마법탄', desc: '고블린 킹이 HP 50%에서 근위대장과 함께 부르는 금빛 샤먼. 멀리서 마법탄만 쏜다 (토템·소환 없음)' },
  { kind: 'hobgoblin', lore: '고블린보다 두 배는 큰 홉고블린 무리의 우두머리. 동굴 깊은 곳에서 큰 도끼 한 자루로 무리를 휘어잡았다. 함성 한 번이면 겁먹은 고블린도 눈이 뒤집혀 달려든다. 땅을 내려찍으면 동굴 천장이 무너질 만큼 힘이 세다.', short: '찍기·휘두르기·지진·함성', desc: '내려찍기(앞쪽 원)·휘두르기(가까우면 넓은 부채꼴, 넉백)·기 모아 내려찍기(붉게 빛나며 "!!" → 지진과 맵 곳곳 낙석)·전투 함성(주변 고블린 격노). HP 50%에 졸개를 부른다. 전장(10층 소굴): 땅을 찍어 틈 하나 난 충격파 고리를 연달아 퍼뜨리고(틈으로 서거나 회피로 넘기), "돌격 표식" 뒤 끝까지 돌진 — 돌기둥 뒤에 숨으면 기둥에 박혀 3초 기절. 15층 전쟁 진영: 고블린 돌격대가 띠를 따라 맵을 가로질러 달려오고(띠 사이로), 두 샤먼이 영혼 사슬 광선으로 이어진다(선 밖으로)' },
  { kind: 'lizard_spear', lore: '용과 뱀이 십이지에 뽑히자, 비늘 하나 다를 것 없는 자신들은 왜 늪에 남아야 하느냐며 들고일어난 리자드맨들. 창잡이들은 그 선봉에 서서 탑 중턱의 정원을 늪으로 바꾸고 진을 쳤다.', short: '창 겨누기 → 긴 돌진 찌르기', desc: '창을 겨누는 동안 앞으로 긴 붉은 띠가 차오르고(후반엔 방향 고정), 실제로 달려 나가며 지나가는 길을 모두 찌른다. 띠 옆으로 비켜서면 피할 수 있다' },
  { kind: 'lizard_dart', lore: '늪의 독초를 달여 대롱 침과 폭탄에 바르는 리자드맨. 뱀의 영웅을 붙잡던 밤, 그녀를 잠재운 것도 이들의 독이었다. 몸집은 작지만 갈대 사이에 숨어 멀리서 노린다.', short: '독침 · 독 폭탄(안개)', desc: '4칸 거리를 두고 대롱으로 빠른 독침을 분다(적중 시 중독). 가끔 불붙은 독 폭탄을 던져 떨어질 자리에 초록 원 → 터지며 피해 + 한동안 독 안개' },
  { kind: 'lizard_assassin_boss', lore: '그림자 무리의 우두머리이자 용사의 오랜 동료. 뒤에서 무리를 지키던 자였지만, 종족의 위기 앞에서 뱀의 영웅을 직접 끌고 오는 일을 맡았다. 두 자루 낫칼을 쥐고 늪지 정원의 입구를 지킨다.', short: '회전 베기 · 돌진 베기 · 잠수 · 은신', desc: '25층 보스. 가끔 연기로 사라졌다가 눈빛만 보이며 다가와 등 뒤에 나타나 주변을 벤다(짧은 붉은 원). 붙으면 쌍검 회전 베기(주변 원), 떨어져 있으면 긴 띠 예고 후 실제로 5칸 돌진 베기. 가끔 물속으로 잠수해 공격이 안 들어가고, 물결이 쫓아오다가 발밑에 붉은 원 → 튀어나오며 베기. HP 50%에 창병·독침병을 부르고 더 자주 잠수한다. 전장(가라앉은 사당): 사방으로 표창을 일제히 던지고(틈이 매번 어긋남), "그림자 십자 베기" — 맵을 가로지르는 보라 선 여러 줄이 차례로 베인다' },
  { kind: 'lizard_hunter_boss', lore: '리자드맨 최고의 사냥꾼이자 용사의 오랜 동료. 본래 늪을 어지럽히는 마물만 사냥했지만, 지금은 늪을 건너오는 자를 멀리서부터 노린다. 가까이 다가오면 훌쩍 물러나 거리를 벌리고, 하늘로 쏘아 올린 화살을 비처럼 쏟아붓는다.', short: '활 · 기 모아 쏘기 · 뒤로 도약 · 공중 폭격', desc: '30층 보스. 거리를 두고 활을 쏜다. 5칸 넘게 떨어지면 기를 모아 긴 띠(후반엔 방향 고정)로 강한 화살을 쏜다. 가까이 붙으면 확률로 뒤로 도약한 뒤 곧 기 모아 쏘기. 몇 초마다 하늘로 화살을 쏘아 플레이어 자리에 원을 만들고, 잠시 뒤 그 안에 화살비가 쏟아진다(2페이즈엔 원 2개). HP 50%에 암살자 2 · 독침병 1 소환. 전장(사냥터): "사냥 표식" — 붉은 조준선이 따라오다 관통 화살, 나무 방책·바위 뒤에 숨어야 피함(막기·회피로는 못 막음). 부채꼴 화살을 4번 연사' },
  { kind: 'lizard_druid', lore: '늪지 정원의 옛 정원지기에게서 풀과 덩굴을 부리는 법을 배운 리자드맨. 누군가에게서 넘겨받은 주술진을 지키며, 다친 동료의 상처를 이끼로 덮어 아물게 한다.', short: '덩굴 가시(묶임) · 동료 치유', desc: '멀리서 지팡이를 들면 노린 자리에 초록 원 → 가시 덩굴이 솟아 피해 + 잠깐 묶임(회피로 풀림). 몇 초마다 주변의 다친 동료(보스 포함)를 치유한다 — 먼저 쓰러뜨리자' },
  { kind: 'lizard_druid_boss', lore: '흰 비늘의 대드루이드. 본래 늪의 생명을 돌보던 현자였지만, 종족을 덮친 위기를 막기 위해 용사의 뜻을 따랐다. 성소의 오래된 뿌리로 뱀의 영웅을 붙잡아 두고 있으면서도, 그 힘을 빨아들이는 주술만은 내키지 않아 한다.', short: '영혼 구슬 · 가시 덩굴밭 · 달빛 폭발', desc: '35층 보스. 거리를 두고 영혼 구슬을 부채꼴로 쏜다. 몇 초마다 플레이어 자리에 초록 원이 차례로 생겨 가시 덩굴이 솟는다(적중 시 묶임). 가까이 붙으면 눈이 붉게 빛나며 큰 원 → 달빛 폭발(넉백). HP 50%에 드루이드 2 · 창병 2를 부르고 구슬·덩굴이 늘어난다. 드루이드가 보스를 치유하니 먼저 잡자. 전장(달의 성소): "자연의 분노" — 달의 돌 앞 하얀 원 2곳만 빼고 맵 전체에 가시 덩굴(막기·회피로는 못 막음), 꽃잎을 4갈래 소용돌이로 쏜다' },
  { kind: 'lizard_hunter', lore: '늪지 정원 깊은 곳을 누비는 리자드맨 사냥꾼. 큰 활로 늪을 건너오는 침입자를 멀리서 맞힌다. 30층 사냥꾼에게 활을 배운 무리다.', short: '멀리서 활', desc: '36층부터. 거리를 두고 화살을 쏜다(예고 점선). 다가가면 물러나며 계속 쏜다' },
  { kind: 'lizard_hero', lore: '리자드맨들이 받드는 용사. 본래 늪과 동족을 지키던 정의로운 전사였지만, 종족이 멸망의 위기에 몰리자 그 위기를 넘기 위해 마지못해 손을 잡았다. 동료가 곁에 있는 한 쓰러지지 않지만, 모두 잃으면 검은 분노에 삼켜진다. 그가 지키는 결투장 너머에 뱀의 영웅이 묶여 있다.', short: '용사 파티 · 불굴 · 광폭화', desc: '40층 보스. 암살자·사냥꾼·대드루이드가 동료로 함께 나온다(조금 약하게, 소환 없음). 동료가 하나라도 살아 있으면 HP 1 아래로 떨어지지 않는다(즉사 없음) — 동료부터 잡자. 평타 검 휘두르기(앞 부채꼴), 방패 가드(피격 시 피해를 크게 줄이고 곧바로 방패 돌진 반격), 방패 돌진(긴 띠), 필사기 흰 검기(긴 띠 예고 → 관통하는 초승달), 용사의 축복(동료 회복·공격력 증가). 동료가 다 쓰러지면 광폭화: 검은 오로라, 기술이 빨라지고 검기가 3갈래, 검은 맹세(공격력 +60%), 기술이 지나간 자리에 검은 불길이 남아 밟으면 검은 화상(도트)' },
  { kind: 'wolf_cultist', lore: '늑대신의 이름을 부르며 웃는 자들. 기도 대신 제 팔뚝을 물어뜯고, 피가 흐르면 축복이라 부른다. 동료가 쓰러지면 슬퍼하는 대신 그 몸을 제단에 끌고 간다. 대화는 시도하지 않는 편이 좋다. 이들은 듣지 않는다.', short: '근접 + 쓰러지면 제 몸을 바쳐 괴생명체 소환', desc: '가까이 붙어 할퀸다. HP가 다하면 쓰러지는 대신 그 자리에서 1.2초 동안 제 몸을 번제로 바쳐(그동안 무적) 괴생명체를 불러낸다. 피의 대사제의 낙인이 찍힌 광신도는 번제 없이 그냥 죽는다.' },
  { kind: 'wolf_horror', lore: '광신도가 웃으며 제 몸을 바친 자리에서 기어 나오는 것. 살점과 촉수가 아무렇게나 붙어 있고, 가끔 바친 자의 목소리로 기도문을 중얼거린다. 사교도들은 이것을 "응답"이라 부른다.', short: '포위 + 촉수 찌르기·묶기 + 자폭', desc: '여럿이 옆과 뒤를 둘러싸고 두 마리씩 파고들어 할퀴고, 물고(맞히면 HP 회복), 띠를 따라 달려들며 벤다. 멀리서는 촉수로 곧게 찌르거나 묶는다(2.4초 못 움직임, 처음 1초는 구르기도 안 됨). 묶이면 가까운 괴생명체가 달려와 부풀어 터진다(최대 HP의 75% 이상). 1초가 지나면 바로 구르기로 빠져나와야 한다.' },
  { kind: 'wolf_twinhead', lore: '앞뒤로 머리가 하나씩 달린 변이체. 사교도들은 "등을 보이지 않는 전사"라며 이 모습을 자랑스러워한다. 두 머리는 서로를 미워해서, 싸우지 않을 때는 서로를 물어뜯는다.', short: '곡도 3연타 + 등 뒤 물기 + 포효', desc: '곡도로 3번 연달아 벤다(3타째가 가장 세고 밀어냄). 등 뒤로 돌면 뒷머리가 물고, 등 뒤에 3초 넘게 붙어 있으면 쉬지 않고 문다. 처음 발견했을 때와 HP 절반에서 포효해 주변을 밀어내고 6초 동안 빨라진다.' },
  { kind: 'wolf_tentacler', lore: '팔 대신 살점으로 된 사슬을 키운 자. "도망치는 자를 늑대신께 끌어다 바친다"는 것이 이들의 자랑이다. 끌려온 자가 비명을 지를수록 사슬꾼은 더 크게 웃는다.', short: '거리 유지 + 끌어당기기', desc: '4칸쯤 떨어져 서서 살점 사슬을 던져 앞으로 끌어당긴 뒤 짧게 묶는다(던지기 전 방향이 정해지니 옆으로 비켜라). 가까이 오면 휘둘러 밀어낸다. 혼자서는 약하니 끌려가기 전에 먼저 잡자.' },
  { kind: 'wolf_eyepriest', lore: '늑대신을 "더 많이 보기 위해" 제 몸에 눈알을 심고 또 심은 사제. 눈알은 계속 늘어나고, 사제는 그것을 은총이라 믿는다. 눈 하나하나가 따로 깜빡인다.', short: '뒤에서 눈알 포자 + 아군 강화·회복', desc: '아군 뒤 5칸쯤에 숨어 눈알 포자를 쏜다(맞으면 2초 시야가 붉어짐, 쳐 내면 터짐). 의식을 올리면 5칸 안 아군이 6초 동안 공격·이동이 빨라지고 상처가 메워진다. 의식 중 큰 피해를 받으면 끊긴다. 몸이 약하니 가장 먼저 노려야 한다.' },
  { kind: 'wolf_cocoon', lore: '광신도들이 바닥에 정성껏 빚어 놓은 살덩이. 안에서는 무언가가 자라고 있고, 고치 옆에는 늘 누군가 무릎 꿇고 기도한 자국이 남아 있다.', short: '설치형, 시간이 지나면 괴생명체 부화', desc: '움직이지도 공격하지도 않지만, 층이 시작되고 14~17초가 지나면 깨지며 괴생명체가 태어난다. 부화 3초 전부터 빠르게 맥박치며 경고한다. 그 전에 부숴라.' },
  { kind: 'wolf_splitjaw', lore: '턱이 꽃잎처럼 여러 갈래로 찢어진 늑대. 사교도들이 "늑대신의 미소"를 닮게 하려고 산 채로 턱을 갈랐다. 갈라진 늑대들은 그때부터 웃는 법을 잊고 사냥하는 법만 남았다.', short: '무리 사냥, 원을 그리다 동시에 덮침', desc: '여럿이 주위를 원을 그리며 돌다가 동시에 덮친다. 붉은 선이 보이면 그 선에서 비켜라. 가까이 가면 바깥으로 물러나고, 혼자 남으면 직접 쫓아와 3초마다 덮친다. 한 마리는 약하다.' },
  { kind: 'wolf_statue', lore: '오래전 신전을 지키던 늑대 석상. 사교도들이 그 등에 살점을 심자 석상이 다시 걷기 시작했다. 돌 속에 무엇이 깃들었는지는 아무도 모르지만, 사교도들은 이것을 "늑대신이 깨어나는 징조"라며 기뻐했다.', short: '느린 탱커, 앞은 단단하고 등이 약점', desc: '앞은 돌이라 단단하다. 등의 살점(뒤 120°)을 노리면 방어를 무시하고 1.5배 피해가 들어간다. 미늘창을 높이 들면 내려찍기, 박힌 동안 등 뒤로 돌아가라. 등을 너무 자주 맞으면 몸을 털어 주변을 밀쳐낸다. 기절·빙결은 절반만 걸린다.' },
  { kind: 'wolf_berserker_boss', lore: '스스로 제 몸을 사슬로 묶고 그 사슬에 불을 붙인 광전사. 고통이 클수록 늑대신에게 가까워진다고 믿는다. 의식장 바닥에 남은 그을음은 전부 그가 묶어 태운 개들의 흔적이다.', short: '불꽃 베기 + 사슬 채찍 + 반피 광폭', desc: '45층 보스. 가까우면 앞쪽 부채꼴 불꽃 베기, 멀면 직선 경고선 뒤 사슬 채찍(맞으면 앞으로 끌려가 경직, 곧장 불꽃 베기가 이어지기도 함). HP 50%에서 포효(무적, 밀쳐냄) 뒤 광폭화: 띠 예고 뒤 돌진 할퀴기(끝에서 폭발, 직후 빈틈 — 받는 피해 증가), 발밑 원 예고 뒤 도약 내려찍기(용암 균열이 남음), 붙어 있으면 사슬 회전(주변 원 지속 피해). 전장(45층 사슬의 의식장): 맵 가운데에서 불타는 사슬 2줄이 한 바퀴 돌고(구르기로 넘기), "사슬 감옥" — 내 둘레를 원 울타리가 조여 오니 틈 하나로 빠져나갈 것' },
  { kind: 'wolf_blood_priestess', lore: '광신도들을 "삼켜서" 힘을 얻는 늑대 여사제. 제물로 바쳐지는 것은 사교도에게 최고의 영광이라, 신도들은 대사제 앞에서 서로 먼저 먹히려고 다툰다. 대사제는 언제나 다정하게 웃는다.', short: '낫 휘두르기 + 피의 웅덩이 + 제물 흡수', desc: '50층 보스. 앞쪽 넓은 부채꼴 낫 휘두르기, 플레이어 둘레에 붉은 원 4개를 차례로 그린 뒤 피의 가시(맞으면 잠깐 둔화, 자리에 웅덩이가 남음). 광신도에게 낙인을 찍고 1초 뒤 삼켜 HP를 회복하고 공격력이 오름(최대 2중첩) — 낙인 동안 그 광신도를 잡으면 흡수가 실패하고 잠깐 휘청인다. 광신도가 없으면 가장자리에서 불러들인다. HP 50%에서 무적 전환 뒤 더 커지고 붉어지며, 맵 전체에 핏방울이 떨어지는 피의 비를 내린다. 전장(50층 피의 제단): 핏물 띠가 차례로 맵을 가로질러 흐르고(맞으면 둔화), "피의 홍수" — 바닥이 핏물에 잠기면 하얀 돌판 위만 안전, 돌판은 2초마다 하나씩 가라앉는다' },
  { kind: 'wolf_tangled_boss', lore: '"하나가 되자"는 교리를 문자 그대로 따른 신도들의 끝. 서로의 살을 꿰매고 엮어 하나의 짐승이 되었다. 등에 박힌 사람의 몸통은 처음 이 의식을 이끈 자로, 지금도 가끔 기쁨에 찬 비명을 지른다.', short: '돌진(벽에 박히면 약점 노출) + 반피에 늑대 분리', desc: '55층 보스. 앞쪽 좁은 부채꼴 물어뜯기 2연타, 앞 150° 팔 휘두르기(밀쳐냄), 옆·뒤에 오래 붙어 있으면 몸 둘레 사방 물기. 멀면 벽까지 직선 돌진 — 벽에 박히면 쓰러져 등 위 몸통이 드러나고 받는 피해가 두 배. HP 50%에서 머리 둘이 뜯겨 나가 갈라진 늑대 2마리가 되고, 10초 안에 못 잡으면 다시 붙어 회복한다(둘 다 잡으면 방어가 약해짐). 2페이즈 돌진은 두 번 연달아 온다. 전장(55층 짐승의 우리): 우리 문이 열려 굶주린 늑대 떼가 띠를 따라 달려오고(띠 사이로), "철창 낙하" — 반쪽 맵에 철창이 떨어져 안에 있으면 갇힌다. 짐승이 철창에 돌진해 부딪히면 쓰러지니 밖으로 피했다면 반격 기회' },
  { kind: 'wolf_cult_leader_boss', lore: '늑대 교단을 세운 늙은 대사제. 개는 사람 곁에 남아 십이지가 되었고 늑대는 버려졌다. 교주는 그 원한을 수십 년 동안 곱씹었고, 마침내 개의 영웅을 잡아 그 신기를 빨아들이고 있다. 목에 건 해골은 전부 "꼬리 친 배신자"들의 것이다.', short: '사슬 주술 + 달빛 낙인 + 힘 흡수 → 자결', desc: '60층 보스(1단계). 거리를 두고 떠다니며 지팡이 쳐내기, 바닥 사슬(묶임), 3초 뒤 터지는 달빛 낙인을 쓴다. 제단 앞에서 무당 개의 힘을 빨아들일 때 3초 안에 크게 깎으면 끊기고 휘청인다. HP 50%부터 보름달 게이지가 차면 만월로 강해지고, 달빛 기둥과 피의 설교 고리를 쓴다. 쓰러지면 스스로 가슴을 찔러 피를 무당 개에게 흘려보낸다' },
  { kind: 'wolf_crawler_boss', lore: '교주가 제 목숨을 바쳐 박수무당 개에게 씌운 것. 액운을 쫓던 무당의 몸은 늑대의 혼에 먹혀 끝없이 기어 다니는 괴물이 되었다. 수많은 팔은 아직도 굿을 멈추지 못하고 방울을 흔들고, 부적을 내밀고, 두 손 모아 빈다. 그 안 어딘가에서, 무당은 아직 버티고 있다.', short: '신칼·부적·방울 + 무당의 저항 + 마지막 굿', desc: '60층 구역 최종 보스. 신칼 2연타, 직선 물어뜯기(출혈), 퍼지는 방울 고리(경직), 유도 부적(3장이면 묶임), 지그재그 돌진. HP 75·50·25%와 20초마다 안의 무당이 저항해 잠시 멈추고 피해를 더 받는다. HP 50%부터 미친 굿판: 주변 지속 피해·붉은 눈 가시·바닥 부적 함정, HP 30%부터 안전한 원 3개만 남기는 마지막 굿. 팔이 떨어져 나갈 때마다 기술이 하나씩 약해진다' },
  { kind: 'lizard_assassin', lore: '리자드맨의 그림자 무리. 뱀의 영웅을 납치하던 밤, 소리 없이 침소에 숨어든 것이 이들이었다. 어둠 속에서 노란 눈빛이 보였다면 이미 등 뒤에 와 있다.', short: '쌍낫 베기 · 은신 기습', desc: '가까우면 낫칼로 벤다. 몇 초마다 연기로 사라져(그동안 안 맞음) 노란 눈빛만 보이며 빠르게 다가오고, 등 뒤에 나타나 짧은 예고(주변 붉은 원) 뒤 강하게 벤다.' },
];
const KING_CALL = ['hob_guard', 'royal_guard', 'royal_shaman'];
const GOLD_MOBS = KING_CALL;
function mobFloors(kind) {
  const f = FLOORS.filter(F => F.spawns.some(s => s[0] === kind)).map(F => F.n);
  if (!f.length) return kind === 'heal_totem' ? '샤먼이 소환' : KING_CALL.includes(kind) ? '20층 (킹이 부름)' : '';
  if (f.length > 4) return `${f[0]}~${f[f.length - 1]}층`;
  return f.map(n => n + '층').join('·');
}
function statText(stat) { return Object.entries(stat || {}).map(([k, v]) => ACC_STAT_TEXT[k] ? ACC_STAT_TEXT[k](v) : '').filter(Boolean).join(' · '); }

// 장신구·보스 장비 자세히 (도감·출발 준비·황금 제단 공용)
function itemDetailHtml(id, d, extra) {
  d = d || Codex.load();
  let html = '';
      const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common, g = groupOf(a), E = comboDef(g);
      let src = '';
      if (a.boss) {
        const [kind, e] = Object.entries(ENEMIES).find(([, e]) => e.drop && e.drop.includes(id)) || [];
        if (e) src = `<div class="accd-src">${e.name} 처치 시 드랍 · 확률 ${a.weight}% · ${mobFloors(kind)}</div>`;
      }
      const tiers = allLines(a) ? Object.values(allLines(a)).map(L => `<div class="done"><b style="color:${L.color}">${L.icon} ${L.name}</b> 세트 +1</div>`).join('') : E && E.tiers ? E.tiers.map((t, i) => `<div class="done"><b>${t.n}개</b> ${(SHORT_TIER[g] || [])[i] ? `<em>${SHORT_TIER[g][i]}</em> — ` : ''}${t.desc}</div>`).join('') : '';
      html = `<div class="accd-top">${a.icon ? `<img src="${a.icon}" alt="">` : ''}<div>
          <div class="nm" style="color:${R.color}">${a.name}</div><div class="rar" style="color:${R.color}">${R.name}${a.boss ? ' · 보스 장비' : ''}${d.items[id] === 1 ? ' · 아직 못 얻음' : ''}</div>
          <div class="st">${statText(a.stat)}</div></div></div>${src}
        <div class="accd-desc">${a.udesc || a.desc || ''}</div>${costHtml(a)}${a.tag ? `<div class="bond-sets">${a.tag === 'trans' ? '[변신]' : '[소환]'}</div>` : ''}${a.bond ? bondDetailHtml(typeof G !== 'undefined' && G.player && G.state !== 'menu' ? G.player : null, a) : ''}${a.active ? '<div class="accd-src">T키(폰은 T칸)로 사용하는 액티브 장비</div>' : ''}
        ${extra || ''}
        ${tiers ? `<div class="accd-h" style="color:${E.color}">${E.icon} ${E.name} 세트 효과</div><div class="accd-tiers">${tiers}</div>` : ''}`;
  return html;
}
const CodexUI = {
  tab: 'items',
  open() {
    Codex.load();
    this.render();
    HUD.show('title', false); HUD.show('codex', true);
  },
  close() { HUD.show('codex', false); HUD.show('title', true); },
  render() {
    const d = Codex.load(), items = codexItems(), boss = BOSS_ITEMS;
    const gotI = items.filter(a => d.items[a.id] === 2).length, gotB = boss.filter(a => d.items[a.id] === 2).length;
    const metM = CODEX_MOBS.filter(m => d.mobs[m.kind] && d.mobs[m.kind].meet).length;
    $('codex-stats').innerHTML = `출발 ${d.runs}번 · ${d.best ? `최고 <b>${d.best}층</b>` : '최고 기록 없음'} · ${FLOORS.length}층 돌파 ${d.clears}번`;
    const tabs = [['items', `장신구 ${gotI}/${items.length}`], ['boss', `보스 장비 ${gotB}/${boss.length}`], ['mobs', `몬스터 ${metM}/${CODEX_MOBS.length}`], ['skills', '전사 기술']];
    $('codex-tabs').innerHTML = tabs.map(([id, name]) => `<button data-tab="${id}" class="${this.tab === id ? 'on' : ''}">${name}</button>`).join('');
    $('codex-tabs').querySelectorAll('button').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; SFX.play('click'); this.render(); });
    $('codex-body').innerHTML = this['body_' + this.tab](d);
    $('codex-body').scrollTop = 0;
    $('codex-body').querySelectorAll('.cx-card[data-k]').forEach(c => c.onclick = () => { SFX.play('click'); this.detail(c.dataset.k); });
    if (typeof fitOverlay === 'function') fitOverlay($('codex'));
  },

  // 카드를 누르면 크게 + 자세한 설명 (#accd 창을 같이 씀)
  detail(k) {
    const [type, id, arch, slot] = k.split(':'), d = Codex.load();
    let html = '';
    if (type === 'item') {
      html = itemDetailHtml(id, d);
    } else if (type === 'mob') {
      const m = CODEX_MOBS.find(x => x.kind === id), e = ENEMIES[id], r = d.mobs[id] || {};
      html = `<div class="accd-top"><img class="accd-mob${GOLD_MOBS.includes(id) ? ' gold' : ''}" src="${SPRITE_FILES[id] || 'assets/units/' + id + '/base.png'}" alt="" onerror="this.remove()"><div>
          <div class="nm">${e.name}${e.boss ? ' <em class="b">보스</em>' : ''}</div><div class="rar" style="color:#aaa">${mobFloors(id)} · 쓰러뜨림 ${r.kill || 0}</div>
          <div class="st">HP ${e.hp} · 공격 ${e.atk} · 방어 ${e.def}${e.range > 2 ? ' · 사거리 ' + e.range : ''}</div><div class="rar" style="color:#777">1층 기준, 층마다 +12%</div></div></div>
        ${m.lore ? `<div class="accd-h">배경</div><div class="accd-lore">${m.lore}</div>` : ''}
        <div class="accd-h">전투 패턴</div><div class="accd-desc">${m.desc}</div>
        ${e.drop ? `<div class="accd-h">드랍 (1개)</div><div class="accd-tiers">${e.drop.map(i => ACC_BY_ID[i]).map(a => `<div class="done"><span style="color:${(RARITY[a.rarity] || RARITY.common).color}">${d.items[a.id] === 2 ? a.name : '???'}</span></div>`).join('')}</div>` : ''}`;
    } else if (type === 'skill') {
      const s = SKILLS[id] || DODGES[id] || SUPPORTS[id] || {}, A = ARCHETYPES.warrior.find(x => x.id === arch) || {};
      html = `<div class="accd-top">${skillIconImg(id, '')}<div>
          <div class="nm" style="color:${A.color || '#fff'}">${s.name || id}</div><div class="rar" style="color:#aaa">${slot}${s.cd ? ` · 쿨 ${s.cd}초` : ''} · ${A.name || ''}</div>
          <div class="st">출발 때 고른 횟수 ${d.skills[id] || 0}</div></div></div>
        <div class="accd-desc">${s.desc || ''}</div>
        ${A.passive ? `<div class="accd-h" style="color:${A.color}">계열 패시브: ${A.passive}</div><div class="accd-tiers"><div class="done">${A.pdesc}</div></div>` : ''}`;
    }
    if (!html) return;
    $('accd-card').innerHTML = html;
    $('accd-pick').classList.add('hidden');
    G.detailOpen = true; G.detailAcc = null;
    HUD.show('accd', true);
  },

  // 장신구: 묶음별로 (묶음 콤보 표 + 장신구 카드)
  body_items(d) {
    const groups = {};
    for (const a of codexItems()) (groups[groupOf(a)] = groups[groupOf(a)] || []).push(a);
    const order = { common: 0, rare: 1, epic: 2, sig: 3 };
    return Object.entries(groups).map(([g, list]) => {
      const E = comboDef(g);
      list.sort((a, b) => order[a.rarity] - order[b.rarity]);
      const head = setLine(g)
        ? `<div class="cx-group-h" style="color:${E.color}">${E.icon} ${E.name} <span class="s">${E.tiers.map((t, i) => `<i>${t.n}개</i> ${(SHORT_TIER[g] || [])[i] || ''}`).join(' · ')}</span><span class="l">${E.tiers.map(t => `<i>${t.n}개</i> ${t.desc}`).join('<br>')}</span></div>`
        : `<div class="cx-group-h" style="color:${E.color}">${E.icon || ''} ${E.name} <span>${E.allFire ? '모든 화염 세트 +1 (불꽃 칼날·점화·폭발·용암 장판)' : E.allIce ? '모든 냉기 세트 +1 (절대영도·서리 군주·빙정 갑주)' : E.allVolt ? '모든 뇌기 세트 +1 (과부하·연쇄 번개·질풍)' : g === 'bond' ? '두 세트에 +1씩 (세트마다 결속 2개까지) · 기본 효과 + 두 세트 2단계 이상이면 연결 효과 · 55층 엉겨 붙은 짐승 처치 후 등장' : '세트 효과 없음'}</span></div>`;
      return head + `<div class="cx-grid">${list.map(a => this.itemCard(a, d.items[a.id])).join('')}</div>`;
    }).join('');
  },
  itemCard(a, st, isBoss, pct) {
    const R = RARITY[a.rarity] || RARITY.common, P = pct != null ? pct + '% · ' : '';
    if (!st) return `<div class="cx-card locked"><div class="cx-q">?</div><div class="cx-name">???</div><div class="cx-sub" style="color:${R.color}">${P}${R.name}</div><div class="cx-desc">${isBoss ? '보스를 쓰러뜨리면 얻을 수 있다' : '레벨업 카드에서 만나면 기록된다'}</div></div>`;
    const icon = a.icon ? `<img class="cx-icon" src="${a.icon}" alt="">` : '';
    return `<div class="cx-card ${st === 1 ? 'seen' : ''}${a.bond ? ' bond' : ''}" data-k="item:${a.id}" style="border-color:${R.color}">${icon}
      <div class="cx-name" style="color:${R.color}">${a.name}</div>
      <div class="cx-sub">${P}${R.name}${st === 1 ? ' · <em>아직 못 얻음</em>' : ''}</div>
      <div class="cx-stat">${statText(a.stat)}</div>
      <div class="cx-desc">${a.tag ? `<span class="ctag ${a.tag}">${a.tag === 'trans' ? '변신' : '소환'}</span> ` : ''}<span class="s">${shortOf(a.id, a.udesc || a.desc)}</span><span class="l">${a.udesc || a.desc || ''}</span></div>${a.cost ? `<div class="acc-cost">대가: ${a.cost}</div>` : ''}</div>`;
  },
  // 보스 드랍: 보스별로
  body_boss(d) {
    const bosses = Object.entries(ENEMIES).filter(([, e]) => e.drop);
    return bosses.map(([kind, e]) => {
      const list = e.drop.map(id => ACC_BY_ID[id]);
      const tot = list.reduce((s, a) => s + (a.weight || 0), 0);
      return `<div class="cx-group-h">${e.name} <span>${mobFloors(kind)} · 처치 시 ${tot}% 확률로 아래 중 1개 드랍</span></div>
        <div class="cx-grid">${list.map(a => this.itemCard(a, d.items[a.id], true, a.weight)).join('')}</div>`;
    }).join('');
  },
  // 몬스터
  body_mobs(d) {
    return `<div class="cx-grid mobs">${CODEX_MOBS.map(m => {
      const e = ENEMIES[m.kind], r = d.mobs[m.kind];
      if (!r || !r.meet) return `<div class="cx-card mob locked"><div class="cx-q">?</div><div class="cx-name">???</div><div class="cx-desc">${m.kind === 'heal_totem' ? '샤먼과 싸우면 만날 수 있다' : KING_CALL.includes(m.kind) ? '20층 킹이 부른다' : mobFloors(m.kind) + '에서 만날 수 있다'}</div></div>`;
      return `<div class="cx-card mob ${e.boss ? 'boss' : ''}" data-k="mob:${m.kind}">
        <img class="cx-mob${GOLD_MOBS.includes(m.kind) ? ' gold' : ''}" src="${SPRITE_FILES[m.kind] || 'assets/units/' + m.kind + '/base.png'}" alt="" onerror="this.remove()">
        <div class="cx-name">${e.name}${e.boss ? ' <em class="b">보스</em>' : ''}</div>
        <div class="cx-sub">${mobFloors(m.kind)} · 쓰러뜨림 ${r.kill}</div>
        <div class="cx-stat">HP ${e.hp} · 공격 ${e.atk} · 방어 ${e.def}${e.range > 2 ? ' · 사거리 ' + e.range : ''} <span class="dim">(1층 기준, 층마다 +12%)</span></div>
        <div class="cx-desc"><span class="s">${m.short}</span><span class="l">${m.desc}</span></div><div class="cx-lore l">${m.lore || ''}</div>
        ${e.drop ? `<div class="cx-drop">드랍: ${e.drop.map(id => ACC_BY_ID[id]).map(a => `<span style="color:${(RARITY[a.rarity] || RARITY.common).color}">${Codex.load().items[a.id] === 2 ? a.name : '???'}</span>`).join(' · ')}</div>` : ''}
      </div>`;
    }).join('')}</div>`;
  },
  // 전사 기술: 계열별 4개 (기술은 처음부터 다 고를 수 있으니 잠금 없이, 고른 횟수만)
  body_skills(d) {
    const nameOf = id => (SKILLS[id] || DODGES[id] || SUPPORTS[id] || {}).name || id;
    const descOf = id => (SKILLS[id] || DODGES[id] || SUPPORTS[id] || {}).desc || '';
    const cdOf = id => { const s = SKILLS[id] || DODGES[id] || SUPPORTS[id] || {}; return s.cd ? ` · 쿨 ${s.cd}초` : ''; };
    return ARCHETYPES.warrior.filter((A, i) => SKILL_SELECT || i === 0).map(A => `<div class="cx-group-h" style="color:${A.color}">${A.name} <span>패시브 ${A.passive}: <em class="s">${SHORT_PASSIVE[A.id] || ''}</em><em class="l">${A.pdesc}</em></span></div>
      <div class="cx-grid">${[['Q', A.q], ['E', A.e], [IS_TOUCH ? '회피' : 'Space', A.dodge], [IS_TOUCH ? '보조' : '우클릭', A.support]].map(([slot, id]) =>
        `<div class="cx-card skill" data-k="skill:${id}:${A.id}:${slot}">${skillIconImg(id, 'cx-icon')}<div class="cx-sub">${slot}${cdOf(id)}</div><div class="cx-name" style="color:${A.color}">${nameOf(id)}</div>
         <div class="cx-desc"><span class="s">${shortOf(id, descOf(id))}</span><span class="l">${descOf(id)}</span></div><div class="cx-sub dim">출발 때 고른 횟수 ${d.skills[id] || 0}</div></div>`).join('')}</div>`).join('');
  },
};
