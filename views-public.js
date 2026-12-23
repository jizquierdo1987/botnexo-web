(function () {
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getPlanExtras(planId) {
    const id = String(planId || '').toLowerCase();
    if (id === 'starter' || id === 'comercial') {
      return [
        { icon: 'bi-geo-alt', text: 'Mapa GPS satelital y Portal White-Label (/o/tu-empresa)' },
        { icon: 'bi-lightning-charge', text: 'Implementación única (Setup): $99 · Pago anual: 2 meses gratis' }
      ];
    }
    if (id === 'pro_byok' || id === 'pro') {
      return [
        { icon: 'bi-diagram-3', text: 'GIS de Cajas NAP (QGIS CSV/KML/GeoJSON), /cobertura y Radar de Demanda' },
        { icon: 'bi-router', text: 'Suite ISP (Bodega FTTH, Escáner ONT, Cobranza /pagar y Avisos NAP)' },
        { icon: 'bi-bell', text: 'Continuidad 24/7: Watchdog + Alertas Correo/Telegram y Suite Salud' },
        { icon: 'bi-file-earmark-spreadsheet', text: 'Importador CSV masivo + Pago anual con 2 meses gratis' }
      ];
    }
    if (id === 'enterprise' || id === 'vip') {
      return [
        { icon: 'bi-hdd-network', text: 'API Shard dedicado (alta concurrencia) + Dominio propio' },
        { icon: 'bi-headset', text: 'Migración asistida, soporte prioritario y modalidad Piloto' }
      ];
    }
    return [];
  }

  async function renderLanding($app) {
    const I18n = window.BotI18n;
    const cfg = window.BOTNEXO_CONFIG || {};
    const waSupport = cfg.SUPPORT_WHATSAPP ? ('https://wa.me/' + cfg.SUPPORT_WHATSAPP + '?text=' + encodeURIComponent('Hola, deseo información y una demostración de BotNexo para mi empresa.')) : '#solicitar';

    const fallbackPlans = [
      {
        plan_id: 'starter',
        nombre: 'Plan Comercial',
        precio_usd: 49,
        max_usuarios: 3,
        max_tokens_mes: 1000000,
        notas_voz: true,
        permitir_byok_ia: true,
        permitir_byok_mail: false,
        descripcion: 'Ideal para oficinas, comercios e ISPs iniciales (hasta 400 abonados).'
      },
      {
        plan_id: 'pro_byok',
        nombre: 'Plan Operaciones Pro (BYOK)',
        precio_usd: 89,
        max_usuarios: 8,
        max_tokens_mes: 3000000,
        notas_voz: true,
        permitir_byok_ia: true,
        permitir_byok_mail: true,
        descripcion: 'Suite completa para ISPs (GIS NAPs, /cobertura, Bodega, ONTs y Cobranza) y Clínicas.'
      },
      {
        plan_id: 'enterprise',
        nombre: 'Plan Enterprise VIP',
        precio_usd: 169,
        max_usuarios: 20,
        max_tokens_mes: 10000000,
        notas_voz: true,
        permitir_byok_ia: true,
        permitir_byok_mail: true,
        descripcion: 'Alta concurrencia con API Shard dedicado, dominio propio y soporte prioritario.'
      }
    ];

    let meta = { active_orgs_count: 3, plans: [] };
    try {
      meta = await window.BotApi.post('public_landing', {}, { anonymous: true });
      if (!meta || !Array.isArray(meta.plans) || !meta.plans.length) {
        meta = Object.assign({}, meta || {}, { plans: fallbackPlans });
      }
    } catch (e) {
      meta.plans = fallbackPlans;
    }

    const sectorCards = Object.keys(I18n.INDUSTRIES).map(function (key) {
      const ind = I18n.INDUSTRIES[key];
      const items = (Array.isArray(ind.highlights) && ind.highlights.length)
        ? ind.highlights
        : [ind.queues.Ventas, ind.queues.Reparaciones, ind.queues.Agente];
      return '<div class="col-md-6 col-lg-3">' +
        '<div class="bn-card p-4 h-100">' +
          '<div class="d-flex justify-content-between align-items-start mb-3">' +
            '<div class="d-inline-flex align-items-center justify-content-center rounded-3 bg-success-subtle text-success" style="width:44px;height:44px"><i class="bi ' + esc(ind.icon) + ' fs-5"></i></div>' +
            (ind.badge ? '<span class="badge text-bg-light border text-success fw-semibold">' + esc(ind.badge) + '</span>' : '') +
          '</div>' +
          '<h6 class="fw-bold mb-2">' + esc(ind.label) + '</h6>' +
          '<ul class="list-unstyled small text-secondary mb-0">' +
            items.map(function (item) {
              return '<li class="mb-1"><i class="bi bi-check2 text-success me-1"></i>' + esc(item) + '</li>';
            }).join('') +
          '</ul>' +
        '</div>' +
      '</div>';
    }).join('');

    const planCards = (meta.plans || []).map(function (p) {
      const isPro = p.plan_id === 'pro_byok' || p.plan_id === 'pro';
      const extras = getPlanExtras(p.plan_id);
      const anualPrice = Number(p.precio_usd || 0) * 10;
      return '<div class="col-md-4">' +
        '<div class="bn-card p-4 h-100 d-flex flex-column justify-content-between ' + (isPro ? 'border-success border-2 shadow-sm' : '') + '">' +
          '<div>' +
            (isPro ? '<span class="badge text-bg-success mb-2">Recomendado · Más solicitado</span>' : '') +
            '<h5 class="fw-bold mb-1">' + esc(p.nombre) + '</h5>' +
            '<p class="small text-secondary mb-3">' + esc(p.descripcion) + '</p>' +
            '<div class="mb-3">' +
              '<div class="fs-2 fw-black lh-1">$' + esc(p.precio_usd) + '<span class="fs-6 fw-normal text-secondary"> USD / mes</span></div>' +
              (anualPrice > 0 ? '<div class="small text-success fw-semibold mt-1">Plan anual: $' + anualPrice.toLocaleString() + ' USD/año (2 meses gratis)</div>' : '') +
            '</div>' +
            '<ul class="list-unstyled small text-secondary mb-4">' +
              '<li class="mb-1"><i class="bi bi-people text-success me-2"></i>Hasta ' + esc(p.max_usuarios) + ' usuarios en panel (RBAC + MFA)</li>' +
              '<li class="mb-1"><i class="bi bi-mic text-success me-2"></i>Notas de voz IA: ' + (p.notas_voz ? 'Sí' : 'No') + '</li>' +
              '<li class="mb-1"><i class="bi bi-cpu text-success me-2"></i>Motor IA BYOK (OpenAI/Gemini/Claude): ' + (p.permitir_byok_ia ? 'Sí (costo real proveedor)' : 'Plan servidor') + '</li>' +
              '<li class="mb-1"><i class="bi bi-envelope text-success me-2"></i>Correo BYOK (Brevo/Resend): ' + (p.permitir_byok_mail ? 'Sí' : 'Opcional') + '</li>' +
              extras.map(function (ex) {
                return '<li class="mb-1"><i class="bi ' + esc(ex.icon) + ' text-success me-2"></i>' + esc(ex.text) + '</li>';
              }).join('') +
            '</ul>' +
          '</div>' +
          '<a href="#solicitar" data-plan-pick="' + esc(p.plan_id) + '" class="btn ' + (isPro ? 'bn-btn-primary' : 'btn-outline-success fw-semibold') + ' w-100">Solicitar este plan</a>' +
        '</div>' +
      '</div>';
    }).join('');

    const planSelectOpts = (meta.plans || []).map(function (p) {
      const isPro = p.plan_id === 'pro_byok' || p.plan_id === 'pro';
      return '<option value="' + esc(p.plan_id) + '"' + (isPro ? ' selected' : '') + '>' + esc(p.nombre) + ' ($' + esc(p.precio_usd) + '/mes)</option>';
    }).join('');

    const countryOpts = Object.keys(I18n.COUNTRIES).map(function (code) {
      return '<option value="' + code + '">' + esc(I18n.COUNTRIES[code].name) + ' (' + I18n.COUNTRIES[code].currency + ')</option>';
    }).join('');

    $app.innerHTML =
      '<section id="inicio" class="bn-hero">' +
        '<div class="container">' +
          '<div class="row g-5 align-items-center">' +
            '<div class="col-lg-7">' +
              '<span class="bn-eyebrow">' + esc(I18n.t('hero_eyebrow')) + '</span>' +
              '<h1 class="bn-hero-title mb-3">' + esc(I18n.t('hero_title')) + '</h1>' +
              '<p class="lead fs-6 text-secondary mb-4">' + esc(I18n.t('hero_sub')) + '</p>' +
              '<div class="d-flex flex-wrap gap-2 mb-4">' +
                '<a href="/login" data-link class="btn bn-btn-primary px-4 py-2"><i class="bi bi-box-arrow-in-right me-2"></i>' + esc(I18n.t('btn_enter_panel')) + '</a>' +
                '<a href="#solicitar" class="btn btn-outline-secondary fw-semibold px-4 py-2 rounded-3"><i class="bi bi-send me-2"></i>' + esc(I18n.t('btn_request_demo')) + '</a>' +
                '<a href="' + waSupport + '" target="_blank" class="btn btn-outline-success fw-semibold px-4 py-2 rounded-3"><i class="bi bi-whatsapp me-2"></i>WhatsApp</a>' +
              '</div>' +
              '<div class="d-flex flex-wrap gap-3 small text-secondary">' +
                '<span><i class="bi bi-building text-success me-1"></i>Entornos 100% aislados</span>' +
                '<span><i class="bi bi-diagram-3 text-success me-1"></i>Mapa NAPs QGIS + Escáner ONT</span>' +
                '<span><i class="bi bi-shield-lock text-success me-1"></i>Watchdog 24/7 + MFA TOTP</span>' +
              '</div>' +
            '</div>' +
            '<div class="col-lg-5">' +
              '<div class="bn-card p-4">' +
                '<div class="d-flex justify-content-between align-items-center mb-3">' +
                  '<div class="d-flex gap-1"><span class="rounded-circle bg-success" style="width:9px;height:9px"></span><span class="rounded-circle bg-warning" style="width:9px;height:9px"></span><span class="rounded-circle bg-secondary-subtle" style="width:9px;height:9px"></span></div>' +
                  '<span class="badge text-bg-light border text-success fw-semibold">Arquitectura White-Label</span>' +
                '</div>' +
                '<div class="row g-3 mb-3">' +
                  '<div class="col-6"><div class="bn-stat-box"><div class="small text-secondary">Disponibilidad</div><div class="fs-3 fw-black text-success">24/7</div></div></div>' +
                  '<div class="col-6"><div class="bn-stat-box"><div class="small text-secondary">Aislamiento</div><div class="fs-3 fw-black">100%</div></div></div>' +
                '</div>' +
                '<ul class="list-unstyled small text-secondary mb-3">' +
                  '<li class="mb-2 d-flex align-items-start gap-2"><i class="bi bi-geo-alt-fill text-success mt-1"></i><span><strong>Cobertura GPS (/cobertura)</strong> y Mapa Semáforo de Cajas NAP compatible con QGIS.</span></li>' +
                  '<li class="mb-2 d-flex align-items-start gap-2"><i class="bi bi-lightning-charge-fill text-success mt-1"></i><span><strong>0 tokens IA</strong> en saldo (/cuenta), cobranza (/pagar), soporte y avisos masivos.</span></li>' +
                  '<li class="mb-0 d-flex align-items-start gap-2"><i class="bi bi-bell-fill text-success mt-1"></i><span><strong>Monitoreo proactivo</strong> con alertas por Correo y Telegram ante cualquier desconexión.</span></li>' +
                '</ul>' +
                '<div class="d-grid">' +
                  '<a href="#solicitar" class="btn bn-btn-primary btn-sm fw-semibold py-2"><i class="bi bi-rocket-takeoff me-1"></i>Activar entorno de prueba privado</a>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section id="sectores" class="py-5">' +
        '<div class="container">' +
          '<div class="text-center mb-4">' +
            '<span class="bn-eyebrow">Multi-Rubro</span>' +
            '<h2 class="fw-bold">' + esc(I18n.t('sec_sectors')) + '</h2>' +
            '<p class="small text-secondary">El mismo motor de IA se adapta a los flujos operativos, colas y base de conocimiento de cada negocio.</p>' +
          '</div>' +
          '<div class="row g-4">' + sectorCards + '</div>' +
        '</div>' +
      '</section>' +

      '<section id="planes" class="py-5">' +
        '<div class="container">' +
          '<div class="text-center mb-4">' +
            '<span class="bn-eyebrow">Suscripciones</span>' +
            '<h2 class="fw-bold mb-2">' + esc(I18n.t('sec_plans')) + '</h2>' +
            '<p class="small text-secondary mb-0">Sin costos ocultos por conversación. Los flujos de cobertura GPS, saldo, cobranza, escáner ONT y avisos NAP consumen <strong>0 tokens IA</strong>.</p>' +
          '</div>' +
          '<div class="row g-4">' + planCards + '</div>' +
          '<div class="text-center mt-4 small text-secondary">' +
            '<i class="bi bi-stars text-success me-1"></i>Implementación inicial (Setup) con <strong>$0 de costo</strong> al contratar plan anual · Disponible modalidad <strong>Piloto Operativo</strong> para contratistas y distribuidores regionales.' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section id="solicitar" class="py-5">' +
        '<div class="container" style="max-width:780px">' +
          '<div class="bn-card p-4 p-md-5">' +
            '<div class="text-center mb-4">' +
              '<span class="bn-eyebrow">Activación Comercial</span>' +
              '<h2 class="fw-bold mb-1">' + esc(I18n.t('sec_request')) + '</h2>' +
              '<p class="small text-secondary mb-0">Déjanos los datos de tu organización y activaremos tu entorno aislado en minutos.</p>' +
            '</div>' +
            '<form id="leadForm" class="row g-3">' +
              '<div class="col-md-6"><label class="form-label small fw-semibold">Tu nombre *</label><input type="text" id="ldNombre" class="form-control" required /></div>' +
              '<div class="col-md-6"><label class="form-label small fw-semibold">Empresa / Organización *</label><input type="text" id="ldEmpresa" class="form-control" placeholder="Ej: Fibra Norte / Clínica Central / Mi Empresa" required /></div>' +
              '<div class="col-md-4"><label class="form-label small fw-semibold">Sector / Rubro</label>' +
                '<select id="ldRubro" class="form-select">' +
                  '<option value="telecom">Telecomunicaciones / ISP</option>' +
                  '<option value="salud">Hospital / Clínica / Consultorio</option>' +
                  '<option value="oficina">Oficina / Servicios Profesionales</option>' +
                  '<option value="comercio">Comercio / Tienda / Delivery</option>' +
                  '<option value="bingos">Bingos y Eventos</option>' +
                '</select></div>' +
              '<div class="col-md-4"><label class="form-label small fw-semibold">País</label><select id="ldPais" class="form-select">' + countryOpts + '</select></div>' +
              '<div class="col-md-4"><label class="form-label small fw-semibold">Plan de interés</label>' +
                '<select id="ldPlan" class="form-select">' + planSelectOpts + '</select></div>' +
              '<div class="col-md-6"><label class="form-label small fw-semibold">Correo electrónico *</label><input type="email" id="ldEmail" class="form-control" required /></div>' +
              '<div class="col-md-6"><label class="form-label small fw-semibold">WhatsApp (con código de país) *</label><input type="tel" id="ldWhatsapp" class="form-control" placeholder="+593 99..." required /></div>' +
              '<div class="col-12"><label class="form-label small fw-semibold">Cuéntanos qué deseas automatizar</label><textarea id="ldMensaje" rows="3" class="form-control" placeholder="Ej: Cobertura por cajas NAP, control de bodega y ONTs, cobranza por WhatsApp, citas médicas..."></textarea></div>' +
              '<div class="col-12"><div id="ldMsg" class="alert d-none small py-2 mb-0"></div></div>' +
              '<div class="col-12 d-flex flex-wrap gap-2 justify-content-end">' +
                '<a href="' + waSupport + '" target="_blank" class="btn btn-outline-success fw-semibold"><i class="bi bi-whatsapp me-1"></i>Escribir directo por WhatsApp</a>' +
                '<button type="submit" id="btnLeadSubmit" class="btn bn-btn-primary px-4">Enviar solicitud</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</section>';

    $app.querySelectorAll('[data-plan-pick]').forEach(function (a) {
      a.addEventListener('click', function () {
        const sel = document.getElementById('ldPlan');
        if (sel) sel.value = a.getAttribute('data-plan-pick');
      });
    });

    document.getElementById('leadForm').onsubmit = async function (ev) {
      ev.preventDefault();
      const btn = document.getElementById('btnLeadSubmit');
      const box = document.getElementById('ldMsg');
      box.className = 'alert d-none small py-2 mb-0';
      btn.disabled = true;
      btn.textContent = 'Enviando...';
      try {
        const res = await window.BotApi.post('commercial_request', {
          nombre: document.getElementById('ldNombre').value.trim(),
          empresa: document.getElementById('ldEmpresa').value.trim(),
          rubro: document.getElementById('ldRubro').value,
          pais: document.getElementById('ldPais').value,
          plan_interes: document.getElementById('ldPlan').value,
          email: document.getElementById('ldEmail').value.trim(),
          whatsapp: document.getElementById('ldWhatsapp').value.trim(),
          mensaje: document.getElementById('ldMensaje').value.trim()
        }, { anonymous: true });
        box.className = 'alert alert-success small py-2 mb-0';
        box.textContent = res.message;
        document.getElementById('leadForm').reset();
      } catch (e) {
        box.className = 'alert alert-danger small py-2 mb-0';
        box.textContent = e.message;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Enviar solicitud';
      }
    };
  }

  function renderLogin($app, prefillSlug) {
    $app.innerHTML =
      '<div class="container py-5" style="max-width:440px">' +
        '<div class="bn-card p-4 p-md-5">' +
          '<div class="text-center mb-4">' +
            '<img src="/icon-192.png" alt="BotNexo" width="54" height="54" class="rounded-4 shadow-sm mb-3" />' +
            '<h3 class="fw-bold mb-1">Ingresar al Panel</h3>' +
            '<p class="small text-secondary mb-0">Accede con tu correo y contraseña autorizados</p>' +
          '</div>' +
          '<form id="loginForm">' +
            '<div class="mb-3"><label class="form-label small fw-semibold">Correo electrónico</label><input type="email" id="lgEmail" class="form-control" autocomplete="email" required /></div>' +
            '<div class="mb-3"><label class="form-label small fw-semibold">Contraseña</label><input type="password" id="lgPassword" class="form-control" autocomplete="current-password" required /></div>' +
            '<div class="mb-3"><label class="form-label small fw-semibold text-secondary">Código de organización <span class="fw-normal">(opcional)</span></label><input type="text" id="lgSlug" class="form-control form-control-sm" placeholder="ej: tu-empresa" value="' + esc(prefillSlug || '') + '" /></div>' +
            '<div id="lgErr" class="alert alert-danger py-2 px-3 small d-none"></div>' +
            '<button type="submit" id="btnLgSubmit" class="btn bn-btn-primary w-100 py-2">Ingresar</button>' +
          '</form>' +
          '<div class="text-center mt-3"><a href="/" data-link class="small text-secondary text-decoration-none"><i class="bi bi-arrow-left me-1"></i>Volver al inicio</a></div>' +
        '</div>' +
      '</div>';

    document.getElementById('loginForm').onsubmit = async function (ev) {
      ev.preventDefault();
      const btn = document.getElementById('btnLgSubmit');
      const err = document.getElementById('lgErr');
      err.classList.add('d-none');
      btn.disabled = true;
      btn.textContent = 'Verificando...';
      try {
        const res = await window.BotApi.post('auth_login', {
          email: document.getElementById('lgEmail').value.trim(),
          password: document.getElementById('lgPassword').value,
          slug: document.getElementById('lgSlug').value.trim()
        }, { anonymous: true });

        window.BotApi.setSession({
          token: res.token,
          mfa_state: res.mfa_state,
          user: res.user,
          organization: res.organization
        });

        if (res.mfa_state === 'SETUP_REQUIRED') {
          window.BotApp.navigate('/mfa/configurar');
        } else if (res.mfa_state === 'VERIFY_REQUIRED') {
          window.BotApp.navigate('/mfa/verificar');
        } else {
          window.BotApp.navigate(res.user.role === 'platform_owner' ? '/platform' : '/admin');
        }
      } catch (e) {
        err.textContent = e.message;
        err.classList.remove('d-none');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Ingresar';
      }
    };
  }

  async function renderPublicOrg($app, slug) {
    $app.innerHTML = '<div class="container py-5 text-center"><div class="spinner-border text-success"></div></div>';
    try {
      const res = await window.BotApi.post('public_org', { slug: slug }, { anonymous: true });
      const org = res.organization;
      const ind = window.BotI18n.getIndustry(org.rubro);
      window.BotApp.applyPublicBrandShell(org.brand_primary, org.brand_bg);
      document.title = org.nombre + ' — Asistente Virtual';

      const waHref = org.whatsapp_number
        ? ('https://wa.me/' + org.whatsapp_number + '?text=' + encodeURIComponent('Hola ' + org.nombre + ', necesito información.'))
        : '';

      $app.innerHTML =
        '<div class="container py-5" style="max-width:760px">' +
          '<div class="bn-card p-4 p-md-5 text-center mb-4">' +
            (org.logo_url
              ? '<img src="' + esc(org.logo_url) + '" alt="' + esc(org.nombre) + '" class="rounded-4 shadow-sm mb-3" style="width:92px;height:92px;object-fit:contain bg-white p-1" />'
              : '<div class="d-inline-flex align-items-center justify-content-center rounded-4 mb-3 fs-2 fw-bold" style="width:84px;height:84px;background:var(--brand-accent-bg);color:var(--brand-accent-fg)"><i class="bi ' + esc(ind.icon) + '"></i></div>') +
            '<h2 class="fw-black mb-1">' + esc(org.nombre) + '</h2>' +
            '<p class="small text-secondary mb-3">' + esc(org.public_tagline) + ' · ' + esc(ind.label) + '</p>' +
            '<div class="d-flex flex-wrap justify-content-center gap-2">' +
              (waHref ? '<a href="' + waHref + '" target="_blank" class="btn bn-brand-btn px-4 py-2"><i class="bi bi-whatsapp me-2"></i>Chatear con el Asistente IA</a>' : '') +
              '<a href="/login?org=' + encodeURIComponent(org.slug) + '" data-link class="btn bn-brand-outline px-4 py-2"><i class="bi bi-person-badge me-2"></i>Acceso Equipo</a>' +
            '</div>' +
          '</div>' +
          (org.kb_summary && (org.kb_summary.planes || org.kb_summary.cobertura || org.kb_summary.identidad)
            ? '<div class="row g-3">' +
                (org.kb_summary.planes ? '<div class="col-md-6"><div class="bn-card p-4 h-100"><h6 class="fw-bold mb-2">Servicios y Tarifas</h6><div class="small text-secondary" style="white-space:pre-line">' + esc(org.kb_summary.planes) + '</div></div></div>' : '') +
                (org.kb_summary.cobertura ? '<div class="col-md-6"><div class="bn-card p-4 h-100"><h6 class="fw-bold mb-2">Ubicación / Cobertura</h6><div class="small text-secondary" style="white-space:pre-line">' + esc(org.kb_summary.cobertura) + '</div></div></div>' : '') +
              '</div>'
            : '') +
        '</div>';
    } catch (e) {
      $app.innerHTML = '<div class="container py-5 text-center"><div class="bn-card p-5" style="max-width:480px;margin:auto"><h4 class="fw-bold mb-2">Organización no encontrada</h4><p class="small text-secondary mb-3">' + esc(e.message) + '</p><a href="/" data-link class="btn bn-btn-primary">Ir al inicio</a></div></div>';
    }
  }

  window.BotPublicViews = {
    renderLanding: renderLanding,
    renderLogin: renderLogin,
    renderPublicOrg: renderPublicOrg
  };
})();
