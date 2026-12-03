// 홈 화면 앱 설치용 최소 서비스 워커 (캐시 안 함 — 항상 최신 파일을 받음)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
