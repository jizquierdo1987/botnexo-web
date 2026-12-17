(function () {
  const $topbar = document.getElementById('topbar');
  const $app = document.getElementById('app');
  const $footer = document.getElementById('footer');
  const $toast = document.getElementById('toast');
  let toastTimer = null;
  let currentPathKey = '';

  function getTheme() {
    return localStorage.getItem('botnexo_theme') || 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('botnexo_theme', theme);
  }

  function toggleTheme() {
    applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
    renderTopbar();
  }

  function applyPlatformShell() {
    document.body.className = 'platform-shell';
  }

  function applyPublicBrandShell(primaryHex, bgHex) {
    document.body.className = 'public-brand-shell';
    const accent = window.BotI18n.resolveAccent(primaryHex, bgHex);
    const fg = window.BotI18n.contrastFor(bgHex || '#f8fafc');
    document.documentElement.style.setProperty('--brand-primary', primaryHex || '#10b981');
    document.documentElement.style.setProperty('--brand-bg', bgHex || '#f8fafc');
    document.documentElement.style.setProperty('--brand-fg', fg);
    document.documentElement.style.setProperty('--brand-accent-bg', accent.bg);
    document.documentElement.style.setProperty('--brand-accent-fg', accent.fg);
  }

  function toast(msg) {
    $toast.textContent = String(msg || '');
    $toast.classList.remove('d-none');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $toast.classList.add('d-none'); }, 4500);
  }

  function openModal(title, bodyHtml, footerHtml) {
    document.getElementById('liteModalTitle').textContent = title;
    document.getElementById('liteModalBody').innerHTML = bodyHtml;
    document.getElementById('liteModalFooter').innerHTML = footerHtml || '';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('liteModal')).show();
  }

  function closeModal() {
    const inst = bootstrap.Modal.getInstance(document.getElementById('liteModal'));
    if (inst) inst.hide();
  }

  function renderTopbar() {
    const cfg = window.BOTNEXO_CONFIG || {};
    const sess = window.BotApi.getSession();
    const isDark = getTheme() === 'dark';
    const isAuthed = Boolean(sess && sess.token && sess.mfa_state !== 'SETUP_REQUIRED' && sess.mfa_state !== 'VERIFY_REQUIRED');
    const isCreator = Boolean(isAuthed && sess.user && sess.user.role === 'platform_owner');

    $topbar.innerHTML =
      '<div class="container py-2 d-flex align-items-center justify-content-between gap-2">' +
        '<a href="/" data-link class="text-decoration-none d-flex align-items-center gap-2 text-reset">' +
          '<img src="/icon-192.png" alt="Logo" width="32" height="32" class="rounded-3" />' +
          '<div><div class="bn-logo-word">BOT<span class="bn-logo-accent">NEXO</span></div><div style="font-size:10px" class="text-secondary">' + (cfg.BRAND_SUBTITLE || 'Multi-SaaS · AppNexo') + '</div></div>' +
        '</a>' +
        '<div class="d-flex align-items-center gap-2">' +
          (!isAuthed
            ? '<a href="/#sectores" class="d-none d-md-inline small fw-semibold text-decoration-none text-secondary me-2">Sectores</a>' +
              '<a href="/#planes" class="d-none d-md-inline small fw-semibold text-decoration-none text-secondary me-2">Planes</a>' +
              '<a href="/#solicitar" class="d-none d-md-inline small fw-semibold text-decoration-none text-secondary me-2">Solicitar</a>' +
              '<a href="/login" data-link class="btn btn-outline-success btn-sm fw-semibold rounded-pill px-3">Ingresar</a>'
            : (isCreator ? '<a href="/platform" data-link class="btn btn-outline-primary btn-sm fw-semibold rounded-pill px-3">Plataforma</a>' : '') +
              '<a href="/admin" data-link class="btn btn-outline-success btn-sm fw-semibold rounded-pill px-3">Panel</a>' +
              '<a href="/seguridad" data-link class="btn btn-outline-secondary btn-sm rounded-pill px-2" title="Seguridad y MFA"><i class="bi bi-shield-lock"></i></a>' +
              '<button type="button" id="btnTopLogout" class="btn btn-outline-danger btn-sm rounded-pill px-3">Salir</button>') +
          '<button type="button" id="btnThemeToggle" class="btn btn-outline-secondary btn-sm rounded-circle" title="Cambiar tema"><i class="bi ' + (isDark ? 'bi-sun-fill' : 'bi-moon-stars') + '"></i></button>' +
        '</div>' +
      '</div>';

    document.getElementById('btnThemeToggle').onclick = toggleTheme;
    const lg = document.getElementById('btnTopLogout');
    if (lg) {
      lg.onclick = async function () {
        try { await window.BotApi.post('auth_logout', {}); } catch (e) {}
        window.BotApi.clearSession();
        navigate('/');
      };
    }
  }

  function renderFooter() {
    $footer.innerHTML =
      '<div class="container py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '<span>&copy; ' + new Date().getFullYear() + ' <strong>BotNexo</strong> · Suite de Automatización con IA</span>' +
        '<span>Desarrollado por <a href="https://appnexo.dev" target="_blank" rel="noopener" class="fw-semibold text-success text-decoration-none">AppNexo · appnexo.dev <i class="bi bi-box-arrow-up-right ms-1"></i></a></span>' +
      '</div>';
  }

  function scrollToHash(hash) {
    if (!hash || hash === '#') return;
    const el = document.querySelector(hash);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 76;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function navigate(targetUrl) {
    const u = new URL(targetUrl, window.location.origin);
    if (u.pathname === window.location.pathname && u.hash) {
      history.replaceState({}, '', u.pathname + u.search + u.hash);
      scrollToHash(u.hash);
      return;
    }
    history.pushState({}, '', u.pathname + u.search + u.hash);
    route(true);
  }

  function route(forceRender) {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const search = new URLSearchParams(window.location.search);
    const hash = window.location.hash;

    if (!forceRender && path === currentPathKey) {
      if (hash) scrollToHash(hash);
      return;
    }
    currentPathKey = path;

    applyPlatformShell();
    renderTopbar();
    renderFooter();

    const sess = window.BotApi.getSession();

    if (path === '/') {
      window.BotPublicViews.renderLanding($app).then(function () {
        if (hash) setTimeout(function () { scrollToHash(hash); }, 100);
      });
      return;
    }
    if (path === '/login') {
      window.BotPublicViews.renderLogin($app, search.get('org') || '');
      return;
    }
    if (path.indexOf('/o/') === 0) {
      const slug = decodeURIComponent(path.slice(3).split('/')[0] || '');
      window.BotPublicViews.renderPublicOrg($app, slug);
      return;
    }
    if (path === '/mfa/configurar') {
      if (!sess) { navigate('/login'); return; }
      window.BotMfa.renderMfaSetup($app);
      return;
    }
    if (path === '/mfa/verificar') {
      if (!sess) { navigate('/login'); return; }
      window.BotMfa.renderMfaVerify($app);
      return;
    }
    if (path === '/seguridad') {
      if (!sess) { navigate('/login'); return; }
      window.BotMfa.renderSecurityView($app);
      return;
    }
    if (path === '/platform') {
      if (!sess || !sess.user || sess.user.role !== 'platform_owner') { navigate('/login'); return; }
      if (sess.mfa_state === 'SETUP_REQUIRED') { navigate('/mfa/configurar'); return; }
      if (sess.mfa_state === 'VERIFY_REQUIRED') { navigate('/mfa/verificar'); return; }
      window.BotAdminViews.renderPlatformConsole($app);
      return;
    }
    if (path === '/admin') {
      if (!sess) { navigate('/login'); return; }
      if (sess.mfa_state === 'SETUP_REQUIRED') { navigate('/mfa/configurar'); return; }
      if (sess.mfa_state === 'VERIFY_REQUIRED') { navigate('/mfa/verificar'); return; }
      window.BotAdminViews.renderOrgAdmin($app);
      return;
    }

    window.BotPublicViews.renderLanding($app);
  }

  // Interceptar clics SPA y anclas # sin disparar re-render innecesario
  document.addEventListener('click', function (ev) {
    const a = ev.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (a.hasAttribute('data-link')) {
      ev.preventDefault();
      navigate(href);
      return;
    }
    if (href.indexOf('#') === 0 || (href.indexOf('/#') === 0 && (window.location.pathname === '/' || window.location.pathname === ''))) {
      ev.preventDefault();
      const targetHash = href.indexOf('/#') === 0 ? href.slice(1) : href;
      history.replaceState({}, '', '/' + targetHash);
      scrollToHash(targetHash);
    }
  });

  window.addEventListener('popstate', function () {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (path === currentPathKey && window.location.hash) {
      scrollToHash(window.location.hash);
      return;
    }
    route(true);
  });

  window.BotApp = {
    navigate: navigate,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    applyPlatformShell: applyPlatformShell,
    applyPublicBrandShell: applyPublicBrandShell
  };

  applyTheme(getTheme());
  route(true);
})();
