// 서비스 워커 등록 (빠른 로딩·약한 인터넷 대비). 처음 온 날에도 지금 받은 파일을 바로 저장해 둬요.
(function () {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  addEventListener('load', function () {
    var first = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register('/sw.js').catch(function () {});
    if (!first) return;
    navigator.serviceWorker.ready.then(function (reg) {
      setTimeout(function () {
        var urls = [location.href].concat(performance.getEntriesByType('resource').map(function (e) { return e.name; }))
          .filter(function (u) { return !/supabase/.test(u); });
        if (reg.active) reg.active.postMessage({ type: 'CACHE_URLS', payload: { urlsToCache: urls } });
      }, 4000);
    });
  });
})();
