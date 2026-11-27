(function () {
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  async function renderMfaSetup($app) {
    $app.innerHTML = '<div class="container py-5 text-center"><div class="spinner-border text-success"></div><p class="mt-2 small text-muted">Generando clave TOTP segura...</p></div>';
    try {
      const res = await window.BotApi.post('mfa_start_setup', {});
      const codesHtml = (res.recovery_codes || []).map(function (c) {
        return '<div class="col-6"><code class="d-block p-2 rounded bg-body-secondary text-center fw-bold">' + esc(c) + '</code></div>';
      }).join('');

      $app.innerHTML =
        '<div class="container py-5" style="max-width:680px">' +
          '<div class="bn-card p-4 p-md-5">' +
            '<span class="bn-eyebrow"><i class="bi bi-shield-check me-1"></i>Seguridad obligatoria</span>' +
            '<h3 class="fw-bold mb-2">Configura tu Autenticador (MFA TOTP)</h3>' +
            '<p class="small text-secondary mb-4">Escanea el código QR con Google Authenticator, Authy o Microsoft Authenticator. El código QR se genera localmente en tu navegador.</p>' +
            '<div class="row g-4 align-items-center mb-4">' +
              '<div class="col-md-5 text-center">' +
                '<div class="p-3 bg-white rounded-3 border d-inline-block"><canvas id="mfaQrCanvas"></canvas></div>' +
              '</div>' +
              '<div class="col-md-7">' +
                '<label class="form-label small fw-bold">Clave manual (Base32)</label>' +
                '<div class="input-group input-group-sm mb-3">' +
                  '<input type="text" class="form-control font-monospace fw-bold" readonly value="' + esc(res.secret) + '" id="mfaManualKey" />' +
                  '<button class="btn btn-outline-secondary" type="button" id="btnCopyMfaKey"><i class="bi bi-clipboard"></i></button>' +
                '</div>' +
                '<label class="form-label small fw-bold">Código de 6 dígitos para confirmar</label>' +
                '<div class="d-flex gap-2">' +
                  '<input type="text" id="mfaConfirmInput" class="form-control fw-bold text-center tracking-wide" maxlength="6" inputmode="numeric" placeholder="000000" />' +
                  '<button class="btn bn-btn-primary px-4" id="btnConfirmMfa">Activar</button>' +
                '</div>' +
                '<div id="mfaSetupErr" class="alert alert-danger py-2 px-3 small mt-2 d-none"></div>' +
              '</div>' +
            '</div>' +
            '<div class="border-top pt-3">' +
              '<h6 class="fw-bold small mb-1"><i class="bi bi-key-fill text-warning me-1"></i>10 códigos de recuperación (guárdalos en un lugar seguro)</h6>' +
              '<p class="small text-secondary mb-2">Cada código funciona una sola vez si pierdes tu teléfono.</p>' +
              '<div class="row g-2 mb-2">' + codesHtml + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      if (window.QRious) {
        new window.QRious({ element: document.getElementById('mfaQrCanvas'), value: res.otpauth_url, size: 190, level: 'M' });
      }
      document.getElementById('btnCopyMfaKey').onclick = function () {
        navigator.clipboard.writeText(res.secret).then(function () { window.BotApp.toast('Clave copiada'); });
      };
      document.getElementById('btnConfirmMfa').onclick = async function () {
        const code = document.getElementById('mfaConfirmInput').value.trim();
        const err = document.getElementById('mfaSetupErr');
        err.classList.add('d-none');
        try {
          await window.BotApi.post('mfa_confirm_setup', { code: code });
          const sess = window.BotApi.getSession();
          if (sess) {
            sess.mfa_state = 'VERIFIED';
            if (sess.user) sess.user.mfa_enabled = true;
            window.BotApi.setSession(sess);
          }
          window.BotApp.toast('MFA activado correctamente.');
          window.BotApp.navigate(sess && sess.user && sess.user.role === 'platform_owner' ? '/platform' : '/admin');
        } catch (e) {
          err.textContent = e.message;
          err.classList.remove('d-none');
        }
      };
    } catch (e) {
      $app.innerHTML = '<div class="container py-5"><div class="alert alert-danger">' + esc(e.message) + '</div></div>';
    }
  }

  function renderMfaVerify($app) {
    $app.innerHTML =
      '<div class="container py-5" style="max-width:420px">' +
        '<div class="bn-card p-4 p-md-5">' +
          '<div class="text-center mb-3"><i class="bi bi-shield-lock-fill text-success fs-1"></i></div>' +
          '<h4 class="fw-bold text-center mb-1">Verificación en 2 pasos</h4>' +
          '<p class="small text-secondary text-center mb-4">Ingresa el código de 6 dígitos de tu app autenticadora o uno de tus códigos de recuperación.</p>' +
          '<input type="text" id="mfaVerifyCode" class="form-control form-control-lg text-center fw-bold tracking-wide mb-3" placeholder="000000" autocomplete="one-time-code" maxlength="12" />' +
          '<div id="mfaVerifyErr" class="alert alert-danger py-2 px-3 small d-none"></div>' +
          '<button class="btn bn-btn-primary w-100 py-2" id="btnVerifyMfa">Verificar e ingresar</button>' +
          '<button class="btn btn-link btn-sm w-100 mt-2 text-secondary" id="btnMfaBackLogin">Volver al inicio de sesión</button>' +
        '</div>' +
      '</div>';

    const input = document.getElementById('mfaVerifyCode');
    const doVerify = async function () {
      const err = document.getElementById('mfaVerifyErr');
      err.classList.add('d-none');
      try {
        await window.BotApi.post('mfa_verify_login', { code: input.value.trim() });
        const sess = window.BotApi.getSession();
        if (sess) { sess.mfa_state = 'VERIFIED'; window.BotApi.setSession(sess); }
        window.BotApp.toast('Acceso verificado.');
        window.BotApp.navigate(sess && sess.user && sess.user.role === 'platform_owner' ? '/platform' : '/admin');
      } catch (e) {
        err.textContent = e.message;
        err.classList.remove('d-none');
      }
    };
    document.getElementById('btnVerifyMfa').onclick = doVerify;
    input.onkeydown = function (ev) { if (ev.key === 'Enter') doVerify(); };
    document.getElementById('btnMfaBackLogin').onclick = function () {
      window.BotApi.clearSession();
      window.BotApp.navigate('/login');
    };
  }

  function renderSecurityView($app) {
    const sess = window.BotApi.getSession();
    if (!sess) { window.BotApp.navigate('/login'); return; }
    const backRoute = sess.user && sess.user.role === 'platform_owner' ? '/platform' : '/admin';

    $app.innerHTML =
      '<div class="container py-4" style="max-width:780px">' +
        '<div class="d-flex justify-content-between align-items-center mb-4">' +
          '<div><span class="bn-eyebrow mb-0">Seguridad de Cuenta</span><h3 class="fw-bold mb-0">Contraseña, MFA y Sesiones</h3></div>' +
          '<button class="btn btn-outline-secondary btn-sm" id="btnSecBack"><i class="bi bi-arrow-left me-1"></i>Volver al panel</button>' +
        '</div>' +
        '<div class="row g-4">' +
          '<div class="col-md-6">' +
            '<div class="bn-card p-4 h-100">' +
              '<h6 class="fw-bold mb-3"><i class="bi bi-key me-1 text-success"></i>Cambiar contraseña</h6>' +
              '<div class="mb-2"><label class="form-label small">Contraseña actual</label><input type="password" id="secCurPwd" class="form-control form-control-sm" /></div>' +
              '<div class="mb-3"><label class="form-label small">Nueva contraseña (mín. 8 caracteres)</label><input type="password" id="secNewPwd" class="form-control form-control-sm" /></div>' +
              '<button class="btn bn-btn-primary btn-sm w-100" id="btnChangePwd">Actualizar contraseña</button>' +
            '</div>' +
          '</div>' +
          '<div class="col-md-6">' +
            '<div class="bn-card p-4 h-100 d-flex flex-column justify-content-between">' +
              '<div>' +
                '<h6 class="fw-bold mb-2"><i class="bi bi-shield-lock me-1 text-success"></i>MFA y Sesiones activas</h6>' +
                '<p class="small text-secondary mb-3">Estado MFA: <strong>' + (sess.user && sess.user.mfa_enabled ? 'Activado (TOTP)' : 'No activado') + '</strong></p>' +
              '</div>' +
              '<div class="d-grid gap-2">' +
                '<button class="btn btn-outline-success btn-sm fw-semibold" id="btnReconfigMfa">Configurar / Rotar MFA</button>' +
                '<button class="btn btn-outline-secondary btn-sm fw-semibold" id="btnRegenCodes">Regenerar 10 códigos de recuperación</button>' +
                '<button class="btn btn-outline-danger btn-sm fw-semibold" id="btnRevokeAll">Cerrar todas mis sesiones</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="secRecoveryBox" class="bn-card p-4 mt-4 d-none"></div>' +
      '</div>';

    document.getElementById('btnSecBack').onclick = function () { window.BotApp.navigate(backRoute); };
    document.getElementById('btnReconfigMfa').onclick = function () { window.BotApp.navigate('/mfa/configurar'); };

    document.getElementById('btnChangePwd').onclick = async function () {
      try {
        const res = await window.BotApi.post('auth_change_password', {
          current_password: document.getElementById('secCurPwd').value,
          new_password: document.getElementById('secNewPwd').value
        });
        window.BotApp.toast(res.message);
        window.BotApi.clearSession();
        window.BotApp.navigate('/login');
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };

    document.getElementById('btnRegenCodes').onclick = async function () {
      try {
        const res = await window.BotApi.post('mfa_regen_recovery', {});
        const box = document.getElementById('secRecoveryBox');
        box.classList.remove('d-none');
        box.innerHTML = '<h6 class="fw-bold mb-2">Nuevos códigos de recuperación (guárdalos ahora)</h6><div class="row g-2">' +
          (res.recovery_codes || []).map(function (c) { return '<div class="col-6 col-md-3"><code class="d-block p-2 rounded bg-body-secondary text-center fw-bold">' + esc(c) + '</code></div>'; }).join('') +
          '</div>';
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };

    document.getElementById('btnRevokeAll').onclick = async function () {
      if (!confirm('¿Cerrar todas tus sesiones abiertas en todos los dispositivos?')) return;
      try {
        const res = await window.BotApi.post('auth_revoke_sessions', {});
        window.BotApp.toast(res.message);
        window.BotApi.clearSession();
        window.BotApp.navigate('/login');
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };
  }

  function promptStepUp() {
    return new Promise(function (resolve) {
      const modalEl = document.getElementById('stepUpModal');
      const input = document.getElementById('stepUpCodeInput');
      const err = document.getElementById('stepUpErr');
      const btn = document.getElementById('stepUpConfirmBtn');
      input.value = '';
      err.classList.add('d-none');

      const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
      let settled = false;

      const onHidden = function () {
        modalEl.removeEventListener('hidden.bs.modal', onHidden);
        if (!settled) { settled = true; resolve(false); }
      };
      modalEl.addEventListener('hidden.bs.modal', onHidden);

      btn.onclick = async function () {
        err.classList.add('d-none');
        btn.disabled = true;
        try {
          await window.BotApi.post('mfa_step_up', { code: input.value.trim() }, { _retriedStepUp: true });
          settled = true;
          btn.disabled = false;
          bsModal.hide();
          resolve(true);
        } catch (e) {
          btn.disabled = false;
          err.textContent = e.message;
          err.classList.remove('d-none');
        }
      };
      input.onkeydown = function (ev) { if (ev.key === 'Enter') btn.click(); };
      bsModal.show();
      setTimeout(function () { input.focus(); }, 250);
    });
  }

  window.BotMfa = {
    renderMfaSetup: renderMfaSetup,
    renderMfaVerify: renderMfaVerify,
    renderSecurityView: renderSecurityView,
    promptStepUp: promptStepUp
  };
})();
