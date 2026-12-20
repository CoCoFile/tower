// 그림 주소에 빌드 버전을 붙임 → 그림을 바꿔도 폰 브라우저가 옛 그림을 캐시에서 안 씀 (2026-12-10, 쥐 전사 새 그림인데 옛 빨간 두건 시트가 나온 버그)
function vurl(src) { return src && window.BUILD_VER && !/^(data:|blob:)/.test(src) && !src.includes('?') ? src + '?v=' + window.BUILD_VER : src; }
// ============================================================
// assets.js — 이미지 슬롯
// 게임이 읽는 그림은 assets/ 아래 (규칙은 assets/README.txt):
//   units/<kind>/base.png(정지)·walk.png·attack.png… / items/<id>.png / skills/<id>.png / fx/<name>.png / app/
// 파일이 없으면 도형(임시 그래픽)으로 그립니다.
// ============================================================

const SPRITE_FILES = {
  // 캐릭터 (권장 128×128, 투명 배경, 발이 이미지 아래쪽 가운데, 오른쪽을 바라보게)
  warrior: 'assets/units/warrior/base.png',
  archer: 'assets/units/archer/base.png',
  mage: 'assets/units/mage/base.png',
  rogue: 'assets/units/rogue/base.png',
  goblin: 'assets/units/goblin/base.png',
  lizard_spear: 'assets/units/lizard_spear/base.png',
  lizard_assassin_boss: 'assets/units/lizard_assassin_boss/base.png',
  lizard_assassin: 'assets/units/lizard_assassin/base.png',
  lizard_hunter_boss: 'assets/units/lizard_hunter_boss/base.png',
  lizard_hunter: 'assets/units/lizard_hunter/base.png',
  lizard_hero: 'assets/units/lizard_hero/base.png',
  wolf_berserker_boss: 'assets/units/wolf_berserker_boss/base.png',
  wolf_cultist: 'assets/units/wolf_cultist/base.png',
  wolf_horror: 'assets/units/wolf_horror/base.png',
  wolf_twinhead: 'assets/units/wolf_twinhead/base.png',
  wolf_tentacler: 'assets/units/wolf_tentacler/base.png',
  wolf_eyepriest: 'assets/units/wolf_eyepriest/base.png',
  wolf_blood_priestess: 'assets/units/wolf_blood_priestess/base.png',
  wolf_cocoon: 'assets/units/wolf_cocoon/base.png',
  wolf_splitjaw: 'assets/units/wolf_splitjaw/base.png',
  wolf_statue: 'assets/units/wolf_statue/base.png',
  wolf_tangled_boss: 'assets/units/wolf_tangled_boss/base.png',
  wolf_cult_leader_boss: 'assets/units/wolf_cult_leader_boss/base.png',   // idle 컷 (바닥선 아래를 잘라 발이 아래끝)
  wolf_crawler_boss: 'assets/units/wolf_crawler_boss/base.png',           // idle 컷
  dog_shaman: 'assets/units/dog_shaman/base.png',                         // SD 무당 개 (구출 뒤 일어선 모습)
  dog_shaman_bound: 'assets/units/dog_shaman/bound.png',                  // 사슬에 묶여 무릎 꿇음 (제단)
  dog_shaman_bound_free: 'assets/units/dog_shaman/bound_free.png',        // 구출 직후 쓰러짐 (몸 밖 사슬을 지움)   // walk 첫 컷 (멈춤 자세)   // walk 첫 컷 (멈춤 자세)   // run 첫 컷 (멈춤 자세)
  snake_dancer: 'assets/units/snake_dancer/base.png',
  snake_shed: 'assets/units/snake_dancer/shed.png',
  frost_knight: 'assets/units/frost_knight/base.png',   // 서리 기사 (망자의 서리 왕관, 원본 art/units/서리기사/, 처리 /tmp/fk_proc.py: 초록 빼고 몸 키 230px)
  lizard_druid: 'assets/units/lizard_druid/base.png',
  lizard_druid_boss: 'assets/units/lizard_druid_boss/base.png',
  lizard_dart: 'assets/units/lizard_dart/base.png',
  poison_bomb: 'assets/fx/poison_bomb.png',
  goblin_archer: 'assets/units/goblin_archer/base.png',
  goblin_shaman: 'assets/units/goblin_shaman/base.png',
  heal_totem: 'assets/units/heal_totem/base.png',
  item_shaman_charm: 'assets/items/shaman_charm.png',
  hobgoblin: 'assets/units/hobgoblin/base.png',
  goblin_king: 'assets/units/goblin_king/base.png',
  royal_guard: 'assets/units/goblin/base.png',
  royal_shaman: 'assets/units/goblin_shaman/base.png',
  hob_guard: 'assets/units/hobgoblin/base.png',        // 홉고블린 그림 + 금색          // 고블린 그림 + 금색으로 물들여 그림
  item_hob_axe: 'assets/items/hob_axe.png', item_hob_skull: 'assets/items/hob_skull.png', item_hob_loincloth: 'assets/items/hob_loincloth.png', item_hob_horn: 'assets/items/hob_horn.png',
  item_fang_necklace: 'assets/items/fang_necklace.png',
  item_shaman_robe: 'assets/items/shaman_robe.png',
  item_skull_staff: 'assets/items/skull_staff.png',
  // 맵 (바닥 타일: 128×64 마름모 윗면, 계단: 128×128)
  tile: 'assets/map/tile.png',
  stairs: 'assets/map/stairs.png',
  // 투사체 (오른쪽을 향하게, 64×64)
  arrow: 'assets/fx/arrow.png',
  bolt: 'assets/fx/bolt.png',
  fireball: 'assets/fx/fireball.png',
};

// 애니메이션 시트 (가로로 프레임이 이어진 PNG 한 장)
//  walk : 이동 중일 때 반복 재생 (fps 기준). 없으면 정지 이미지 사용
//  dodge: 구르기 동안 한 번 재생 (회피 시간에 맞춰 늘어나고 줄어듦)
//  attack: 평타/스킬 때 dur초 동안 한 번 재생
//  idle  : 가만히 있을 때 반복 (fps)
//  attack.windup: 적 전용. 공격 예고 동안 보여줄 앞 프레임 수
//  guardWalk: 막으면서 이동할 때 (걷기 하반신 + 방어 상반신 합성). fps로 반복
//  guard : 막기(우클릭) 중. 앞 raise프레임은 방패 드는 동작(raiseDur초, 1회), 나머지는 fps로 반복
//  모든 애니메이션은 정지/걷기 이미지와 같은 배율로 그려짐 → 시트끼리 픽셀 크기를 맞춰 만들 것
//  시트가 없으면 정지 이미지로 대체 모션 (걷기: 통통 튀기 / 구르기: 한 바퀴 회전)
const SPRITE_ANIMS = {
  snake_dancer: {   // 뱀 무희 (원본 art/units/snake_dancer/, 처리 /home/claude/snake/proc.py — 초록 배경 빼고 삿갓 너비로 크기 맞춤, 대쉬·탈피 앞 3장은 왼쪽을 봐서 뒤집음)
    walk: { file: 'assets/units/snake_dancer/walk.png', frames: 8, fps: 10, pad: 10 },
    attack: { file: 'assets/units/snake_dancer/attack.png', frames: 8, windup: 2, dur: 0.5, pad: 15 },
    attack2: { file: 'assets/units/snake_dancer/attack2.png', frames: 7, windup: 2, dur: 0.6, pad: 25 },
    dodge: { file: 'assets/units/snake_dancer/dash.png', frames: 8, pad: 10 },
    molt: { file: 'assets/units/snake_dancer/molt.png', frames: 8, pad: 15 },
    dance: { file: 'assets/units/snake_dancer/dance.png', frames: 8, fps: 10, pad: 15 },
    bound: { file: 'assets/units/snake_dancer/bound.png', frames: 8, fps: 6, pad: 15 },
    free: { file: 'assets/units/snake_dancer/free.png', frames: 8, pad: 18 },
  },
  warrior: {
    // 2026-12-10 갓 쓴 선비 쥐 (원본 art/units/warrior/, 처리 /home/claude/ratnew/proc.py — 갓 챙 너비로 크기 맞춤). 옛 빨간 두건 그림은 art/_old/warrior_hood/
    walk: { file: 'assets/units/warrior/walk.png', frames: 30, fps: 12, pad: 10 },   // 사용자 걷기 GIF 30장 (art/units/warrior/walk.gif, 처리 /home/claude/ratwalk/proc.py, 칸 320)
    attack: { file: 'assets/units/warrior/attack.png', frames: 4, dur: 0.42, pad: 10 },   // 평타 = 도약 시트 4~7번째 장(내려베기)
    leap: { file: 'assets/units/warrior/leap.png', frames: 8, pad: 10 },                  // Q 일도양단
    dodge: { file: 'assets/units/warrior/dodge.png', frames: 7, pad: 10 },                // Space 도약 (원본 art/units/warrior/dodge.png)
    stance: { file: 'assets/units/warrior/stance.png', frames: 6, pad: 10 },              // E 난필: 발도 자세 → 잔상
    stanceEnd: { file: 'assets/units/warrior/stance_end.png', frames: 1, pad: 10 },       // E: 다시 나타난 자세
  },
  goblin: {
    walk: { file: 'assets/units/goblin/walk.png', frames: 30, fps: 14 },
    attack: { file: 'assets/units/goblin/attack.png', frames: 16, windup: 6, dur: 0.4 },   // 앞 6장 = 몽둥이 들기(예고 0.5초 동안), 뒤 10장 = 내려치기
  },
  lizard_assassin_boss: {   // 25층 보스 (원본 art/units/lizard_assassin_boss/, 처리 /home/claude/asnproc/proc.py). pad = 시트 아래로 발보다 튀어나온 px
    walk: { file: 'assets/units/lizard_assassin_boss/walk.png', frames: 30, fps: 19, pad: 17 },
    attack: { file: 'assets/units/lizard_assassin_boss/attack.png', frames: 25, windup: 8, dur: 0.4, pad: 4 },     // 회전 베기: 앞 8장 웅크림(예고), 뒤 7장 회전 + 마지막 자세 10장 복사 (원본 끝 10장은 칼날 조각이 붙어 나와서 바꿈)
    attack2: { file: 'assets/units/lizard_assassin_boss/attack2.png', frames: 23, windup: 5, dur: 0.5, pad: 41 },   // 돌진 베기: 앞 5장 잔상 모으기(예고), 뒤 18장 베기·멈춤
    dive: { file: 'assets/units/lizard_assassin_boss/dive.png', frames: 30, pad: 20, shift: 192 },     // 잠수 (물보라 가운데 기준, 시작 때 몸이 shift px 뒤에 있음)
    emerge: { file: 'assets/units/lizard_assassin_boss/emerge.png', frames: 30, pad: 48, shift: -142 },
    stealth: { file: 'assets/units/lizard_assassin_boss/stealth.png', frames: 6, pad: 17 },   // 은신 (원본 snic.png, 처리 /home/claude/asn2/bproc.py) // 튀어나오기 (물보라 기준, 끝날 때 몸이 shift px 뒤로)
  },
  lizard_hunter_boss: {   // 30층 보스 (원본 art/units/lizard_hunter_boss/ 6장 시트, 처리 /home/claude/hunt/proc.py: 칸 600×360, 발 340 — 2026-12-11 활 끝·머리 잘려서 300→360)
    walk: { file: 'assets/units/lizard_hunter_boss/walk.png', frames: 6, fps: 8, pad: 20 },
    attack: { file: 'assets/units/lizard_hunter_boss/attack.png', frames: 6, windup: 3, dur: 0.4, pad: 20 },     // 시위 당기기 3장(예고) → 쏘기
    attack2: { file: 'assets/units/lizard_hunter_boss/attack2.png', frames: 6, windup: 3, dur: 0.45, pad: 20 },   // 하늘로 쏘기 (공중 폭격)
    attack3: { file: 'assets/units/lizard_hunter_boss/attack3.png', frames: 6, windup: 4, dur: 0.35, pad: 20 },   // 기 모아 쏘기: 시위 당기기 3장 + 청록 빛 모으기(사용자가 준 7번 그림) → 쏜 뒤 2장 (처리 /home/claude/hunt/charge.py)
    jump: { file: 'assets/units/lizard_hunter_boss/jump.png', frames: 6, pad: 20 },
  },
  wolf_berserker_boss: {   // 41층~ 늑대인간 광전사 보스 (원본 art/units/늑대인간 광전사_boss/ GIF 30장 → 짝수 장 15장, 검은·흰 배경 빼기 /home/claude/wolf/proc.py, 몸 키 260px)
    walk: { file: 'assets/units/wolf_berserker_boss/walk.png', frames: 15, fps: 7, pad: 10 },
    run: { file: 'assets/units/wolf_berserker_boss/run.png', frames: 15, fps: 15, pad: 1 },      // 네 발 질주 (원본 흰 배경, 그림 배율 0.65로 맞춤)
    attack: { file: 'assets/units/wolf_berserker_boss/attack.png', frames: 15, windup: 6, dur: 0.9, pad: 19 },   // 앞 6장 사슬 당기며 눈 빛남(예고) → 불꽃 사슬 휘두르기 → 연기
    attack2: { file: 'assets/units/wolf_berserker_boss/attack2.png', frames: 15, windup: 7, dur: 0.8, pad: 27 },   // 내려찍기: 앞 7장 뛰어올라 주먹 들기(예고) → 바닥 폭발·먼지 (원본 attack_2.gif)
    rush: { file: 'assets/units/wolf_berserker_boss/rush.png', frames: 15, windup: 2, dur: 1.0, pad: 43 },   // 돌진 할퀴기: 웅크림 → 달려들어 바닥 내리치기. 몸이 시트 안에서 앞으로 약 110px 감 (원본 run_attack.gif, 초록 배경)
    howl: { file: 'assets/units/wolf_berserker_boss/howl.png', frames: 15, dur: 1.5, pad: 2 },   // 하울링: 고개 젖히고 울부짖음, 눈에서 붉은 빛 (원본 하울링.gif, 초록 배경)
  },
  wolf_cultist: {   // 41층~ 늑대인간 광신도 (원본 art/units/늑대인간 광신도/, 도트화 2px·공용 96색 /home/claude/mobs/run.py, 몸 키 150px)
    walk: { file: 'assets/units/wolf_cultist/walk.png', frames: 15, fps: 10, pad: 2 },
    attack: { file: 'assets/units/wolf_cultist/attack.png', frames: 5, windup: 2, dur: 0.5, pad: 1 },   // 단검 찌르기
    sacrifice: { file: 'assets/units/wolf_cultist/sacrifice.png', frames: 6, dur: 1.2, pad: 2 },   // 번제: 단검으로 자기 몸을 찔러 터짐 → 망토만 남음
  },
  wolf_horror: {   // 광신도가 변한 괴생명체 (원본 art/units/괴생명체1/, 시트마다 첫 장 기준 몸 키 230px로 맞춤)
    walk: { file: 'assets/units/wolf_horror/walk.png', frames: 6, fps: 6, pad: 1 },
    attack: { file: 'assets/units/wolf_horror/attack.png', frames: 6, windup: 2, dur: 0.6, pad: 0 },   // 단검 베기
    bite: { file: 'assets/units/wolf_horror/bite.png', frames: 6, windup: 2, dur: 0.6, pad: 1 },   // 물기
    spawn: { file: 'assets/units/wolf_horror/spawn.png', frames: 6, dur: 1.0, pad: 16 },   // 소환: 바닥 피웅덩이에서 기어 나옴
    lunge: { file: 'assets/units/wolf_horror/lunge.png', frames: 6, windup: 2, dur: 0.7, pad: 4 },   // 이동공격: 달려들며 베기 (제자리 그림이라 이동은 코드로)
    explode: { file: 'assets/units/wolf_horror/explode.png', frames: 6, windup: 3, dur: 1.0, pad: 1 },   // 자폭: 배 부풀어 터짐
    bind: { file: 'assets/units/wolf_horror/bind.png', frames: 5, windup: 2, dur: 0.8, pad: 1 },   // 촉수 묶기: 입에서 촉수 뻗어 감기 (원본 5번째 장 뺌)
    tentacle: { file: 'assets/units/wolf_horror/tentacle.png', frames: 5, windup: 1, dur: 0.6, pad: 1 },   // 촉수팔 휘두르기 (원본 2번째 장 뺌)
  },
  wolf_twinhead: {   // 머리 둘 달린 늑대인간 (2026-12-17 채팅 첨부 이미지, 도트화 /home/claude/mobs/tw.py, 시트마다 첫 장 기준 몸 키 240px)
    walk: { file: 'assets/units/wolf_twinhead/walk.png', frames: 8, fps: 8, pad: 4 },
    roar: { file: 'assets/units/wolf_twinhead/roar.png', frames: 6, dur: 1.0, pad: 2 },   // 포효: 두 머리가 번갈아 울부짖음
    attack: { file: 'assets/units/wolf_twinhead/attack.png', frames: 12, windup: 1, dur: 1.2, pad: 1 },   // 낫칼 3연격: 내려베기 → 가로베기 → 크게 내려찍기
    bite: { file: 'assets/units/wolf_twinhead/bite.png', frames: 8, windup: 3, dur: 0.8, pad: 1 },   // 뒷머리가 튀어나와 물기 (5번째 장이 무는 순간)
    death: { file: 'assets/units/wolf_twinhead/death.png', frames: 6, dur: 1.2, pad: 4 },   // 무릎 꿇고 쓰러짐, 낫칼 떨어짐 (끝 프레임 유지)
  },
  wolf_tentacler: {   // 촉수꾼 (2026-12-17 채팅 첨부 이미지, 도트화 /home/claude/mobs/tc.py, 시트마다 첫 장 기준 몸 키 240px)
    walk: { file: 'assets/units/wolf_tentacler/walk.png', frames: 8, fps: 8, pad: 1 },
    whip: { file: 'assets/units/wolf_tentacler/whip.png', frames: 7, windup: 2, dur: 0.7, pad: 0 },   // 촉수로 때리기: 촉수 들어올림(예고) → 휘둘러 베기
    pull: { file: 'assets/units/wolf_tentacler/pull.png', frames: 10, windup: 4, dur: 1.2, pad: 1 },   // 촉수로 끌고오기: 앞 4장 촉수 감아 쥐기(예고) → 5번째 장 쭉 뻗음 → 붙잡아 당김 → 복귀
    death: { file: 'assets/units/wolf_tentacler/death.png', frames: 6, dur: 1.2, pad: 12 },   // 울부짖다 무릎 꿇고 쓰러짐 (끝 프레임 유지)
  },
  wolf_eyepriest: {   // 눈알 사제 (2026-12-17 채팅 첨부 이미지, 도트화 /home/claude/mobs/ep.py, 시트마다 첫 장 기준 몸 키 240px)
    walk: { file: 'assets/units/wolf_eyepriest/walk.png', frames: 8, fps: 8, pad: 1 },
    buff: { file: 'assets/units/wolf_eyepriest/buff.png', frames: 8, windup: 3, dur: 1.2, pad: 1 },   // 버프 의식: 지팡이 치켜들고 두 팔 벌려 울부짖음 → 내림
    spore: { file: 'assets/units/wolf_eyepriest/spore.png', frames: 7, windup: 3, dur: 0.8, pad: 2 },   // 눈알 포자 발사: 지팡이 들어 올림(예고) → 4~5번째 장 지팡이 끝에서 눈알 튀어나감
    death: { file: 'assets/units/wolf_eyepriest/death.png', frames: 6, dur: 1.2, pad: 12 },   // 비틀대다 무릎 꿇고 엎어져 망토만 남음, 지팡이 바닥에 (끝 프레임 유지)
  },
  wolf_blood_priestess: {   // 50층 보스 피의 대사제 (원본 art/units/피의 대사제_boss/ 7장, 도트화 tools/bloodp_sheets.py: 살점 덩어리 바닥 가운데 기준, 몸 키 240px, 192색)
    walk: { file: 'assets/units/wolf_blood_priestess/move.png', frames: 8, fps: 7, pad: 1 },   // 살점 위로 미끄러짐 (움직임이 작아 출렁·기울기는 bloodp.js에서)
    sweep: { file: 'assets/units/wolf_blood_priestess/sweep.png', frames: 10, windup: 3, dur: 1.3, pad: 1 },   // 낫 휘두르기: 0~2 들어 올림 · 3~5 휘두름 · 6~7 끝자세 · 8~9 복귀 (원본 ×1.44)
    slam: { file: 'assets/units/wolf_blood_priestess/slam.png', frames: 8, windup: 3, dur: 1.4, pad: 1 },   // 피의 웅덩이: 0~2 들어 올림 · 3 바닥 찍기 · 4~7 복귀 (원본 ×1.11)
    absorb: { file: 'assets/units/wolf_blood_priestess/absorb.png', frames: 10, windup: 3, dur: 2.2, pad: 1 },   // 제물 흡수: 0~2 촉수 뻗음 · 3~5 살점 입이 벌어져 삼킴 · 6~7 만족 · 8~9 복귀 (원본 ×1.46)
    phase2: { file: 'assets/units/wolf_blood_priestess/phase2.png', frames: 8, dur: 2.0, pad: 6 },   // 2페이즈 전환: 울부짖으며 촉수가 늘고 커짐 (원본 ×1.24, 커지는 비율 유지)
    death: { file: 'assets/units/wolf_blood_priestess/death.png', frames: 8, dur: 1.6, pad: 30 },   // 낫을 떨구고 살점 속으로 가라앉음 (끝 프레임 유지). pad = 떨어진 낫이 바닥선 아래로 내려온 만큼
  },
  wolf_cocoon: {   // 살점 고치 (원본 art/units/살점 고치/, 도트화 tools/cocoon_sheets.py: 고정 간격 자르기, 갈색 바닥 얼룩 제거, 고치 높이 144px = 늑대 몹 몸 키의 60%, 뿌리 바닥 가운데 기준)
    hatch: { file: 'assets/units/wolf_cocoon/hatch.png', frames: 6, dur: 1.2, pad: 1 },   // 부화: 0~1 부풂 · 2~3 위가 찢어지며 촉수 솟음 · 4~5 빈 껍질 (끝 프레임 유지)
    destroy: { file: 'assets/units/wolf_cocoon/destroy.png', frames: 5, dur: 0.6, pad: 1 },   // 깨짐: 0 금 감 · 1~2 터지며 꺼짐 · 3~4 납작한 덩어리 (끝 프레임 유지)
  },
  wolf_splitjaw: {   // 갈라진 늑대 (원본 art/units/갈라진 늑대/, 도트화 tools/splitjaw_sheets.py: 네 발 짐승이라 몸 길이(첫 컷 가로) 240px 기준, 160색)
    walk: { file: 'assets/units/wolf_splitjaw/run.png', frames: 8, fps: 12, pad: 6 },   // 질주 반복 (멈춰 있을 때는 첫 컷 = base.png)
    pounce: { file: 'assets/units/wolf_splitjaw/pounce.png', frames: 7, windup: 2, dur: 1.4, pad: 1 },   // 0~1 웅크림 · 2~3 도약 · 4 턱이 꽃처럼 벌어지며 물기 · 5 착지 · 6 복귀 (원본 7번째 깨진 컷 뺌)
    death: { file: 'assets/units/wolf_splitjaw/death.png', frames: 6, dur: 1.0, pad: 8 },   // 비틀거리다 엎어져 축 늘어짐 (끝 프레임 유지)
  },
  wolf_statue: {   // 먹힌 석상 (원본 art/units/먹힌 석상/ 정리된 시트 칸 376px, 바닥선 walk3·death 472 / slam 600 → tools/statue_sheets.py ×0.606, 칸 228px, 바닥선 아래 24px = pad, 160색)
    walk: { file: 'assets/units/wolf_statue/walk.png', frames: 8, fps: 6, pad: 24 },   // 원본 walk3 (walk·walk2는 다리 순서가 틀린 예비본). 느리고 무겁게
    slam: { file: 'assets/units/wolf_statue/slam.png', frames: 10, windup: 4, dur: 3.0, pad: 24 },   // 0~1 어깨 뒤로 · 2~3 머리 위로 · 4 내려치는 중 · 5 땅에 닿음 · 6~7 박힘 · 8~9 복귀 (캔버스가 더 높음, 바닥선은 같게)
    death: { file: 'assets/units/wolf_statue/death.png', frames: 8, dur: 0.96, pad: 24 },   // 무릎 꿇고 돌무더기로 부서짐, 살점만 남음 (컷당 0.12초)
  },
  wolf_tangled_boss: {   // 55층 보스 엉겨 붙은 짐승 (원본 art/units/엉겨 붙은 짐승_boss/ 정리된 시트 칸 672px → tools/tangled_sheets.py ×0.625, 칸 420px, 192색)
    //  바닥선 두 종류(walk·run 472/512, 나머지 600/640)가 둘 다 바닥선 아래 40px → 축소 후 pad 25로 같음 → 시트가 바뀌어도 발 위치 그대로
    walk: { file: 'assets/units/wolf_tangled_boss/walk.png', frames: 8, fps: 7, pad: 25 },
    run: { file: 'assets/units/wolf_tangled_boss/run.png', frames: 8, fps: 11, pad: 25 },   // 돌진 질주
    bite: { file: 'assets/units/wolf_tangled_boss/bite.png', frames: 2, pad: 25 },     // 0 예고(입 크게) · 1 물어 다묾
    sweep: { file: 'assets/units/wolf_tangled_boss/sweep.png', frames: 2, pad: 25 },   // 0 등 위 몸통이 팔을 치켜듦 · 1 팔이 앞으로
    thrash: { file: 'assets/units/wolf_tangled_boss/thrash.png', frames: 2, pad: 25 }, // 0 웅크림 · 1 머리들 입 벌림
    crash: { file: 'assets/units/wolf_tangled_boss/crash.png', frames: 2, pad: 25 },   // 0 쓰러짐(등 위 몸통 노출) · 1 일어나는 중
    tear: { file: 'assets/units/wolf_tangled_boss/tear.png', frames: 2, pad: 25 },     // 0 포효(뒷다리로 섬) · 1 머리 둘이 뜯겨 나감
    idle2: { file: 'assets/units/wolf_tangled_boss/idle2.png', frames: 1, pad: 0 },    // 2페이즈 멈춤 자세 (원본 phase2.png, 바닥선 아래를 잘라 발이 아래끝)
    death: { file: 'assets/units/wolf_tangled_boss/death.png', frames: 3, dur: 0.9, pad: 25 },   // 0 무너짐 · 1 주저앉음 · 2 시체 더미 (끝 프레임 유지)
  },
  wolf_cult_leader_boss: {   // 60층 교주 (원본 art/units/교주_boss/ 칸 640×640 바닥선 600 → tools/moonaltar_sheets.py ×0.5, 칸 320, pad 20, 160색). 걷기 시트 없음: 떠서 이동(코드)
    swing: { file: 'assets/units/wolf_cult_leader_boss/swing.png', frames: 2, pad: 20 },     // 0 예고 · 1 휘두름
    chain: { file: 'assets/units/wolf_cult_leader_boss/chain.png', frames: 2, pad: 20 },     // 0 지팡이 치켜듦 · 1 땅 찍기
    cast: { file: 'assets/units/wolf_cult_leader_boss/cast.png', frames: 1, pad: 20 },       // 설교 (낙인·피의 설교)
    drain: { file: 'assets/units/wolf_cult_leader_boss/drain.png', frames: 1, pad: 20 },     // 힘 흡수 (사슬 끝 x≈14, y≈177 → 무당 개까지 코드로)
    stagger: { file: 'assets/units/wolf_cult_leader_boss/stagger.png', frames: 1, pad: 20 },
    vanish: { file: 'assets/units/wolf_cult_leader_boss/vanish.png', frames: 1, pad: 20 },
    death: { file: 'assets/units/wolf_cult_leader_boss/death.png', frames: 4, dur: 0.4, pad: 20 },   // 0 무릎 · 1 가슴 찌르기 · 2 쓰러짐 · 3 시체
  },
  wolf_crawler_boss: {   // 60층 땅을 기는 늑대 (원본 art/units/박수무당 개/ 칸 800×512 바닥선 480 → ×0.6, 칸 480×307, pad 19, 192색). 걷기 시트 없음: idle을 코드로 꿈틀
    slash: { file: 'assets/units/wolf_crawler_boss/slash.png', frames: 2, pad: 19 },
    bite: { file: 'assets/units/wolf_crawler_boss/bite.png', frames: 2, pad: 19 },
    bell: { file: 'assets/units/wolf_crawler_boss/bell.png', frames: 1, pad: 19 },     // 이 컷만 팔 1개 → 바뀌는 순간 붉은 번쩍으로 가림
    throw: { file: 'assets/units/wolf_crawler_boss/throw.png', frames: 1, pad: 19 },
    resist: { file: 'assets/units/wolf_crawler_boss/resist.png', frames: 1, pad: 19 },
    dash: { file: 'assets/units/wolf_crawler_boss/dash.png', frames: 1, pad: 19 },
    roar: { file: 'assets/units/wolf_crawler_boss/roar.png', frames: 1, pad: 19 },
    frenzy: { file: 'assets/units/wolf_crawler_boss/frenzy.png', frames: 1, pad: 19 },
    death: { file: 'assets/units/wolf_crawler_boss/death.png', frames: 2, dur: 0.6, pad: 19 },   // 0 무너짐 · 1 쓰러진 몸(빌던 손) — 녹는 연출은 rescue.js DogRescue.drawMelt
  },
  lizard_hunter: {   // 36층~ 일반 몹 (원본 art/units/lizard_hunter/ 6장 시트, 처리 /home/claude/hero/proc.py)
    walk: { file: 'assets/units/lizard_hunter/walk.png', frames: 6, fps: 9, pad: 6 },
    attack: { file: 'assets/units/lizard_hunter/attack.png', frames: 6, windup: 3, dur: 0.4, pad: 6 },
  },
  lizard_hero: {   // 40층 보스 (원본 art/units/lizard 용사/, 처리 /home/claude/hero/proc.py). 걷기: 사용자 GIF 30장(art/units/lizard 용사/walk.gif, 흰 배경 빼기 /home/claude/herowalk, 칸 300)
    walk: { file: 'assets/units/lizard_hero/walk.png', frames: 30, fps: 12, pad: 15 },
    attack: { file: 'assets/units/lizard_hero/attack.png', frames: 11, windup: 5, dur: 1.0, pad: 20 },
    guard: { file: 'assets/units/lizard_hero/guard.png', frames: 10, pad: 15 },
    rush: { file: 'assets/units/lizard_hero/rush.png', frames: 11, pad: 15 },
    ult: { file: 'assets/units/lizard_hero/ult.png', frames: 9, windup: 4, pad: 20 },
    buff: { file: 'assets/units/lizard_hero/buff.png', frames: 11, pad: 20 },
    berserk: { file: 'assets/units/lizard_hero/berserk.png', frames: 8, pad: 20 },
    death: { file: 'assets/units/lizard_hero/death.png', frames: 10, pad: 15, dur: 2.6 },   // 사망: 무릎 꿇고 검을 꽂은 채 쓰러짐 → 마지막 장면이 층에 남음   // 붉은 불꽃 → 검은 불꽃으로 바꿈, 원본 6·7번째 컷 뺌
  },
  lizard_druid: {   // 31층~ 일반 몹 (원본 art/units/lizard_druid/ 6장 시트, 처리 /home/claude/druid/proc.py — attack 3번째 컷 뺌: 손이 바뀜)
    walk: { file: 'assets/units/lizard_druid/walk.png', frames: 6, fps: 8, pad: 4 },
    attack: { file: 'assets/units/lizard_druid/attack.png', frames: 5, windup: 3, dur: 0.4, pad: 18 },   // 지팡이 들기 3장(예고) → 발밑 마법진 → 내리기
  },
  lizard_druid_boss: {   // 35층 보스 (원본 art/units/lizard_druid_boss/, 처리 /home/claude/druid/proc.py — 걷기는 사용자 순서 1·5·6·2·4)
    walk: { file: 'assets/units/lizard_druid_boss/walk.png', frames: 5, fps: 6, pad: 10 },
    attack: { file: 'assets/units/lizard_druid_boss/attack.png', frames: 6, windup: 3, dur: 0.45, pad: 18 },    // 구슬 모으기 → 내뻗기 (영혼 구슬·가시 덩굴밭)
    attack2: { file: 'assets/units/lizard_druid_boss/attack2.png', frames: 6, windup: 3, dur: 0.45, pad: 18 },  // 눈이 붉게 빛나며 별빛 섬광 (달빛 폭발)
  },
  lizard_assassin: {   // 26층~ 일반 몹 (원본 art/units/lizard_assassin/ 6장 시트, 처리 /home/claude/asn2/proc.py — attack 3번째 프레임 뺌)
    walk: { file: 'assets/units/lizard_assassin/walk.png', frames: 6, fps: 9 },
    attack: { file: 'assets/units/lizard_assassin/attack.png', frames: 5, windup: 2, dur: 0.35 },
    stealth: { file: 'assets/units/lizard_assassin/stealth.png', frames: 6 },
  },
  lizard_spear: {
    walk: { file: 'assets/units/lizard_spear/walk.png', frames: 30, fps: 12 },
    idle: { file: 'assets/units/lizard_spear/idle.png', frames: 10, fps: 1.5 },   // 서 있을 때: 정지 6장 + 뒤돌아보기 4장 (약 4초 / 2.7초)
    attack: { file: 'assets/units/lizard_spear/attack.png', frames: 27, windup: 10, dur: 0.7 },   // 앞 10장 = 찌르기 준비(서기 → 창 내리기 → 겨누기 → 웅크림, 예고 동안), 뒤 17장 = 돌진 찌르기·되돌아옴
  },
  lizard_dart: {                             // 원본 art/units/lizard_dart/, 처리 /home/claude/lizproc/dart.py · dartwalk.py
    walk: { file: 'assets/units/lizard_dart/walk.png', frames: 30, fps: 14 },                       // 대롱 들고 걷기 (attack과 같은 픽셀 배율)
    attack: { file: 'assets/units/lizard_dart/attack.png', frames: 30, windup: 16, dur: 0.55 },    // 앞 16장 = 볼 부풀리기(예고), 뒤 14장 = 훅 불고 내리기
    attack2: { file: 'assets/units/lizard_dart/attack2.png', frames: 30, windup: 14, dur: 0.6 },   // 독 폭탄: 앞 14장 = 불붙은 폭탄 들어 올리기, 뒤 16장 = 던지고 돌아오기
  },
  goblin_shaman: {
    walk: { file: 'assets/units/goblin_shaman/walk.png', frames: 30, fps: 12 },
    attack: { file: 'assets/units/goblin_shaman/attack.png', frames: 14, windup: 8, dur: 0.5 },   // 앞 8장 = 지팡이 들어 올리기(예고 0.8초), 뒤 6장 = 마법탄 쏘고 내리기
  },
  hobgoblin: {
    walk: { file: 'assets/units/hobgoblin/walk.png', frames: 30, fps: 12 },
    attack: { file: 'assets/units/hobgoblin/attack.png', frames: 20, windup: 10, dur: 0.55 },     // 내려찍기: 앞 10장 도끼 들기(예고), 뒤 10장 찍기
    attack2: { file: 'assets/units/hobgoblin/attack2.png', frames: 22, windup: 9, dur: 0.6 },     // 휘두르기: 앞 9장 뒤로 젖히기(예고), 뒤 13장 휘두르기
    warcry: { file: 'assets/units/hobgoblin/warcry.png', frames: 30 },                             // 전투 함성 (1회 재생)
  },
  goblin_king: {
    attack: { file: 'assets/units/goblin_king/attack.png', frames: 8, windup: 4, dur: 0.5, pad: 12 },   // 새 도트판(2026-12-16, /home/claude/mobs/gk.py → 프레임마다 왕좌를 base 크기·자리에 맞춤 tools/gk_align.py, 칸 252): 지팡이 들어 빛남 4장(예고) → 땅에 내리꽂아 초록 폭발 → 복귀
    death: { file: 'assets/units/goblin_king/death.png', frames: 8, dur: 2.0, pad: 14 },   // 새 도트판 (왕좌 크기 base에 맞춤, 원래 0.89배로 작았음): 왕관 날아감 → 가슴 움켜쥠 → 고개 떨굼, 왕관·지팡이 바닥에, 왕좌 부서짐 (끝 프레임 유지)
  },
  frost_knight: {   // 서리 기사: 걷기 15장(gif 30장 중 반), 공격 6장, 등장 6장(얼음이 솟으며 일어남), 사망 6장(얼음 조각으로 부서짐)
    walk: { file: 'assets/units/frost_knight/walk.png', frames: 15, fps: 12, pad: 4 },
    attack: { file: 'assets/units/frost_knight/attack.png', frames: 6, windup: 2, dur: 0.5, pad: 4 },
    spawn: { file: 'assets/units/frost_knight/spawn.png', frames: 6, dur: 0.8, pad: 4 },
    death: { file: 'assets/units/frost_knight/death.png', frames: 6, dur: 0.8, pad: 4 },
  },
  heal_totem: {
    spawn: { file: 'assets/units/heal_totem/spawn.png', frames: 11 },              // 솟아나기 (spawnDur 동안 1회)
    idle: { file: 'assets/units/heal_totem/idle.png', frames: 6, fps: 6 },         // 초록빛 맥동
    break: { file: 'assets/units/heal_totem/break.png', frames: 9, dur: 0.75 },    // 부서지기 (죽을 때 이펙트로 1회)
  },
  goblin_archer: {
    walk: { file: 'assets/units/goblin_archer/walk.png', frames: 30, fps: 14 },
    attack: { file: 'assets/units/goblin_archer/attack.png', frames: 12, windup: 8, dur: 0.35 },   // 앞 8장 = 화살 꺼내 시위 당기기(예고 0.6초), 뒤 4장 = 쏜 뒤 활 내리기
  },
};SPRITE_ANIMS.royal_guard = SPRITE_ANIMS.goblin; SPRITE_ANIMS.hob_guard = SPRITE_ANIMS.hobgoblin; SPRITE_ANIMS.royal_shaman = SPRITE_ANIMS.goblin_shaman;   // 근위병은 고블린 시트를 그대로 씀

// 도트를 또렷하게(보간 없이) 그릴 캐릭터
const SPRITE_PIXEL = {};   // 예) goblin: true
// 직업 선택창 초상화: assets/units/<직업>/portrait.png 가 있으면 자동 표시

// 화면에 그릴 캐릭터 높이(px)
// 그림을 땅 쪽으로 내리는 비율(키 대비). 뿌리가 퍼진 그림은 줄기 밑동이 그림자에 닿게
// 그림 발이 바닥 기준점(그림자·보스 마법진 가운데)에 오도록 아래로 내림 (H 배율). 2026-12-11 사용자: 보스 발밑 마법진과 보스가 어긋남 → 스크린샷으로 발 위치를 재서 맞춤
const SPRITE_SINK = { heal_totem: 0.1, goblin_shaman: 0.05, hobgoblin: 0.027, hob_guard: 0.027, lizard_assassin_boss: 0.12, lizard_hunter_boss: 0.11, lizard_druid_boss: 0.09, lizard_hero: 0.12 };
// 가로로 옮김 (H 배율, 오른쪽 보는 기준 — 왼쪽 보면 반대로): 몸통이 그림 가운데에서 벗어난 것
const SPRITE_SHIFT = { goblin_shaman: 0.09, lizard_druid_boss: 0.136, lizard_hero: 0.056 };

const SPRITE_H = {
  warrior: 96, archer: 72, snake_dancer: 104, mage: 72, rogue: 72,
  goblin: 48, goblin_archer: 48, lizard_spear: 64, lizard_dart: 64, lizard_assassin_boss: 135, lizard_assassin: 66, lizard_hunter_boss: 175, lizard_druid: 66, lizard_druid_boss: 147, lizard_hunter: 66, lizard_hero: 197, wolf_berserker_boss: 205, wolf_cultist: 62, wolf_horror: 150, wolf_twinhead: 140, wolf_tentacler: 130, wolf_eyepriest: 135, wolf_blood_priestess: 230, wolf_cocoon: 82, wolf_splitjaw: 88, wolf_statue: 197, wolf_tangled_boss: 207, wolf_cult_leader_boss: 268, wolf_crawler_boss: 265, frost_knight: 112, goblin_shaman: 160, heal_totem: 125, hobgoblin: 185, goblin_king: 190, royal_guard: 54, hob_guard: 165, royal_shaman: 92,
};

const SPRITES = {};
// 첫 화면 대기 (2026-12-20): 그림(시트·장신구·기술 아이콘)이 전부 받아질 때까지 로딩 화면 유지 — main.js reveal이 BOOT를 봄
const BOOT = { total: 0, done: 0, add(n) { this.total += n; }, tick() { this.done++; } };
function loadSprites(onDone) {
  const files = Object.assign({}, SPRITE_FILES);
  for (const [kind, anims] of Object.entries(SPRITE_ANIMS)) {
    for (const [name, a] of Object.entries(anims)) files[kind + '_' + name] = a.file;
  }
  const keys = Object.keys(files);
  let left = keys.length;
  BOOT.add(keys.length);
  keys.forEach(k => {
    const img = new Image();
    img.onload = () => { SPRITES[k] = img; BOOT.tick(); if (--left === 0) onDone && onDone(); };
    img.onerror = () => { BOOT.tick(); if (--left === 0) onDone && onDone(); };   // 없는 그림은 건너뜀 (로딩이 멈추지 않게)
    img.src = vurl(files[k]);
  });
}
