/* 站内搜索：点顶部入口开中央弹窗，Fuse.js 加权模糊检索，索引是构建期生成的 search.json。 */
(function () {
  var trigger = document.getElementById('s');
  var modal = document.getElementById('search-modal');
  var input = document.getElementById('sm-q');
  var clearBtn = document.getElementById('sm-clear');
  var tabs = document.getElementById('sm-tabs');
  var count = document.getElementById('sm-count');
  var box = document.getElementById('sm-results');
  if (!trigger || !modal || !input || !box || !window.Fuse) return;

  var body = document.body;
  var dataUrl = body.getAttribute('data-search') || '/assets/search.json';
  var submitUrl = body.getAttribute('data-submit') || '/submit/';
  var LABELS = {
    q: '面试真题', s: '面经场次', c: '公司真题', r: '岗位分类', t: '知识总结'
  };
  var SHOW = 12;
  var fuse = null, loading = null, timer = null, active = -1;
  var hits = [], kind = '*', shown = SHOW;

  function load() {
    if (loading) return loading;
    loading = fetch(dataUrl).then(function (r) { return r.json(); }).then(function (data) {
      fuse = new Fuse(data, {
        includeScore: true,
        includeMatches: true,
        threshold: 0.35,
        ignoreLocation: true,
        minMatchCharLength: 1,
        keys: [
          { name: 'q', weight: 0.44 },
          { name: 'd', weight: 0.14 },
          { name: 'b', weight: 0.06 },
          { name: 'c', weight: 0.12 },
          { name: 'r', weight: 0.10 },
          { name: 't', weight: 0.08 },
          { name: 'v', weight: 0.04 },
          { name: 'cp', weight: 0.02 }
        ]
      });
      return data;
    });
    return loading;
  }

  // 多个词按「都命中」取交集再累加得分，比整串模糊更准
  function search(kw) {
    var terms = kw.split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var merged = null;
    terms.forEach(function (term) {
      var map = {};
      fuse.search(term, { limit: 200 }).forEach(function (h) {
        map[h.item.u] = h;
      });
      if (merged === null) {
        merged = map;
      } else {
        Object.keys(merged).forEach(function (k) {
          if (!map[k]) delete merged[k];
          else merged[k].score = (merged[k].score || 0) + (map[k].score || 0);
        });
      }
    });
    return Object.keys(merged || {}).map(function (k) { return merged[k]; })
      .filter(function (h) { return kind === '*' || h.item.k === kind; })
      .sort(function (a, b) { return a.score - b.score; });
  }

  function highlight(text, matches, key) {
    var frag = document.createDocumentFragment();
    var ranges = [];
    (matches || []).forEach(function (m) {
      if (m.key === key && m.indices) ranges = ranges.concat(m.indices);
    });
    if (!ranges.length || !text) {
      frag.appendChild(document.createTextNode(text || ''));
      return frag;
    }
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var pos = 0;
    ranges.forEach(function (p) {
      var s = Math.max(pos, p[0]);
      var e = Math.min(text.length, p[1] + 1);
      if (s > pos) frag.appendChild(document.createTextNode(text.slice(pos, s)));
      if (e > s) {
        var mark = document.createElement('mark');
        mark.textContent = text.slice(s, e);
        frag.appendChild(mark);
      }
      pos = Math.max(pos, e);
    });
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    return frag;
  }

  function render() {
    box.textContent = '';
    count.hidden = true;
    if (!input.value.trim() && kind === '*') {
      var hint = document.createElement('p');
      hint.className = 'search-hint';
      hint.textContent = '输入关键词开始搜索，或点上面的栏目先看一类。';
      box.appendChild(hint);
      return;
    }
    var label = kind === '*' ? '全部栏目' : LABELS[kind];
    count.textContent = '在「' + label + '」中找到 ' + hits.length + ' 条结果，当前显示 '
      + Math.min(shown, hits.length) + ' 条。';
    count.hidden = false;
    if (!hits.length) {
      var empty = document.createElement('p');
      empty.className = 'search-hint';
      empty.appendChild(document.createTextNode('没搜到。换个说法试试，或者 '));
      var a = document.createElement('a');
      a.href = submitUrl;
      a.textContent = '投稿';
      empty.appendChild(a);
      empty.appendChild(document.createTextNode(' 补上这道题。'));
      box.appendChild(empty);
      return;
    }
    hits.slice(0, shown).forEach(function (h, i) {
      var it = h.item;
      var card = document.createElement('a');
      card.className = 'search-item' + (i === active ? ' on' : '');
      card.href = it.u;

      var head = document.createElement('div');
      head.className = 'search-item-head';
      var badge = document.createElement('span');
      badge.className = 'search-badge';
      badge.textContent = LABELS[it.k] || '题目';
      var title = document.createElement('span');
      title.className = 'search-item-title';
      title.appendChild(highlight(it.q, h.matches, 'q'));
      head.appendChild(badge);
      head.appendChild(title);

      var meta = document.createElement('div');
      meta.className = 'search-item-meta';
      meta.appendChild(highlight(it.b, h.matches, 'b'));

      var desc = document.createElement('div');
      desc.className = 'search-item-desc';
      desc.appendChild(highlight(it.d, h.matches, 'd'));

      card.appendChild(head);
      card.appendChild(meta);
      card.appendChild(desc);
      box.appendChild(card);
    });
    if (hits.length > shown) {
      var more = document.createElement('button');
      more.className = 'search-more';
      more.type = 'button';
      more.textContent = '再显示 ' + Math.min(SHOW, hits.length - shown) + ' 条 ↓';
      more.addEventListener('click', function () {
        shown += SHOW;
        render();
      });
      box.appendChild(more);
    }
  }

  // 清空按钮只在有内容时出现，不然输入框里常驻一个没用的按钮
  function syncClear() {
    if (clearBtn) clearBtn.hidden = !input.value.trim();
  }

  function run() {
    clearTimeout(timer);
    syncClear();
    var kw = input.value.trim();
    if (!kw) {
      if (kind === '*') { hits = []; active = -1; shown = SHOW; render(); return; }
      timer = setTimeout(function () {
        load().then(function (data) {
          hits = data.filter(function (it) { return it.k === kind; })
            .slice(0, 120).map(function (it) { return { item: it, matches: [] }; });
          active = -1;
          shown = SHOW;
          render();
        }).catch(function () {});
      }, 120);
      return;
    }
    timer = setTimeout(function () {
      load().then(function () {
        hits = search(kw);
        active = -1;
        shown = SHOW;
        render();
      }).catch(function () {});
    }, 120);
  }

  function open() {
    modal.hidden = false;
    document.body.classList.add('search-open');
    load();
    syncClear();
    setTimeout(function () { input.focus(); input.select(); }, 0);
    if (!input.value.trim()) render();
  }

  function close() {
    modal.hidden = true;
    document.body.classList.remove('search-open');
    active = -1;
    input.blur();
  }

  // 顶栏就是一个输入框样子的入口，点它（或聚焦、按 / ）都开弹窗，输入交给弹窗里的框
  trigger.addEventListener('focus', open);
  trigger.addEventListener('click', open);
  input.addEventListener('input', run);
  clearBtn.addEventListener('click', function () {
    input.value = '';
    hits = [];
    active = -1;
    shown = SHOW;
    syncClear();
    render();
    input.focus();
  });
  tabs.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-kind]');
    if (!btn) return;
    kind = btn.dataset.kind;
    tabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === btn); });
    run();
    input.focus();
  });
  modal.querySelectorAll('[data-search-close]').forEach(function (el) {
    el.addEventListener('click', close);
  });

  document.addEventListener('keydown', function (e) {
    var el = e.target;
    var tag = (el.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || el.isContentEditable;
    if (!typing && (e.key === '/' || e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      open();
      return;
    }
    if (e.key === 'Escape' && !modal.hidden) {
      e.preventDefault();
      close();
      return;
    }
    if (modal.hidden || el !== input) return;
    var cards = box.querySelectorAll('a.search-item');
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && cards.length) {
      e.preventDefault();
      active = e.key === 'ArrowDown'
        ? Math.min(active + 1, cards.length - 1)
        : Math.max(active - 1, 0);
      Array.prototype.forEach.call(cards, function (c, i) { c.classList.toggle('on', i === active); });
      cards[active].scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && active >= 0 && cards[active]) {
      e.preventDefault();
      cards[active].click(); // 走真实点击，才能接上站内换页过渡
    }
  });
})();
