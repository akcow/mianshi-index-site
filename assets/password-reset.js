/* 重置密码：登录弹窗里的「忘记密码」页和 /reset/ 独立页共用这一份逻辑。
   流程：resetPasswordForEmail 拿重置句柄 → updateUser({nonce, password}) 校验码并改密（SDK 内部会顺手登录）。 */
(function () {
  function emailOk(v) { return /^\S+@\S+\.\S+$/.test(v); }
  function passOk(v) { return /^(?=.*[A-Za-z])(?=.*\d).{8,16}$/.test(v); }
  function why(e) { return (e && e.message) || String(e); }

  function mount(cfg) {
    var emailEl = document.getElementById(cfg.email);
    var codeEl = document.getElementById(cfg.code);
    var passEl = document.getElementById(cfg.pass);
    var sendBtn = document.getElementById(cfg.send);
    var submitBtn = document.getElementById(cfg.submit);
    var msgEl = document.getElementById(cfg.msg);
    var formEl = document.getElementById(cfg.form);
    var msgClass = cfg.msgClass || 'fp-msg';
    var pending = null;
    if (!emailEl || !formEl) return null;

    function say(text, kind) {
      msgEl.textContent = text;
      msgEl.className = msgClass + (kind ? ' ' + kind : '');
      msgEl.hidden = false;
    }
    function client() { return window.MBarAuth && window.MBarAuth.client(); }

    sendBtn.addEventListener('click', async function () {
      var c = client();
      if (!c) { say('登录组件没加载成功，刷新一下再试。', 'err'); return; }
      var email = emailEl.value.trim();
      if (!emailOk(email)) { say('先填一个有效邮箱。', 'err'); return; }
      sendBtn.disabled = true;
      say('正在发送…');
      try {
        var r = await c.auth.resetPasswordForEmail(email);
        if (r.error) throw new Error(r.error.message || '发送失败');
        pending = r.data;
        codeEl.focus();
        say('验证码已发到 ' + email + '，收不到就看下垃圾邮件。', 'ok');
      } catch (e) {
        pending = null;
        say('没发出去：' + why(e), 'err');
      } finally {
        sendBtn.disabled = false;
      }
    });

    formEl.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!pending) { say('先点「发送验证码」。', 'err'); return; }
      var code = codeEl.value.trim();
      if (!code) { say('填一下邮箱里收到的验证码。', 'err'); return; }
      var pass = passEl.value;
      if (!passOk(pass)) { say('密码要 8~16 位，且包含数字和字母。', 'err'); return; }
      submitBtn.disabled = true;
      say('正在校验验证码…');
      try {
        var done = await pending.updateUser({ nonce: code, password: pass });
        if (done.error) throw new Error(done.error.message || '验证码不对或已过期');
        pending = null;
        say('密码已更新。', 'ok');
        if (cfg.onDone) cfg.onDone();
      } catch (err) {
        say('没成功：' + why(err), 'err');
      } finally {
        submitBtn.disabled = false;
      }
    });

    return {
      // 从登录/注册那边带过来的邮箱，填进空着的输入框
      prefill: function (v) { if (v && !emailEl.value.trim()) emailEl.value = v; },
      reset: function () { pending = null; msgEl.hidden = true; }
    };
  }

  window.MBarReset = { mount: mount };
})();
