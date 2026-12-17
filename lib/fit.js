// 한 줄 글씨 맞추기: 글씨가 두 줄로 넘어가지 않게, 칸이 좁으면 글씨 크기를 조금씩 줄여요.
// 사용: <script src="lib/fit.js"></script> 후 fitText.watch('선택자, 선택자', 최소글씨크기)
(function () {
  const rules = [];
  function fit(el, min) {
    if (!el.isConnected || el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return;
    if (!el.clientWidth) return;
    el.style.whiteSpace = 'nowrap';
    if (!el.dataset.fitBase) el.dataset.fitBase = parseFloat(getComputedStyle(el).fontSize) || 15;
    let size = +el.dataset.fitBase;
    el.style.fontSize = size + 'px';
    let guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > min && guard++ < 30) { size -= 0.5; el.style.fontSize = size + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) { el.style.overflow = 'hidden'; el.style.textOverflow = 'ellipsis'; }
  }
  function run() { for (const r of rules) document.querySelectorAll(r.sel).forEach((el) => fit(el, r.min)); }
  let queued = false;
  function soon() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(); }); }
  window.fitText = {
    watch(sel, min = 11) { rules.push({ sel, min }); soon(); },
    refresh: soon,
    fit,
  };
  window.addEventListener('resize', soon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  const start = () => new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
