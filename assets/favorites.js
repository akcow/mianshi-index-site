(function () {
  var cache = null;
  var loading = null;
  var subs = [];

  function auth() { return window.MBarAuth || null; }
  function client() { return auth() ? auth().client() : null; }

  async function signedIn() {
    if (!auth()) return null;
    try {
      var s = await auth().session();
      return s && s.user ? s : null;
    } catch (e) { return null; }
  }

  async function load(force) {
    if (cache && !force) return cache;
    if (loading) return loading;
    loading = (async function () {
      var s = await signedIn();
      var c = client();
      if (!s || !c) { cache = []; return cache; }
      try {
        var r = await c.database.from('favorites')
          .select('id,kind,target,created_at')
          .order('created_at', { ascending: false });
        if (r && r.error) throw r.error;
        cache = (r && r.data) || [];
      } catch (e) { cache = []; }
      return cache;
    })();
    try { return await loading; } finally { loading = null; }
  }

  function has(kind, target) {
    return !!cache && cache.some(function (x) {
      return x.kind === kind && x.target === target;
    });
  }

  function all() { return (cache || []).slice(); }
  function onChange(fn) { subs.push(fn); }
  function changed() {
    subs.forEach(function (fn) { try { fn(); } catch (e) {} });
  }

  function paint() {
    document.querySelectorAll('[data-fav-kind][data-fav-target]').forEach(function (el) {
      var on = has(el.dataset.favKind, el.dataset.favTarget);
      el.classList.toggle('saved', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
      el.title = on ? '取消收藏' : '收藏';
    });
  }

  async function toggle(kind, target) {
    var s = await signedIn();
    if (!s) {
      var b = document.getElementById('auth-open');
      if (b) b.click(); else window.alert('请先登录');
      return false;
    }
    var c = client();
    if (!c) return false;
    await load();
    var rows = cache.filter(function (x) {
      return x.kind === kind && x.target === target;
    });
    var saved = false;
    if (rows.length) {
      var r = await c.database.from('favorites').delete().eq('id', rows[0].id).select();
      if (r && r.error) throw r.error;
      cache = cache.filter(function (x) { return x.id !== rows[0].id; });
    } else {
      var r2 = await c.database.from('favorites').insert({ kind: kind, target: target }).select();
      if (r2 && r2.error) throw r2.error;
      var row = r2.data && r2.data[0];
      if (row) {
        cache.unshift(row);
      } else {
        await load(true);
      }
      saved = true;
    }
    paint();
    changed();
    return saved;
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-fav-kind][data-fav-target]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(el.dataset.favKind, el.dataset.favTarget).catch(function () {});
  });

  function refresh() {
    cache = null;
    return load().then(function () {
      paint();
      changed();
    });
  }

  window.addEventListener('mbar-auth', function (e) {
    var nav = document.getElementById('fav-nav');
    if (nav) nav.hidden = !(e.detail && e.detail.user);
    refresh();
  });

  (async function () {
    var s = await signedIn();
    var nav = document.getElementById('fav-nav');
    if (nav) nav.hidden = !s;
    await load();
    paint();
    changed();
  })();

  window.MBarFav = { load: load, has: has, all: all, onChange: onChange, paint: paint, toggle: toggle };
})();
