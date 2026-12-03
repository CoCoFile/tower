// ============================================================
// util.js — 쿼터뷰 좌표 변환 + 수학 도우미
// 월드 좌표(x, y)는 타일 단위 실수. (0,0)이 화면 맨 위 꼭짓점.
// ============================================================

const ISO = {
  ox: 500, // 맵 원점 화면 x
  oy: 110, // 맵 원점 화면 y
  toScreen(x, y) {
    return {
      x: (x - y) * CFG.TILE_W / 2 + this.ox,
      y: (x + y) * CFG.TILE_H / 2 + this.oy,
    };
  },
  toWorld(sx, sy) {
    const a = (sx - this.ox) / (CFG.TILE_W / 2);
    const b = (sy - this.oy) / (CFG.TILE_H / 2);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  },
};

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function norm(dx, dy) {
  const l = Math.hypot(dx, dy);
  return l < 1e-6 ? { x: 0, y: 0, l: 0 } : { x: dx / l, y: dy / l, l };
}
function clampToMap(u) {
  const m = 0.6;
  u.x = clamp(u.x, m, CFG.MAP_W - m);
  u.y = clamp(u.y, m, CFG.MAP_H - m);
}
// 화면 기준 좌우(스프라이트 뒤집기용): 화면 x 증가 방향 = (dx - dy)
function faceFrom(dx, dy) { return (dx - dy) >= 0 ? 1 : -1; }
