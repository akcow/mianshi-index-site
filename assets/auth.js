/* 全站共用的云服务 client、中央登录弹窗（登录/注册分页），以及登录后的截图上传。 */
(function () {
  var d = document.body.dataset;
  var cloud = null;
  var modal = document.getElementById('auth-modal');
  var guest = document.getElementById('auth-guest');
  var userBox = document.getElementById('auth-user');
  var label = document.getElementById('auth-label');
  var msgBox = document.getElementById('auth-msg');
  var page = 'login';
  var mode = 'password';
  var pending = { login: null, register: null };
  var forgotCtl = null;

  function client() {
    if (cloud) return cloud;
    if (!window.WorkBuddyCloud || !d.cloudEndpoint || !d.cloudKey) return null;
    cloud = WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: d.cloudEndpoint,
      oauthRelayBaseUrl: d.cloudRelay,
      publishableKey: d.cloudKey
    });
    return cloud;
  }

  function open() { if (modal) modal.hidden = false; }
  function close() { if (modal) modal.hidden = true; }
  function say(text) {
    if (!msgBox) return;
    msgBox.textContent = text;
    msgBox.hidden = false;
  }
  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }
  function emailOk(v) { return /^\S+@\S+\.\S+$/.test(v); }
  function passOk(v) { return /^(?=.*[A-Za-z])(?=.*\d).{8,16}$/.test(v); }

  function setPage(next) {
    page = next;
    document.querySelectorAll('.auth-head [data-page]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.page === next);
    });
    document.querySelectorAll('[data-page-body]').forEach(function (p) {
      p.hidden = p.dataset.pageBody !== next;
    });
    if (msgBox) msgBox.hidden = true;
    // 切到「忘记密码」时，把登录/注册里已经填的邮箱带过去
    if (next === 'forgot' && forgotCtl) {
      forgotCtl.prefill(val('login-email') || val('reg-email'));
    }
  }

  function setMode(next) {
    mode = next;
    document.querySelectorAll('.auth-switch [data-mode]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.mode === next);
    });
    document.querySelectorAll('[data-mode-body]').forEach(function (p) {
      p.hidden = p.dataset.modeBody !== next;
    });
    if (msgBox) msgBox.hidden = true;
  }

  function render(user) {
    label.textContent = user ? (String(user.email || '已登录').split('@')[0]) : '登录';
    if (guest) guest.hidden = !!user;
    if (userBox) userBox.hidden = !user;
    var head = document.querySelector('.auth-head');
    if (head) head.hidden = !!user;
    var who = document.getElementById('auth-who');
    if (who) who.textContent = user ? ('已登录：' + (user.email || user.id)) : '';
    window.dispatchEvent(new CustomEvent('mbar-auth', { detail: { user: user || null } }));
  }

  function session() {
    var c = client();
    if (!c) return Promise.resolve(null);
    return c.auth.getSession().then(function (r) {
      return (!r.error && r.data) ? r.data : null;
    }).catch(function () { return null; });
  }

  async function sendCode(kind, email) {
    var c = client();
    if (!c) { say('登录组件没加载成功，刷新一下再试。'); return; }
    if (!emailOk(email)) { say('先填一个有效邮箱。'); return; }
    say('正在发送…');
    try {
      var sent = await c.auth.sendOtp({ email: email });
      if (sent.error) throw new Error(sent.error.message || '发送失败');
      pending[kind] = {
        email: email,
        verificationId: sent.data.verificationId,
        isExistingUser: sent.data.isExistingUser
      };
      say('验证码已发到邮箱，查收后填在下面。');
    } catch (e) {
      say('没发出去：' + ((e && e.message) || e));
    }
  }

  async function verify(kind, token, password) {
    var p = pending[kind];
    var c = client();
    if (!c || !p) { say('先点「发送验证码」。'); return; }
    say('正在验证…');
    try {
      var done = await c.auth.verifyOtp({
        email: p.email,
        verificationId: p.verificationId,
        isExistingUser: p.isExistingUser,
        token: token,
        password: password || undefined
      });
      if (done.error) throw new Error(done.error.message || '验证码不对');
      pending[kind] = null;
      render(done.data.user);
      close();
    } catch (e) {
      say('没成功：' + ((e && e.message) || e));
    }
  }

  async function uploadImages(files) {
    var c = client();
    if (!c) throw new Error('sdk-missing');
    var s = await session();
    if (!s) throw new Error('not-signed-in');
    var uid = s.user.id;
    var urls = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var safe = String(f.name || 'shot').replace(/[^\w.\-]/g, '_');
      var path = c.storage.userPath(uid, 'shots/' + Date.now() + '-' + i + '-' + safe);
      var up = await c.storage.upload(path, f, { contentType: f.type });
      if (up && up.error) throw up.error;
      // 平台签名链接最长 3600 秒，写 30 天会被服务端直接拒绝
      var signed = await c.storage.createSignedUrl(path, 3600);
      var url = null;
      if (signed && signed.data) {
        url = typeof signed.data === 'string'
          ? signed.data
          : (signed.data.url || signed.data.signedUrl || signed.data.signed_url || null);
      }
      // 同时留对象路径：签名链接 1 小时后失效，路径永久有效
      urls.push({ path: path, url: url });
    }
    return urls;
  }

  window.MBarAuth = { client: client, session: session, uploadImages: uploadImages };

  var openBtn = document.getElementById('auth-open');
  if (openBtn) openBtn.addEventListener('click', open);
  document.querySelectorAll('[data-auth-close]').forEach(function (el) {
    el.addEventListener('click', close);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && !modal.hidden) close();
  });

  document.querySelectorAll('.auth-head [data-page]').forEach(function (b) {
    b.addEventListener('click', function () { setPage(b.dataset.page); });
  });
  document.querySelectorAll('.auth-switch [data-mode]').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });
  document.querySelectorAll('[data-go]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); setPage(a.dataset.go); });
  });

  var loginSend = document.getElementById('login-send');
  if (loginSend) loginSend.addEventListener('click', function () {
    sendCode('login', val('login-email'));
  });
  var regSend = document.getElementById('reg-send');
  if (regSend) regSend.addEventListener('click', function () {
    sendCode('register', val('reg-email'));
  });

  var loginSubmit = document.getElementById('login-submit');
  if (loginSubmit) loginSubmit.addEventListener('click', async function () {
    var c = client();
    if (!c) { say('登录组件没加载成功，刷新一下再试。'); return; }
    var email = val('login-email');
    if (!emailOk(email)) { say('先填一个有效邮箱。'); return; }
    loginSubmit.disabled = true;
    try {
      if (mode === 'password') {
        var password = document.getElementById('login-password').value || '';
        if (!password) { say('请填密码。'); return; }
        var r = await c.auth.signInWithPassword({ email: email, password: password });
        if (r.error) throw new Error('邮箱或密码不对');
        render(r.data.user);
        close();
      } else {
        await verify('login', val('login-code'));
      }
    } catch (e) {
      say('没登录上：' + ((e && e.message) || e));
    } finally {
      loginSubmit.disabled = false;
    }
  });

  var regSubmit = document.getElementById('reg-submit');
  if (regSubmit) regSubmit.addEventListener('click', async function () {
    if (!pending.register) { say('先点「发送验证码」。'); return; }
    var password = document.getElementById('reg-password').value || '';
    if (!passOk(password)) { say('密码要 8~16 位，且包含数字和字母。'); return; }
    regSubmit.disabled = true;
    try {
      await verify('register', val('reg-code'), password);
    } finally {
      regSubmit.disabled = false;
    }
  });

  // 忘记密码：弹窗里的「忘记密码」页，逻辑和 /reset/ 共用 password-reset.js
  if (window.MBarReset) {
    forgotCtl = window.MBarReset.mount({
      form: 'fg-form', email: 'fg-email', code: 'fg-code', pass: 'fg-pass',
      send: 'fg-send', submit: 'fg-submit', msg: 'fg-msg', msgClass: 'auth-msg',
      // 改密成功后 SDK 会顺手登录，等提示看得见再收弹窗
      onDone: function () { setTimeout(close, 900); }
    });
  }

  var outBtn = document.getElementById('auth-out');
  if (outBtn) outBtn.addEventListener('click', async function () {
    var c = client();
    if (c && c.auth.signOut) await c.auth.signOut().catch(function () {});
    render(null);
    say('已退出。');
  });

  var c = client();
  if (c && c.auth.onAuthStateChange) {
    c.auth.onAuthStateChange(function (event, s) {
      if (event === 'SIGNED_OUT') render(null);
      else if (s && s.user) render(s.user);
    });
  }
  session().then(function (s) { render(s ? s.user : null); });
})();
