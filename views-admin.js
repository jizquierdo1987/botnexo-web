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
    gemini: ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-pro-latest'],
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
          '<td class="small">' + (o.solo_byok_ia === 'SI' ? '<span class="badge text-bg-warning text-dark">Solo BYOK</span>' : (o.permitir_byok_ia === 'SI' ? '<span class="badge text-bg-primary">BYOK</span>' : '<span class="badge text-bg-light border">Servidor</span>')) + '</td>' +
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
              '<button class="btn btn-outline-secondary btn-sm" id="btnPlatRefresh" title="Actualizar datos"><i class="bi bi-arrow-clockwise"></i></button>' +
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

      document.getElementById('btnPlatRefresh').onclick = function () {
        if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
        renderPlatformConsole($app);
      };
      document.getElementById('btnNewOrg').onclick = function () {
        openProvisionModal(null, data.plans, function () {
          if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
          return renderPlatformConsole($app);
        });
      };
      document.getElementById('btnPlatMail').onclick = function () {
        openMailByokModal(data.mail_byok, 'PLATFORM', function () {
          if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
          renderPlatformConsole($app);
        });
      };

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
        '<div class="col-md-4"><label class="form-label fw-semibold">Rubro</label><select id="prRubro" class="form-select form-select-sm"><option value="telecom">Telecom / ISP</option><option value="salud">Hospital / Clínica</option><option value="oficina">Oficina / Servicios</option><option value="comercio">Comercio / Tienda</option><option value="bingos">Bingos y Eventos</option></select></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">País</label><select id="prPais" class="form-select form-select-sm">' + countryOpts + '</select></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Plan</label><select id="prPlan" class="form-select form-select-sm">' + planOpts + '</select></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Vencimiento</label><input type="date" id="prVence" class="form-control form-control-sm" value="2027-02-28" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">WhatsApp del Bot</label><input id="prWa" class="form-control form-control-sm" value="' + esc(fromReq ? fromReq.whatsapp : '') + '" placeholder="5939..." /></div>' +
        '<div class="col-md-4 d-flex flex-column justify-content-end gap-1">' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="prByok" checked /><label class="form-check-label fw-semibold" for="prByok">Permitir IA BYOK</label></div>' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="prSoloByok" /><label class="form-check-label fw-bold text-warning-emphasis" for="prSoloByok">Solo IA propia (sin OpenAI servidor)</label></div>' +
        '</div>' +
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
    document.getElementById('prSoloByok').onchange = function () {
      if (this.checked) document.getElementById('prByok').checked = true;
    };
    document.getElementById('prByok').onchange = function () {
      if (!this.checked) document.getElementById('prSoloByok').checked = false;
    };

    document.getElementById('btnDoProvision').onclick = async function () {
      const btn = this;
      btn.disabled = true;
      btn.textContent = 'Provisionando...';
      try {
        const pCode = document.getElementById('prPais').value;
        const cMeta = I18n.getCountry(pCode);
        const soloByok = document.getElementById('prSoloByok').checked;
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
          permitir_byok_ia: (soloByok || document.getElementById('prByok').checked) ? 'SI' : 'NO',
          solo_byok_ia: soloByok ? 'SI' : 'NO',
          owner_email: document.getElementById('prEmail').value.trim(),
          owner_nombre: document.getElementById('prOwnerName').value.trim(),
          owner_password: document.getElementById('prPwd').value.trim(),
          sheet_id: document.getElementById('prSheetId').value.trim()
        });
        if (fromReq) {
          await window.BotApi.post('platform_update_request', { solicitud_id: fromReq.solicitud_id, estado: 'APROBADA' });
        }
        const orgNombre = document.getElementById('prNombre').value.trim();
        const orgSlug = document.getElementById('prSlug').value.trim();
        const ownerName = document.getElementById('prOwnerName').value.trim() || 'Propietario';
        const ownerEmail = document.getElementById('prEmail').value.trim();
        window.BotApp.closeModal();
        if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
        window.BotApp.toast('Organización "' + orgNombre + '" creada con éxito.');
        if (typeof onDone === 'function') await onDone();
        setTimeout(function () {
          showCredentialsModal({
            title: 'Organización provisionada',
            subtitle: orgNombre,
            empresa: orgNombre,
            slug: orgSlug,
            nombre: ownerName,
            email: ownerEmail,
            tempPassword: res.owner && res.owner.temp_password ? res.owner.temp_password : ''
          });
        }, 250);
      } catch (e) {
        btn.disabled = false;
        btn.textContent = 'Crear Organización';
        window.BotApp.toast('Error: ' + e.message);
      }
    };
  }

  function openEditOrgModal(org, plans, onDone) {
    const isSoloByok = String(org.solo_byok_ia || 'NO').toUpperCase() === 'SI';
    window.BotApp.openModal(
      'Licencia y Configuración — ' + org.nombre,
      '<div class="row g-3 small">' +
        '<div class="col-md-6"><label class="form-label fw-semibold">Empresa</label><input id="eoNombre" class="form-control form-control-sm" value="' + esc(org.nombre) + '" /></div>' +
        '<div class="col-md-3"><label class="form-label fw-semibold">Estado</label><select id="eoEstado" class="form-select form-select-sm"><option value="ACTIVO">ACTIVO</option><option value="SUSPENDIDO">SUSPENDIDO</option></select></div>' +
        '<div class="col-md-3"><label class="form-label fw-semibold">Vencimiento</label><input type="date" id="eoVence" class="form-control form-control-sm" value="' + esc(org.fecha_vencimiento) + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Máx. usuarios</label><input type="number" id="eoUsers" class="form-control form-control-sm" value="' + esc(org.max_usuarios) + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Tope tokens/mes</label><input type="number" id="eoTokens" class="form-control form-control-sm" value="' + esc(org.max_tokens_mes) + '" /></div>' +
        '<div class="col-md-4"><label class="form-label fw-semibold">Rubro</label><select id="eoRubro" class="form-select form-select-sm"><option value="telecom">Telecom / ISP</option><option value="salud">Hospital / Clínica</option><option value="oficina">Oficina / Servicios</option><option value="comercio">Comercio / Tienda</option><option value="bingos">Bingos y Eventos</option></select></div>' +
        '<div class="col-12 d-flex flex-wrap gap-3">' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="eoVoz"' + (org.notas_voz !== 'NO' ? ' checked' : '') + ' /><label class="form-check-label" for="eoVoz">Notas de voz</label></div>' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="eoByok"' + ((org.permitir_byok_ia === 'SI' || isSoloByok) ? ' checked' : '') + ' /><label class="form-check-label fw-bold text-primary" for="eoByok">Permitir IA BYOK</label></div>' +
          '<div class="form-check"><input class="form-check-input" type="checkbox" id="eoSoloByok"' + (isSoloByok ? ' checked' : '') + ' /><label class="form-check-label fw-bold text-warning-emphasis" for="eoSoloByok">Solo IA propia (bloquear OpenAI servidor)</label></div>' +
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
    document.getElementById('eoSoloByok').onchange = function () {
      if (this.checked) document.getElementById('eoByok').checked = true;
    };
    document.getElementById('eoByok').onchange = function () {
      if (!this.checked) document.getElementById('eoSoloByok').checked = false;
    };

    document.getElementById('btnSaveOrgMaster').onclick = async function () {
      try {
        const soloByok = document.getElementById('eoSoloByok').checked;
        const res = await window.BotApi.post('platform_update_org', {
          org_id: org.org_id,
          nombre: document.getElementById('eoNombre').value.trim(),
          estado: document.getElementById('eoEstado').value,
          fecha_vencimiento: document.getElementById('eoVence').value,
          max_usuarios: Number(document.getElementById('eoUsers').value),
          max_tokens_mes: Number(document.getElementById('eoTokens').value),
          rubro: document.getElementById('eoRubro').value,
          notas_voz: document.getElementById('eoVoz').checked,
          permitir_byok_ia: soloByok || document.getElementById('eoByok').checked,
          solo_byok_ia: soloByok,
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


  function openQuickGuideModal($app) {
    if (!orgData || !orgData.organization) return;
    const org = orgData.organization;
    const sys = orgData.system || {};
    const cfg = window.BOTNEXO_CONFIG || {};
    const role = (orgData.user && orgData.user.role) || '';
    const isAdmin = ['platform_owner', 'owner', 'admin'].indexOf(role) !== -1;
    const isCreator = role === 'platform_owner';
    const rubro = String(org.rubro || 'telecom').toLowerCase();
    const isTelecom = rubro === 'telecom';
    const isSalud = rubro === 'salud';
    const isBingos = rubro === 'bingos';
    const ind = window.BotI18n.getIndustry(rubro);

    const linkedWa = String(sys.numero_vinculado || org.whatsapp_number || '').replace(/[^\d]/g, '');
    const waLink = linkedWa
      ? ('https://wa.me/' + linkedWa + '?text=' + encodeURIComponent('Hola ' + org.nombre + ', quiero probar el asistente.'))
      : '';

    const videoUrl = isTelecom
      ? (cfg.DEMO_VIDEO_URL_ISP || cfg.DEMO_VIDEO_URL || '')
      : (isSalud ? (cfg.DEMO_VIDEO_URL_SALUD || cfg.DEMO_VIDEO_URL || '') : (cfg.DEMO_VIDEO_URL || ''));

    const commands = isTelecom
      ? [
          { cmd: '/cobertura', desc: 'Verifica cobertura por pin GPS contra Cajas NAP y registra demanda', zero: true },
          { cmd: '/contratar', desc: 'Captura solicitud de instalación con ubicación GPS', zero: true },
          { cmd: '/cuenta', desc: 'Consulta saldo pendiente, plan y fecha de corte', zero: true },
          { cmd: '/pagar', desc: 'Envía foto de comprobante de pago y referencia', zero: true },
          { cmd: '/soporte', desc: 'Genera ticket técnico con pin GPS para cuadrillas', zero: true },
          { cmd: '/agente', desc: 'Deriva la conversación a un asesor humano', zero: true }
        ]
      : (isSalud
        ? [
            { cmd: '/cita', desc: 'Agenda una cita médica con especialidad y horario', zero: true },
            { cmd: '/consulta', desc: 'Resultados, preparación de exámenes o reagendamiento', zero: true },
            { cmd: '/informe', desc: 'Consulta estado de paciente hospitalizado con PIN', zero: true },
            { cmd: '/quirofano', desc: 'Agenda y solicitud de quirófanos (médicos acreditados)', zero: true },
            { cmd: '/recepcion', desc: 'Contacto directo con recepción o admisión humana', zero: true }
          ]
        : (isBingos
          ? [
              { cmd: '/comprar', desc: 'Compra guiada de cartones con catálogo en vivo de BingoPro', zero: true },
              { cmd: '/pedido', desc: 'Consulta estado del pedido o enlace de descarga del PDF', zero: true },
              { cmd: 'Foto de comprobante', desc: 'Visión IA (BYOK) lee banco/monto/referencia y crea el pedido', zero: false },
              { cmd: 'PENDIENTES', desc: '(Admin) Lista pedidos online pendientes de aprobación', zero: true },
              { cmd: 'APROBAR <id>', desc: '(Admin) Aprueba, genera PDF y lo envía al comprador', zero: true },
              { cmd: 'RECHAZAR <id> <motivo>', desc: '(Admin) Rechaza y avisa automáticamente al comprador', zero: true }
            ]
          : [
              { cmd: '/contratar', desc: 'Inicia solicitud comercial (' + ind.queues.Ventas + ')', zero: true },
              { cmd: '/soporte', desc: 'Registra caso o trámite (' + ind.queues.Reparaciones + ')', zero: true },
              { cmd: '/agente', desc: 'Deriva a atención humana (' + ind.queues.Agente + ')', zero: true }
            ]));

    const adminCommands = isAdmin
      ? [
          { cmd: '/estado', desc: 'Diagnóstico del bot, licencia, motor IA y módulos activos', zero: true },
          { cmd: '/actualizar', desc: 'Recarga al instante Base de Conocimiento, abonados y NAPs', zero: true }
        ]
      : [];

    const steps = isTelecom
      ? [
          {
            n: '1',
            title: 'Atención IA 24/7 (texto o nota de voz)',
            text: 'Pregunta al bot por planes, velocidades o precios y revisa el historial agrupado por cliente.',
            tab: 'chats',
            tabLabel: 'Ver Conversaciones IA'
          },
          {
            n: '2',
            title: 'Cobertura GPS y Mapa de Cajas NAP',
            text: 'Envía /cobertura + tu pin GPS en WhatsApp y visualiza las cajas NAP con semáforo de ocupación y Radar de Demanda.',
            tab: 'isp_ops',
            tabLabel: 'Abrir Operaciones ISP'
          },
          {
            n: '3',
            title: 'Saldo (/cuenta) y Cobranza (/pagar)',
            text: 'Consulta saldo, envía cualquier imagen de prueba con /pagar y apruébala en 1 clic en Cobranza para recibir el recibo automático.',
            tab: 'isp_ops',
            tabLabel: 'Ir a Cobranza'
          },
          {
            n: '4',
            title: 'Soporte técnico, Bodega FTTH y Escáner ONT',
            text: 'Reporta una falla con /soporte + GPS, despacha la orden al técnico y cierra el ticket devengando materiales y escaneando la serie ONT.',
            tab: 'isp_ops',
            tabLabel: 'Ir a Tickets / ONTs'
          }
        ]
      : (isSalud
        ? [
            { n: '1', title: 'Consultas IA y guardrails clínicos', text: 'Pregunta por especialidades, horarios o seguros en texto o voz.', tab: 'chats', tabLabel: 'Conversaciones IA' },
            { n: '2', title: 'Agendamiento de citas (/cita)', text: 'Completa una solicitud y gestiónala desde la cola de Citas Médicas.', tab: 'tickets', tabLabel: 'Ver Citas' },
            { n: '3', title: 'Quirófanos e Informes con PIN', text: 'Administra salas, médicos acreditados y pacientes encamados.', tab: 'quirofanos', tabLabel: 'Quirófanos' }
          ]
        : (isBingos
          ? [
              { n: '1', title: 'Conecta BingoPro', text: 'Ingresa URL /exec, Código Org, BOT_API_KEY y WhatsApp Admin en Conexión BingoPro y pulsa Probar Conexión.', tab: 'bingo_ops', tabLabel: 'Conexión BingoPro' },
              { n: '2', title: 'Configura Conocimiento + IA BYOK', text: 'Carga reglas, premios y link del en vivo en Base de Conocimiento y activa tu Motor IA.', tab: isAdmin ? 'conocimiento' : 'resumen', tabLabel: isAdmin ? 'Base de Conocimiento' : 'Resumen' },
              { n: '3', title: 'Ventas 24/7 y Aprobación por WhatsApp', text: 'El comprador envía su comprobante, el bot lo reenvía al admin y con APROBAR <id> entrega el PDF automático.', tab: 'chats', tabLabel: 'Conversaciones IA' }
            ]
          : [
              { n: '1', title: 'Consultas IA 24/7', text: 'Pregunta al bot sobre servicios, precios y horarios (texto o nota de voz).', tab: 'chats', tabLabel: 'Conversaciones IA' },
              { n: '2', title: 'Solicitudes y Mapa GPS', text: 'Registra un pedido o caso con ubicación y revísalo en la cola y el Mapa GPS.', tab: 'tickets', tabLabel: 'Ver Solicitudes' },
              { n: '3', title: 'Editor de Conocimiento', text: 'Actualiza precios o promociones sin programar y aplica en segundos.', tab: isAdmin ? 'conocimiento' : 'resumen', tabLabel: isAdmin ? 'Base de Conocimiento' : 'Resumen' }
            ]));

    const topBarHtml =
      '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 px-3 rounded-3 mb-3 border" style="background:#f8fafc;">' +
        '<div class="small">' +
          '<div class="fw-bold text-dark">' + esc(org.nombre) + ' · <span class="text-success">' + esc(ind.label) + '</span></div>' +
          '<div class="text-secondary" style="font-size:12px;">' +
            (linkedWa ? ('WhatsApp Bot conectado: <strong class="font-monospace">+' + esc(linkedWa) + '</strong>') : 'Aún sin número de WhatsApp vinculado') +
          '</div>' +
        '</div>' +
        '<div class="d-flex flex-wrap gap-2">' +
          (waLink ? '<a href="' + waLink + '" target="_blank" rel="noopener" class="btn btn-success btn-sm fw-semibold"><i class="bi bi-whatsapp me-1"></i>Probar Bot</a>' : '') +
          (videoUrl ? '<a href="' + esc(videoUrl) + '" target="_blank" rel="noopener" class="btn btn-danger btn-sm fw-semibold"><i class="bi bi-play-circle-fill me-1"></i>Video Recorrido (3 min)</a>' : '') +
        '</div>' +
      '</div>';

    const stepsHtml =
      '<div class="mb-3">' +
        '<div class="fw-bold small mb-2"><i class="bi bi-rocket-takeoff-fill text-success me-1"></i>Pruebas rápidas recomendadas (5 minutos)</div>' +
        '<div class="d-flex flex-column gap-2">' +
          steps.map(function (st) {
            return '<div class="p-2 px-3 rounded-3 border d-flex flex-wrap justify-content-between align-items-center gap-2 bg-white">' +
              '<div class="small" style="flex:1;min-width:220px;">' +
                '<div class="fw-bold text-dark"><span class="badge text-bg-success rounded-pill me-1">' + st.n + '</span>' + esc(st.title) + '</div>' +
                '<div class="text-secondary" style="font-size:12px;">' + esc(st.text) + '</div>' +
              '</div>' +
              '<button type="button" class="btn btn-outline-dark btn-sm py-0 px-2 text-nowrap" data-guide-go="' + esc(st.tab) + '">' + esc(st.tabLabel) + ' <i class="bi bi-arrow-right-short"></i></button>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    const renderCmdItem = function (item) {
      return '<div class="col-md-6">' +
        '<div class="p-2 rounded-3 border h-100 d-flex justify-content-between align-items-start gap-2" style="background:#f8fafc;">' +
          '<div class="small">' +
            '<div class="d-flex align-items-center gap-1">' +
              '<code class="fw-bold text-success">' + esc(item.cmd) + '</code>' +
              (item.zero ? '<span class="badge text-bg-light border text-secondary" style="font-size:10px;">0 tokens</span>' : '') +
            '</div>' +
            '<div class="text-secondary mt-1" style="font-size:11.5px;line-height:1.3;">' + esc(item.desc) + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-light border btn-sm py-0 px-1" data-guide-copy="' + esc(item.cmd) + '" title="Copiar comando"><i class="bi bi-clipboard"></i></button>' +
        '</div>' +
      '</div>';
    };

    const cmdsHtml =
      '<div class="mb-3">' +
        '<div class="fw-bold small mb-2"><i class="bi bi-terminal-fill text-primary me-1"></i>Comandos directos en WhatsApp (clic para copiar)</div>' +
        '<div class="row g-2">' + commands.map(renderCmdItem).join('') + '</div>' +
        (adminCommands.length
          ? '<div class="small fw-semibold text-secondary mt-2 mb-1">Comandos solo para administradores:</div>' +
            '<div class="row g-2">' + adminCommands.map(renderCmdItem).join('') + '</div>'
          : '') +
      '</div>';

    const tipsHtml = isAdmin
      ? '<div class="alert alert-warning py-2 px-3 small mb-0">' +
          '<i class="bi bi-shield-exclamation me-1"></i><strong>Cuidado de sesión activa:</strong> si WhatsApp ya aparece <strong>En Línea</strong>, evita pulsar <em>Nuevo QR (Cerrar sesión)</em> o eliminar la API Key en <em>Conexión QR y Motor IA</em> salvo que vayas a vincular otro número.' +
          (isCreator && !videoUrl ? '<div class="mt-1 text-secondary" style="font-size:11px;">Tip Creador: agrega <code>DEMO_VIDEO_URL: "https://youtu.be/..."</code> en <code>config.js</code> para mostrar automáticamente el botón del video recorrido aquí.</div>' : '') +
        '</div>'
      : '';

    const shareLines = [
      '📘 *Guía Rápida — ' + org.nombre + '*',
      waLink ? ('🤖 Bot WhatsApp: https://wa.me/' + linkedWa) : '',
      '🖥️ Panel Admin: ' + window.location.origin + '/login?org=' + encodeURIComponent(org.slug),
      videoUrl ? ('🎥 Video recorrido: ' + videoUrl) : '',
      '',
      '*Comandos disponibles en WhatsApp:*'
    ].concat(commands.map(function (c) {
      return '• *' + c.cmd + '* — ' + c.desc;
    })).filter(function (l) { return l !== ''; }).join('\n');

    window.BotApp.openModal(
      'Guía Rápida de Uso — ' + org.nombre,
      topBarHtml + stepsHtml + cmdsHtml + tipsHtml,
      '<button type="button" class="btn btn-outline-success btn-sm fw-semibold" id="btnGuideCopyShare"><i class="bi bi-whatsapp me-1"></i>Copiar resumen para WhatsApp</button>' +
      '<button type="button" class="btn bn-btn-primary btn-sm" data-bs-dismiss="modal">Entendido</button>'
    );

    document.querySelectorAll('[data-guide-copy]').forEach(function (btn) {
      btn.onclick = function () {
        const val = btn.getAttribute('data-guide-copy');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(function () {
            window.BotApp.toast('Comando copiado: ' + val);
          }).catch(function () {
            window.BotApp.toast('Comando: ' + val);
          });
        } else {
          window.BotApp.toast('Comando: ' + val);
        }
      };
    });

    document.querySelectorAll('[data-guide-go]').forEach(function (btn) {
      btn.onclick = function () {
        const targetTab = btn.getAttribute('data-guide-go');
        window.BotApp.closeModal();
        if (targetTab) {
          adminTab = targetTab;
          drawOrgShell($app);
        }
      };
    });

    const btnCopyShare = document.getElementById('btnGuideCopyShare');
    if (btnCopyShare) {
      btnCopyShare.onclick = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareLines).then(function () {
            window.BotApp.toast('Guía rápida copiada para pegar en WhatsApp.');
          }).catch(function () {
            window.BotApp.toast('No se pudo copiar automáticamente.');
          });
        }
      };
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

    const isSalud = String(org.rubro || '').toLowerCase() === 'salud';
    const isTelecom = String(org.rubro || '').toLowerCase() === 'telecom';
    const isBingos = String(org.rubro || '').toLowerCase() === 'bingos';
    if (!isTelecom && adminTab === 'isp_ops') adminTab = 'resumen';
    if (!isBingos && adminTab === 'bingo_ops') adminTab = 'resumen';
    if (isSalud && adminTab === 'mapa') adminTab = 'quirofanos';
    if (!isSalud && adminTab === 'quirofanos') adminTab = 'mapa';
    if (isBingos && adminTab === 'mapa') adminTab = 'bingo_ops';

    const tabs = [
      { id: 'resumen', label: 'Resumen', icon: 'bi-grid' },
      { id: 'tickets', label: ind.queues.Ventas + ' y ' + ind.queues.Reparaciones, icon: 'bi-kanban' },
      { id: 'chats', label: 'Conversaciones IA', icon: 'bi-chat-dots' },
      isSalud
        ? { id: 'quirofanos', label: 'Quirófanos y Médicos', icon: 'bi-hospital' }
        : (isBingos
          ? { id: 'bingo_ops', label: 'Conexión BingoPro', icon: 'bi-ticket-perforated' }
          : { id: 'mapa', label: 'Mapa GPS', icon: 'bi-geo-alt' })
    ];
    if (isTelecom) {
      tabs.splice(2, 0, { id: 'isp_ops', label: 'Operaciones ISP', icon: 'bi-router' });
    }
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
            '<button type="button" class="btn btn-outline-primary btn-sm fw-semibold" id="btnOrgGuide" title="Guía Rápida y comandos de WhatsApp"><i class="bi bi-question-circle me-1"></i>Guía</button>' +
            '<a href="/o/' + esc(org.slug) + '" data-link class="btn btn-outline-success btn-sm"><i class="bi bi-box-arrow-up-right me-1"></i>Portal</a>' +
            '<button class="btn btn-outline-secondary btn-sm" id="btnOrgRefresh" title="Actualizar panel"><i class="bi bi-arrow-clockwise"></i></button>' +
          '</div>' +
        '</div>' +
        '<div class="d-flex gap-1 overflow-x-auto pb-2 mb-3 border-bottom">' +
          tabs.map(function (tb) {
            return '<button type="button" class="bn-pill-tab ' + (adminTab === tb.id ? 'active' : '') + '" data-adm-tab="' + tb.id + '"><i class="bi ' + tb.icon + ' me-1"></i>' + esc(tb.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div id="adminTabContent"></div>' +
      '</div>';

    const btnGuide = document.getElementById('btnOrgGuide');
    if (btnGuide) {
      btnGuide.onclick = function () { openQuickGuideModal($app); };
    }
    document.getElementById('btnOrgRefresh').onclick = function () {
      if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
      renderOrgAdmin($app);
    };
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
    else if (adminTab === 'quirofanos') {
      if (window.BotQuirofanosUI && window.BotQuirofanosUI.render) {
        window.BotQuirofanosUI.render($body, orgData);
      } else {
        $body.innerHTML = '<div class="alert alert-warning small">El módulo de Quirófanos no se cargó correctamente. Recarga la página con Cmd/Ctrl + Shift + R.</div>';
      }
    }
    else if (adminTab === 'mapa') renderTabMapa($body);
    else if (adminTab === 'conexion') renderTabConexion($body, $app);
    else if (adminTab === 'conocimiento') renderTabConocimiento($body, $app);
    else if (adminTab === 'marca') renderTabMarca($body, $app);
    else if (adminTab === 'equipo') renderTabEquipo($body, $app);
    else if (adminTab === 'isp_ops') {
      if (window.BotIspUI && window.BotIspUI.render) {
        window.BotIspUI.render($body, orgData);
      } else {
        $body.innerHTML = '<div class="alert alert-warning small">El módulo de Operaciones ISP no se cargó correctamente. Recarga la página con Cmd/Ctrl + Shift + R.</div>';
      }
    }
    else if (adminTab === 'bingo_ops') {
      if (window.BotBingoUI && window.BotBingoUI.render) {
        window.BotBingoUI.render($body, orgData);
      } else {
        $body.innerHTML = '<div class="alert alert-warning small">El módulo de Bingos no se cargó correctamente. Recarga la página con Cmd/Ctrl + Shift + R.</div>';
      }
    }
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

  function parseTicketTimeMs(str) {
    const s = String(str || '').trim();
    if (!s) return 0;
    const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (dmy) {
      return new Date(
        Number(dmy[3]),
        Number(dmy[2]) - 1,
        Number(dmy[1]),
        Number(dmy[4] || 0),
        Number(dmy[5] || 0),
        Number(dmy[6] || 0)
      ).getTime();
    }
    const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (ymd) {
      return new Date(
        Number(ymd[1]),
        Number(ymd[2]) - 1,
        Number(ymd[3]),
        Number(ymd[4] || 0),
        Number(ymd[5] || 0),
        Number(ymd[6] || 0)
      ).getTime();
    }
    const ts = Date.parse(s);
    return Number.isFinite(ts) ? ts : 0;
  }

  function renderTabTickets($el, $app) {
    const ind = window.BotI18n.getIndustry(orgData.organization.rubro);
    const mapKey = { Ventas: 'ventas', Reparaciones: 'reparaciones', Agente: 'agente' };
    const list = (orgData.tables[mapKey[ticketQueue]] || [])
      .filter(function (it) {
        const st = String(it.estado || it.status || 'Pendiente').toLowerCase();
        const asg = String(it.atendido || it.usuario || '').trim();
        if (ticketFilter === 'pendientes') return st.indexOf('atendid') === -1 && st.indexOf('cerrad') === -1 && st.indexOf('instalad') === -1;
        if (ticketFilter === 'sin_asignar') return !asg;
        return true;
      })
      .slice()
      .sort(function (a, b) {
        const ta = parseTicketTimeMs(a.fecha);
        const tb = parseTicketTimeMs(b.fecha);
        if (tb !== ta) return tb - ta;
        return Number(b._rowNumber || 0) - Number(a._rowNumber || 0);
      });

    const rowsHtml = list.slice(0, 100).map(function (it, idx) {
      const st = it.estado || it.status || 'Pendiente';
      const asgLabel = String(it.atendido || it.usuario || '').trim() || 'Sin asignar';
      const phone = String(it.telefono || it.contacto || '').replace(/[^\d]/g, '');
      const wa = phone ? ('https://wa.me/' + phone) : '';
      return '<tr>' +
        '<td class="small text-secondary text-nowrap">' + esc(it.fecha) + '</td>' +
        '<td><div class="fw-semibold small">' + esc(it.nombre || 'Sin nombre') + '</div><div class="small text-secondary">' + esc(it.cedula || it.suscriptor || '-') + ' · ' + esc(it.contacto || it.telefono) + '</div></td>' +
        '<td class="small">' + (it.plan_interes ? '<strong>' + esc(it.plan_interes) + ':</strong> ' : '') + esc(it.observaciones || '-') + (it.direccion ? '<div class="text-secondary">' + esc(it.direccion) + '</div>' : '') + '</td>' +
        '<td class="small"><span class="badge text-bg-light border">' + esc(st) + '</span><div class="text-secondary">' + esc(asgLabel) + '</div></td>' +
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
        const curSt = it.estado || it.status || 'Pendiente';
        window.BotApp.openModal(
          'Gestionar Solicitud — ' + (it.nombre || ''),
          '<div class="mb-3 small"><label class="form-label fw-semibold">Estado</label><select id="mTkSt" class="form-select form-select-sm"><option>Pendiente</option><option>En Proceso</option><option>Atendido</option><option>Cerrado</option><option>Descartado</option></select></div>' +
          '<div class="mb-2 small"><label class="form-label fw-semibold">Nota de gestión</label><textarea id="mTkNota" rows="3" class="form-control form-control-sm"></textarea></div>',
          '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn bn-btn-primary btn-sm" id="mTkSave">Guardar</button>'
        );
        const selSt = document.getElementById('mTkSt');
        if (selSt && Array.from(selSt.options).some(function (o) { return o.value === curSt; })) {
          selSt.value = curSt;
        }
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
            if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
            renderOrgAdmin($app);
          } catch (e) { window.BotApp.toast('Error: ' + e.message); }
        };
      };
    });
  }

  // ============================================================================
  // HELPERS UX PARA CONVERSACIONES IA Y MAPA GPS
  // ============================================================================
  const chatFilterState = {
    query: '',
    category: 'todas',
    status: 'todos',
    phone: 'todos',
    dateFrom: '',
    dateTo: '',
    viewMode: 'hilos', // 'hilos' | 'tabla'
    selectedPhone: ''
  };

  const mapFilterState = {
    query: '',
    status: 'todos',
    dateFrom: '',
    dateTo: '',
    types: { Ventas: true, Reparaciones: true, Agente: true },
    basemap: 'streets' // 'streets' | 'satellite'
  };

  function parseDateToYmd(str) {
    const s = String(str || '').trim();
    const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (dmy) return dmy[3] + '-' + dmy[2].padStart(2, '0') + '-' + dmy[1].padStart(2, '0');
    const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (ymd) return ymd[1] + '-' + ymd[2].padStart(2, '0') + '-' + ymd[3].padStart(2, '0');
    return '';
  }

  function formatWaHtml(text) {
    return esc(text || '')
      .replace(/^#{1,6}\s+(.+)$/gm, '<strong>$1</strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s.,;:!?)]|$)/g, '$1<strong>$2</strong>')
      .replace(/\n/g, '<br>');
  }

  function classifyConversation(c) {
    const act = String(c.accion_ia || '').toLowerCase();
    const txt = (String(c.mensaje_cliente || '') + ' ' + String(c.respuesta_bot || '')).toLowerCase();
    if (act.indexOf('quirofano') !== -1 || act.indexOf('cirugia') !== -1) {
      return { key: 'quirofano', derived: true };
    }
    if (act.indexOf('contrat') !== -1 || act.indexOf('venta') !== -1 || act.indexOf('cita') !== -1) {
      return { key: 'ventas', derived: true };
    }
    if (act.indexOf('soporte') !== -1 || act.indexOf('repara') !== -1 || act.indexOf('consulta_salud') !== -1) {
      return { key: 'soporte', derived: true };
    }
    if (act.indexOf('asesor') !== -1 || act.indexOf('agente') !== -1 || act.indexOf('recepcion') !== -1) {
      return { key: 'agente', derived: true };
    }
    if (/(quir[oó]fano|cirug[ií]a|sala quir[uú]rgica)/.test(txt)) {
      return { key: 'quirofano', derived: false };
    }
    if (/(contratar|plan|planes|megas|mbps|tarifa|precio|instalaci|cobertura|cita|agendar|pedido|comprar)/.test(txt)) {
      return { key: 'ventas', derived: false };
    }
    if (/(sin internet|falla|daño|dano|luz roja|los|lento|lentitud|soporte|reparaci|averia|avería|no funciona|router|ont)/.test(txt)) {
      return { key: 'soporte', derived: false };
    }
    if (/(asesor|agente|humano|recepci|factura|reclamo|reconexi|titular)/.test(txt)) {
      return { key: 'agente', derived: false };
    }
    return { key: 'general', derived: false };
  }

  function getCategoryMeta(catKey, ind) {
    const q = (ind && ind.queues) || { Ventas: 'Ventas', Reparaciones: 'Soporte', Agente: 'Asesor Humano' };
    const map = {
      quirofano: { label: 'Quirófanos', color: '#0f766e', badgeCls: 'text-bg-info-subtle text-info-emphasis border border-info-subtle', icon: 'bi-hospital' },
      ventas: { label: q.Ventas, color: '#10b981', badgeCls: 'bn-cat-ventas', icon: 'bi-cart-check' },
      soporte: { label: q.Reparaciones, color: '#ef4444', badgeCls: 'bn-cat-soporte', icon: 'bi-tools' },
      agente: { label: q.Agente, color: '#f59e0b', badgeCls: 'bn-cat-agente', icon: 'bi-headset' },
      general: { label: 'General IA', color: '#3b82f6', badgeCls: 'bn-cat-general', icon: 'bi-robot' }
    };
    return map[catKey] || map.general;
  }

  function parseCleanCoord(val, maxAbs) {
    const raw = String(val ?? '').trim();
    if (!raw || raw.toLowerCase().indexOf('no proporcion') !== -1) return null;
    const dotCount = (raw.match(/\./g) || []).length;
    const commaCount = (raw.match(/,/g) || []).length;
    if (dotCount > 1 || commaCount > 1 || (dotCount >= 1 && commaCount >= 1)) return null;
    const n = Number(raw.replace(',', '.'));
    if (!Number.isFinite(n) || Math.abs(n) > maxAbs) return null;
    return n;
  }

  function buildEnrichedMapPoints() {
    const tables = (orgData && orgData.tables) || {};
    const out = [];
    const seen = new Set();

    const pushFromTable = function (arr, type) {
      (arr || []).forEach(function (it, idx) {
        const lat = parseCleanCoord(it.latitud, 90);
        const lng = parseCleanCoord(it.longitud, 180);
        if (lat === null || lng === null || (lat === 0 && lng === 0)) return;
        const phone = String(it.contacto || it.contacto_adicional || it.telefono || '').trim();
        const key = type + '|' + (it._rowNumber || idx) + '|' + lat.toFixed(5) + '|' + lng.toFixed(5);
        if (seen.has(key)) return;
        seen.add(key);
        out.push({
          id: key,
          type: type,
          lat: lat,
          lng: lng,
          nombre: it.nombre || 'Sin nombre',
          telefono: phone,
          fecha: it.fecha || '',
          ymd: parseDateToYmd(it.fecha),
          direccion: it.direccion || '',
          detalle: (it.plan_interes ? (it.plan_interes + (it.observaciones ? ' — ' + it.observaciones : '')) : (it.observaciones || '')),
          estado: it.estado || it.status || 'Pendiente',
          atendido: it.atendido || it.usuario || ''
        });
      });
    };

    pushFromTable(tables.ventas, 'Ventas');
    pushFromTable(tables.reparaciones, 'Reparaciones');
    pushFromTable(tables.agente, 'Agente');

    if (!out.length && Array.isArray(orgData && orgData.map_points)) {
      orgData.map_points.forEach(function (pt, idx) {
        const lat = parseCleanCoord(pt.lat, 90);
        const lng = parseCleanCoord(pt.lng, 180);
        if (lat === null || lng === null) return;
        out.push({
          id: pt.type + '|' + idx,
          type: pt.type,
          lat: lat,
          lng: lng,
          nombre: pt.nombre || 'Sin nombre',
          telefono: pt.telefono || '',
          fecha: pt.fecha || '',
          ymd: parseDateToYmd(pt.fecha),
          direccion: pt.direccion || '',
          detalle: pt.detalle || '',
          estado: pt.estado || 'Pendiente',
          atendido: pt.atendido || ''
        });
      });
    }
    return out;
  }

  function isClosedStatus(st) {
    const s = String(st || '').toLowerCase();
    return s.indexOf('atendid') !== -1 || s.indexOf('cerrad') !== -1 || s.indexOf('instalad') !== -1 || s.indexOf('descart') !== -1;
  }

  // ============================================================================
  // CONVERSACIONES IA (UX OPTIMIZADA: FILTROS + HILOS CHAT + TABLA)
  // ============================================================================
  function renderTabChats($el, $app) {
    const ind = window.BotI18n.getIndustry(orgData.organization.rubro);
    const allRows = (orgData.tables.conversaciones || []).map(function (c, i) {
      const cls = classifyConversation(c);
      return Object.assign({}, c, {
        _idx: i,
        _ymd: parseDateToYmd(c.fecha),
        _cat: cls.key,
        _derived: cls.derived
      });
    });

    const phoneCounts = {};
    allRows.forEach(function (c) {
      const p = String(c.telefono || 'Sin número').trim();
      phoneCounts[p] = (phoneCounts[p] || 0) + 1;
    });
    const phoneList = Object.keys(phoneCounts);

    const catOptions = [
      { id: 'todas', label: 'Todas las categorías' },
      { id: 'ventas', label: ind.queues.Ventas },
      { id: 'soporte', label: ind.queues.Reparaciones },
      { id: 'agente', label: ind.queues.Agente }
    ];
    if (String(orgData.organization.rubro || '').toLowerCase() === 'salud') {
      catOptions.push({ id: 'quirofano', label: 'Quirófanos' });
    }
    catOptions.push({ id: 'general', label: 'General IA' });

    $el.innerHTML =
      '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">' +
        '<div><h6 class="fw-bold mb-0"><i class="bi bi-chat-dots-fill text-success me-1"></i>Centro de Conversaciones IA</h6><div class="small text-secondary">Filtra por fecha, intención, cliente o seguimiento</div></div>' +
        '<div class="d-flex flex-wrap align-items-center gap-2">' +
          '<div class="btn-group btn-group-sm" role="group">' +
            '<button type="button" class="btn ' + (chatFilterState.viewMode === 'hilos' ? 'btn-dark' : 'btn-outline-secondary') + '" id="btnChViewHilos"><i class="bi bi-chat-left-text me-1"></i>Hilos por Cliente</button>' +
            '<button type="button" class="btn ' + (chatFilterState.viewMode === 'tabla' ? 'btn-dark' : 'btn-outline-secondary') + '" id="btnChViewTabla"><i class="bi bi-table me-1"></i>Tabla</button>' +
          '</div>' +
          '<button class="btn btn-outline-secondary btn-sm" id="btnExpChats"><i class="bi bi-download me-1"></i>CSV Filtrado</button>' +
        '</div>' +
      '</div>' +

      '<div class="bn-card p-3 mb-3">' +
        '<div class="row g-2 align-items-end small">' +
          '<div class="col-md-3">' +
            '<label class="form-label fw-semibold mb-1">Buscar cliente o texto</label>' +
            '<div class="input-group input-group-sm">' +
              '<span class="input-group-text"><i class="bi bi-search"></i></span>' +
              '<input type="text" id="chSearch" class="form-control" placeholder="Teléfono, plan, sector..." value="' + esc(chatFilterState.query) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="col-6 col-md-2">' +
            '<label class="form-label fw-semibold mb-1">Tipo / Servicio</label>' +
            '<select id="chCat" class="form-select form-select-sm">' +
              catOptions.map(function (o) {
                return '<option value="' + o.id + '"' + (chatFilterState.category === o.id ? ' selected' : '') + '>' + esc(o.label) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="col-6 col-md-2">' +
            '<label class="form-label fw-semibold mb-1">Cliente</label>' +
            '<select id="chPhone" class="form-select form-select-sm">' +
              '<option value="todos">Todos (' + phoneList.length + ')</option>' +
              phoneList.map(function (p) {
                return '<option value="' + esc(p) + '"' + (chatFilterState.phone === p ? ' selected' : '') + '>' + esc(p) + ' (' + phoneCounts[p] + ')</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="col-6 col-md-2">' +
            '<label class="form-label fw-semibold mb-1">Seguimiento</label>' +
            '<select id="chStatus" class="form-select form-select-sm">' +
              '<option value="todos">Todos</option>' +
              '<option value="pendiente">Sin gestionar</option>' +
              '<option value="Contactado">Contactado</option>' +
              '<option value="Convertido">Convertido</option>' +
              '<option value="Resuelto por IA">Resuelto por IA</option>' +
              '<option value="Descartado">Descartado</option>' +
            '</select>' +
          '</div>' +
          '<div class="col-6 col-md-3">' +
            '<label class="form-label fw-semibold mb-1">Fecha (Desde / Hasta)</label>' +
            '<div class="input-group input-group-sm">' +
              '<input type="date" id="chFrom" class="form-control" value="' + esc(chatFilterState.dateFrom) + '" />' +
              '<input type="date" id="chTo" class="form-control" value="' + esc(chatFilterState.dateTo) + '" />' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 pt-2 border-top">' +
          '<div class="d-flex flex-wrap gap-1" id="chQuickDates">' +
            '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" data-qdate="hoy">Hoy</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" data-qdate="7d">7 días</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" data-qdate="30d">30 días</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" data-qdate="todo">Todo</button>' +
          '</div>' +
          '<div class="d-flex align-items-center gap-2 small" id="chFilterSummary"></div>' +
        '</div>' +
      '</div>' +
      '<div id="chatsResults"></div>';

    document.getElementById('chStatus').value = chatFilterState.status;

    let lastFiltered = [];

    function openFollowUpModal(c) {
      window.BotApp.openModal(
        'Seguimiento — ' + c.telefono,
        '<div class="bn-stat-box small mb-3">' +
          '<div class="text-secondary mb-1"><strong>Cliente (' + esc(c.fecha) + '):</strong> ' + esc(c.mensaje_cliente) + '</div>' +
          '<div class="text-secondary"><strong>Acción IA:</strong> ' + esc(c.accion_ia) + '</div>' +
        '</div>' +
        '<div class="mb-3 small"><label class="form-label fw-semibold">Estado</label><select id="mChSt" class="form-select form-select-sm"><option>Contactado</option><option>Convertido</option><option>Resuelto por IA</option><option>Descartado</option></select></div>' +
        '<div class="small"><label class="form-label fw-semibold">Nota interna</label><textarea id="mChNota" rows="3" class="form-control form-control-sm">' + esc(c.nota_seguimiento || '') + '</textarea></div>',
        '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn bn-btn-primary btn-sm" id="mChSave">Guardar</button>'
      );
      if (c.estado_seguimiento) document.getElementById('mChSt').value = c.estado_seguimiento;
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
    }

    function applyAndDrawChats() {
      const q = chatFilterState.query.trim().toLowerCase();
      lastFiltered = allRows.filter(function (c) {
        if (chatFilterState.category !== 'todas' && c._cat !== chatFilterState.category) return false;
        if (chatFilterState.phone !== 'todos' && String(c.telefono || '').trim() !== chatFilterState.phone) return false;
        if (chatFilterState.status === 'pendiente' && String(c.estado_seguimiento || '').trim() !== '') return false;
        if (chatFilterState.status !== 'todos' && chatFilterState.status !== 'pendiente' && String(c.estado_seguimiento || '') !== chatFilterState.status) return false;
        if (chatFilterState.dateFrom && (!c._ymd || c._ymd < chatFilterState.dateFrom)) return false;
        if (chatFilterState.dateTo && (!c._ymd || c._ymd > chatFilterState.dateTo)) return false;
        if (q) {
          const hay = (String(c.telefono || '') + ' ' + String(c.mensaje_cliente || '') + ' ' + String(c.respuesta_bot || '') + ' ' + String(c.nota_seguimiento || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const uniqPhones = new Set(lastFiltered.map(function (c) { return c.telefono; })).size;
      const derivedCnt = lastFiltered.filter(function (c) { return c._derived; }).length;
      const pendingCnt = lastFiltered.filter(function (c) { return !String(c.estado_seguimiento || '').trim(); }).length;

      document.getElementById('chFilterSummary').innerHTML =
        '<span class="badge text-bg-light border">' + lastFiltered.length + ' mensajes</span>' +
        '<span class="badge text-bg-light border">' + uniqPhones + ' clientes</span>' +
        '<span class="badge text-bg-success-subtle text-success border border-success-subtle">' + derivedCnt + ' derivados</span>' +
        '<span class="badge text-bg-warning-subtle text-warning-emphasis border border-warning-subtle">' + pendingCnt + ' sin gestionar</span>' +
        '<button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" id="btnChClear">Limpiar</button>';

      document.getElementById('btnChClear').onclick = function () {
        chatFilterState.query = '';
        chatFilterState.category = 'todas';
        chatFilterState.status = 'todos';
        chatFilterState.phone = 'todos';
        chatFilterState.dateFrom = '';
        chatFilterState.dateTo = '';
        renderTabChats($el, $app);
      };

      const $res = document.getElementById('chatsResults');
      if (!lastFiltered.length) {
        $res.innerHTML = '<div class="bn-card p-5 text-center text-secondary small"><i class="bi bi-chat-square-dots fs-3 d-block mb-2"></i>No hay conversaciones que coincidan con los filtros seleccionados.</div>';
        return;
      }

      if (chatFilterState.viewMode === 'hilos') {
        const threadMap = {};
        const threadOrder = [];
        lastFiltered.forEach(function (c) {
          const p = String(c.telefono || 'Sin número').trim();
          if (!threadMap[p]) {
            threadMap[p] = { phone: p, items: [], latest: c, topCat: c._cat };
            threadOrder.push(p);
          }
          threadMap[p].items.push(c);
          if (c._derived && threadMap[p].topCat === 'general') threadMap[p].topCat = c._cat;
        });

        if (!chatFilterState.selectedPhone || !threadMap[chatFilterState.selectedPhone]) {
          chatFilterState.selectedPhone = threadOrder[0];
        }
        const activeThread = threadMap[chatFilterState.selectedPhone];

        const sidebarHtml = threadOrder.map(function (p) {
          const th = threadMap[p];
          const meta = getCategoryMeta(th.topCat, ind);
          const isSel = p === activeThread.phone;
          return '<button type="button" class="bn-thread-item ' + (isSel ? 'active' : '') + '" data-th-phone="' + esc(p) + '">' +
            '<div class="d-flex justify-content-between align-items-center mb-1">' +
              '<strong class="small text-truncate">' + esc(p) + '</strong>' +
              '<span class="badge ' + meta.badgeCls + ' rounded-pill">' + esc(meta.label) + '</span>' +
            '</div>' +
            '<div class="small text-secondary text-truncate">' + esc(th.latest.mensaje_cliente) + '</div>' +
            '<div class="d-flex justify-content-between align-items-center mt-1" style="font-size:11px">' +
              '<span class="text-secondary">' + esc(th.latest.fecha) + '</span>' +
              '<span class="badge text-bg-light border">' + th.items.length + ' msg</span>' +
            '</div>' +
          '</button>';
        }).join('');

        const orderedMsgs = activeThread.items.slice().reverse();
        const cleanWa = activeThread.phone.replace(/[^\d]/g, '');
        const bubblesHtml = orderedMsgs.map(function (c) {
          const meta = getCategoryMeta(c._cat, ind);
          const tokens = (Number(c.tokens_entrada || 0) + Number(c.tokens_salida || 0));
          return '<div class="mb-3 pb-3 border-bottom">' +
            '<div class="d-flex justify-content-start mb-2">' +
              '<div class="bn-bubble bn-bubble-user">' +
                '<div class="small fw-semibold mb-1"><i class="bi bi-person-circle me-1"></i>Cliente · <span class="fw-normal text-secondary">' + esc(c.fecha) + '</span></div>' +
                '<div class="small">' + formatWaHtml(c.mensaje_cliente) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="d-flex justify-content-end">' +
              '<div class="bn-bubble bn-bubble-bot">' +
                '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">' +
                  '<span class="badge ' + meta.badgeCls + '"><i class="bi ' + meta.icon + ' me-1"></i>' + esc(meta.label) + (c._derived ? ' · Derivado' : '') + '</span>' +
                  '<span class="text-secondary" style="font-size:11px">' + esc(c.modelo || '') + (tokens ? (' · ' + tokens.toLocaleString() + ' tok') : '') + '</span>' +
                '</div>' +
                '<div class="small">' + formatWaHtml(c.respuesta_bot) + '</div>' +
                '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 pt-2 border-top">' +
                  '<div class="small">' + (c.estado_seguimiento ? '<span class="badge text-bg-success-subtle text-success border border-success-subtle">' + esc(c.estado_seguimiento) + '</span>' + (c.nota_seguimiento ? ' <span class="text-secondary">' + esc(c.nota_seguimiento) + '</span>' : '') : '<span class="text-secondary">Sin seguimiento</span>') + '</div>' +
                  '<button type="button" class="btn btn-dark btn-sm py-0 px-2" data-ch-open="' + c._idx + '">Seguimiento</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('');

        $res.innerHTML =
          '<div class="row g-3">' +
            '<div class="col-lg-4">' +
              '<div class="bn-card p-2 bn-thread-list">' + sidebarHtml + '</div>' +
            '</div>' +
            '<div class="col-lg-8">' +
              '<div class="bn-card p-3">' +
                '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 mb-3 border-bottom">' +
                  '<div><div class="fw-bold"><i class="bi bi-whatsapp text-success me-1"></i>+' + esc(cleanWa || activeThread.phone) + '</div><div class="small text-secondary">' + activeThread.items.length + ' interacciones en este filtro</div></div>' +
                  (cleanWa ? '<a href="https://wa.me/' + cleanWa + '" target="_blank" class="btn btn-success btn-sm"><i class="bi bi-whatsapp me-1"></i>Abrir en WhatsApp</a>' : '') +
                '</div>' +
                '<div class="bn-chat-stream">' + bubblesHtml + '</div>' +
              '</div>' +
            '</div>' +
          '</div>';

        $res.querySelectorAll('[data-th-phone]').forEach(function (btn) {
          btn.onclick = function () {
            chatFilterState.selectedPhone = btn.getAttribute('data-th-phone');
            applyAndDrawChats();
          };
        });
      } else {
        const rowsHtml = lastFiltered.slice(0, 150).map(function (c) {
          const meta = getCategoryMeta(c._cat, ind);
          const cleanWa = String(c.telefono || '').replace(/[^\d]/g, '');
          const botStr = String(c.respuesta_bot || '');
          const isLong = botStr.length > 220;
          const previewHtml = isLong
            ? '<div class="bn-bot-clamp">' + formatWaHtml(botStr) + '</div><button type="button" class="btn btn-link btn-sm p-0 text-decoration-none mt-1" data-expand-msg>Ver completo</button>'
            : '<div>' + formatWaHtml(botStr) + '</div>';

          return '<tr>' +
            '<td class="small text-nowrap"><div class="fw-semibold">' + esc(c.telefono) + '</div><div class="text-secondary">' + esc(c.fecha) + '</div></td>' +
            '<td class="small" style="min-width:190px;max-width:260px">' + formatWaHtml(c.mensaje_cliente) + '</td>' +
            '<td class="small text-secondary" style="min-width:240px;max-width:360px">' + previewHtml + '</td>' +
            '<td class="small text-nowrap">' +
              '<span class="badge ' + meta.badgeCls + '"><i class="bi ' + meta.icon + ' me-1"></i>' + esc(meta.label) + '</span>' +
              '<div class="text-secondary mt-1" style="font-size:11px">' + esc(c.accion_ia) + '</div>' +
              (c.estado_seguimiento ? '<span class="badge text-bg-success-subtle text-success mt-1">' + esc(c.estado_seguimiento) + '</span>' : '') +
            '</td>' +
            '<td class="text-end text-nowrap">' +
              '<button class="btn btn-dark btn-sm py-0 px-2 me-1" data-ch-open="' + c._idx + '">Seguimiento</button>' +
              (cleanWa ? '<a href="https://wa.me/' + cleanWa + '" target="_blank" class="btn btn-success btn-sm py-0 px-2">WA</a>' : '') +
            '</td></tr>';
        }).join('');

        $res.innerHTML =
          '<div class="bn-card p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead class="small text-secondary"><tr><th>Teléfono / Fecha</th><th>Cliente</th><th>Respuesta Bot</th><th>Categoría / Estado</th><th class="text-end">Acciones</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table></div></div>';

        $res.querySelectorAll('[data-expand-msg]').forEach(function (btn) {
          btn.onclick = function () {
            const box = btn.previousElementSibling;
            const expanded = box.classList.toggle('expanded');
            btn.textContent = expanded ? 'Mostrar menos' : 'Ver completo';
          };
        });
      }

      $res.querySelectorAll('[data-ch-open]').forEach(function (b) {
        b.onclick = function () {
          const target = allRows[Number(b.getAttribute('data-ch-open'))];
          if (target) openFollowUpModal(target);
        };
      });
    }

    document.getElementById('btnChViewHilos').onclick = function () { chatFilterState.viewMode = 'hilos'; renderTabChats($el, $app); };
    document.getElementById('btnChViewTabla').onclick = function () { chatFilterState.viewMode = 'tabla'; renderTabChats($el, $app); };
    document.getElementById('chSearch').oninput = function () { chatFilterState.query = this.value; applyAndDrawChats(); };
    document.getElementById('chCat').onchange = function () { chatFilterState.category = this.value; applyAndDrawChats(); };
    document.getElementById('chPhone').onchange = function () { chatFilterState.phone = this.value; applyAndDrawChats(); };
    document.getElementById('chStatus').onchange = function () { chatFilterState.status = this.value; applyAndDrawChats(); };
    document.getElementById('chFrom').onchange = function () { chatFilterState.dateFrom = this.value; applyAndDrawChats(); };
    document.getElementById('chTo').onchange = function () { chatFilterState.dateTo = this.value; applyAndDrawChats(); };

    $el.querySelectorAll('[data-qdate]').forEach(function (b) {
      b.onclick = function () {
        const mode = b.getAttribute('data-qdate');
        const now = new Date();
        const fmt = function (d) { return d.toISOString().slice(0, 10); };
        if (mode === 'todo') {
          chatFilterState.dateFrom = '';
          chatFilterState.dateTo = '';
        } else if (mode === 'hoy') {
          chatFilterState.dateFrom = fmt(now);
          chatFilterState.dateTo = fmt(now);
        } else {
          const days = mode === '7d' ? 7 : 30;
          const past = new Date(now.getTime() - days * 86400000);
          chatFilterState.dateFrom = fmt(past);
          chatFilterState.dateTo = fmt(now);
        }
        document.getElementById('chFrom').value = chatFilterState.dateFrom;
        document.getElementById('chTo').value = chatFilterState.dateTo;
        applyAndDrawChats();
      };
    });

    document.getElementById('btnExpChats').onclick = function () {
      exportCsvUtf8Bom(orgData.organization.slug + '_conversaciones_filtradas.csv', lastFiltered);
    };

    applyAndDrawChats();
  }

  // ============================================================================
  // MAPA GPS (LEYENDA POR COLORES + FILTROS + PANEL LATERAL + VISTA SATÉLITE)
  // ============================================================================
  function renderTabMapa($el) {
    const ind = window.BotI18n.getIndustry(orgData.organization.rubro);
    const allPoints = buildEnrichedMapPoints();
    const typeMeta = {
      Ventas: { label: ind.queues.Ventas, color: '#10b981', icon: 'bi-cart-check' },
      Reparaciones: { label: ind.queues.Reparaciones, color: '#ef4444', icon: 'bi-tools' },
      Agente: { label: ind.queues.Agente, color: '#f59e0b', icon: 'bi-headset' }
    };

    const counts = { Ventas: 0, Reparaciones: 0, Agente: 0 };
    allPoints.forEach(function (pt) { if (counts[pt.type] !== undefined) counts[pt.type]++; });

    $el.innerHTML =
      '<div class="bn-card p-3 mb-3">' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 mb-2 border-bottom">' +
          '<div class="d-flex flex-wrap align-items-center gap-2">' +
            Object.keys(typeMeta).map(function (tk) {
              const tm = typeMeta[tk];
              const active = mapFilterState.types[tk];
              return '<button type="button" class="bn-map-chip ' + (active ? 'active' : '') + '" data-map-type="' + tk + '">' +
                '<span class="bn-dot" style="background:' + tm.color + '"></span>' +
                '<span>' + esc(tm.label) + '</span>' +
                '<strong class="ms-1">(' + counts[tk] + ')</strong>' +
              '</button>';
            }).join('') +
          '</div>' +
          '<div class="d-flex flex-wrap gap-2">' +
            '<div class="btn-group btn-group-sm">' +
              '<button type="button" class="btn ' + (mapFilterState.basemap === 'streets' ? 'btn-dark' : 'btn-outline-secondary') + '" id="btnMapStreets">Calles</button>' +
              '<button type="button" class="btn ' + (mapFilterState.basemap === 'satellite' ? 'btn-dark' : 'btn-outline-secondary') + '" id="btnMapSat">Satélite</button>' +
            '</div>' +
            '<button type="button" class="btn btn-outline-success btn-sm" id="btnMapFit"><i class="bi bi-arrows-fullscreen me-1"></i>Centrar</button>' +
          '</div>' +
        '</div>' +
        '<div class="row g-2 align-items-end small">' +
          '<div class="col-md-4">' +
            '<label class="form-label fw-semibold mb-1">Buscar lugar, sector o cliente</label>' +
            '<div class="input-group input-group-sm">' +
              '<span class="input-group-text"><i class="bi bi-geo-alt"></i></span>' +
              '<input type="text" id="mpSearch" class="form-control" placeholder="Ej: Zamora, Amazonas, Santa Elena..." value="' + esc(mapFilterState.query) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="col-6 col-md-3">' +
            '<label class="form-label fw-semibold mb-1">Estado</label>' +
            '<select id="mpStatus" class="form-select form-select-sm">' +
              '<option value="todos">Todos los estados</option>' +
              '<option value="pendientes">Pendientes / Nuevos</option>' +
              '<option value="cerrados">Atendidos / Cerrados</option>' +
            '</select>' +
          '</div>' +
          '<div class="col-6 col-md-4">' +
            '<label class="form-label fw-semibold mb-1">Fecha (Desde / Hasta)</label>' +
            '<div class="input-group input-group-sm">' +
              '<input type="date" id="mpFrom" class="form-control" value="' + esc(mapFilterState.dateFrom) + '" />' +
              '<input type="date" id="mpTo" class="form-control" value="' + esc(mapFilterState.dateTo) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="col-md-1 text-end"><button type="button" class="btn btn-outline-secondary btn-sm w-100" id="btnMapReset" title="Limpiar filtros"><i class="bi bi-x-lg"></i></button></div>' +
        '</div>' +
      '</div>' +
      '<div class="row g-3">' +
        '<div class="col-lg-8"><div class="bn-card p-2"><div id="bnMap"></div></div></div>' +
        '<div class="col-lg-4">' +
          '<div class="bn-card p-3 h-100 d-flex flex-column">' +
            '<div class="d-flex justify-content-between align-items-center mb-2">' +
              '<h6 class="fw-bold mb-0 small"><i class="bi bi-pin-map-fill text-success me-1"></i>Lugares consultados</h6>' +
              '<span class="badge text-bg-light border" id="mpCountBadge">0</span>' +
            '</div>' +
            '<div id="mpPointsList" class="bn-map-list"></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('mpStatus').value = mapFilterState.status;

    let tileLayer = null;
    const markerIndex = {};
    let currentBounds = [];

    function setTileLayer(mode) {
      if (!mapInstance) return;
      if (tileLayer) mapInstance.removeLayer(tileLayer);
      if (mode === 'satellite') {
        tileLayer = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { attribution: '&copy; Esri World Imagery', maxZoom: 19 }
        ).addTo(mapInstance);
      } else {
        tileLayer = L.tileLayer(
          'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          { attribution: '&copy; OpenStreetMap', maxZoom: 19 }
        ).addTo(mapInstance);
      }
    }

    function drawFilteredMarkers(shouldFit) {
      if (!mapInstance || !mapLayer) return;
      mapLayer.clearLayers();
      Object.keys(markerIndex).forEach(function (k) { delete markerIndex[k]; });

      const q = mapFilterState.query.trim().toLowerCase();
      const filtered = allPoints.filter(function (pt) {
        if (!mapFilterState.types[pt.type]) return false;
        if (mapFilterState.status === 'pendientes' && isClosedStatus(pt.estado)) return false;
        if (mapFilterState.status === 'cerrados' && !isClosedStatus(pt.estado)) return false;
        if (mapFilterState.dateFrom && (!pt.ymd || pt.ymd < mapFilterState.dateFrom)) return false;
        if (mapFilterState.dateTo && (!pt.ymd || pt.ymd > mapFilterState.dateTo)) return false;
        if (q) {
          const hay = (pt.nombre + ' ' + pt.direccion + ' ' + pt.detalle + ' ' + pt.telefono + ' ' + pt.estado).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      currentBounds = [];
      filtered.forEach(function (pt) {
        const tm = typeMeta[pt.type] || { label: pt.type, color: '#334155' };
        const cleanPhone = String(pt.telefono || '').replace(/[^\d]/g, '');
        const gmapsUrl = 'https://www.google.com/maps?q=' + pt.lat + ',' + pt.lng;
        const waUrl = cleanPhone ? ('https://wa.me/' + cleanPhone) : '';

        const popupHtml =
          '<div style="min-width:210px;font-size:12px">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">' +
              '<span style="background:' + tm.color + ';color:#fff;padding:2px 7px;border-radius:999px;font-weight:700;font-size:11px">' + esc(tm.label) + '</span>' +
              '<span style="color:#64748b;font-size:11px">' + esc(pt.estado) + '</span>' +
            '</div>' +
            '<div style="font-weight:700;font-size:13px;margin-bottom:2px">' + esc(pt.nombre) + '</div>' +
            (pt.direccion ? '<div style="margin-bottom:2px"><strong>Lugar:</strong> ' + esc(pt.direccion) + '</div>' : '') +
            (pt.detalle ? '<div style="color:#475569;margin-bottom:4px">' + esc(pt.detalle) + '</div>' : '') +
            '<div style="color:#64748b;font-size:11px;margin-bottom:6px">' + esc(pt.fecha) + ' · ' + pt.lat.toFixed(5) + ', ' + pt.lng.toFixed(5) + '</div>' +
            '<div style="display:flex;gap:6px">' +
              '<a href="' + gmapsUrl + '" target="_blank" style="flex:1;text-align:center;background:#0f172a;color:#fff;padding:4px 8px;border-radius:6px;text-decoration:none;font-weight:600">Google Maps</a>' +
              (waUrl ? '<a href="' + waUrl + '" target="_blank" style="flex:1;text-align:center;background:#10b981;color:#fff;padding:4px 8px;border-radius:6px;text-decoration:none;font-weight:600">WhatsApp</a>' : '') +
            '</div>' +
          '</div>';

        const mk = L.circleMarker([pt.lat, pt.lng], {
          radius: 9,
          fillColor: tm.color,
          color: '#ffffff',
          weight: 2.5,
          fillOpacity: 0.92
        }).bindPopup(popupHtml).addTo(mapLayer);

        markerIndex[pt.id] = { marker: mk, point: pt };
        currentBounds.push([pt.lat, pt.lng]);
      });

      if (shouldFit && currentBounds.length) {
        mapInstance.fitBounds(currentBounds, { padding: [36, 36], maxZoom: 15 });
      }

      document.getElementById('mpCountBadge').textContent = filtered.length + ' de ' + allPoints.length;
      const $list = document.getElementById('mpPointsList');

      if (!filtered.length) {
        $list.innerHTML = '<div class="text-center text-secondary small py-4">Sin ubicaciones con estos filtros.</div>';
        return;
      }

      $list.innerHTML = filtered.slice(0, 120).map(function (pt) {
        const tm = typeMeta[pt.type] || { label: pt.type, color: '#334155' };
        return '<button type="button" class="bn-map-item" data-fly-id="' + esc(pt.id) + '">' +
          '<div class="d-flex justify-content-between align-items-center mb-1">' +
            '<span class="d-flex align-items-center gap-1 fw-bold small text-truncate"><span class="bn-dot" style="background:' + tm.color + '"></span>' + esc(pt.nombre) + '</span>' +
            '<span class="badge text-bg-light border" style="font-size:10px">' + esc(pt.estado) + '</span>' +
          '</div>' +
          '<div class="small text-secondary text-truncate">' + esc(pt.direccion || pt.detalle || 'Sin referencia escrita') + '</div>' +
          '<div class="d-flex justify-content-between mt-1" style="font-size:11px">' +
            '<span class="text-secondary">' + esc(tm.label) + '</span>' +
            '<span class="text-secondary">' + esc(pt.fecha) + '</span>' +
          '</div>' +
        '</button>';
      }).join('');

      $list.querySelectorAll('[data-fly-id]').forEach(function (btn) {
        btn.onclick = function () {
          const entry = markerIndex[btn.getAttribute('data-fly-id')];
          if (!entry) return;
          mapInstance.flyTo([entry.point.lat, entry.point.lng], 16, { duration: 0.6 });
          setTimeout(function () { entry.marker.openPopup(); }, 350);
        };
      });
    }

    setTimeout(function () {
      if (mapInstance) { mapInstance.remove(); mapInstance = null; }
      mapInstance = L.map('bnMap').setView([-4.0669, -78.9549], 12);
      setTileLayer(mapFilterState.basemap);
      mapLayer = L.layerGroup().addTo(mapInstance);
      drawFilteredMarkers(true);

      $el.querySelectorAll('[data-map-type]').forEach(function (btn) {
        btn.onclick = function () {
          const tk = btn.getAttribute('data-map-type');
          mapFilterState.types[tk] = !mapFilterState.types[tk];
          btn.classList.toggle('active', mapFilterState.types[tk]);
          drawFilteredMarkers(true);
        };
      });

      document.getElementById('btnMapStreets').onclick = function () {
        mapFilterState.basemap = 'streets';
        this.className = 'btn btn-dark';
        document.getElementById('btnMapSat').className = 'btn btn-outline-secondary';
        setTileLayer('streets');
      };
      document.getElementById('btnMapSat').onclick = function () {
        mapFilterState.basemap = 'satellite';
        this.className = 'btn btn-dark';
        document.getElementById('btnMapStreets').className = 'btn btn-outline-secondary';
        setTileLayer('satellite');
      };
      document.getElementById('btnMapFit').onclick = function () {
        if (currentBounds.length) mapInstance.fitBounds(currentBounds, { padding: [36, 36], maxZoom: 15 });
      };
      document.getElementById('mpSearch').oninput = function () { mapFilterState.query = this.value; drawFilteredMarkers(false); };
      document.getElementById('mpStatus').onchange = function () { mapFilterState.status = this.value; drawFilteredMarkers(true); };
      document.getElementById('mpFrom').onchange = function () { mapFilterState.dateFrom = this.value; drawFilteredMarkers(true); };
      document.getElementById('mpTo').onchange = function () { mapFilterState.dateTo = this.value; drawFilteredMarkers(true); };
      document.getElementById('btnMapReset').onclick = function () {
        mapFilterState.query = '';
        mapFilterState.status = 'todos';
        mapFilterState.dateFrom = '';
        mapFilterState.dateTo = '';
        mapFilterState.types = { Ventas: true, Reparaciones: true, Agente: true };
        renderTabMapa($el);
      };
    }, 80);
  }

  function renderTabConexion($el, $app) {
    const sys = orgData.system;
    const ai = sys.ai_config;
    const soloByok = Boolean(ai && ai.solo_byok_ia);
    const qrHtml = !sys.pi_online
      ? '<div class="text-danger fw-bold">Servidor Bot Offline</div>'
      : (sys.estado_whatsapp === 'CONECTADO'
        ? '<i class="bi bi-check-circle-fill text-success fs-1"></i><div class="fw-bold text-success mt-2">WhatsApp Conectado</div><div class="small text-secondary">+' + esc(sys.numero_vinculado) + '</div>'
        : (sys.qr_base64 ? '<img src="data:image/png;base64,' + sys.qr_base64 + '" style="width:210px;height:210px;object-fit:contain" />' : '<div class="small text-primary">Esperando código QR...</div>'));

    const soloBanner = soloByok
      ? (ai.key_configured
        ? '<div class="alert alert-success py-2 px-3 small mb-3"><i class="bi bi-shield-check me-1"></i><strong>Modo Solo IA propia (BYOK) activo:</strong> tus consultas se facturan directamente con tu API Key.</div>'
        : '<div class="alert alert-warning py-2 px-3 small mb-3"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Requiere API Key propia (BYOK obligatorio):</strong> esta organización no utiliza la IA del servidor. Pega tu clave de OpenAI, Google Gemini o Anthropic Claude para activar las respuestas automáticas.</div>')
      : '';

    const modeOptions = soloByok
      ? '<option value="PROPIA">API Key propia (BYOK obligatorio)</option>'
      : '<option value="SERVIDOR">Plan del Servidor</option><option value="PROPIA">API Key propia (BYOK)</option>';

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
        soloBanner +
        '<div class="row g-3 small">' +
          '<div class="col-md-4"><label class="form-label fw-semibold">Modo</label><select id="byokModo" class="form-select form-select-sm"' + (soloByok ? ' disabled' : '') + '>' + modeOptions + '</select></div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold">Proveedor</label><select id="byokProv" class="form-select form-select-sm"><option value="openai">OpenAI</option><option value="gemini">Google Gemini</option><option value="claude">Anthropic Claude</option></select></div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold">Modelo</label><select id="byokMod" class="form-select form-select-sm"></select></div>' +
          '<div class="col-12"><label class="form-label fw-semibold">API Key <span class="text-secondary fw-normal">(' + (ai.key_configured ? ('Guardada: ' + esc(ai.key_masked)) : 'Sin clave guardada') + ')</span></label>' +
            '<div class="input-group input-group-sm"><input type="password" id="byokKey" class="form-control font-monospace" placeholder="Pega nueva API Key (vacío mantiene la actual)" /><button class="btn btn-outline-primary" type="button" id="btnTestByok">Probar Conexión</button></div></div>' +
          '<div class="col-12 d-flex flex-wrap justify-content-end gap-2">' +
            (ai.key_configured ? '<button class="btn btn-outline-danger btn-sm" id="btnClearByok"><i class="bi bi-trash3 me-1"></i>Eliminar API Key</button>' : '') +
            '<button class="btn bn-btn-primary btn-sm" id="btnSaveByok">Guardar Motor IA y Aplicar</button>' +
          '</div>' +
        '</div></div>' : '') +
      '<div class="bn-card p-4 mt-4 border-warning">' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
          '<h6 class="fw-bold mb-0"><i class="bi bi-bell-fill text-warning me-1"></i>Alertas 24/7 por Caída o Desvinculación QR (Correo y Telegram)</h6>' +
          '<span class="badge text-bg-light border" id="alStatusBadge">Cargando...</span>' +
        '</div>' +
        '<p class="small text-secondary mb-3">Recibe un aviso automático si WhatsApp se desvincula (pide nuevo QR) o el bot queda sin conexión por más de 5 minutos, más una confirmación al reconectar.</p>' +
        '<div class="row g-3 small">' +
          '<div class="col-12">' +
            '<div class="form-check form-switch">' +
              '<input class="form-check-input" type="checkbox" id="alActiva" />' +
              '<label class="form-check-label fw-semibold" for="alActiva">Activar alertas automáticas 24/7 para esta organización</label>' +
            '</div>' +
          '</div>' +
          '<div class="col-md-6">' +
            '<label class="form-label fw-semibold mb-1">Correo(s) de alerta (separados por coma)</label>' +
            '<input type="text" id="alEmail" class="form-control form-control-sm" placeholder="soporte@tu-isp.com, gerencia@tu-isp.com" />' +
          '</div>' +
          '<div class="col-md-6">' +
            '<label class="form-label fw-semibold mb-1">Telegram Chat ID (personal o grupo técnico)</label>' +
            '<input type="text" id="alTgChat" class="form-control form-control-sm font-monospace" placeholder="Ej: 123456789 o -1001234567890" />' +
            '<div class="form-text" id="alTgHelp">Abre Telegram, envía <code>/start</code> al bot de alertas y consulta tu ID en <code>@userinfobot</code>.</div>' +
          '</div>' +
          '<div class="col-12">' +
            '<label class="form-label fw-semibold mb-1">Token Bot Telegram propio <span class="fw-normal text-secondary" id="alTgTokHint">(opcional — vacío usa el bot global de BotNexo)</span></label>' +
            '<input type="password" id="alTgTok" class="form-control form-control-sm font-monospace" placeholder="123456789:AAH... (opcional, de @BotFather)" />' +
          '</div>' +
          '<div class="col-12 d-flex flex-wrap justify-content-end gap-2">' +
            '<button type="button" class="btn btn-outline-danger btn-sm d-none" id="btnAlClearTok"><i class="bi bi-trash3 me-1"></i>Quitar Token Propio</button>' +
            '<button type="button" class="btn btn-outline-primary btn-sm" id="btnAlTest"><i class="bi bi-send me-1"></i>Enviar Alerta de Prueba</button>' +
            '<button type="button" class="btn bn-btn-primary btn-sm" id="btnAlSave"><i class="bi bi-save me-1"></i>Guardar Alertas</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    function pollBotCommandUntilDone(attempt) {
      if (attempt > 8 || adminTab !== 'conexion') return;
      setTimeout(async function () {
        if (adminTab !== 'conexion') return;
        try {
          const fresh = await window.BotApi.post(
            'org_dashboard',
            { org_id: orgData.organization.org_id },
            { useTenantShard: true, bypassCache: true }
          );
          const prevRes = (orgData.system && orgData.system.comando_resultado) || '';
          const nextRes = (fresh.system && fresh.system.comando_resultado) || '';
          const changed =
            prevRes !== nextRes ||
            Boolean(orgData.system && orgData.system.bot_pausado) !== Boolean(fresh.system && fresh.system.bot_pausado) ||
            (orgData.system && orgData.system.modelo_ia) !== (fresh.system && fresh.system.modelo_ia) ||
            (orgData.system && orgData.system.estado_whatsapp) !== (fresh.system && fresh.system.estado_whatsapp) ||
            (orgData.system && orgData.system.qr_base64) !== (fresh.system && fresh.system.qr_base64);

          orgData = fresh;
          drawOrgShell($app);
          if (!changed) pollBotCommandUntilDone(attempt + 1);
          else if (nextRes) window.BotApp.toast(nextRes);
        } catch (e) {
          pollBotCommandUntilDone(attempt + 1);
        }
      }, 3500);
    }

    async function runBotCmd(cmd, b) {
      const prevText = b.textContent;
      b.disabled = true;
      b.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Aplicando...';
      try {
        const r = await window.BotApi.post(
          'org_bot_command',
          { org_id: orgData.organization.org_id, command: cmd },
          { useTenantShard: true }
        );
        window.BotApp.toast(r.message + ' Actualizando estado automáticamente...');
        await renderOrgAdmin($app);
        pollBotCommandUntilDone(1);
      } catch (e) {
        b.disabled = false;
        b.textContent = prevText;
        window.BotApp.toast('Error: ' + e.message);
      }
    }

    $el.querySelectorAll('[data-bot-cmd]').forEach(function (b) {
      b.onclick = function () {
        const cmd = b.getAttribute('data-bot-cmd');
        if (cmd === 'CERRAR_SESION') {
          window.BotApp.openModal(
            'Cerrar sesión de WhatsApp',
            '<p class="small mb-0">Se desconectará el número actual y el servidor del bot generará un <strong>nuevo código QR</strong> en unos segundos. ¿Deseas continuar?</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
            '<button class="btn btn-danger btn-sm fw-semibold" id="btnConfirmLogoutWa">Sí, generar nuevo QR</button>'
          );
          document.getElementById('btnConfirmLogoutWa').onclick = function () {
            window.BotApp.closeModal();
            runBotCmd(cmd, b);
          };
          return;
        }
        runBotCmd(cmd, b);
      };
    });

    if (ai) {
      const pSel = document.getElementById('byokProv');
      const mSel = document.getElementById('byokMod');
      const fillMod = function (prov, cur) {
        const arr = AI_PRESETS[prov] || AI_PRESETS.openai;
        mSel.innerHTML = arr.map(function (m) {
          return '<option value="' + m + '"' + (m === cur ? ' selected' : '') + '>' + m + '</option>';
        }).join('');
      };
      document.getElementById('byokModo').value = soloByok ? 'PROPIA' : ai.modo;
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

      const btnClear = document.getElementById('btnClearByok');
      if (btnClear) {
        btnClear.onclick = function () {
          const msg = soloByok
            ? 'El asistente IA se detendrá (consumo $0) y solo responderá los comandos directos hasta que ingreses una nueva clave.'
            : 'Se eliminará tu API Key propia y el bot volverá al Plan del Servidor.';
          window.BotApp.openModal(
            'Eliminar API Key guardada',
            '<p class="small mb-0">' + msg + '</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
            '<button class="btn btn-danger btn-sm fw-semibold" id="btnConfirmClearKey">Eliminar API Key</button>'
          );
          document.getElementById('btnConfirmClearKey').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_save_ai_byok', {
                org_id: orgData.organization.org_id,
                modo: soloByok ? 'PROPIA' : 'SERVIDOR',
                proveedor: pSel.value,
                modelo: mSel.value,
                clearKey: true
              }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await renderOrgAdmin($app);
              pollBotCommandUntilDone(1);
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      }

      document.getElementById('btnSaveByok').onclick = async function () {
        const btn = this;
        const prevText = btn.textContent;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
        try {
          const r = await window.BotApi.post('org_save_ai_byok', {
            org_id: orgData.organization.org_id,
            modo: soloByok ? 'PROPIA' : document.getElementById('byokModo').value,
            proveedor: pSel.value,
            modelo: mSel.value,
            apiKey: document.getElementById('byokKey').value.trim()
          }, { useTenantShard: true });
          window.BotApp.toast(r.message);
          await renderOrgAdmin($app);
          pollBotCommandUntilDone(1);
        } catch (e) {
          btn.disabled = false;
          btn.textContent = prevText;
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    // Cargar y gestionar configuración de Alertas 24/7 (Correo + Telegram)
    (async function initAlertCard() {
      const bdg = document.getElementById('alStatusBadge');
      const chkAct = document.getElementById('alActiva');
      const inpMail = document.getElementById('alEmail');
      const inpChat = document.getElementById('alTgChat');
      const inpTok = document.getElementById('alTgTok');
      const tokHint = document.getElementById('alTgTokHint');
      const btnClearTok = document.getElementById('btnAlClearTok');
      const btnTest = document.getElementById('btnAlTest');
      const btnSave = document.getElementById('btnAlSave');
      if (!bdg || !btnSave) return;

      const paintAlertCfg = function (cfg) {
        chkAct.checked = Boolean(cfg.activa);
        inpMail.value = cfg.email || '';
        inpChat.value = cfg.telegram_chat_id || '';
        inpTok.value = '';
        bdg.className = 'badge ' + (cfg.activa ? 'text-bg-success' : 'text-bg-secondary');
        bdg.textContent = cfg.activa ? 'Alertas Activas' : 'Desactivadas';
        if (cfg.telegram_token_configured) {
          tokHint.textContent = '(Guardado: ' + cfg.telegram_token_masked + ' — deja vacío para conservarlo)';
          btnClearTok.classList.remove('d-none');
        } else {
          tokHint.textContent = cfg.platform_telegram_ready
            ? '(opcional — Bot Telegram global de BotNexo listo)'
            : '(pega tu token de @BotFather si deseas recibir alertas en Telegram)';
          btnClearTok.classList.add('d-none');
        }
      };

      try {
        const res = await window.BotApi.post(
          'org_alert_config_get',
          { org_id: orgData.organization.org_id },
          { useTenantShard: true, bypassCache: true }
        );
        if (res && res.config) paintAlertCfg(res.config);
      } catch (e) {
        bdg.className = 'badge text-bg-light border text-secondary';
        bdg.textContent = 'Servicio de alertas no disponible';
      }

      btnSave.onclick = async function () {
        btnSave.disabled = true;
        btnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
        try {
          const r = await window.BotApi.post('org_alert_config_save', {
            org_id: orgData.organization.org_id,
            activa: chkAct.checked,
            email: inpMail.value.trim(),
            telegram_chat_id: inpChat.value.trim(),
            telegram_token: inpTok.value.trim()
          }, { useTenantShard: true });
          window.BotApp.toast(r.message);
          const fresh = await window.BotApi.post(
            'org_alert_config_get',
            { org_id: orgData.organization.org_id },
            { useTenantShard: true, bypassCache: true }
          );
          if (fresh && fresh.config) paintAlertCfg(fresh.config);
        } catch (e) {
          window.BotApp.toast('Error: ' + e.message);
        } finally {
          btnSave.disabled = false;
          btnSave.innerHTML = '<i class="bi bi-save me-1"></i>Guardar Alertas';
        }
      };

      btnClearTok.onclick = async function () {
        btnClearTok.disabled = true;
        try {
          const r = await window.BotApi.post('org_alert_config_save', {
            org_id: orgData.organization.org_id,
            activa: chkAct.checked,
            email: inpMail.value.trim(),
            telegram_chat_id: inpChat.value.trim(),
            clear_telegram_token: true
          }, { useTenantShard: true });
          window.BotApp.toast(r.message);
          const fresh = await window.BotApi.post(
            'org_alert_config_get',
            { org_id: orgData.organization.org_id },
            { useTenantShard: true, bypassCache: true }
          );
          if (fresh && fresh.config) paintAlertCfg(fresh.config);
        } catch (e) {
          window.BotApp.toast('Error: ' + e.message);
        } finally {
          btnClearTok.disabled = false;
        }
      };

      btnTest.onclick = async function () {
        btnTest.disabled = true;
        btnTest.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Enviando...';
        try {
          const r = await window.BotApi.post('org_alert_config_test', {
            org_id: orgData.organization.org_id,
            email: inpMail.value.trim(),
            telegram_chat_id: inpChat.value.trim(),
            telegram_token: inpTok.value.trim()
          }, { useTenantShard: true });
          window.BotApp.toast(r.message);
        } catch (e) {
          window.BotApp.toast('Error: ' + e.message);
        } finally {
          btnTest.disabled = false;
          btnTest.innerHTML = '<i class="bi bi-send me-1"></i>Enviar Alerta de Prueba';
        }
      };
    })();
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
        '<p class="small text-secondary">Envía notificaciones corporativas con tu propio remitente y dominio (Brevo / Resend). Clave actual: <strong>' + (mail.configured ? esc(mail.key_masked) : 'No configurada') + '</strong></p>' +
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
