/* 卡片墙筛选/排序的过渡（FLIP）
   顺序是：量旧位置 → 改 DOM → 量新位置 → 把位移差反向播回去。
   被筛掉的卡片先脱离文档流再淡出，留下来的卡片才能立刻滑到新位置，不用等它消失。
   用法：gridFlip(容器, function () { 改 hidden / order })，返回值是 mutate 的返回值。 */
(function () {
  var DUR = 300;
  var EASE = 'cubic-bezier(.22,.68,.24,1)';
  var live = new WeakMap();   // 元素 → 正在播的动画；重复操作要先取消，否则会叠着跑

  function reduced() {
    return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function stop(el) {
    var prev = live.get(el);
    if (!prev) return;
    prev.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    live.delete(el);
  }

  function play(el, frames, opts) {
    stop(el);
    var a = el.animate(frames, opts);
    live.set(el, [a]);
    return a;
  }

  function shown(el) {
    return !el.hidden && el.getClientRects().length > 0;
  }

  // 上一轮没播完的淡出卡片：直接落定成「已移除」
  function settle(el) {
    if (typeof el._leave === 'function') el._leave();
  }

  function leave(el, rect, box, bx, by) {
    el.style.position = 'absolute';
    el.style.left = (rect.left - box.left - bx) + 'px';
    el.style.top = (rect.top - box.top - by) + 'px';
    el.style.width = rect.width + 'px';
    el.style.height = rect.height + 'px';
    el.classList.add('grid-leaving');
    el.hidden = false;   // 脱离文档流之后才敢显示：不会挤动还在场的卡片

    var a = play(el, [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'scale(.97)' }
    ], { duration: Math.round(DUR * .45), easing: 'ease-out' });

    el._leave = function () {
      el._leave = null;
      el.classList.remove('grid-leaving');
      el.style.position = '';
      el.style.left = '';
      el.style.top = '';
      el.style.width = '';
      el.style.height = '';
      el.hidden = true;
    };
    a.finished.then(function () { settle(el); }, function () {});
  }

  function enter(el) {
    play(el, [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' }
    ], { duration: DUR, easing: EASE });
  }

  function shift(el, from, to) {
    var dx = from.left - to.left;
    var dy = from.top - to.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    play(el, [
      { transform: 'translate(' + dx + 'px, ' + dy + 'px)' },
      { transform: 'none' }
    ], { duration: DUR, easing: EASE });
  }

  window.gridFlip = function (grid, mutate) {
    if (!grid) return mutate();
    var kids = Array.prototype.slice.call(grid.children);

    if (reduced()) {
      kids.forEach(settle);
      return mutate();
    }

    // 上一轮还在播：高度补间撤回，淡出的落定，位移的取消（取消即回到最终位置）
    if (grid._heightAnim) {
      stop(grid);
      grid._heightAnim = null;
      grid.style.height = '';
    }
    kids.forEach(function (el) { settle(el); stop(el); });

    var first = new Map();
    kids.forEach(function (el) {
      if (shown(el)) first.set(el, el.getBoundingClientRect());
    });
    var h0 = grid.offsetHeight;
    var box = grid.getBoundingClientRect();
    var bx = grid.clientLeft;
    var by = grid.clientTop;

    var out = mutate();

    var h1 = grid.offsetHeight;
    kids.forEach(function (el) {
      var was = first.get(el);
      var now = shown(el);
      if (was && !now) leave(el, was, box, bx, by);
      else if (!was && now) enter(el);
      else if (was && now) shift(el, was, el.getBoundingClientRect());
    });

    // 行数变了就把容器高度补一次，下面的内容跟着滑，不会瞬间弹上去
    if (h0 !== h1) {
      grid.style.height = h0 + 'px';
      var h = play(grid, [{ height: h0 + 'px' }, { height: h1 + 'px' }],
        { duration: DUR, easing: EASE });
      grid._heightAnim = h;
      h.finished.then(function () {
        if (grid._heightAnim !== h) return;
        grid._heightAnim = null;
        grid.style.height = '';
      }, function () {});
    }

    return out;
  };
})();
