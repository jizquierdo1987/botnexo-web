(function () {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanDigits(str) {
    return String(str || '').replace(/[^\d]/g, '');
  }

  function formatDateNice(raw) {
    const s = String(raw || '').trim();
    if (!s) return '—';
    const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) return ymd[3] + '/' + ymd[2] + '/' + ymd[1];
    const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) return dmy[1].padStart(2, '0') + '/' + dmy[2].padStart(2, '0') + '/' + dmy[3];
    const dt = new Date(s);
    if (!isNaN(dt.getTime())) {
      const dd = String(dt.getDate()).padStart(2, '0');
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const yy = dt.getFullYear();
      return dd + '/' + mm + '/' + yy;
    }
    return s;
  }

  function formatTimeNice(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = s.match(/(\d{1,2}):(\d{2})/);
    if (m) return m[1].padStart(2, '0') + ':' + m[2];
    return s;
  }

  function getStatusKey(item) {
    if (item && item.estado_key) return item.estado_key;
    const low = String((item && item.estado) || '').toLowerCase();
    if (low.indexOf('pendiente') !== -1) return 'pendiente';
    if (low.indexOf('confirm') !== -1 || low.indexOf('aprobad') !== -1) return 'confirmado';
    if (low.indexOf('rechaz') !== -1 || low.indexOf('cancel') !== -1) return 'rechazado';
    return 'pendiente';
  }

  function badgeHtml(statusKey) {
    if (statusKey === 'confirmado') {
      return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;font-weight:600;padding:5px 10px;">Confirmado</span>';
    }
    if (statusKey === 'rechazado') {
      return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;font-weight:600;padding:5px 10px;">Rechazado</span>';
    }
    return '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;font-weight:600;padding:5px 10px;">Pendiente de aprobación</span>';
  }

  function buildWaLink(phone, text) {
    const d = cleanDigits(phone);
    if (!d) return '#';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text || '');
  }

  function buildWaMessageForItem(item, statusKey) {
    const fechaNice = formatDateNice(item.fecha_cirugia);
    const hIni = formatTimeNice(item.hora_inicio);
    const hFin = formatTimeNice(item.hora_fin);
    const rango = hIni && hFin ? (hIni + ' a ' + hFin) : (hIni || '');
    const nota = String(item.nota_coordinacion || '').trim();

    if (statusKey === 'confirmado') {
      return 'Hola ' + item.medico + ', confirmamos tu reserva de ' + item.quirofano +
        ' para el ' + fechaNice + (rango ? ' (' + rango + ')' : '') +
        ' — Procedimiento: ' + item.procedimiento + '.' +
        (nota ? ' Nota de coordinación: ' + nota : '');
    }
    if (statusKey === 'rechazado') {
      return 'Hola ' + item.medico + ', lamentablemente tu solicitud de ' + item.quirofano +
        ' para el ' + fechaNice + (rango ? ' (' + rango + ')' : '') +
        ' no pudo ser aprobada.' +
        (nota ? ' Motivo: ' + nota : ' Por favor contáctanos para reagendar.');
    }
    return 'Hola ' + item.medico + ', te escribimos de Coordinación de Quirófanos respecto a tu solicitud de ' +
      item.quirofano + ' el ' + fechaNice + (hIni ? ' a las ' + hIni : '') + '.';
  }

  async function render($el, orgData) {
    const orgId = orgData && orgData.organization ? orgData.organization.org_id : '';
    const state = {
      subtab: 'solicitudes',
      filterEstado: 'TODOS',
      search: '',
      editingMedico: null,
      editingEncamado: null,
      data: null,
      encData: null,
      massPreview: null,
      massSelected: {},
      massForm: {
        medico: '',
        fecha: '',
        nuevaFecha: '',
        motivo: 'Incapacidad médica del especialista',
      },
      syncTimer: null,
      syncAttempts: 0,
      syncingLabel: '',
      isLoading: false,
    };

    $el.innerHTML =
      '<div class="bn-card p-4 text-center text-secondary small"><div class="spinner-border spinner-border-sm text-success me-2"></div>Cargando agenda de quirófanos y directorio de médicos...</div>';

    function stopAutoSync() {
      if (state.syncTimer) {
        clearTimeout(state.syncTimer);
        state.syncTimer = null;
      }
      state.syncAttempts = 0;
      state.syncingLabel = '';
    }

    function needsSync(d) {
      if (!d) return false;
      const pendingCal = Number(d.pending_sync || 0) > 0;
      const pendingNotif = Number((state.encData && state.encData.notificaciones_pendientes) || 0) > 0;
      const cmd = String(d.bot_command || 'NINGUNO').toUpperCase();
      const pendingCmd =
        cmd === 'SINCRONIZAR_QUIROFANOS' ||
        cmd === 'RECARGAR_MEDICOS' ||
        cmd === 'ENVIAR_NOTIFICACIONES';
      return pendingCal || pendingNotif || pendingCmd;
    }

    function scheduleAutoSync(label) {
      if (state.syncTimer) clearTimeout(state.syncTimer);
      if (label) state.syncingLabel = label;

      const MAX_ATTEMPTS = 10; // ~35 segundos máximo
      if (state.syncAttempts >= MAX_ATTEMPTS) {
        stopAutoSync();
        draw();
        return;
      }

      state.syncTimer = setTimeout(async function () {
        // Si el usuario salió de la pestaña, detener el temporizador
        if (!document.body.contains($el)) {
          stopAutoSync();
          return;
        }
        // Si está escribiendo en el formulario de médicos, esperar un ciclo sin redibujar
        const activeId = document.activeElement ? document.activeElement.id : '';
        if (/^(med|enc|mr)/.test(activeId)) {
          scheduleAutoSync(state.syncingLabel);
          return;
        }

        state.syncAttempts++;
        try {
          const prevNeeds = needsSync(state.data);
          const [r, encR] = await Promise.all([
            window.BotApi.post('org_quirofanos_list', { org_id: orgId }, { useTenantShard: true, bypassCache: true }),
            window.BotApi.post('org_encamados_list', { org_id: orgId }, { useTenantShard: true, bypassCache: true }).catch(function () { return state.encData; })
          ]);
          state.data = r;
          if (encR && encR.ok) state.encData = encR;

          if (needsSync(r)) {
            draw();
            scheduleAutoSync(state.syncingLabel);
          } else {
            const doneMsg = r.bot_command_result || 'Sincronización con el bot y Calendar completada.';
            stopAutoSync();
            draw();
            if (prevNeeds) window.BotApp.toast(doneMsg);
          }
        } catch (e) {
          scheduleAutoSync(state.syncingLabel);
        }
      }, 3500);
    }

    async function loadData(opts) {
      const options = opts || {};
      if (state.isLoading) return;
      state.isLoading = true;
      try {
        const [r, encR] = await Promise.all([
          window.BotApi.post('org_quirofanos_list', { org_id: orgId }, { useTenantShard: true }),
          window.BotApi.post('org_encamados_list', { org_id: orgId }, { useTenantShard: true }).catch(function () { return state.encData; })
        ]);
        state.data = r;
        if (encR && encR.ok) state.encData = encR;
        if (needsSync(r) || options.expectSync) {
          state.syncAttempts = 0;
          state.syncingLabel = options.syncLabel || 'Sincronizando con Raspberry Pi y Google Calendar...';
          draw();
          scheduleAutoSync(state.syncingLabel);
        } else {
          stopAutoSync();
          draw();
        }
      } finally {
        state.isLoading = false;
      }
    }

    function openDecisionModal(item, decision) {
      const isApprove = decision === 'Confirmado';
      const fechaNice = formatDateNice(item.fecha_cirugia);
      const hIni = formatTimeNice(item.hora_inicio);
      const hFin = formatTimeNice(item.hora_fin);
      const headerTitle = isApprove ? 'Confirmar reserva de quirófano' : 'Rechazar solicitud de quirófano';
      const accentBg = isApprove ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger';
      const accentIcon = isApprove ? 'bi-calendar2-check-fill' : 'bi-calendar2-x-fill';
      const noteLabel = isApprove
        ? 'Nota de confirmación para el médico (opcional)'
        : 'Motivo del rechazo para el médico (opcional)';
      const notePlaceholder = isApprove
        ? 'Ej: Confirmado con enfermería, llegar 30 minutos antes.'
        : 'Ej: Quirófano reservado por urgencia; disponible hoy a las 18:00.';

      window.BotApp.openModal(
        headerTitle,
        '<div class="d-flex align-items-center gap-3 mb-3">' +
          '<div class="d-inline-flex align-items-center justify-content-center rounded-circle ' + accentBg + '" style="width:44px;height:44px;flex-shrink:0;">' +
            '<i class="bi ' + accentIcon + ' fs-5"></i>' +
          '</div>' +
          '<div class="small">' +
            '<div class="fw-bold text-dark">' + esc(item.procedimiento) + '</div>' +
            '<div class="text-secondary">' + esc(item.quirofano) + ' · ' + esc(fechaNice) + ' (' + esc(hIni) + ' – ' + esc(hFin) + ')</div>' +
          '</div>' +
        '</div>' +
        '<div class="bn-stat-box small mb-3">' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Médico:</span><strong>' + esc(item.medico) + '</strong></div>' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Paciente:</span><strong>' + esc(item.paciente) + '</strong></div>' +
          '<div class="d-flex justify-content-between py-1"><span class="text-secondary">Acción en Calendar:</span><strong>' +
            (isApprove ? 'Cambiar a verde [CONFIRMADO]' : 'Liberar espacio en Google Calendar') +
          '</strong></div>' +
        '</div>' +
        '<div class="small mb-2">' +
          '<label class="form-label fw-semibold" for="qfModalNota">' + esc(noteLabel) + '</label>' +
          '<textarea id="qfModalNota" rows="3" class="form-control form-control-sm" placeholder="' + esc(notePlaceholder) + '">' + esc(item.nota_coordinacion || '') + '</textarea>' +
        '</div>' +
        '<div class="form-check small mt-2">' +
          '<input class="form-check-input" type="checkbox" id="qfModalAutoWa" checked />' +
          '<label class="form-check-label fw-semibold text-success" for="qfModalAutoWa">Enviar aviso automático al WhatsApp del médico desde el bot</label>' +
        '</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn ' + (isApprove ? 'btn-success' : 'btn-danger') + ' btn-sm fw-semibold" id="qfModalConfirmBtn">' +
          (isApprove ? '<i class="bi bi-check-lg me-1"></i>Confirmar y actualizar Calendar' : '<i class="bi bi-x-lg me-1"></i>Rechazar y liberar espacio') +
        '</button>'
      );

      const confirmBtn = document.getElementById('qfModalConfirmBtn');
      confirmBtn.onclick = async function () {
        const nota = (document.getElementById('qfModalNota').value || '').trim();
        const autoWaEl = document.getElementById('qfModalAutoWa');
        const autoWa = autoWaEl ? autoWaEl.checked : true;
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
        try {
          const r = await window.BotApi.post(
            'org_quirofano_decision',
            { org_id: orgId, row_index: item.row_index, decision: decision, nota_coordinacion: nota, notificar_whatsapp_auto: autoWa },
            { useTenantShard: true }
          );
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);

          // Mostrar modal rápido de éxito con acceso directo a notificar por WhatsApp
          const waUrl = buildWaLink(r.telefono_medico || item.telefono_medico, r.wa_message);
          setTimeout(function () {
            window.BotApp.openModal(
              isApprove ? 'Reserva confirmada' : 'Solicitud rechazada',
              '<div class="text-center py-2">' +
                '<div class="d-inline-flex align-items-center justify-content-center rounded-circle ' + accentBg + ' mb-2" style="width:48px;height:48px;"><i class="bi ' + (isApprove ? 'bi-check-lg' : 'bi-x-lg') + ' fs-4"></i></div>' +
                '<h6 class="fw-bold mb-1">' + esc(item.quirofano) + ' · ' + esc(fechaNice) + ' (' + esc(hIni) + '–' + esc(hFin) + ')</h6>' +
                '<p class="small text-secondary mb-3">Google Calendar se actualizará automáticamente en unos segundos. ¿Deseas enviar el aviso ahora al WhatsApp del médico?</p>' +
                '<div class="bn-stat-box text-start small" style="white-space:pre-wrap;">' + esc(r.wa_message || '') + '</div>' +
              '</div>',
              '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cerrar</button>' +
              '<a href="' + waUrl + '" target="_blank" rel="noopener" class="btn btn-success btn-sm fw-semibold" id="qfBtnSendWaNow"><i class="bi bi-whatsapp me-1"></i>Notificar al médico por WhatsApp</a>'
            );
            const waBtn = document.getElementById('qfBtnSendWaNow');
            if (waBtn) waBtn.onclick = function () { window.BotApp.closeModal(); };
          }, 220);

          await loadData({ expectSync: true, syncLabel: 'Actualizando evento en Google Calendar...' });
        } catch (e) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = isApprove ? 'Confirmar y actualizar Calendar' : 'Rechazar y liberar espacio';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function openAccessModeModal(nextOpen) {
      window.BotApp.openModal(
        nextOpen ? 'Activar Modo Pruebas Abierto' : 'Activar Solo Médicos Acreditados',
        '<div class="d-flex align-items-start gap-3">' +
          '<div class="d-inline-flex align-items-center justify-content-center rounded-circle ' + (nextOpen ? 'bg-warning-subtle text-warning-emphasis' : 'bg-success-subtle text-success') + '" style="width:44px;height:44px;flex-shrink:0;">' +
            '<i class="bi ' + (nextOpen ? 'bi-unlock-fill' : 'bi-shield-lock-fill') + ' fs-5"></i>' +
          '</div>' +
          '<div class="small">' +
            '<p class="mb-2 fw-semibold text-dark">' +
              (nextOpen
                ? 'Cualquier contacto de WhatsApp podrá consultar disponibilidad y solicitar quirófanos temporalmente.'
                : 'Solo los números activos de tu lista blanca de Médicos Acreditados podrán usar /quirofano y consultar el calendario.') +
            '</p>' +
            '<p class="mb-0 text-secondary">El cambio se sincroniza en vivo con la Raspberry Pi sin reiniciar el bot (~10 a 15 segundos).</p>' +
          '</div>' +
        '</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn ' + (nextOpen ? 'btn-warning' : 'btn-success') + ' btn-sm fw-semibold" id="qfConfirmAccessBtn">' +
          (nextOpen ? 'Activar Modo Pruebas' : 'Activar Lista Blanca') +
        '</button>'
      );

      const btn = document.getElementById('qfConfirmAccessBtn');
      btn.onclick = async function () {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Aplicando...';
        try {
          const r = await window.BotApi.post(
            'org_quirofano_access_save',
            { org_id: orgId, acceso_abierto: nextOpen },
            { useTenantShard: true }
          );
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);
          await loadData({ expectSync: true, syncLabel: 'Aplicando política de acceso en el bot...' });
        } catch (e) {
          btn.disabled = false;
          btn.textContent = nextOpen ? 'Activar Modo Pruebas' : 'Activar Lista Blanca';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function openDeleteDoctorModal(medico) {
      window.BotApp.openModal(
        'Eliminar médico de la lista blanca',
        '<div class="d-flex align-items-start gap-3 small">' +
          '<div class="d-inline-flex align-items-center justify-content-center rounded-circle bg-danger-subtle text-danger" style="width:44px;height:44px;flex-shrink:0;"><i class="bi bi-person-x-fill fs-5"></i></div>' +
          '<div>' +
            '<p class="mb-1 fw-semibold text-dark">¿Eliminar a ' + esc(medico.nombre) + ' (' + esc(medico.telefono) + ')?</p>' +
            '<p class="mb-0 text-secondary">Este número dejará de tener acceso al módulo de quirófanos en modo producción.</p>' +
          '</div>' +
        '</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn btn-danger btn-sm fw-semibold" id="qfConfirmDelMed">Eliminar médico</button>'
      );

      const btn = document.getElementById('qfConfirmDelMed');
      btn.onclick = async function () {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Eliminando...';
        try {
          const r = await window.BotApi.post(
            'org_medico_delete',
            { org_id: orgId, row_index: medico.row_index },
            { useTenantShard: true }
          );
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);
          await loadData({ expectSync: true, syncLabel: 'Actualizando lista blanca en el bot...' });
        } catch (e) {
          btn.disabled = false;
          btn.textContent = 'Eliminar médico';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function draw() {
      const d = state.data || {
        acceso_abierto: false,
        acceso_configurado: false,
        quirofanos: [],
        medicos: [],
        stats: { pendientes: 0, confirmados: 0, rechazados: 0, medicos_activos: 0, medicos_total: 0 },
      };
      const isOpen = Boolean(d.acceso_abierto);
      const stats = d.stats || {};
      const noActiveDoctorsWarning = !isOpen && Number(stats.medicos_activos || 0) === 0;
      const isSyncing = Boolean(state.syncTimer) || needsSync(d);

      const syncBannerHtml = isSyncing
        ? '<div class="alert alert-info py-2 px-3 small d-flex align-items-center justify-content-between mb-3">' +
            '<div><span class="spinner-border spinner-border-sm me-2"></span><strong>' + esc(state.syncingLabel || 'Sincronizando con el bot y Google Calendar...') + '</strong> Esta vista se actualizará sola al terminar.</div>' +
            '<span class="badge text-bg-light border">Auto-sync activo</span>' +
          '</div>'
        : '';

      const accessBannerBg = isOpen ? '#fffbeb' : '#ecfdf5';
      const accessBannerBorder = isOpen ? '#fde68a' : '#a7f3d0';
      const accessTitleColor = isOpen ? '#92400e' : '#065f46';

      const accessHtml =
        '<div style="background:' + accessBannerBg + ';border:1px solid ' + accessBannerBorder + ';border-radius:14px;padding:16px 20px;margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">' +
          '<div style="min-width:260px;flex:1;">' +
            '<div style="font-size:14px;font-weight:700;color:' + accessTitleColor + ';margin-bottom:4px;">' +
              (isOpen
                ? '<i class="bi bi-unlock-fill me-1"></i>Control de Acceso: Modo Pruebas Abierto (cualquier WhatsApp puede usar /quirofano)'
                : '<i class="bi bi-shield-lock-fill me-1"></i>Control de Acceso: Solo Médicos Acreditados (Producción)') +
            '</div>' +
            '<div style="font-size:13px;color:#475569;">' +
              (isOpen
                ? 'Útil para demostraciones rápidas. Cuando entregues al hospital, cámbialo a "Solo médicos acreditados" para restringir a la lista blanca.'
                : 'Únicamente los números activos registrados en la pestaña "Médicos Acreditados" pueden consultar disponibilidad o solicitar quirófano.') +
            '</div>' +
            (noActiveDoctorsWarning
              ? '<div style="margin-top:8px;font-size:12px;font-weight:600;color:#b45309;"><i class="bi bi-exclamation-triangle-fill me-1"></i>Aún no tienes médicos activos en la lista blanca. Agrega al menos un número en "Médicos Acreditados" o activa temporalmente el Modo Pruebas.</div>'
              : '') +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button id="qfBtnToggleAccess" type="button" class="btn btn-sm fw-semibold ' + (isOpen ? 'btn-success' : 'btn-warning') + '">' +
              (isOpen ? '<i class="bi bi-shield-lock me-1"></i>Activar Solo Médicos Acreditados' : '<i class="bi bi-unlock me-1"></i>Cambiar a Modo Pruebas Abierto') +
            '</button>' +
            '<button id="qfBtnRefresh" type="button" class="btn btn-outline-secondary btn-sm fw-semibold"><i class="bi bi-arrow-clockwise me-1"></i>Actualizar</button>' +
          '</div>' +
        '</div>';

      const kpiHtml =
        '<div class="row g-3 mb-3">' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Pendientes de aprobación</div><div class="fs-3 fw-black text-warning">' + (stats.pendientes || 0) + '</div></div></div>' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Quirófanos confirmados</div><div class="fs-3 fw-black text-success">' + (stats.confirmados || 0) + '</div></div></div>' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Rechazados / Liberados</div><div class="fs-3 fw-black text-danger">' + (stats.rechazados || 0) + '</div></div></div>' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3"><div class="small text-secondary">Médicos acreditados activos</div><div class="fs-3 fw-black">' + (stats.medicos_activos || 0) + ' <span class="fs-6 fw-normal text-secondary">/ ' + (stats.medicos_total || 0) + '</span></div></div></div>' +
        '</div>';

      const encList = (state.encData && state.encData.encamados) || [];
      const encActivos = encList.filter(function (x) { return x.activo; }).length;
      const pendNotif = Number((state.encData && state.encData.notificaciones_pendientes) || 0);

      const subtabsHtml =
        '<div class="d-flex gap-2 flex-wrap mb-3">' +
          '<button type="button" data-qf-subtab="solicitudes" class="btn btn-sm fw-semibold ' +
            (state.subtab === 'solicitudes' ? 'btn-success' : 'btn-outline-secondary') +
          '"><i class="bi bi-hospital me-1"></i>Quirófanos (' + (d.quirofanos || []).length + ')</button>' +
          '<button type="button" data-qf-subtab="medicos" class="btn btn-sm fw-semibold ' +
            (state.subtab === 'medicos' ? 'btn-success' : 'btn-outline-secondary') +
          '"><i class="bi bi-person-badge me-1"></i>Médicos — Lista Blanca (' + (d.medicos || []).length + ')</button>' +
          '<button type="button" data-qf-subtab="encamados" class="btn btn-sm fw-semibold ' +
            (state.subtab === 'encamados' ? 'btn-success' : 'btn-outline-secondary') +
          '"><i class="bi bi-shield-lock me-1"></i>Encamados / PIN (' + encActivos + ')</button>' +
          '<button type="button" data-qf-subtab="reagendar" class="btn btn-sm fw-semibold ' +
            (state.subtab === 'reagendar' ? 'btn-success' : 'btn-outline-secondary') +
          '"><i class="bi bi-broadcast me-1"></i>Reagendación Masiva' + (pendNotif ? ' <span class="badge text-bg-warning ms-1">' + pendNotif + '</span>' : '') + '</button>' +
        '</div>';

      const bodyHtml =
        state.subtab === 'solicitudes'
          ? renderSolicitudes(d.quirofanos || [])
          : state.subtab === 'medicos'
          ? renderMedicos(d.medicos || [])
          : state.subtab === 'encamados'
          ? renderEncamados(encList)
          : renderReagendacionMasiva();

      $el.innerHTML = syncBannerHtml + accessHtml + kpiHtml + subtabsHtml + bodyHtml;
      bindEvents();
    }

    function renderSolicitudes(list) {
      const q = state.search.trim().toLowerCase();
      const filtered = list.filter(function (item) {
        const sk = getStatusKey(item);
        if (state.filterEstado === 'PENDIENTE' && sk !== 'pendiente') return false;
        if (state.filterEstado === 'CONFIRMADO' && sk !== 'confirmado') return false;
        if (state.filterEstado === 'RECHAZADO' && sk !== 'rechazado') return false;
        if (q) {
          const hay = (item.medico + ' ' + item.paciente + ' ' + item.procedimiento + ' ' + item.quirofano + ' ' + item.fecha_cirugia).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const toolbar =
        '<div class="bn-card p-3">' +
          '<div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">' +
            '<input id="qfSearchInput" type="text" class="form-control form-control-sm" value="' + esc(state.search) + '" placeholder="Buscar médico, paciente, cirugía o sala..." style="flex:1;min-width:220px;" />' +
            '<select id="qfFilterEstado" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.filterEstado === 'TODOS' ? ' selected' : '') + '>Todos los estados</option>' +
              '<option value="PENDIENTE"' + (state.filterEstado === 'PENDIENTE' ? ' selected' : '') + '>Pendientes</option>' +
              '<option value="CONFIRMADO"' + (state.filterEstado === 'CONFIRMADO' ? ' selected' : '') + '>Confirmados</option>' +
              '<option value="RECHAZADO"' + (state.filterEstado === 'RECHAZADO' ? ' selected' : '') + '>Rechazados</option>' +
            '</select>' +
          '</div>';

      if (filtered.length === 0) {
        return toolbar +
          '<div class="py-4 text-center text-secondary small">No hay solicitudes de quirófano con este filtro.</div></div>';
      }

      let rowsHtml = '';
      filtered.forEach(function (item) {
        const sk = getStatusKey(item);
        const isConfirmed = sk === 'confirmado';
        const isRejected = sk === 'rechazado';
        const fechaNice = formatDateNice(item.fecha_cirugia);
        const hIni = formatTimeNice(item.hora_inicio);
        const hFin = formatTimeNice(item.hora_fin);

        const syncNote = item.calendar_sync
          ? '<div class="small text-success mt-1" style="font-size:11px;"><i class="bi bi-check-circle-fill me-1"></i>Calendar: ' + esc(item.calendar_sync) + '</div>'
          : (isConfirmed || isRejected
            ? '<div class="small text-warning-emphasis mt-1" style="font-size:11px;"><span class="spinner-border spinner-border-sm me-1" style="width:10px;height:10px;"></span>Sincronizando Calendar...</div>'
            : '<div class="small text-secondary mt-1" style="font-size:11px;"><i class="bi bi-calendar-event me-1"></i>Evento tentativo amarillo</div>');

        const waMsg = buildWaMessageForItem(item, sk);

        rowsHtml +=
          '<tr>' +
            '<td class="small text-nowrap">' +
              '<div class="fw-bold text-dark">' + esc(fechaNice) + '</div>' +
              '<div class="text-secondary">' + esc(hIni) + (hFin ? ' – ' + esc(hFin) : '') + '</div>' +
              '<div class="fw-semibold" style="color:#0f766e;font-size:12px;">' + esc(item.quirofano) + '</div>' +
            '</td>' +
            '<td class="small">' +
              '<div class="fw-semibold text-dark">' + esc(item.medico) + '</div>' +
              '<div class="text-secondary" style="font-size:12px;">' + esc(item.especialidad || '') + ' · ' + esc(item.telefono_medico) + '</div>' +
            '</td>' +
            '<td class="small">' +
              '<div class="fw-semibold text-dark">' + esc(item.procedimiento) + '</div>' +
              '<div class="text-secondary" style="font-size:12px;">Paciente: ' + esc(item.paciente) + ' · Equipo: ' + esc(item.equipo_requerido) + '</div>' +
              (item.nota_coordinacion ? '<div style="font-size:12px;color:#0369a1;margin-top:2px;"><i class="bi bi-chat-left-quote me-1"></i>' + esc(item.nota_coordinacion) + '</div>' : '') +
            '</td>' +
            '<td>' + badgeHtml(sk) + syncNote + '</td>' +
            '<td class="text-end text-nowrap">' +
              '<div class="d-inline-flex gap-1 flex-wrap justify-content-end">' +
                (!isConfirmed ? '<button type="button" data-qf-decide="Confirmado" data-row="' + item.row_index + '" class="btn btn-success btn-sm py-0 px-2 fw-semibold"><i class="bi bi-check-lg me-1"></i>Aprobar</button>' : '') +
                (!isRejected ? '<button type="button" data-qf-decide="Rechazado" data-row="' + item.row_index + '" class="btn btn-danger btn-sm py-0 px-2 fw-semibold"><i class="bi bi-x-lg me-1"></i>Rechazar</button>' : '') +
                '<a href="' + buildWaLink(item.telefono_medico, waMsg) + '" target="_blank" rel="noopener" class="btn btn-dark btn-sm py-0 px-2 fw-semibold"><i class="bi bi-whatsapp me-1"></i>WA</a>' +
              '</div>' +
            '</td>' +
          '</tr>';
      });

      return toolbar +
        '<div class="table-responsive">' +
          '<table class="table table-hover align-middle mb-0">' +
            '<thead class="small text-secondary"><tr>' +
              '<th>Fecha / Sala</th>' +
              '<th>Médico</th>' +
              '<th>Cirugía y Paciente</th>' +
              '<th>Estado / Calendar</th>' +
              '<th class="text-end">Acciones</th>' +
            '</tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div></div>';
    }

    function renderMedicos(list) {
      const ed = state.editingMedico || {
        row_index: 0,
        telefono: '',
        nombre: '',
        especialidad: '',
        cedula_profesional: '',
        activo: true,
        notas: '',
      };

      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="fw-bold small mb-2">' +
            (ed.row_index ? '<i class="bi bi-pencil-square me-1 text-primary"></i>Editar Médico Acreditado' : '<i class="bi bi-person-plus-fill me-1 text-success"></i>Agregar Médico a la Lista Blanca de WhatsApp') +
          '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">WhatsApp (10 dígitos o con código país) *</label><input id="medTel" type="text" class="form-control form-control-sm" value="' + esc(ed.telefono) + '" placeholder="Ej: 5217441234567 o 7441234567" /></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Nombre completo *</label><input id="medNombre" type="text" class="form-control form-control-sm" value="' + esc(ed.nombre) + '" placeholder="Ej: Dr. Carlos Ruiz" /></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Especialidad</label><input id="medEsp" type="text" class="form-control form-control-sm" value="' + esc(ed.especialidad) + '" placeholder="Ej: Traumatología" /></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Cédula Profesional (opcional)</label><input id="medCedula" type="text" class="form-control form-control-sm" value="' + esc(ed.cedula_profesional) + '" placeholder="Ej: 8745123" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Estado</label><select id="medActivo" class="form-select form-select-sm"><option value="SI"' + (ed.activo ? ' selected' : '') + '>Activo (autorizado)</option><option value="NO"' + (!ed.activo ? ' selected' : '') + '>Inactivo (bloqueado)</option></select></div>' +
            '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Notas internas</label><input id="medNotas" type="text" class="form-control form-control-sm" value="' + esc(ed.notas) + '" placeholder="Ej: Consultorio piso 3" /></div>' +
          '</div>' +
          '<div class="mt-3 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="medBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="medBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' +
              (ed.row_index ? 'Guardar Cambios' : '+ Agregar Médico') +
            '</button>' +
          '</div>' +
        '</div>';

      let rowsHtml = '';
      list.forEach(function (m) {
        rowsHtml +=
          '<tr>' +
            '<td class="small fw-semibold text-dark">' + esc(m.nombre) + '</td>' +
            '<td class="small font-monospace">' + esc(m.telefono) + '</td>' +
            '<td class="small">' + esc(m.especialidad || '—') + '</td>' +
            '<td class="small text-secondary">' + esc(m.cedula_profesional || '—') + '</td>' +
            '<td>' +
              (m.activo
                ? '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">Autorizado</span>'
                : '<span class="badge rounded-pill text-bg-light border text-secondary">Inactivo</span>') +
            '</td>' +
            '<td class="text-end text-nowrap">' +
              '<div class="d-inline-flex gap-1">' +
                '<button type="button" data-med-edit="' + m.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
                '<button type="button" data-med-toggle="' + m.row_index + '" class="btn btn-outline-primary btn-sm py-0 px-2">' + (m.activo ? 'Desactivar' : 'Activar') + '</button>' +
                '<button type="button" data-med-del="' + m.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
              '</div>' +
            '</td>' +
          '</tr>';
      });

      const tableHtml =
        '<div class="bn-card p-3">' +
          (list.length === 0
            ? '<div class="py-4 text-center text-secondary small">Aún no hay médicos registrados. Agrega arriba el primer número de WhatsApp autorizado.</div>'
            : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr>' +
                  '<th>Médico</th><th>WhatsApp</th><th>Especialidad</th><th>Cédula Prof.</th><th>Estado</th><th class="text-end">Acciones</th>' +
                '</tr></thead>' +
                '<tbody>' + rowsHtml + '</tbody>' +
              '</table></div>') +
        '</div>';

      return formHtml + tableHtml;
    }


    function renderEncamados(list) {
      const ed = state.editingEncamado || {
        row_index: 0,
        pin_acceso: '',
        folio: '',
        paciente: '',
        habitacion_piso: '',
        medico_tratante: '',
        estado_general: 'Estable',
        ultimo_reporte: '',
        horario_visita: '11:00 a 13:00 y 17:00 a 19:00',
        familiar_autorizado: '',
        telefono_familiar: '',
        activo: true,
      };

      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small">' +
              (ed.row_index ? '<i class="bi bi-pencil-square me-1 text-primary"></i>Actualizar Ficha de Paciente Encamado (PIN: ' + esc(ed.pin_acceso) + ')' : '<i class="bi bi-hospital-fill me-1 text-success"></i>Alta de Paciente Encamado con PIN Seguro para Familiares') +
            '</div>' +
            '<span class="badge text-bg-light border small">Comando WhatsApp: /informe</span>' +
          '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Nombre del paciente *</label><input id="encPac" type="text" class="form-control form-control-sm" value="' + esc(ed.paciente) + '" placeholder="Ej: María López Hernández" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Habitación / Piso *</label><input id="encHab" type="text" class="form-control form-control-sm" value="' + esc(ed.habitacion_piso) + '" placeholder="Ej: Piso 2 - Hab. 204" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Médico tratante</label><input id="encMed" type="text" class="form-control form-control-sm" value="' + esc(ed.medico_tratante) + '" placeholder="Ej: Dr. Carlos Ruiz" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Estado general</label><select id="encEst" class="form-select form-select-sm">' +
              ['Estable', 'En cirugía', 'En recuperación', 'En observación', 'Evolución favorable', 'Alta médica'].map(function (st) {
                return '<option value="' + st + '"' + (ed.estado_general === st ? ' selected' : '') + '>' + st + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="col-md-6"><label class="form-label fw-semibold mb-1">Último reporte autorizado para familiares</label><input id="encRep" type="text" class="form-control form-control-sm" value="' + esc(ed.ultimo_reporte) + '" placeholder="Ej: Cirugía concluida sin complicaciones, pasó a recuperación." /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Familiar responsable</label><input id="encFam" type="text" class="form-control form-control-sm" value="' + esc(ed.familiar_autorizado) + '" placeholder="Ej: Ana López" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">WhatsApp familiar (opcional)</label><input id="encTel" type="text" class="form-control form-control-sm" value="' + esc(ed.telefono_familiar) + '" placeholder="Ej: 5217441234567" /></div>' +
            '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Horario de visitas</label><input id="encVis" type="text" class="form-control form-control-sm" value="' + esc(ed.horario_visita) + '" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Estado del PIN</label><select id="encAct" class="form-select form-select-sm"><option value="SI"' + (ed.activo ? ' selected' : '') + '>Activo (consultable)</option><option value="NO"' + (!ed.activo ? ' selected' : '') + '>Cerrado / Alta</option></select></div>' +
            '<div class="col-md-4 d-flex flex-column justify-content-end">' +
              '<div class="form-check"><input class="form-check-input" type="checkbox" id="encNotifyWa"' + (ed.telefono_familiar ? ' checked' : '') + ' /><label class="form-check-label fw-semibold text-success" for="encNotifyWa">Notificar reporte + PIN por WhatsApp automático</label></div>' +
              (ed.row_index ? '<div class="form-check"><input class="form-check-input" type="checkbox" id="encRegenPin" /><label class="form-check-label text-secondary" for="encRegenPin">Regenerar PIN de 6 dígitos</label></div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="mt-3 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="encBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="encBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' +
              (ed.row_index ? 'Guardar Actualización' : '+ Registrar Paciente y Generar PIN') +
            '</button>' +
          '</div>' +
        '</div>';

      let rowsHtml = '';
      list.forEach(function (p) {
        const estadoBadge = p.estado_general === 'Alta médica'
          ? '<span class="badge rounded-pill text-bg-secondary">Alta médica</span>'
          : (p.estado_general === 'En cirugía'
            ? '<span class="badge rounded-pill text-bg-warning">En cirugía</span>'
            : '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">' + esc(p.estado_general) + '</span>');

        rowsHtml +=
          '<tr>' +
            '<td class="small text-nowrap"><code class="fw-bold fs-6 text-success">' + esc(p.pin_acceso) + '</code><div class="text-secondary" style="font-size:11px;">' + esc(p.folio) + '</div></td>' +
            '<td class="small"><div class="fw-semibold text-dark">' + esc(p.paciente) + '</div><div class="text-secondary" style="font-size:12px;">' + esc(p.habitacion_piso) + ' · ' + esc(p.medico_tratante) + '</div></td>' +
            '<td class="small">' + estadoBadge + '<div class="text-secondary mt-1" style="font-size:12px;">' + esc(p.ultimo_reporte) + '</div><div class="text-secondary" style="font-size:11px;">Act.: ' + esc(p.ultima_actualizacion) + '</div></td>' +
            '<td class="small"><div>' + esc(p.familiar_autorizado || '—') + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(p.telefono_familiar || 'Sin teléfono') + '</div></td>' +
            '<td class="text-end text-nowrap">' +
              '<div class="d-inline-flex gap-1">' +
                '<button type="button" data-enc-copy="' + p.row_index + '" class="btn btn-outline-success btn-sm py-0 px-2" title="Copiar instrucciones con PIN"><i class="bi bi-clipboard"></i> PIN</button>' +
                '<button type="button" data-enc-edit="' + p.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Actualizar</button>' +
                '<button type="button" data-enc-del="' + p.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
              '</div>' +
            '</td>' +
          '</tr>';
      });

      const tableHtml =
        '<div class="bn-card p-3">' +
          (list.length === 0
            ? '<div class="py-4 text-center text-secondary small">Aún no hay pacientes encamados registrados. Registra uno arriba para generar su PIN seguro de 6 dígitos.</div>'
            : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>PIN Privado</th><th>Paciente / Habitación</th><th>Estado y Reporte</th><th>Familiar</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + rowsHtml + '</tbody>' +
              '</table></div>') +
        '</div>';

      return formHtml + tableHtml;
    }

    function renderReagendacionMasiva() {
      const f = state.massForm;
      const preview = state.massPreview;
      const notifs = (state.encData && state.encData.notificaciones) || [];

      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="fw-bold small mb-1"><i class="bi bi-broadcast text-warning me-1"></i>Reagendación Masiva por Ausencia o Incapacidad de Médico</div>' +
          '<div class="small text-secondary mb-3">Filtra las citas médicas afectadas, previsualiza los pacientes y envía avisos automáticos por WhatsApp en lote desde la Raspberry Pi.</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Médico o Especialidad</label><input id="mrMed" type="text" class="form-control form-control-sm" value="' + esc(f.medico) + '" placeholder="Ej: Pediatría, Reumatología, Dr. Ruiz" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Fecha / texto afectado (opcional)</label><input id="mrFecha" type="text" class="form-control form-control-sm" value="' + esc(f.fecha) + '" placeholder="Ej: 15/12/2026 o mañana" /></div>' +
            '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Nueva fecha / horario propuesto (opcional)</label><input id="mrNueva" type="text" class="form-control form-control-sm" value="' + esc(f.nuevaFecha) + '" placeholder="Ej: Jueves 18 de diciembre en el mismo horario" /></div>' +
            '<div class="col-12"><label class="form-label fw-semibold mb-1">Motivo para informar a los pacientes</label><input id="mrMotivo" type="text" class="form-control form-control-sm" value="' + esc(f.motivo) + '" /></div>' +
          '</div>' +
          '<div class="mt-3 d-flex gap-2 justify-content-end">' +
            '<button id="mrBtnPreview" type="button" class="btn btn-dark btn-sm fw-semibold"><i class="bi bi-search me-1"></i>Previsualizar Citas Afectadas</button>' +
          '</div>' +
        '</div>';

      let previewHtml = '';
      if (preview) {
        const list = preview.citas || [];
        if (list.length === 0) {
          previewHtml = '<div class="alert alert-light border small mb-3">No se encontraron citas pendientes que coincidan con ese filtro.</div>';
        } else {
          const rows = list.map(function (c) {
            const checked = state.massSelected[c.row_index] !== false;
            return '<tr>' +
              '<td><input type="checkbox" class="form-check-input mr-chk" data-mr-row="' + c.row_index + '"' + (checked ? ' checked' : '') + ' /></td>' +
              '<td class="small fw-semibold">' + esc(c.nombre) + '<div class="text-secondary font-monospace" style="font-size:11px;">' + esc(c.telefono) + '</div></td>' +
              '<td class="small">' + esc(c.especialidad) + '</td>' +
              '<td class="small">' + esc(c.horario) + '</td>' +
              '<td class="small"><span class="badge text-bg-light border">' + esc(c.estado) + '</span></td>' +
            '</tr>';
          }).join('');

          const selectedCount = list.filter(function (c) { return state.massSelected[c.row_index] !== false; }).length;
          previewHtml =
            '<div class="bn-card p-3 mb-3 border-warning">' +
              '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
                '<div class="fw-bold small">Citas afectadas encontradas (' + selectedCount + ' seleccionadas de ' + list.length + ')</div>' +
                '<button id="mrBtnExecute" type="button" class="btn btn-warning btn-sm fw-semibold"' + (selectedCount === 0 ? ' disabled' : '') + '><i class="bi bi-send-fill me-1"></i>Reagendar y Notificar por WhatsApp (' + selectedCount + ')</button>' +
              '</div>' +
              '<div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th style="width:32px;"></th><th>Paciente</th><th>Especialidad</th><th>Horario actual</th><th>Estado</th></tr></thead>' +
                '<tbody>' + rows + '</tbody>' +
              '</table></div>' +
            '</div>';
        }
      }

      const notifRows = notifs.slice(0, 15).map(function (n) {
        const stUp = String(n.estado || '').toUpperCase();
        const b = stUp === 'ENVIADO'
          ? '<span class="badge text-bg-success">Enviado</span>'
          : stUp === 'PENDIENTE'
          ? '<span class="badge text-bg-warning">En cola</span>'
          : '<span class="badge text-bg-danger">Error</span>';
        return '<tr>' +
          '<td class="small text-nowrap text-secondary">' + esc(n.fecha_creacion) + '</td>' +
          '<td class="small font-monospace">' + esc(n.telefono) + '</td>' +
          '<td class="small"><span class="badge text-bg-light border">' + esc(n.tipo) + '</span> ' + esc(n.referencia) + '</td>' +
          '<td class="small">' + b + (n.fecha_envio ? ' <span class="text-secondary" style="font-size:11px;">' + esc(n.fecha_envio) + '</span>' : '') + '</td>' +
        '</tr>';
      }).join('');

      const outboxHtml =
        '<div class="bn-card p-3">' +
          '<div class="fw-bold small mb-2"><i class="bi bi-whatsapp text-success me-1"></i>Monitor de Notificaciones Automáticas por WhatsApp</div>' +
          (notifs.length === 0
            ? '<div class="py-3 text-center text-secondary small">Aún no se han encolado avisos automáticos.</div>'
            : '<div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead class="small text-secondary"><tr><th>Fecha</th><th>Destino</th><th>Tipo / Ref.</th><th>Estado</th></tr></thead><tbody>' + notifRows + '</tbody></table></div>') +
        '</div>';

      return formHtml + previewHtml + outboxHtml;
    }

    function bindEvents() {
      const btnRefresh = $el.querySelector('#qfBtnRefresh');
      if (btnRefresh) {
        btnRefresh.onclick = function () {
          btnRefresh.disabled = true;
          if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
          loadData();
        };
      }

      const btnToggleAccess = $el.querySelector('#qfBtnToggleAccess');
      if (btnToggleAccess) {
        btnToggleAccess.onclick = function () {
          const nextOpen = !(state.data && state.data.acceso_abierto);
          openAccessModeModal(nextOpen);
        };
      }

      $el.querySelectorAll('[data-qf-subtab]').forEach(function (b) {
        b.onclick = function () {
          state.subtab = b.getAttribute('data-qf-subtab');
          state.editingMedico = null;
          draw();
        };
      });

      const inpSearch = $el.querySelector('#qfSearchInput');
      if (inpSearch) {
        inpSearch.oninput = function () {
          state.search = inpSearch.value;
          draw();
          const f = $el.querySelector('#qfSearchInput');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }

      const selEstado = $el.querySelector('#qfFilterEstado');
      if (selEstado) {
        selEstado.onchange = function () {
          state.filterEstado = selEstado.value;
          draw();
        };
      }

      $el.querySelectorAll('[data-qf-decide]').forEach(function (b) {
        b.onclick = function () {
          const decision = b.getAttribute('data-qf-decide');
          const rowIndex = Number(b.getAttribute('data-row'));
          const found = (state.data && state.data.quirofanos || []).find(function (x) { return x.row_index === rowIndex; });
          if (found) openDecisionModal(found, decision);
        };
      });

      const btnMedSave = $el.querySelector('#medBtnSave');
      if (btnMedSave) {
        btnMedSave.onclick = async function () {
          const payload = {
            org_id: orgId,
            row_index: state.editingMedico ? state.editingMedico.row_index : 0,
            telefono: ($el.querySelector('#medTel').value || '').trim(),
            nombre: ($el.querySelector('#medNombre').value || '').trim(),
            especialidad: ($el.querySelector('#medEsp').value || '').trim(),
            cedula_profesional: ($el.querySelector('#medCedula').value || '').trim(),
            activo: $el.querySelector('#medActivo').value === 'SI',
            notas: ($el.querySelector('#medNotas').value || '').trim(),
          };
          btnMedSave.disabled = true;
          btnMedSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            const r = await window.BotApi.post('org_medico_save', payload, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingMedico = null;
            await loadData({ expectSync: true, syncLabel: 'Sincronizando lista blanca de médicos con el bot...' });
          } catch (e) {
            btnMedSave.disabled = false;
            btnMedSave.textContent = state.editingMedico ? 'Guardar Cambios' : '+ Agregar Médico';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      const btnMedCancel = $el.querySelector('#medBtnCancel');
      if (btnMedCancel) {
        btnMedCancel.onclick = function () {
          state.editingMedico = null;
          draw();
        };
      }

      $el.querySelectorAll('[data-med-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-med-edit'));
          const found = (state.data.medicos || []).find(function (m) { return m.row_index === idx; });
          if (found) {
            state.editingMedico = Object.assign({}, found);
            draw();
          }
        };
      });

      $el.querySelectorAll('[data-med-toggle]').forEach(function (b) {
        b.onclick = async function () {
          const idx = Number(b.getAttribute('data-med-toggle'));
          const found = (state.data.medicos || []).find(function (m) { return m.row_index === idx; });
          if (!found) return;
          b.disabled = true;
          try {
            const r = await window.BotApi.post(
              'org_medico_save',
              {
                org_id: orgId,
                row_index: found.row_index,
                telefono: found.telefono,
                nombre: found.nombre,
                especialidad: found.especialidad,
                cedula_profesional: found.cedula_profesional,
                activo: !found.activo,
                notas: found.notas,
              },
              { useTenantShard: true }
            );
            window.BotApp.toast(r.message);
            await loadData({ expectSync: true, syncLabel: 'Actualizando estado del médico en el bot...' });
          } catch (e) {
            b.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      });

      $el.querySelectorAll('[data-med-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-med-del'));
          const found = (state.data.medicos || []).find(function (m) { return m.row_index === idx; });
          if (found) openDeleteDoctorModal(found);
        };
      });

      const btnEncSave = $el.querySelector('#encBtnSave');
      if (btnEncSave) {
        btnEncSave.onclick = async function () {
          const regenEl = $el.querySelector('#encRegenPin');
          const payload = {
            org_id: orgId,
            row_index: state.editingEncamado ? state.editingEncamado.row_index : 0,
            pin_acceso: state.editingEncamado ? state.editingEncamado.pin_acceso : '',
            folio: state.editingEncamado ? state.editingEncamado.folio : '',
            paciente: ($el.querySelector('#encPac').value || '').trim(),
            habitacion_piso: ($el.querySelector('#encHab').value || '').trim(),
            medico_tratante: ($el.querySelector('#encMed').value || '').trim(),
            estado_general: $el.querySelector('#encEst').value,
            ultimo_reporte: ($el.querySelector('#encRep').value || '').trim(),
            horario_visita: ($el.querySelector('#encVis').value || '').trim(),
            familiar_autorizado: ($el.querySelector('#encFam').value || '').trim(),
            telefono_familiar: ($el.querySelector('#encTel').value || '').trim(),
            activo: $el.querySelector('#encAct').value === 'SI',
            regenerar_pin: regenEl ? regenEl.checked : false,
            notificar_familiar: $el.querySelector('#encNotifyWa').checked,
          };
          btnEncSave.disabled = true;
          btnEncSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            const r = await window.BotApi.post('org_encamado_save', payload, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingEncamado = null;
            await loadData({
              expectSync: Boolean(r.notified),
              syncLabel: 'Enviando aviso con PIN al familiar por WhatsApp...',
            });
          } catch (e) {
            btnEncSave.disabled = false;
            btnEncSave.textContent = state.editingEncamado ? 'Guardar Actualización' : '+ Registrar Paciente y Generar PIN';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      const btnEncCancel = $el.querySelector('#encBtnCancel');
      if (btnEncCancel) {
        btnEncCancel.onclick = function () {
          state.editingEncamado = null;
          draw();
        };
      }

      $el.querySelectorAll('[data-enc-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-enc-edit'));
          const found = ((state.encData && state.encData.encamados) || []).find(function (x) { return x.row_index === idx; });
          if (found) {
            state.editingEncamado = Object.assign({}, found);
            draw();
          }
        };
      });

      $el.querySelectorAll('[data-enc-copy]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-enc-copy'));
          const found = ((state.encData && state.encData.encamados) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          const txt =
            '🏥 Consulta segura de paciente (' + found.paciente + ' - ' + found.habitacion_piso + ')\n' +
            '🔐 Tu PIN privado de 6 dígitos es: ' + found.pin_acceso + '\n' +
            'Para consultar actualizaciones por WhatsApp escribe /informe e ingresa este PIN.';
          navigator.clipboard.writeText(txt).then(function () {
            window.BotApp.toast('Instrucciones y PIN ' + found.pin_acceso + ' copiados.');
          });
        };
      });

      $el.querySelectorAll('[data-enc-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-enc-del'));
          const found = ((state.encData && state.encData.encamados) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar registro de paciente encamado',
            '<p class="small mb-0">¿Eliminar la ficha de <strong>' + esc(found.paciente) + '</strong> (' + esc(found.habitacion_piso) + ')? El PIN <code>' + esc(found.pin_acceso) + '</code> dejará de funcionar inmediatamente.</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
            '<button class="btn btn-danger btn-sm fw-semibold" id="btnConfirmDelEnc">Eliminar registro</button>'
          );
          document.getElementById('btnConfirmDelEnc').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_encamado_delete', { org_id: orgId, row_index: idx }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await loadData();
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      });

      const btnMrPrev = $el.querySelector('#mrBtnPreview');
      if (btnMrPrev) {
        btnMrPrev.onclick = async function () {
          state.massForm = {
            medico: ($el.querySelector('#mrMed').value || '').trim(),
            fecha: ($el.querySelector('#mrFecha').value || '').trim(),
            nuevaFecha: ($el.querySelector('#mrNueva').value || '').trim(),
            motivo: ($el.querySelector('#mrMotivo').value || '').trim(),
          };
          btnMrPrev.disabled = true;
          btnMrPrev.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Buscando...';
          try {
            const r = await window.BotApi.post(
              'org_reagendar_preview',
              { org_id: orgId, medico_especialidad: state.massForm.medico, fecha_afectada: state.massForm.fecha },
              { useTenantShard: true }
            );
            state.massPreview = r;
            state.massSelected = {};
            (r.citas || []).forEach(function (c) { state.massSelected[c.row_index] = true; });
            draw();
          } catch (e) {
            btnMrPrev.disabled = false;
            btnMrPrev.textContent = 'Previsualizar Citas Afectadas';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      $el.querySelectorAll('.mr-chk').forEach(function (chk) {
        chk.onchange = function () {
          const rIdx = Number(chk.getAttribute('data-mr-row'));
          state.massSelected[rIdx] = chk.checked;
          draw();
        };
      });

      const btnMrExec = $el.querySelector('#mrBtnExecute');
      if (btnMrExec) {
        btnMrExec.onclick = function () {
          const list = (state.massPreview && state.massPreview.citas) || [];
          const selectedIds = list
            .filter(function (c) { return state.massSelected[c.row_index] !== false; })
            .map(function (c) { return c.row_index; });
          if (!selectedIds.length) return;

          state.massForm.nuevaFecha = ($el.querySelector('#mrNueva').value || '').trim();
          state.massForm.motivo = ($el.querySelector('#mrMotivo').value || '').trim();

          window.BotApp.openModal(
            'Confirmar Reagendación Masiva',
            '<div class="small">' +
              '<p class="mb-2">Se reprogramarán <strong>' + selectedIds.length + ' citas</strong> y el bot enviará un <strong>aviso automático por WhatsApp</strong> a cada paciente seleccionado.</p>' +
              '<div class="bn-stat-box">' +
                '<div><strong>Motivo:</strong> ' + esc(state.massForm.motivo || 'Fuerza mayor') + '</div>' +
                (state.massForm.nuevaFecha ? '<div><strong>Nueva propuesta:</strong> ' + esc(state.massForm.nuevaFecha) + '</div>' : '') +
              '</div>' +
            '</div>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
            '<button class="btn btn-warning btn-sm fw-semibold" id="btnConfirmMassExec"><i class="bi bi-send-fill me-1"></i>Enviar avisos ahora</button>'
          );

          document.getElementById('btnConfirmMassExec').onclick = async function () {
            const b = this;
            b.disabled = true;
            b.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Encolando...';
            try {
              const r = await window.BotApi.post(
                'org_reagendar_masivo',
                {
                  org_id: orgId,
                  row_indexes: selectedIds,
                  motivo: state.massForm.motivo,
                  nueva_fecha: state.massForm.nuevaFecha,
                },
                { useTenantShard: true }
              );
              window.BotApp.closeModal();
              window.BotApp.toast(r.message);
              state.massPreview = null;
              await loadData({
                expectSync: true,
                syncLabel: 'Enviando notificaciones automáticas de reagendación por WhatsApp...',
              });
            } catch (e) {
              b.disabled = false;
              b.textContent = 'Enviar avisos ahora';
              window.BotApp.toast('Error: ' + e.message);
            }
          };
        };
      }
    }

    try {
      await loadData();
    } catch (e) {
      $el.innerHTML =
        '<div class="alert alert-danger small">No se pudo cargar el módulo de Quirófanos: ' + esc(e.message) + '</div>';
    }
  }

  window.BotQuirofanosUI = { render: render };
})();
