(function () {
  let orgData = null;
  let adminTab = 'resumen';
  let ticketQueue = 'Ventas';
  let ticketFilter = 'todos';
  let activeChart = null;
  let mapInstance = null;
  let mapLayer = null;
  let selectedOrgOverride = '';

  const AI_PRESETS = {
    openai: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    gemini: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'],
    claude: ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest', 'claude-sonnet-4-20250514']
  };

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function exportCsvUtf8Bom(filename, rows) {
    if (!rows || !rows.length) { window.BotApp.toast('No hay datos para exportar.'); return; }
    const keys = Object.keys(rows[0]).filter(function (k) { return k.indexOf('_') !== 0; });
    const lines = [keys.join(',')];
    rows.forEach(function (r) {
      lines.push(keys.map(function (k) {
        const v = String(r[k] ?? '').replace(/"/g, '""');
        return '"' + v + '"';
      }).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function showCredentialsModal(opts) {
  const urlLogin = window.location.origin + '/login' + (opts.slug ? ('?org=' + encodeURIComponent(opts.slug)) : '');
  const msgLines = [
    'Hola ' + (opts.nombre || '') + ', tus accesos a ' + (opts.empresa || 'BotNexo') + ' están listos:',
    '• Enlace de acceso: ' + urlLogin,
    '• Correo: ' + (opts.email || ''),
    opts.tempPassword ? ('• Contraseña temporal: ' + opts.tempPassword) : '• Contraseña: (usa tu contraseña actual)',
    'Al ingresar, configura tu código de seguridad (MFA) y cambia tu contraseña en Seguridad.'
  ];
  const fullMsg = msgLines.join('\n');

  window.BotApp.openModal(
    opts.title || 'Accesos generados',
    '<div class="text-center mb-3">' +
      '<div class="d-inline-flex align-items-center justify-content-center rounded-circle bg-success-subtle text-success mb-2" style="width:48px;height:48px"><i class="bi bi-check-lg fs-4"></i></div>' +
      '<h6 class="fw-bold mb-0">' + esc(opts.subtitle || 'Operación completada') + '</h6>' +
    '</div>' +
    '<div class="bn-stat-box small mb-3">' +
      '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Enlace:</span><span class="font-monospace text-truncate ms-2">' + esc(urlLogin) + '</span></div>' +
      '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Correo:</span><strong>' + esc(opts.email || '-') + '</strong></div>' +
      '<div class="d-flex justify-content-between py-1"><span class="text-secondary">Contraseña:</span>' +
        (opts.tempPassword
          ? '<code class="fw-bold text-success fs-6">' + esc(opts.tempPassword) + '</code>'
          : '<span class="text-secondary">Conserva su clave actual</span>') +
      '</div>' +
    '</div>' +
    '<div class="small text-secondary"><i class="bi bi-info-circle me-1"></i>Guarda o envía estos datos ahora; por seguridad la contraseña no volverá a mostrarse.</div>',
    '<button type="button" class="btn btn-outline-success btn-sm fw-semibold" id="btnCopyCredsMsg"><i class="bi bi-clipboard me-1"></i>Copiar mensaje de bienvenida</button>' +
    '<button type="button" class="btn bn-btn-primary btn-sm" data-bs-dismiss="modal">Listo</button>'
  );

  document.getElementById('btnCopyCredsMsg').onclick = function () {
    navigator.clipboard.writeText(fullMsg).then(function () {
      window.BotApp.toast('Mensaje de accesos copiado al portapapeles.');
    });
  };
}

  // ============================================================================
  // A. PANEL CREADOR (/platform)
  // ============================================================================
  async function renderPlatformConsole($app) {
    $app.innerHTML = '<div class="container py-5 text-center"><div class="spinner-border text-success"></div></div>';
    try {
      const data = await window.BotApi.post('platform_console', {});
      const I18n = window.BotI18n;

      const reqRows = (data.requests || []).map(function (r) {
        const badge = r.estado === 'NUEVA' ? 'text-bg-warning' : (r.estado === 'APROBADA' ? 'text-bg-success' : 'text-bg-secondary');
        return '<tr>' +
          '<td class="small text-secondary text-nowrap">' + esc(r.fecha) + '</td>' +
          '<td><div class="fw-bold small">' + esc(r.empresa) + '</div><div class="small text-secondary">' + esc(r.nombre) + ' · ' + esc(r.rubro) + ' · ' + esc(r.pais) + '</div></td>' +
          '<td class="small">' + esc(r.email) + '<br>' + esc(r.whatsapp) + '</td>' +
          '<td><span class="badge ' + badge + '">' + esc(r.estado) + '</span></td>' +
          '<td class="text-end text-nowrap">' +
            '<button class="btn btn-success btn-sm py-0 px-2 me-1" data-approve-req="' + esc(r.solicitud_id) + '">Provisionar</button>' +
            '<button class="btn btn-outline-secondary btn-sm py-0 px-2" data-close-req="' + esc(r.solicitud_id) + '">Cerrar</button>' +
          '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="text-center text-secondary py-4 small">Sin solicitudes comerciales aún.</td></tr>';

      const orgRows = (data.organizations || []).map(function (o) {
        const stCls = o.active ? 'text-bg-success' : 'text-bg-danger';
        return '<tr>' +
          '<td class="font-monospace small">' + esc(o.slug) + '</td>' +
          '<td><div class="fw-bold small">' + esc(o.nombre) + '</div><div class="small text-secondary">' + esc(I18n.getIndustry(o.rubro).label) + ' · ' + esc(o.pais) + '</div></td>' +
          '<td><span class="badge ' + stCls + '">' + esc(o.computed_status) + '</span><div class="small text-secondary">' + esc(o.fecha_vencimiento) + '</div></td>' +
          '<td class="small">' + (o.permitir_byok_ia === 'SI' ? '<span class="badge text-bg-primary">BYOK</span>' : '<span class="badge text-bg-light border">Servidor</span>') + '</td>' +
          '<td class="text-end text-nowrap">' +
            '<button class="btn btn-dark btn-sm py-0 px-2 me-1" data-open-org="' + esc(o.org_id) + '">Administrar</button>' +
            '<button class="btn btn-outline-primary btn-sm py-0 px-2" data-edit-org="' + esc(o.org_id) + '">Licencia</button>' +
          '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="text-center text-secondary py-4 small">Sin organizaciones aún. Crea la primera con "+ Nueva Organización".</td></tr>';

      $app.innerHTML =
        '<div class="container py-4">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">' +
            '<div><span class="bn-eyebrow mb-0">Consola Maestra</span><h3 class="fw-bold mb-0">Plataforma BotNexo</h3></div>' +
            '<div class="d-flex gap-2">' +
              '<button class="btn btn-outline-secondary btn-sm" id="btnPlatMail"><i class="bi bi-envelope-at me-1"></i>Correo Plataforma</button>' +
              '<button class="btn bn-btn-primary btn-sm" id="btnNewOrg"><i class="bi bi-plus-lg me-1"></i>Nueva Organización</button>' +
            '</div>' +
          '</div>' +
          '<div class="row g-3 mb-4">' +
            '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Organizaciones</div><div class="fs-3 fw-black">' + data.kpis.total_orgs + '</div></div></div>' +
            '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Activas</div><div class="fs-3 fw-black text-success">' + data.kpis.active_orgs + '</div></div></div>' +
            '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Usuarios Totales</div><div class="fs-3 fw-black">' + data.kpis.total_users + '</div></div></div>' +
            '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Solicitudes Nuevas</div><div class="fs-3 fw-black text-warning">' + data.kpis.pending_leads + '</div></div></div>' +
          '</div>' +

          '<div class="bn-card p-4 mb-4">' +
            '<h6 class="fw-bold mb-3"><i class="bi bi-buildings me-1 text-success"></i>Organizaciones Provisionadas (Multi-Rubro / Multi-País)</h6>' +
            '<div class="table-responsive"><table class="table table-hover align-middle mb-0"><thead class="small text-secondary"><tr><th>Slug</th><th>Organización</th><th>Licencia</th><th>IA</th><th class="text-end">Acciones</th></tr></thead><tbody>' + orgRows + '</tbody></table></div>' +
          '</div>' +

          '<div class="bn-card p-4 mb-4">' +
            '<h6 class="fw-bold mb-3"><i class="bi bi-inbox-fill me-1 text-warning"></i>Solicitudes Comerciales desde la Landing</h6>' +
            '<div class="table-responsive"><table class="table table-hover align-middle mb-0"><thead class="small text-secondary"><tr><th>Fecha</th><th>Empresa / Rubro</th><th>Contacto</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead><tbody>' + reqRows + '</tbody></table></div>' +
          '</div>' +
        '</div>';

      document.getElementById('btnNewOrg').onclick = function () { openProvisionModal(null, data.plans); };
      document.getElementById('btnPlatMail').onclick = function () { openMailByokModal(data.mail_byok, 'PLATFORM', function () { renderPlatformConsole($app); }); };

      $app.querySelectorAll('[data-open-org]').forEach(function (btn) {
        btn.onclick = function () {
          selectedOrgOverride = btn.getAttribute('data-open-org');
          window.BotApp.navigate('/admin');
        };
      });

      $app.querySelectorAll('[data-edit-org]').forEach(function (btn) {
        btn.onclick = function () {
          const org = (data.organizations || []).find(function (o) { return o.org_id === btn.getAttribute('data-edit-org'); });
          if (org) openEditOrgModal(org, data.plans, function () { renderPlatformConsole($app); });
        };
      });

      $app.querySelectorAll('[data-approve-req]').forEach(function (btn) {
        btn.onclick = function () {
          const req = (data.requests || []).find(function (r) { return r.solicitud_id === btn.getAttribute('data-approve-req'); });
          if (req) openProvisionModal(req, data.plans, function () { renderPlatformConsole($app); });
        };
      });

      $app.querySelectorAll('[data-close-req]').forEach(function (btn) {
        btn.onclick = async function () {
          try {
            await window.BotApi.post('platform_update_request', { solicitud_id: btn.getAttribute('data-close-req'), estado: 'CERRADA' });
            window.BotApp.toast('Solicitud cerrada.');
            renderPlatformConsole($app);
          } catch (e) { window.BotApp.toast('Error: ' + e.message); }
        };
      });
    } catch (e) {
      $app.innerHTML = '<div class="container py-5"><div class="alert alert-danger">' + esc(e.message) + '</div></div>';
    }
  }

  function openProvisionModal(fromReq, plans, onDone) {
    const I18n = window.BotI18n;
    const planOpts = (plans || []).map(function (p) {
      const sel = (fromReq && fromReq.plan_interes === p.plan_id) ? ' selected' : '';
      return '<option value="' + esc(p.plan_id) + '"' + sel + '>' + esc(p.nombre) + ' ($' + esc(p.precio_usd) + ')</option>';
    }).join('');
    const countryOpts = Object.keys(I18n.COUNTRIES).map(function (c) {
      const sel = (fromReq && fromReq.pais === c) ? ' selected' : '';
      return '<option value="' + c + '"' + sel + '>' + esc(I18n.COUNTRIES[c].name) + '</option>';
    }).join('');
    const defaultSlug = fromReq ? String(fromReq.empresa || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';

    window.BotApp.openModal(
      'Provisionar Nueva Organización',
      '<div class="row g-3 small">' +
        '<div class="col-md-5"><label class="form-label fw-semibold">Código / Slug *</label><input id="prSlug" class="form-control form-control-sm" value="' + esc(defaultSlug) + '" placeholder="ej: gonet, clinica-sur" /></div>' +
        '<div class="col-md-7"><label class="form-label fw-semibold">Nombre comercial *</label><input id="prNombre" class="form-control form-control-sm" value="' + esc(fromReq ? fromReq.empresa : '') + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Rubro</label><select id="prRubro" class="form-select form-select-sm"><option value="telecom">Telecom / ISP</option><option value="salud">Hospital / Clínica</option><option value="oficina">Oficina / Servicios</option><option value="comercio">Comercio / Tienda</option></select></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">País</label><select id="prPais" class="form-select form-select-sm">' + countryOpts + '</select></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Plan</label><select id="prPlan" class="form-select form-select-sm">' + planOpts + '</select></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Vencimiento</label><input type="date" id="prVence" class="form-control form-control-sm" value="2027-02-28" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">WhatsApp del Bot</label><input id="prWa" class="form-control form-control-sm" value="' + esc(fromReq ? fromReq.whatsapp : '') + '" placeholder="5939..." /></div>' +
        '<div class="col-md-4 d-flex align-items-end"><div class="form-check"><input class="form-check-input" type="checkbox" id="prByok" checked /><label class="form-check-label fw-semibold" for="prByok">Permitir IA BYOK</label></div></div>' +
        '<div class="col-12 border-top pt-2 fw-bold text-secondary">Usuario Propietario (Owner)</div>' +
        '<div class="col-md-5"><label class="form-label fw-semibold">Correo Owner *</label><input type="email" id="prEmail" class="form-control form-control-sm" value="' + esc(fromReq ? fromReq.email : '') + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Nombre Owner</label><input id="prOwnerName" class="form-control form-control-sm" value="' + esc(fromReq ? fromReq.nombre : '') + '" /></div>' +
        '<div class="col-md-3"><label class="form-label fw-semibold">Clave inicial</label><input id="prPwd" class="form-control form-control-sm" placeholder="(automática)" /></div>' +
        '<div class="col-12 border-top pt-2"><label class="form-label fw-semibold">Sheet ID existente <span class="fw-normal text-secondary">(opcional — para migrar CNT/GONET sin perder datos)</span></label><input id="prSheetId" class="form-control form-control-sm font-monospace" placeholder="Déjalo vacío para crear Tenant_DB nuevo automáticamente" /></div>' +
      '</div>',
      '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
      '<button class="btn bn-btn-primary btn-sm" id="btnDoProvision">Crear Organización</button>'
    );

    if (fromReq && fromReq.rubro) document.getElementById('prRubro').value = fromReq.rubro;

    document.getElementById('btnDoProvision').onclick = async function () {
      const btn = this;
      btn.disabled = true;
      btn.textContent = 'Provisionando...';
      try {
        const pCode = document.getElementById('prPais').value;
        const cMeta = I18n.getCountry(pCode);
        const res = await window.BotApi.post('platform_provision_org', {
          slug: document.getElementById('prSlug').value.trim(),
          nombre: document.getElementById('prNombre').value.trim(),
          rubro: document.getElementById('prRubro').value,
          pais: pCode,
          moneda: cMeta.currency,
          idioma: cMeta.lang,
          timezone: cMeta.tz,
          plan_id: document.getElementById('prPlan').value,
          fecha_vencimiento: document.getElementById('prVence').value,
          whatsapp_number: document.getElementById('prWa').value,
          permitir_byok_ia: document.getElementById('prByok').checked ? 'SI' : 'NO',
          owner_email: document.getElementById('prEmail').value.trim(),
          owner_nombre: document.getElementById('prOwnerName').value.trim(),
          owner_password: document.getElementById('prPwd').value.trim(),
          sheet_id: document.getElementById('prSheetId').value.trim()
        });
        if (fromReq) {
          await window.BotApi.post('platform_update_request', { solicitud_id: fromReq.solicitud_id, estado: 'APROBADA' });
        }
        window.BotApp.closeModal();
        if (onDone) onDone();
        if (res.owner && res.owner.email) {
          setTimeout(function () {
            showCredentialsModal({
              title: 'Organización creada con éxito',
              subtitle: res.organization.nombre + ' (' + res.organization.slug + ')',
              empresa: res.organization.nombre,
              slug: res.organization.slug,
              nombre: res.owner.nombre,
              email: res.owner.email,
              tempPassword: res.owner.temp_password || ''
            });
          }, 250);
        } else {
          window.BotApp.toast('Organización creada con éxito.');
        }
      } catch (e) {
        btn.disabled = false;
        btn.textContent = 'Crear Organización';
        window.BotApp.toast('Error: ' + e.message);
      }
    };
  }

  function openEditOrgModal(org, plans, onDone) {
    window.BotApp.openModal(
      'Licencia y Configuración — ' + org.nombre,
      '<div class="row g-3 small">' +
        '<div class="col-md-6"><label class="form-label fw-semibold">Empresa</label><input id="eoNombre" class="form-control form-control-sm" value="' + esc(org.nombre) + '" /></div>' +
        '<div class="col-md-3"><label class="form-label fw-semibold">Estado</label><select id="eoEstado" class="form-select form-select-sm"><option value="ACTIVO">ACTIVO</option><option value="SUSPENDIDO">SUSPENDIDO</option></select></div>' +
        '<div class="col-md-3"><label class="form-label fw-semibold">Vencimiento</label><input type="date" id="eoVence" class="form-control form-control-sm" value="' + esc(org.fecha_vencimiento) + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Máx. usuarios</label><input type="number" id="eoUsers" class="form-control form-control-sm" value="' + esc(org.max_usuarios) + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Tope tokens/mes</label><input type="number" id="eoTokens" class="form-control form-control-sm" value="' + esc(org.max_tokens_mes) + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Rubro</label><select id="eoRubro" class="form-select form-select-sm"><option value="telecom">Telecom / ISP</option><option value="salud">Hospital / Clínica</option><option value="oficina">Oficina / Servicios</option><option value="comercio">Comercio / Tienda</option></select></div>' +
        '<div class="col-12 d-flex flex-wrap gap-3">' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="eoVoz"' + (org.notas_voz !== 'NO' ? ' checked' : '') + ' /><label class="form-check-label" for="eoVoz">Notas de voz</label></div>' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="eoByok"' + (org.permitir_byok_ia === 'SI' ? ' checked' : '') + ' /><label class="form-check-label fw-bold text-primary" for="eoByok">Permitir IA BYOK</label></div>' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="eoCostos"' + (org.mostrar_costos_admin !== 'NO' ? ' checked' : '') + ' /><label class="form-check-label" for="eoCostos">Mostrar costos IA</label></div>' +
        '</div>' +
        '<div class="col-md-6"><label class="form-label fw-semibold">API Shard URL VIP (opcional)</label><input id="eoShard" class="form-control form-control-sm font-monospace" value="' + esc(org.api_shard_url || '') + '" placeholder="https://script.google.com/macros/s/.../exec" /></div>' +
        '<div class="col-md-6"><label class="form-label fw-semibold">Mensaje si está suspendido</label><input id="eoMsg" class="form-control form-control-sm" value="' + esc(org.mensaje_suspension || '') + '" /></div>' +
      '</div>',
      '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
      '<button class="btn bn-btn-primary btn-sm" id="btnSaveOrgMaster">Guardar y Sincronizar</button>'
    );

    document.getElementById('eoEstado').value = org.estado === 'SUSPENDIDO' ? 'SUSPENDIDO' : 'ACTIVO';
    document.getElementById('eoRubro').value = org.rubro || 'telecom';

    document.getElementById('btnSaveOrgMaster').onclick = async function () {
      try {
        const res = await window.BotApi.post('platform_update_org', {
          org_id: org.org_id,
          nombre: document.getElementById('eoNombre').value.trim(),
          estado: document.getElementById('eoEstado').value,
          fecha_vencimiento: document.getElementById('eoVence').value,
          max_usuarios: Number(document.getElementById('eoUsers').value),
          max_tokens_mes: Number(document.getElementById('eoTokens').value),
          rubro: document.getElementById('eoRubro').value,
          notas_voz: document.getElementById('eoVoz').checked,
          permitir_byok_ia: document.getElementById('eoByok').checked,
          mostrar_costos_admin: document.getElementById('eoCostos').checked,
          api_shard_url: document.getElementById('eoShard').value.trim(),
          mensaje_suspension: document.getElementById('eoMsg').value.trim()
        });
        window.BotApp.closeModal();
        window.BotApp.toast(res.message);
        if (onDone) onDone();
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };
  }

  // ============================================================================
  // B. PANEL ORGANIZADOR (/admin)
  // ============================================================================
  async function renderOrgAdmin($app) {
    $app.innerHTML = '<div class="container py-5 text-center"><div class="spinner-border text-success"></div></div>';
    try {
      orgData = await window.BotApi.post('org_dashboard', { org_id: selectedOrgOverride }, { useTenantShard: true });
      selectedOrgOverride = orgData.organization.org_id;
      drawOrgShell($app);
    } catch (e) {
      $app.innerHTML = '<div class="container py-5"><div class="alert alert-danger">' + esc(e.message) + '</div></div>';
    }
  }

  function drawOrgShell($app) {
    const org = orgData.organization;
    const sys = orgData.system;
    const lic = orgData.license;
    const isAdmin = ['platform_owner', 'owner', 'admin'].indexOf(orgData.user.role) !== -1;
    const isCreator = orgData.user.role === 'platform_owner';
    const ind = window.BotI18n.getIndustry(org.rubro);

    const statusBadge = !sys.pi_online
      ? '<span class="badge text-bg-danger">Bot Offline</span>'
      : (sys.bot_pausado ? '<span class="badge text-bg-warning">Pausado</span>' : (sys.estado_whatsapp === 'CONECTADO' ? '<span class="badge text-bg-success">En Línea</span>' : '<span class="badge text-bg-primary">' + esc(sys.estado_whatsapp) + '</span>'));

    const creatorSelect = isCreator && orgData.creator_orgs.length
      ? '<select id="admOrgSwitch" class="form-select form-select-sm d-inline-block w-auto ms-2 fw-semibold">' +
          orgData.creator_orgs.map(function (o) {
            return '<option value="' + esc(o.org_id) + '"' + (o.org_id === org.org_id ? ' selected' : '') + '>' + esc(o.nombre) + ' (' + esc(o.slug) + ')</option>';
          }).join('') +
        '</select>'
      : '';

    const tabs = [
      { id: 'resumen', label: 'Resumen', icon: 'bi-grid' },
      { id: 'tickets', label: ind.queues.Ventas + ' y ' + ind.queues.Reparaciones, icon: 'bi-kanban' },
      { id: 'chats', label: 'Conversaciones IA', icon: 'bi-chat-dots' },
      { id: 'mapa', label: 'Mapa GPS', icon: 'bi-geo-alt' }
    ];
    if (isAdmin) {
      tabs.push({ id: 'conexion', label: 'Conexión QR y Motor IA', icon: 'bi-qr-code' });
      tabs.push({ id: 'conocimiento', label: 'Base de Conocimiento', icon: 'bi-journal-text' });
      tabs.push({ id: 'marca', label: 'Marca y Correo', icon: 'bi-palette' });
      tabs.push({ id: 'equipo', label: 'Equipo', icon: 'bi-people' });
    }

    $app.innerHTML =
      '<div class="container py-4">' +
        (!lic.active ? '<div class="alert alert-danger py-2 small fw-semibold">Licencia ' + esc(lic.status) + ': accesos del cliente bloqueados (vista Creador).</div>' : '') +
        (lic.expiring_soon ? '<div class="alert alert-warning py-2 small fw-semibold">Tu suscripción vence el ' + esc(lic.fecha_vencimiento) + ' (quedan ' + esc(lic.days_left) + ' días).</div>' : '') +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">' +
          '<div class="d-flex align-items-center gap-2">' +
            (org.logo_url ? '<img src="' + esc(org.logo_url) + '" width="40" height="40" class="rounded-3 object-fit-cover border" />' : '<div class="rounded-3 d-flex align-items-center justify-content-center fw-bold text-white" style="width:40px;height:40px;background:#10b981"><i class="bi ' + esc(ind.icon) + '"></i></div>') +
            '<div><div class="d-flex align-items-center flex-wrap"><h5 class="fw-bold mb-0">' + esc(org.nombre) + '</h5>' + creatorSelect + '</div>' +
            '<div class="small text-secondary">' + esc(ind.label) + ' · ' + esc(org.pais) + ' · Rol: <strong>' + esc(orgData.user.role) + '</strong></div></div>' +
          '</div>' +
          '<div class="d-flex align-items-center gap-2">' +
            statusBadge +
            '<a href="/o/' + esc(org.slug) + '" data-link class="btn btn-outline-success btn-sm"><i class="bi bi-box-arrow-up-right me-1"></i>Portal</a>' +
            '<button class="btn btn-outline-secondary btn-sm" id="btnOrgRefresh"><i class="bi bi-arrow-clockwise"></i></button>' +
          '</div>' +
        '</div>' +
        '<div class="d-flex gap-1 overflow-x-auto pb-2 mb-3 border-bottom">' +
          tabs.map(function (tb) {
            return '<button type="button" class="bn-pill-tab ' + (adminTab === tb.id ? 'active' : '') + '" data-adm-tab="' + tb.id + '"><i class="bi ' + tb.icon + ' me-1"></i>' + esc(tb.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div id="adminTabContent"></div>' +
      '</div>';

    document.getElementById('btnOrgRefresh').onclick = function () { renderOrgAdmin($app); };
    const sw = document.getElementById('admOrgSwitch');
    if (sw) {
      sw.onchange = function () { selectedOrgOverride = sw.value; renderOrgAdmin($app); };
    }
    $app.querySelectorAll('[data-adm-tab]').forEach(function (btn) {
      btn.onclick = function () {
        adminTab = btn.getAttribute('data-adm-tab');
        drawOrgShell($app);
      };
    });

    const $body = document.getElementById('adminTabContent');
    if (adminTab === 'resumen') renderTabResumen($body, $app);
    else if (adminTab === 'tickets') renderTabTickets($body, $app);
    else if (adminTab === 'chats') renderTabChats($body, $app);
    else if (adminTab === 'mapa') renderTabMapa($body);
    else if (adminTab === 'conexion') renderTabConexion($body, $app);
    else if (adminTab === 'conocimiento') renderTabConocimiento($body, $app);
    else if (adminTab === 'marca') renderTabMarca($body, $app);
    else if (adminTab === 'equipo') renderTabEquipo($body, $app);
  }

  function renderTabResumen($el, $app) {
    const k = orgData.kpis;
    const sys = orgData.system;
    const lic = orgData.license;
    const ind = window.BotI18n.getIndustry(orgData.organization.rubro);
    const isAdmin = ['platform_owner', 'owner', 'admin'].indexOf(orgData.user.role) !== -1;

    $el.innerHTML =
      '<div class="row g-3 mb-4">' +
        '<div class="col-6 col-lg"><div class="bn-card p-3"><div class="small text-secondary">Conversaciones IA</div><div class="fs-3 fw-black">' + k.conversaciones + '</div></div></div>' +
        '<div class="col-6 col-lg"><div class="bn-card p-3"><div class="small text-secondary">' + esc(ind.queues.Ventas) + '</div><div class="fs-3 fw-black text-success">' + k.ventas + '</div></div></div>' +
        '<div class="col-6 col-lg"><div class="bn-card p-3"><div class="small text-secondary">' + esc(ind.queues.Reparaciones) + '</div><div class="fs-3 fw-black text-danger">' + k.reparaciones + '</div></div></div>' +
        '<div class="col-6 col-lg"><div class="bn-card p-3"><div class="small text-secondary">' + esc(ind.queues.Agente) + '</div><div class="fs-3 fw-black text-warning">' + k.agente + '</div></div></div>' +
        (orgData.show_costs ? '<div class="col-12 col-lg"><div class="bn-card p-3"><div class="small text-secondary">Consumo IA</div><div class="fs-3 fw-black text-primary">$' + Number(k.estimated_usd || 0).toFixed(4) + '</div><div class="small text-secondary">' + (k.tokens_in + k.tokens_out).toLocaleString() + ' tokens</div></div></div>' : '') +
      '</div>' +
      '<div class="row g-4">' +
        '<div class="col-lg-8"><div class="bn-card p-4 h-100"><h6 class="fw-bold mb-3">Actividad Diaria</h6><div style="height:260px"><canvas id="orgChart"></canvas></div></div></div>' +
        '<div class="col-lg-4"><div class="bn-card p-4 h-100 d-flex flex-column justify-content-between">' +
          '<div><h6 class="fw-bold mb-3">Estado Operativo</h6>' +
            '<div class="d-flex justify-content-between small py-2 border-bottom"><span class="text-secondary">Licencia</span><strong>' + esc(lic.status) + ' (' + esc(lic.fecha_vencimiento || '-') + ')</strong></div>' +
            '<div class="d-flex justify-content-between small py-2 border-bottom"><span class="text-secondary">Motor IA</span><strong>' + esc(sys.modelo_ia) + '</strong></div>' +
            '<div class="d-flex justify-content-between small py-2 border-bottom"><span class="text-secondary">Conocimiento</span><strong>' + esc(sys.kb_origen) + ' (' + sys.kb_caracteres + ' ch)</strong></div>' +
            '<div class="d-flex justify-content-between small py-2"><span class="text-secondary">Último latido</span><strong>' + esc(sys.ultimo_latido) + '</strong></div>' +
          '</div>' +
          (isAdmin ? '<div class="d-grid gap-2 mt-3"><button class="btn bn-btn-primary btn-sm" id="qGoKb">Editar Información del Bot</button><button class="btn btn-dark btn-sm" id="qGoQr">Conexión WhatsApp y Motor IA</button></div>' : '') +
        '</div></div>' +
      '</div>';

    if (isAdmin) {
      document.getElementById('qGoKb').onclick = function () { adminTab = 'conocimiento'; drawOrgShell($app); };
      document.getElementById('qGoQr').onclick = function () { adminTab = 'conexion'; drawOrgShell($app); };
    }

    const ctx = document.getElementById('orgChart').getContext('2d');
    if (activeChart) activeChart.destroy();
    activeChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: orgData.chart.labels.length ? orgData.chart.labels : ['Sin datos'],
        datasets: [
          { label: 'Chats IA', data: orgData.chart.chats.length ? orgData.chart.chats : [0], backgroundColor: '#0f172a', borderRadius: 5 },
          { label: 'Solicitudes', data: orgData.chart.tickets.length ? orgData.chart.tickets : [0], backgroundColor: '#10b981', borderRadius: 5 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
  }

  function renderTabTickets($el, $app) {
    const ind = window.BotI18n.getIndustry(orgData.organization.rubro);
    const mapKey = { Ventas: 'ventas', Reparaciones: 'reparaciones', Agente: 'agente' };
    const list = (orgData.tables[mapKey[ticketQueue]] || []).filter(function (it) {
      const st = String(it.estado || it.status || 'Pendiente').toLowerCase();
      const asg = String(it.atendido || it.usuario || '').trim();
      if (ticketFilter === 'pendientes') return st.indexOf('atendid') === -1 && st.indexOf('cerrad') === -1 && st.indexOf('instalad') === -1;
      if (ticketFilter === 'sin_asignar') return !asg;
      return true;
    });

    const rowsHtml = list.slice(0, 100).map(function (it, idx) {
      const st = it.estado || it.status || 'Pendiente';
      const phone = String(it.telefono || it.contacto || '').replace(/[^\d]/g, '');
      const wa = phone ? ('https://wa.me/' + phone) : '';
      return '<tr>' +
        '<td class="small text-secondary text-nowrap">' + esc(it.fecha) + '</td>' +
        '<td><div class="fw-semibold small">' + esc(it.nombre || 'Sin nombre') + '</div><div class="small text-secondary">' + esc(it.cedula || it.suscriptor || '-') + ' · ' + esc(it.contacto || it.telefono) + '</div></td>' +
        '<td class="small">' + (it.plan_interes ? '<strong>' + esc(it.plan_interes) + ':</strong> ' : '') + esc(it.observaciones || '-') + (it.direccion ? '<div class="text-secondary">' + esc(it.direccion) + '</div>' : '') + '</td>' +
        '<td class="small"><span class="badge text-bg-light border">' + esc(st) + '</span><div class="text-secondary">' + esc(it.atendido || 'Sin asignar') + '</div></td>' +
        '<td class="text-end text-nowrap">' +
          '<button class="btn btn-dark btn-sm py-0 px-2 me-1" data-tk-idx="' + idx + '">Gestionar</button>' +
          (wa ? '<a href="' + wa + '" target="_blank" class="btn btn-success btn-sm py-0 px-2">WA</a>' : '') +
        '</td></tr>';
    }).join('') || '<tr><td colspan="5" class="text-center text-secondary py-4 small">Sin registros en esta cola.</td></tr>';

    $el.innerHTML =
      '<div class="bn-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '<div class="btn-group btn-group-sm">' +
          '<button class="btn ' + (ticketQueue === 'Ventas' ? 'btn-success' : 'btn-outline-secondary') + '" data-q="Ventas">' + esc(ind.queues.Ventas) + '</button>' +
          '<button class="btn ' + (ticketQueue === 'Reparaciones' ? 'btn-danger' : 'btn-outline-secondary') + '" data-q="Reparaciones">' + esc(ind.queues.Reparaciones) + '</button>' +
          '<button class="btn ' + (ticketQueue === 'Agente' ? 'btn-warning' : 'btn-outline-secondary') + '" data-q="Agente">' + esc(ind.queues.Agente) + '</button>' +
        '</div>' +
        '<div class="d-flex gap-2 align-items-center">' +
          '<select id="tkFltSel" class="form-select form-select-sm"><option value="todos">Todos</option><option value="pendientes">Pendientes</option><option value="sin_asignar">Sin asignar</option></select>' +
          '<button class="btn btn-outline-secondary btn-sm text-nowrap" id="btnExpTkCsv"><i class="bi bi-download me-1"></i>CSV</button>' +
        '</div>' +
      '</div>' +
      '<div class="bn-card p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle mb-0"><thead class="small text-secondary"><tr><th>Fecha</th><th>Cliente</th><th>Detalle</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';

    document.getElementById('tkFltSel').value = ticketFilter;
    document.getElementById('tkFltSel').onchange = function () { ticketFilter = this.value; renderTabTickets($el, $app); };
    $el.querySelectorAll('[data-q]').forEach(function (b) {
      b.onclick = function () { ticketQueue = b.getAttribute('data-q'); renderTabTickets($el, $app); };
    });
    document.getElementById('btnExpTkCsv').onclick = function () {
      exportCsvUtf8Bom(orgData.organization.slug + '_' + ticketQueue.toLowerCase() + '.csv', list);
    };
    $el.querySelectorAll('[data-tk-idx]').forEach(function (b) {
      b.onclick = function () {
        const it = list[Number(b.getAttribute('data-tk-idx'))];
        if (!it) return;
        window.BotApp.openModal(
          'Gestionar Solicitud — ' + (it.nombre || ''),
          '<div class="mb-3 small"><label class="form-label fw-semibold">Estado</label><select id="mTkSt" class="form-select form-select-sm"><option>Pendiente</option><option>En Proceso</option><option>Atendido</option><option>Cerrado</option><option>Descartado</option></select></div>' +
          '<div class="mb-2 small"><label class="form-label fw-semibold">Nota de gestión</label><textarea id="mTkNota" rows="3" class="form-control form-control-sm"></textarea></div>',
          '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn bn-btn-primary btn-sm" id="mTkSave">Guardar</button>'
        );
        document.getElementById('mTkSave').onclick = async function () {
          try {
            await window.BotApi.post('org_manage_ticket', {
              org_id: orgData.organization.org_id,
              tab: ticketQueue,
              rowNumber: it._rowNumber,
              status: document.getElementById('mTkSt').value,
              nota: document.getElementById('mTkNota').value
            }, { useTenantShard: true });
            window.BotApp.closeModal();
            window.BotApp.toast('Gestión guardada.');
            renderOrgAdmin($app);
          } catch (e) { window.BotApp.toast('Error: ' + e.message); }
        };
      };
    });
  }

  function renderTabChats($el, $app) {
    const rows = orgData.tables.conversaciones || [];
    const html = rows.slice(0, 100).map(function (c, idx) {
      return '<tr>' +
        '<td class="small text-nowrap"><div class="fw-semibold">' + esc(c.telefono) + '</div><div class="text-secondary">' + esc(c.fecha) + '</div></td>' +
        '<td class="small">' + esc(c.mensaje_cliente) + '</td>' +
        '<td class="small text-secondary" style="white-space:pre-line;max-width:340px">' + esc(c.respuesta_bot) + '</td>' +
        '<td class="small"><span class="badge text-bg-light border">' + esc(c.accion_ia) + '</span>' + (c.estado_seguimiento ? '<div class="text-success mt-1">' + esc(c.estado_seguimiento) + '</div>' : '') + '</td>' +
        '<td class="text-end"><button class="btn btn-dark btn-sm py-0 px-2" data-ch-idx="' + idx + '">Seguimiento</button></td></tr>';
    }).join('') || '<tr><td colspan="5" class="text-center text-secondary py-4 small">Sin conversaciones registradas.</td></tr>';

    $el.innerHTML =
      '<div class="d-flex justify-content-between align-items-center mb-3"><h6 class="fw-bold mb-0">Historial de Conversaciones IA</h6><button class="btn btn-outline-secondary btn-sm" id="btnExpChats"><i class="bi bi-download me-1"></i>Exportar CSV</button></div>' +
      '<div class="bn-card p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle mb-0"><thead class="small text-secondary"><tr><th>Teléfono / Fecha</th><th>Cliente</th><th>Bot</th><th>Acción</th><th class="text-end">Gestionar</th></tr></thead><tbody>' + html + '</tbody></table></div></div>';

    document.getElementById('btnExpChats').onclick = function () { exportCsvUtf8Bom(orgData.organization.slug + '_conversaciones.csv', rows); };
    $el.querySelectorAll('[data-ch-idx]').forEach(function (b) {
      b.onclick = function () {
        const c = rows[Number(b.getAttribute('data-ch-idx'))];
        window.BotApp.openModal(
          'Seguimiento — ' + c.telefono,
          '<div class="mb-3 small"><label class="form-label fw-semibold">Estado</label><select id="mChSt" class="form-select form-select-sm"><option>Contactado</option><option>Convertido</option><option>Resuelto por IA</option><option>Descartado</option></select></div>' +
          '<div class="small"><label class="form-label fw-semibold">Nota interna</label><textarea id="mChNota" rows="3" class="form-control form-control-sm">' + esc(c.nota_seguimiento || '') + '</textarea></div>',
          '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn bn-btn-primary btn-sm" id="mChSave">Guardar</button>'
        );
        document.getElementById('mChSave').onclick = async function () {
          try {
            await window.BotApi.post('org_manage_conversation', {
              org_id: orgData.organization.org_id,
              rowNumber: c._rowNumber,
              estado: document.getElementById('mChSt').value,
              nota: document.getElementById('mChNota').value
            }, { useTenantShard: true });
            window.BotApp.closeModal();
            window.BotApp.toast('Seguimiento guardado.');
            renderOrgAdmin($app);
          } catch (e) { window.BotApp.toast('Error: ' + e.message); }
        };
      };
    });
  }

  function renderTabMapa($el) {
    $el.innerHTML = '<div class="bn-card p-3"><div id="bnMap"></div></div>';
    setTimeout(function () {
      if (mapInstance) { mapInstance.remove(); mapInstance = null; }
      mapInstance = L.map('bnMap').setView([-4.0669, -78.9549], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(mapInstance);
      mapLayer = L.layerGroup().addTo(mapInstance);
      const colors = { Ventas: '#10b981', Reparaciones: '#ef4444', Agente: '#f59e0b' };
      const bounds = [];
      (orgData.map_points || []).forEach(function (pt) {
        L.circleMarker([pt.lat, pt.lng], { radius: 8, fillColor: colors[pt.type] || '#334155', color: '#fff', weight: 2, fillOpacity: 0.9 })
          .bindPopup('<strong>[' + esc(pt.type) + '] ' + esc(pt.nombre) + '</strong><br>' + esc(pt.detalle))
          .addTo(mapLayer);
        bounds.push([pt.lat, pt.lng]);
      });
      if (bounds.length) mapInstance.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
    }, 80);
  }

  function renderTabConexion($el, $app) {
    const sys = orgData.system;
    const ai = sys.ai_config;
    const qrHtml = !sys.pi_online
      ? '<div class="text-danger fw-bold">Servidor Bot Offline</div>'
      : (sys.estado_whatsapp === 'CONECTADO'
        ? '<i class="bi bi-check-circle-fill text-success fs-1"></i><div class="fw-bold text-success mt-2">WhatsApp Conectado</div><div class="small text-secondary">+' + esc(sys.numero_vinculado) + '</div>'
        : (sys.qr_base64 ? '<img src="data:image/png;base64,' + sys.qr_base64 + '" style="width:210px;height:210px;object-fit:contain" />' : '<div class="small text-primary">Esperando código QR...</div>'));

    $el.innerHTML =
      '<div class="row g-4 mb-4">' +
        '<div class="col-lg-6"><div class="bn-card p-4 text-center h-100"><h6 class="fw-bold mb-3">Vinculación WhatsApp</h6><div class="d-flex flex-column align-items-center justify-content-center border rounded-4 p-4 mx-auto" style="width:240px;height:240px">' + qrHtml + '</div></div></div>' +
        '<div class="col-lg-6"><div class="bn-card p-4 h-100">' +
          '<h6 class="fw-bold mb-3">Control del Bot</h6>' +
          '<div class="bn-stat-box small mb-3">' +
            '<div class="d-flex justify-content-between mb-1"><span class="text-secondary">Estado Bot:</span><strong>' + (sys.pi_online ? 'En línea' : 'Sin conexión') + '</strong></div>' +
            '<div class="d-flex justify-content-between mb-1"><span class="text-secondary">WhatsApp:</span><strong>' + esc(sys.estado_whatsapp) + '</strong></div>' +
            '<div class="d-flex justify-content-between mb-1"><span class="text-secondary">Respuestas IA:</span><strong>' + (sys.bot_pausado ? 'PAUSADO' : 'ACTIVO') + '</strong></div>' +
            '<div class="d-flex justify-content-between"><span class="text-secondary">Motor IA activo:</span><strong>' + esc(sys.modelo_ia) + '</strong></div>' +
          '</div>' +
          (sys.comando_resultado ? '<div class="alert alert-success py-2 px-3 small">' + esc(sys.comando_resultado) + '</div>' : '') +
          '<div class="row g-2">' +
            '<div class="col-6"><button class="btn btn-primary btn-sm w-100" data-bot-cmd="RECARGAR_KB">Recargar Conocimiento</button></div>' +
            '<div class="col-6"><button class="btn ' + (sys.bot_pausado ? 'btn-success' : 'btn-warning') + ' btn-sm w-100" data-bot-cmd="' + (sys.bot_pausado ? 'REANUDAR_BOT' : 'PAUSAR_BOT') + '">' + (sys.bot_pausado ? 'Reanudar Bot' : 'Pausar Bot') + '</button></div>' +
            '<div class="col-6"><button class="btn btn-outline-secondary btn-sm w-100" data-bot-cmd="REINICIAR_BOT">Reiniciar Bot</button></div>' +
            '<div class="col-6"><button class="btn btn-danger btn-sm w-100" data-bot-cmd="CERRAR_SESION">Nuevo QR (Cerrar sesión)</button></div>' +
          '</div>' +
        '</div></div>' +
      '</div>' +
      (ai ? '<div class="bn-card p-4 border-primary">' +
        '<div class="d-flex justify-content-between align-items-center mb-3"><h6 class="fw-bold mb-0"><i class="bi bi-cpu me-1 text-primary"></i>Motor de IA Multi-Proveedor (BYOK)</h6><span class="badge text-bg-primary">' + esc(ai.activo_en_bot) + '</span></div>' +
        '<div class="row g-3 small">' +
          '<div class="col-md-4"><label class="form-label fw-semibold">Modo</label><select id="byokModo" class="form-select form-select-sm"><option value="SERVIDOR">Plan del Servidor</option><option value="PROPIA">API Key propia (BYOK)</option></select></div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold">Proveedor</label><select id="byokProv" class="form-select form-select-sm"><option value="openai">OpenAI</option><option value="gemini">Google Gemini</option><option value="claude">Anthropic Claude</option></select></div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold">Modelo</label><select id="byokMod" class="form-select form-select-sm"></select></div>' +
          '<div class="col-12"><label class="form-label fw-semibold">API Key <span class="text-secondary fw-normal">(' + (ai.key_configured ? ('Guardada: ' + esc(ai.key_masked)) : 'Sin clave guardada') + ')</span></label>' +
            '<div class="input-group input-group-sm"><input type="password" id="byokKey" class="form-control font-monospace" placeholder="Pega nueva API Key (vacío mantiene la actual)" /><button class="btn btn-outline-primary" type="button" id="btnTestByok">Probar Conexión</button></div></div>' +
          '<div class="col-12 d-flex justify-content-end gap-2"><button class="btn bn-btn-primary btn-sm" id="btnSaveByok">Guardar Motor IA y Aplicar</button></div>' +
        '</div></div>' : '');

    $el.querySelectorAll('[data-bot-cmd]').forEach(function (b) {
      b.onclick = async function () {
        const cmd = b.getAttribute('data-bot-cmd');
        if (cmd === 'CERRAR_SESION' && !confirm('¿Cerrar la sesión de WhatsApp y generar un nuevo QR?')) return;
        try {
          const r = await window.BotApi.post('org_bot_command', { org_id: orgData.organization.org_id, command: cmd }, { useTenantShard: true });
          window.BotApp.toast(r.message);
        } catch (e) { window.BotApp.toast('Error: ' + e.message); }
      };
    });

    if (ai) {
      const pSel = document.getElementById('byokProv');
      const mSel = document.getElementById('byokMod');
      const fillMod = function (prov, cur) {
        const arr = AI_PRESETS[prov] || AI_PRESETS.openai;
        mSel.innerHTML = arr.map(function (m) { return '<option value="' + m + '"' + (m === cur ? ' selected' : '') + '>' + m + '</option>'; }).join('');
      };
      document.getElementById('byokModo').value = ai.modo;
      pSel.value = ai.proveedor;
      fillMod(ai.proveedor, ai.modelo);
      pSel.onchange = function () { fillMod(pSel.value, (AI_PRESETS[pSel.value] || [])[0]); };

      document.getElementById('btnTestByok').onclick = async function () {
        try {
          const r = await window.BotApi.post('org_test_ai_byok', {
            org_id: orgData.organization.org_id,
            proveedor: pSel.value,
            modelo: mSel.value,
            apiKey: document.getElementById('byokKey').value.trim()
          }, { useTenantShard: true });
          window.BotApp.toast(r.message);
        } catch (e) { window.BotApp.toast('Error: ' + e.message); }
      };

      document.getElementById('btnSaveByok').onclick = async function () {
        try {
          const r = await window.BotApi.post('org_save_ai_byok', {
            org_id: orgData.organization.org_id,
            modo: document.getElementById('byokModo').value,
            proveedor: pSel.value,
            modelo: mSel.value,
            apiKey: document.getElementById('byokKey').value.trim()
          }, { useTenantShard: true });
          window.BotApp.toast(r.message);
          renderOrgAdmin($app);
        } catch (e) { window.BotApp.toast('Error: ' + e.message); }
      };
    }
  }

  function renderTabConocimiento($el, $app) {
    const kb = orgData.knowledge || { sections: {} };
    const ind = window.BotI18n.getIndustry(orgData.organization.rubro);
    const secs = [
      { k: 'identidad', t: '1. Identidad, Saludo y Horarios' },
      { k: 'planes', t: '2. Servicios, Planes y Tarifas' },
      { k: 'cobertura', t: '3. Ubicación y Cobertura' },
      { k: 'soporte', t: '4. Soporte y Protocolos' },
      { k: 'pagos', t: '5. Pagos, Facturación y Requisitos' },
      { k: 'reglas', t: '6. Reglas Adicionales y FAQ' }
    ];

    $el.innerHTML =
      '<div class="bn-card p-4 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '<div><h6 class="fw-bold mb-0">Editor UX de Conocimiento (' + esc(ind.label) + ')</h6><div class="small text-secondary" id="kbCounter">0 / 8,000 caracteres</div></div>' +
        '<button class="btn bn-btn-primary btn-sm" id="btnSaveKbV4"><i class="bi bi-save me-1"></i>Guardar y Aplicar al Bot</button>' +
      '</div>' +
      '<div class="row g-3">' +
        secs.map(function (s) {
          return '<div class="col-lg-6"><div class="bn-card p-3 h-100"><label class="form-label small fw-bold mb-1">' + s.t + '</label><div class="small text-secondary mb-2">' + esc(ind.kbHints[s.k] || '') + '</div><textarea class="form-control form-control-sm kb-field" rows="5" data-kb="' + s.k + '">' + esc((kb.sections && kb.sections[s.k]) || '') + '</textarea></div></div>';
        }).join('') +
      '</div>';

    const updateCnt = function () {
      let total = 0;
      $el.querySelectorAll('.kb-field').forEach(function (ta) { total += ta.value.trim().length; });
      document.getElementById('kbCounter').textContent = total.toLocaleString() + ' / 8,000 caracteres (~' + Math.round(total / 4) + ' tokens/msg)';
    };
    $el.querySelectorAll('.kb-field').forEach(function (ta) { ta.oninput = updateCnt; });
    updateCnt();

    document.getElementById('btnSaveKbV4').onclick = async function () {
      const sections = {};
      $el.querySelectorAll('.kb-field').forEach(function (ta) { sections[ta.getAttribute('data-kb')] = ta.value; });
      try {
        const r = await window.BotApi.post('org_save_kb', { org_id: orgData.organization.org_id, sections: sections }, { useTenantShard: true });
        window.BotApp.toast(r.message);
        renderOrgAdmin($app);
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };
  }

  function renderTabMarca($el, $app) {
  const org = orgData.organization;
  const sys = orgData.system || {};
  const mail = orgData.mail_byok || {};
  const linkedWa = String(sys.numero_vinculado || '').replace(/[^\d]/g, '');
  const displayWa = linkedWa || String(org.whatsapp_number || '').replace(/[^\d]/g, '');
  let pendingLogoB64 = '';

  const waBadge = linkedWa
    ? '<span class="badge text-bg-success ms-1">Sincronizado por QR</span>'
    : '<span class="badge text-bg-secondary ms-1">Pendiente de vincular QR</span>';

  $el.innerHTML =
    '<div class="row g-4">' +
      '<div class="col-lg-6"><div class="bn-card p-4 h-100">' +
        '<h6 class="fw-bold mb-3"><i class="bi bi-palette me-1 text-success"></i>Identidad White-Label y Logo</h6>' +
        '<div class="mb-3 small"><label class="form-label fw-semibold">Nombre comercial</label><input id="brNombre" class="form-control form-control-sm" value="' + esc(org.nombre) + '" /></div>' +
        '<div class="mb-3 small"><label class="form-label fw-semibold">Eslogan público</label><input id="brTagline" class="form-control form-control-sm" value="' + esc(org.public_tagline) + '" /></div>' +
        '<div class="mb-3 small">' +
          '<label class="form-label fw-semibold d-flex align-items-center">WhatsApp oficial del Bot' + waBadge + '</label>' +
          '<input id="brWa" class="form-control form-control-sm font-monospace" value="' + esc(displayWa ? ('+' + displayWa) : '') + '" placeholder="Se completará automáticamente al escanear el QR" readonly disabled />' +
          '<div class="form-text">Se toma automáticamente del número conectado en <strong>Conexión QR y Motor IA</strong> para que el portal público siempre apunte al bot activo.</div>' +
        '</div>' +
        '<div class="row g-2 mb-3 small">' +
          '<div class="col-6"><label class="form-label fw-semibold">Color primario</label><input type="color" id="brPrimary" class="form-control form-control-color w-100" value="' + esc(org.brand_primary || '#10b981') + '" /></div>' +
          '<div class="col-6"><label class="form-label fw-semibold">Fondo público</label><input type="color" id="brBg" class="form-control form-control-color w-100" value="' + esc(org.brand_bg || '#f8fafc') + '" /></div>' +
        '</div>' +
        '<div class="mb-3 small"><label class="form-label fw-semibold">Subir Logo (PNG/JPG — se comprime automáticamente a 512px)</label><input type="file" id="brLogoFile" accept="image/*" class="form-control form-control-sm" /></div>' +
        '<button class="btn bn-btn-primary btn-sm w-100" id="btnSaveBrand">Guardar Marca</button>' +
      '</div></div>' +
      '<div class="col-lg-6"><div class="bn-card p-4 h-100">' +
        '<h6 class="fw-bold mb-3"><i class="bi bi-envelope-paper me-1 text-primary"></i>Correo Propio BYOK (Brevo / Resend)</h6>' +
        '<p class="small text-secondary">Configura tu propia API de correo (sin consumir la cuota diaria de Gmail). Clave actual: <strong>' + (mail.configured ? esc(mail.key_masked) : 'No configurada') + '</strong></p>' +
        '<button class="btn btn-outline-primary btn-sm" id="btnOpenOrgMail">Configurar Correo BYOK</button>' +
      '</div></div>' +
    '</div>';

  document.getElementById('brLogoFile').onchange = async function (ev) {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    try {
      const comp = await window.BotApi.compressImageFile(f, 512, '#ffffff');
      pendingLogoB64 = comp.base64;
      window.BotApp.toast('Logo optimizado (' + comp.width + 'x' + comp.height + 'px). Pulsa Guardar Marca.');
    } catch (e) { window.BotApp.toast(e.message); }
  };

  document.getElementById('btnSaveBrand').onclick = async function () {
    try {
      const r = await window.BotApi.post('org_update_branding', {
        org_id: org.org_id,
        nombre: document.getElementById('brNombre').value.trim(),
        public_tagline: document.getElementById('brTagline').value.trim(),
        brand_primary: document.getElementById('brPrimary').value,
        brand_bg: document.getElementById('brBg').value,
        logo_base64: pendingLogoB64,
        logo_mime: 'image/png'
      }, { useTenantShard: true });
      window.BotApp.toast(r.message);
      renderOrgAdmin($app);
    } catch (e) { window.BotApp.toast('Error: ' + e.message); }
  };

  document.getElementById('btnOpenOrgMail').onclick = function () {
    openMailByokModal(mail, org.org_id, function () { renderOrgAdmin($app); });
  };
}

  function openMailByokModal(cfg, scope, onDone) {
    window.BotApp.openModal(
      'Correo BYOK (' + (scope === 'PLATFORM' ? 'Plataforma' : 'Organización') + ')',
      '<div class="row g-3 small">' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Proveedor</label><select id="mbProv" class="form-select form-select-sm"><option value="brevo">Brevo (300/día gratis)</option><option value="resend">Resend (3.000/mes)</option></select></div>' +
        '<div class="col-md-8"><label class="form-label fw-semibold">API Key</label><input type="password" id="mbKey" class="form-control form-control-sm font-monospace" placeholder="' + (cfg && cfg.configured ? ('Guardada: ' + esc(cfg.key_masked)) : 'xkeysib-... o re_...') + '" /></div>' +
        '<div class="col-md-6"><label class="form-label fw-semibold">Remitente (From Email)</label><input type="email" id="mbFrom" class="form-control form-control-sm" value="' + esc((cfg && cfg.from_email) || '') + '" /></div>' +
        '<div class="col-md-6"><label class="form-label fw-semibold">Nombre Remitente</label><input id="mbName" class="form-control form-control-sm" value="' + esc((cfg && cfg.from_name) || 'BotNexo') + '" /></div>' +
        '<div class="col-12"><label class="form-label fw-semibold">Correo destino de notificaciones</label><input type="email" id="mbNotify" class="form-control form-control-sm" value="' + esc((cfg && cfg.notify_email) || '') + '" /></div>' +
      '</div>',
      '<button class="btn btn-outline-primary btn-sm" id="btnMbTest">Enviar prueba</button>' +
      '<button class="btn bn-btn-primary btn-sm" id="btnMbSave">Guardar</button>'
    );
    document.getElementById('mbProv').value = (cfg && cfg.provider) || 'brevo';

    document.getElementById('btnMbSave').onclick = async function () {
      try {
        const r = await window.BotApi.post('org_save_mail_byok', {
          scope: scope,
          org_id: scope === 'PLATFORM' ? '' : scope,
          provider: document.getElementById('mbProv').value,
          api_key: document.getElementById('mbKey').value.trim(),
          from_email: document.getElementById('mbFrom').value.trim(),
          from_name: document.getElementById('mbName').value.trim(),
          notify_email: document.getElementById('mbNotify').value.trim()
        });
        window.BotApp.toast(r.message);
        window.BotApp.closeModal();
        if (onDone) onDone();
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };

    document.getElementById('btnMbTest').onclick = async function () {
      try {
        const r = await window.BotApi.post('org_test_mail_byok', {
          scope: scope,
          org_id: scope === 'PLATFORM' ? '' : scope,
          to: document.getElementById('mbNotify').value.trim()
        });
        window.BotApp.toast(r.message);
      } catch (e) { window.BotApp.toast('Error: ' + e.message); }
    };
  }

  function renderTabEquipo($el, $app) {
    const team = orgData.team || [];
    const cards = team.map(function (m, idx) {
      return '<div class="col-md-6 col-lg-4"><div class="bn-card p-3 h-100 d-flex flex-column justify-content-between">' +
        '<div><div class="d-flex justify-content-between align-items-center mb-1"><strong class="small">' + esc(m.nombre) + '</strong><span class="badge text-bg-light border">' + esc(m.role) + '</span></div>' +
        '<div class="small text-secondary">' + esc(m.puesto) + '</div>' +
        '<div class="small mt-1">' + esc(m.email) + '</div>' +
        '<div class="small text-secondary mt-1">MFA: ' + (m.mfa_enabled ? 'Activo' : 'Pendiente') + ' · <strong>' + (m.activo ? 'ACTIVO' : 'INACTIVO') + '</strong></div></div>' +
        '<div class="d-flex gap-2 mt-3"><button class="btn btn-outline-secondary btn-sm flex-fill" data-ed-mem="' + idx + '">Editar</button></div>' +
      '</div></div>';
    }).join('');

    $el.innerHTML =
      '<div class="d-flex justify-content-between align-items-center mb-3"><div><h6 class="fw-bold mb-0">Colaboradores (' + team.filter(function (x) { return x.activo; }).length + ' / ' + orgData.license.max_usuarios + ')</h6></div><button class="btn bn-btn-primary btn-sm" id="btnAddMem">+ Agregar Colaborador</button></div>' +
      '<div class="row g-3">' + cards + '</div>';

    const openMem = function (m) {
      window.BotApp.openModal(
        m ? 'Editar Colaborador' : 'Nuevo Colaborador',
        '<div class="row g-3 small">' +
          '<div class="col-md-6"><label class="form-label fw-semibold">Nombre *</label><input id="mmNom" class="form-control form-control-sm" value="' + esc(m ? m.nombre : '') + '" /></div>' +
          '<div class="col-md-6"><label class="form-label fw-semibold">Puesto</label><input id="mmPue" class="form-control form-control-sm" value="' + esc(m ? m.puesto : 'Operador') + '" /></div>' +
          '<div class="col-md-6"><label class="form-label fw-semibold">Correo *</label><input type="email" id="mmMail" class="form-control form-control-sm" value="' + esc(m ? m.email : '') + '" ' + (m ? 'readonly' : '') + ' /></div>' +
          '<div class="col-md-3"><label class="form-label fw-semibold">Rol RBAC</label><select id="mmRol" class="form-select form-select-sm"><option value="operator">operator</option><option value="admin">admin</option><option value="viewer">viewer</option></select></div>' +
          '<div class="col-md-3"><label class="form-label fw-semibold">Estado</label><select id="mmAct" class="form-select form-select-sm"><option value="SI">Activo</option><option value="NO">Bloqueado</option></select></div>' +
          '<div class="col-12"><label class="form-label fw-semibold">Contraseña (opcional para cambiar o autogenerar)</label><input type="password" id="mmPwd" class="form-control form-control-sm" placeholder="Mínimo 8 caracteres" /></div>' +
        '</div>',
        '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn bn-btn-primary btn-sm" id="btnSaveMem">Guardar</button>'
      );
      if (m) {
        document.getElementById('mmRol').value = m.role;
        document.getElementById('mmAct').value = m.activo ? 'SI' : 'NO';
      }
      document.getElementById('btnSaveMem').onclick = async function () {
        const payloadNombre = document.getElementById('mmNom').value.trim();
        const payloadEmail = document.getElementById('mmMail').value.trim();
        try {
          const r = await window.BotApi.post('org_save_member', {
            org_id: orgData.organization.org_id,
            nombre: payloadNombre,
            puesto: document.getElementById('mmPue').value.trim(),
            email: payloadEmail,
            role: document.getElementById('mmRol').value,
            activo: document.getElementById('mmAct').value === 'SI',
            password: document.getElementById('mmPwd').value.trim()
          });
          window.BotApp.closeModal();
          renderOrgAdmin($app);
          if (r.temp_password) {
            setTimeout(function () {
              showCredentialsModal({
                title: 'Colaborador creado',
                subtitle: payloadNombre || 'Nuevo miembro',
                empresa: orgData.organization.nombre,
                slug: orgData.organization.slug,
                nombre: payloadNombre,
                email: payloadEmail,
                tempPassword: r.temp_password
              });
            }, 250);
          } else {
            window.BotApp.toast('Equipo actualizado.');
          }
        } catch (e) { window.BotApp.toast('Error: ' + e.message); }
      };
    };

    document.getElementById('btnAddMem').onclick = function () { openMem(null); };
    $el.querySelectorAll('[data-ed-mem]').forEach(function (b) {
      b.onclick = function () { openMem(team[Number(b.getAttribute('data-ed-mem'))]); };
    });
  }

  window.BotAdminViews = {
    renderPlatformConsole: renderPlatformConsole,
    renderOrgAdmin: renderOrgAdmin
  };
})();
