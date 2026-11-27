(function () {
  const SESSION_KEY = 'botnexo_session_v4';
  let inactivityTimer = null;

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(obj) {
    try {
      if (obj) sessionStorage.setItem(SESSION_KEY, JSON.stringify(obj));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    resetInactivityWatch();
  }

  function clearSession() {
    setSession(null);
  }

  function resetInactivityWatch() {
    clearTimeout(inactivityTimer);
    const sess = getSession();
    if (!sess || !sess.token) return;
    const ms = (window.BOTNEXO_CONFIG && window.BOTNEXO_CONFIG.INACTIVITY_LOGOUT_MS) || (15 * 60 * 1000);
    inactivityTimer = setTimeout(function () {
      const active = getSession();
      if (active && active.token) {
        clearSession();
        if (window.BotApp && window.BotApp.toast) {
          window.BotApp.toast('Sesión cerrada por 15 min de inactividad.');
        }
        if (window.BotApp && window.BotApp.navigate) {
          window.BotApp.navigate('/login');
        }
      }
    }, ms);
  }

  ['click', 'keydown', 'mousemove', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, resetInactivityWatch, { passive: true });
  });

  function resolveEndpoint(opts) {
    const base = (window.BOTNEXO_CONFIG && window.BOTNEXO_CONFIG.API_BASE_URL) || '';
    if (opts && opts.shardUrl) return opts.shardUrl;
    const sess = getSession();
    if (opts && opts.useTenantShard && sess && sess.organization && sess.organization.api_shard_url) {
      return sess.organization.api_shard_url;
    }
    return base;
  }

  async function post(action, payload, opts) {
    const options = opts || {};
    const endpoint = resolveEndpoint(options);
    if (!endpoint || endpoint.indexOf('REEMPLAZA_CON_TU_URL_EXEC') !== -1) {
      throw new Error('Configura API_BASE_URL en config.js con tu URL /exec de Google Apps Script.');
    }

    const sess = getSession();
    const token = options.anonymous ? '' : ((sess && sess.token) || '');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: action,
        token: token,
        payload: payload || {}
      })
    });

    const data = await res.json();

    // Intercepción automática de Step-Up MFA (HTTP 428) -> abre modal y reintenta sin perder formulario
    if (!data.ok && Number(data.code) === 428 && data.error === 'STEP_UP_REQUIRED' && !options._retriedStepUp) {
      if (window.BotMfa && typeof window.BotMfa.promptStepUp === 'function') {
        const verified = await window.BotMfa.promptStepUp();
        if (verified) {
          return post(action, payload, Object.assign({}, options, { _retriedStepUp: true }));
        }
        throw new Error('Verificación MFA cancelada.');
      }
    }

    if (!data.ok && Number(data.code) === 401 && !options.anonymous) {
      clearSession();
      if (window.BotApp && window.BotApp.navigate) window.BotApp.navigate('/login');
    }

    if (!data.ok) {
      const err = new Error(data.message || data.error || 'Error en la API');
      err.code = data.code || 400;
      err.errorCode = data.error || 'API_ERROR';
      throw err;
    }

    return data;
  }

  // Compresión de imágenes en <canvas> antes de subir a /public_media/ (fondo sólido para logos PWA)
  function compressImageFile(file, maxDim, solidBgHex) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('No se pudo leer la imagen.')); };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('Formato de imagen inválido.')); };
        img.onload = function () {
          const limit = maxDim || 512;
          let w = img.width;
          let h = img.height;
          if (w > limit || h > limit) {
            if (w >= h) { h = Math.round(h * (limit / w)); w = limit; }
            else { w = Math.round(w * (limit / h)); h = limit; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (solidBgHex) {
            ctx.fillStyle = solidBgHex;
            ctx.fillRect(0, 0, w, h);
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png', 0.9);
          resolve({ base64: dataUrl, mime: 'image/png', width: w, height: h });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  window.BotApi = {
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    post: post,
    compressImageFile: compressImageFile
  };
})();
