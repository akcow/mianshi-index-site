/* 站内换页：旧页淡出上移，新页接着从下方淡入 */
(function () {
  var root = document.documentElement;
  var layout = document.querySelector('.layout');
  if (!layout) return;

  var ENTER = 'pt-enter', LEAVE = 'pt-leave', DUR = 180;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // 用时间戳而不是布尔锁：万一状态没被清掉，锁也会自己过期，不会把链接永久点死
  var busyUntil = 0, leaveHandler = null, goTimer = null, leaveTimer = null;

  // 把过渡状态擦干净。bfcache 返回时必须做：浏览器会把离场时的 DOM 原样恢复，
  // 页面就停在 opacity:0，而且 busy 还是 true，点链接也完全没反应。
  function resetState() {
    if (leaveHandler) {
      layout.removeEventListener('animationend', leaveHandler);
      leaveHandler = null;
    }
    if (goTimer) { clearTimeout(goTimer); goTimer = null; }
    if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
    root.classList.remove(ENTER, LEAVE);
    layout.style.removeProperty('--pt-from-op');
    layout.style.removeProperty('--pt-from-y');
    busyUntil = 0;
  }

  // 进缓存前擦掉，返回时就不会白屏。只在页面已经不可见时做，
  // 否则会把刚淡出的页面又亮回来，导航慢的时候会闪一下旧页。
  addEventListener('pagehide', function (e) {
    if (e.persisted && document.visibilityState === 'hidden') resetState();
  });
  // pageshow 是最后的保险：不管是 bfcache 恢复，还是别的原因把离场状态带回来了，都擦掉
  addEventListener('pageshow', function (e) {
    if (e.persisted || root.classList.contains(LEAVE)) resetState();
  });
  // 淡出期间按后退/前进：取消这次待跳转，并把页面恢复，别让旧页停在透明状态
  addEventListener('popstate', function () {
    if (Date.now() < busyUntil || root.classList.contains(LEAVE)) resetState();
  });

  // 进场靠 CSS 自己跑完，脚本只负责收尾；脚本没加载也不会把页面卡成空白
  layout.addEventListener('animationend', function (e) {
    if (e.animationName === 'page-in') root.classList.remove(ENTER);
  });
  // 后台标签页/扩展可能吞掉 animationend，兜一层，别让页面停在透明状态
  setTimeout(function () {
    if (root.classList.contains(ENTER)) root.classList.remove(ENTER);
  }, 800);

  if (reduce.matches) {
    root.classList.remove(ENTER);
    return;
  }
  document.addEventListener('click', function (e) {
    if (Date.now() < busyUntil || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    if (a.dataset.noTransition !== undefined) return;

    var url = new URL(a.getAttribute('href'), location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    // 同页锚点（含 href="#"）不是换页
    if (url.pathname === location.pathname && url.search === location.search) return;

    e.preventDefault();
    busyUntil = Date.now() + 2000;

    // 离场从当前这一帧起步：进场没播完就点下一条，也不会跳回全亮再淡出
    var cs = getComputedStyle(layout), y = 0;
    if (cs.transform && cs.transform !== 'none') {
      try { y = new DOMMatrixReadOnly(cs.transform).m42; } catch (err) {}
    }
    layout.style.setProperty('--pt-from-op', cs.opacity);
    layout.style.setProperty('--pt-from-y', y + 'px');

    root.classList.remove(ENTER);
    void layout.offsetWidth;
    root.classList.add(LEAVE);
    try { sessionStorage.setItem('pt-nav', '1'); } catch (err) {}

    var done = false;
    function go() {
      if (done) return;
      done = true;
      if (goTimer) { clearTimeout(goTimer); goTimer = null; }
      if (leaveHandler) {
        layout.removeEventListener('animationend', leaveHandler);
        leaveHandler = null;
      }
      location.assign(url.href);
    }
    leaveHandler = function (ev) {
      if (ev.animationName === 'page-out') go();
    };
    layout.addEventListener('animationend', leaveHandler);
    goTimer = setTimeout(go, DUR + 80); // 动画事件没触发也得走，别把用户困在旧页
    // 导航被取消或卡住时没有 pageshow，兜一层把页面恢复出来
    leaveTimer = setTimeout(function () {
      if (root.classList.contains(LEAVE)) resetState();
    }, 1500);
  });
})();
