(function () {
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function render($el, orgData) {
    const org = orgData.organization;
    const role = String((orgData.user && orgData.user.role) || '').toLowerCase();
    const isAdmin = ['platform_owner', 'owner', 'admin'].indexOf(role) !== -1;

    if (!isAdmin) {
      $el.innerHTML = '<div class="alert alert-warning small">Solo administradores pueden configurar la conexión con BingoPro.</div>';
      return;
    }

    $el.innerHTML =
      '<div class="row g-4">' +
        '<div class="col-lg-7">' +
          '<div class="bn-card p-4 h-100">' +
            '<div class="d-flex justify-content-between align-items-center mb-3">' +
              '<div>' +
                '<h6 class="fw-bold mb-0"><i class="bi bi-ticket-perforated-fill text-success me-2"></i>Conexión con BingoPro (_Sistema)</h6>' +
                '<div class="small text-secondary">Guarda las credenciales en <code>_Sistema</code> y sincroniza en vivo con la Raspberry Pi sin reiniciar.</div>' +
              '</div>' +
              '<span id="bnBingoBadge" class="badge text-bg-secondary">Cargando...</span>' +
            '</div>' +
            '<div class="mb-3 small">' +
              '<label class="form-label fw-semibold">URL API BingoPro (Google Apps Script /exec) *</label>' +
              '<input id="bnBingoUrl" type="url" class="form-control form-control-sm font-monospace" placeholder="https://script.google.com/macros/s/.../exec" />' +
            '</div>' +
            '<div class="row g-2 mb-3 small">' +
              '<div class="col-md-5">' +
                '<label class="form-label fw-semibold">Código Org en BingoPro *</label>' +
                '<input id="bnBingoOrg" type="text" class="form-control form-control-sm text-uppercase fw-bold" placeholder="Ej: SOLID1" />' +
              '</div>' +
              '<div class="col-md-7">' +
                '<label class="form-label fw-semibold">WhatsApp Admin Aprobador(es) *</label>' +
                '<input id="bnBingoWaAdmin" type="text" class="form-control form-control-sm font-monospace" placeholder="Ej: 593984885933 (separa varios con coma)" />' +
              '</div>' +
            '</div>' +
            '<div class="mb-3 small">' +
              '<label class="form-label fw-semibold d-flex justify-content-between align-items-center">' +
                '<span>BOT_API_KEY de BingoPro *</span>' +
                '<span id="bnBingoKeyHint" class="text-secondary fw-normal"></span>' +
              '</label>' +
              '<input id="bnBingoKey" type="password" class="form-control form-control-sm font-monospace" autocomplete="new-password" placeholder="Pega tu clave bpbot_... (vacío conserva la guardada)" />' +
            '</div>' +
            '<div class="d-flex flex-wrap gap-2">' +
              '<button type="button" class="btn bn-btn-primary btn-sm" id="btnSaveBingoCfg"><i class="bi bi-save me-1"></i>Guardar y Aplicar al Bot</button>' +
              '<button type="button" class="btn btn-outline-success btn-sm fw-semibold" id="btnTestBingoCfg"><i class="bi bi-plug me-1"></i>Probar Conexión</button>' +
              '<button type="button" class="btn btn-outline-danger btn-sm d-none" id="btnClearBingoKey"><i class="bi bi-trash me-1"></i>Borrar Clave</button>' +
            '</div>' +
            '<div id="bnBingoTestResult" class="mt-3 d-none"></div>' +
          '</div>' +
        '</div>' +
        '<div class="col-lg-5">' +
          '<div class="bn-card p-4 h-100">' +
            '<h6 class="fw-bold mb-3"><i class="bi bi-whatsapp text-success me-2"></i>Flujo y Comandos 24/7</h6>' +
            '<div class="small mb-3">' +
              '<div class="fw-bold text-dark mb-1">Para Jugadores / Compradores</div>' +
              '<ul class="ps-3 mb-2 text-secondary">' +
                '<li><strong>Consulta libre (IA):</strong> precios, stock real, cuentas bancarias, premios y horarios.</li>' +
                '<li><code>/comprar</code> o <code>/cartones</code>: iniciar compra guiada de paquetes.</li>' +
                '<li><strong>Foto directa del comprobante:</strong> Visión IA (BYOK) extrae banco, monto y referencia y registra el pedido.</li>' +
                '<li><code>/pedido</code>: consultar estado del pedido o descargar PDF aprobado.</li>' +
              '</ul>' +
            '</div>' +
            '<div class="small mb-3">' +
              '<div class="fw-bold text-dark mb-1">Para el WhatsApp del Administrador</div>' +
              '<ul class="ps-3 mb-2 text-secondary">' +
                '<li><code>PENDIENTES</code>: lista pedidos pendientes de verificación.</li>' +
                '<li><code>APROBAR 102</code>: asigna cartones, genera PDF y lo envía adjunto al comprador.</li>' +
                '<li><code>RECHAZAR 102 motivo</code>: rechaza y notifica automáticamente al comprador.</li>' +
              '</ul>' +
            '</div>' +
            '<div class="alert alert-info py-2 px-3 small mb-0">' +
              '<i class="bi bi-info-circle me-1"></i>Si un sorteo usa motor <strong>Digital A4</strong> (generado en navegador), el bot avisará automáticamente al admin para aprobarlo desde <code>bingo.appnexo.dev</code>.' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const bdg = document.getElementById('bnBingoBadge');
    const inpUrl = document.getElementById('bnBingoUrl');
    const inpOrg = document.getElementById('bnBingoOrg');
    const inpWa = document.getElementById('bnBingoWaAdmin');
    const inpKey = document.getElementById('bnBingoKey');
    const keyHint = document.getElementById('bnBingoKeyHint');
    const btnClear = document.getElementById('btnClearBingoKey');
    const resBox = document.getElementById('bnBingoTestResult');

    function paint(cfg) {
      inpUrl.value = cfg.bingo_api_url || '';
      inpOrg.value = cfg.bingo_codigo_org || '';
      inpWa.value = cfg.bingo_whatsapp_admin || '';
      inpKey.value = '';
      if (cfg.api_key_configured) {
        keyHint.textContent = 'Guardada: ' + cfg.api_key_masked;
        btnClear.classList.remove('d-none');
      } else {
        keyHint.textContent = 'Sin clave guardada';
        btnClear.classList.add('d-none');
      }
      const ready = Boolean(cfg.bingo_api_url && cfg.bingo_codigo_org && cfg.api_key_configured);
      bdg.className = 'badge ' + (ready ? 'text-bg-success' : 'text-bg-warning');
      bdg.textContent = ready ? 'Configurado' : 'Pendiente de configurar';
    }

    try {
      const r = await window.BotApi.post('org_bingo_config_get', { org_id: org.org_id }, { useTenantShard: true, bypassCache: true });
      if (r && r.config) paint(r.config);
    } catch (e) {
      bdg.className = 'badge text-bg-danger';
      bdg.textContent = 'Error cargando';
      window.BotApp.toast('Error leyendo configuración BingoPro: ' + e.message);
    }

    document.getElementById('btnSaveBingoCfg').onclick = async function () {
      const btn = this;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
      try {
        const r = await window.BotApi.post('org_bingo_config_save', {
          org_id: org.org_id,
          bingo_api_url: inpUrl.value.trim(),
          bingo_codigo_org: inpOrg.value.trim().toUpperCase(),
          bingo_whatsapp_admin: inpWa.value.trim(),
          bingo_bot_api_key: inpKey.value.trim()
        }, { useTenantShard: true });
        if (r && r.config) paint(r.config);
        window.BotApp.toast(r.message || 'Configuración de BingoPro guardada.');
      } catch (e) {
        window.BotApp.toast('Error: ' + e.message);
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-save me-1"></i>Guardar y Aplicar al Bot';
      }
    };

    btnClear.onclick = async function () {
      btnClear.disabled = true;
      try {
        const r = await window.BotApi.post('org_bingo_config_save', {
          org_id: org.org_id,
          bingo_api_url: inpUrl.value.trim(),
          bingo_codigo_org: inpOrg.value.trim().toUpperCase(),
          bingo_whatsapp_admin: inpWa.value.trim(),
          clear_api_key: true
        }, { useTenantShard: true });
        if (r && r.config) paint(r.config);
        window.BotApp.toast('BOT_API_KEY eliminada.');
      } catch (e) {
        window.BotApp.toast('Error: ' + e.message);
      } finally {
        btnClear.disabled = false;
      }
    };

    document.getElementById('btnTestBingoCfg').onclick = async function () {
      const btn = this;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Probando...';
      resBox.classList.add('d-none');
      try {
        const r = await window.BotApi.post('org_bingo_test_connection', {
          org_id: org.org_id,
          bingo_api_url: inpUrl.value.trim(),
          bingo_codigo_org: inpOrg.value.trim().toUpperCase(),
          bingo_bot_api_key: inpKey.value.trim()
        }, { useTenantShard: true, bypassCache: true });

        const cat = r.catalog || {};
        const sorteos = cat.sorteos || [];
        const cuentas = cat.cuentas || [];
        resBox.className = 'mt-3 alert alert-success small mb-0';
        resBox.innerHTML =
          '<div class="fw-bold mb-1"><i class="bi bi-check-circle-fill me-1"></i>' + esc(r.message) + '</div>' +
          '<div>• <strong>Tienda Online:</strong> ' + (cat.tiendaActiva ? 'Activa' : 'Pausada') + ' · <strong>Moneda:</strong> ' + esc((cat.org && cat.org.moneda) || '$') + '</div>' +
          '<div>• <strong>Sorteos abiertos:</strong> ' + (sorteos.length ? sorteos.map(function (s) { return esc(s.fechaBingo); }).join(', ') : 'Ninguno abierto') + '</div>' +
          '<div>• <strong>Cuentas de cobro:</strong> ' + (cuentas.length ? cuentas.map(function (c) { return esc(c.entidad); }).join(', ') : 'Sin cuentas') + '</div>';
      } catch (e) {
        resBox.className = 'mt-3 alert alert-danger small mb-0';
        resBox.textContent = '❌ ' + e.message;
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-plug me-1"></i>Probar Conexión';
      }
    };
  }

  window.BotBingoUI = { render: render };
})();
