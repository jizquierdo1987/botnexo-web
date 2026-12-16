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

  function fmtMoney(num, currency) {
    const val = Number(num || 0);
    const cur = String(currency || 'USD').toUpperCase();
    return (cur === 'MXN' ? '$' + val.toFixed(2) + ' MXN' : '$' + val.toFixed(2));
  }

  function ticketBadge(status) {
    const s = String(status || 'Pendiente');
    if (s === 'Atendido') return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">Atendido</span>';
    if (s === 'No atendido') return '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;">No atendido</span>';
    if (s === 'Anulado') return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">Anulado</span>';
    if (s === 'En Proceso') return '<span class="badge rounded-pill text-bg-primary">En Proceso</span>';
    return '<span class="badge rounded-pill text-bg-light border text-dark">Pendiente</span>';
  }

  function clientBadge(estado) {
    const low = String(estado || 'Activo').toLowerCase();
    if (low.indexOf('suspend') !== -1 || low.indexOf('cort') !== -1) {
      return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">' + esc(estado) + '</span>';
    }
    if (low.indexOf('mora') !== -1) {
      return '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;">' + esc(estado) + '</span>';
    }
    return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">' + esc(estado || 'Activo') + '</span>';
  }

  function buildWaLink(phone, text) {
    const d = cleanDigits(phone);
    if (!d) return '#';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text || '');
  }

  function exportCsv(filename, rows) {
    if (!rows || !rows.length) { window.BotApp.toast('No hay datos para exportar.'); return; }
    const keys = Object.keys(rows[0]);
    const lines = [keys.join(',')];
    rows.forEach(function (r) {
      lines.push(keys.map(function (k) {
        return '"' + String(r[k] == null ? '' : r[k]).replace(/"/g, '""') + '"';
      }).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  async function render($el, orgData) {
    const orgId = orgData && orgData.organization ? orgData.organization.org_id : '';
    const orgSlug = orgData && orgData.organization ? orgData.organization.slug : 'isp';
    const state = {
      subtab: 'tickets', // 'tickets' | 'clientes' | 'tecnicos' | 'materiales'
      ticketStatus: 'TODOS',
      ticketSearch: '',
      clientStatus: 'TODOS',
      clientSearch: '',
      editingClient: null,
      editingTech: null,
      data: null,
      syncTimer: null,
      syncAttempts: 0,
      syncLabel: '',
      isLoading: false,
    };

    $el.innerHTML =
      '<div class="bn-card p-4 text-center text-secondary small"><div class="spinner-border spinner-border-sm text-success me-2"></div>Cargando Operaciones ISP (Tickets, Materiales y Estado de Cuenta)...</div>';

    function stopAutoSync() {
      if (state.syncTimer) { clearTimeout(state.syncTimer); state.syncTimer = null; }
      state.syncAttempts = 0;
      state.syncLabel = '';
    }

    function needsSync(d) {
      if (!d) return false;
      const cmd = String(d.bot_command || 'NINGUNO').toUpperCase();
      return cmd === 'RECARGAR_ISP_CLIENTES' || cmd === 'ENVIAR_NOTIFICACIONES';
    }

    function scheduleAutoSync(label) {
      if (state.syncTimer) clearTimeout(state.syncTimer);
      if (label) state.syncLabel = label;
      if (state.syncAttempts >= 8) { stopAutoSync(); draw(); return; }

      state.syncTimer = setTimeout(async function () {
        if (!document.body.contains($el)) { stopAutoSync(); return; }
        const activeId = document.activeElement ? document.activeElement.id : '';
        if (/^(cli|tec|isp)/.test(activeId)) { scheduleAutoSync(state.syncLabel); return; }

        state.syncAttempts++;
        try {
          const prevNeeds = needsSync(state.data);
          const r = await window.BotApi.post('org_isp_overview', { org_id: orgId }, { useTenantShard: true, bypassCache: true });
          state.data = r;
          if (needsSync(r)) {
            draw();
            scheduleAutoSync(state.syncLabel);
          } else {
            const msg = r.bot_command_result || 'Sincronización con el bot ISP completada.';
            stopAutoSync();
            draw();
            if (prevNeeds) window.BotApp.toast(msg);
          }
        } catch (e) {
          scheduleAutoSync(state.syncLabel);
        }
      }, 3500);
    }

    async function loadData(opts) {
      const options = opts || {};
      if (state.isLoading) return;
      state.isLoading = true;
      try {
        const r = await window.BotApi.post('org_isp_overview', { org_id: orgId }, { useTenantShard: true });
        state.data = r;
        if (needsSync(r) || options.expectSync) {
          state.syncAttempts = 0;
          state.syncLabel = options.syncLabel || 'Sincronizando base ISP con la Raspberry Pi...';
          draw();
          scheduleAutoSync(state.syncLabel);
        } else {
          stopAutoSync();
          draw();
        }
      } finally {
        state.isLoading = false;
      }
    }

    function openManageTicketModal(tk) {
      const techs = (state.data && state.data.tecnicos || []).filter(function (t) { return t.activo; });
      const techOpts = '<option value="">— Sin asignar —</option>' +
        techs.map(function (t) {
          const sel = t.nombre === tk.tecnico_asignado ? ' selected' : '';
          return '<option value="' + esc(t.nombre) + '"' + sel + '>' + esc(t.nombre) + (t.zona ? ' (' + esc(t.zona) + ')' : '') + '</option>';
        }).join('') +
        (tk.tecnico_asignado && !techs.some(function (t) { return t.nombre === tk.tecnico_asignado; })
          ? '<option value="' + esc(tk.tecnico_asignado) + '" selected>' + esc(tk.tecnico_asignado) + '</option>'
          : '');

      const hasGps = tk.latitud && tk.longitud && tk.latitud.indexOf('No ') === -1 && tk.longitud.indexOf('No ') === -1;
      const gmapsUrl = hasGps ? ('https://www.google.com/maps?q=' + encodeURIComponent(tk.latitud + ',' + tk.longitud)) : '';

      window.BotApp.openModal(
        'Gestionar Ticket ' + tk.ticket_id + ' — ' + tk.nombre,
        '<div class="bn-stat-box small mb-3">' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Cliente / ID:</span><strong>' + esc(tk.nombre) + ' (' + esc(tk.suscriptor || '-') + ')</strong></div>' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Dirección:</span><span>' + esc(tk.direccion || '-') + (gmapsUrl ? ' <a href="' + gmapsUrl + '" target="_blank" class="ms-1 fw-semibold">Ver GPS</a>' : '') + '</span></div>' +
          '<div class="py-1"><span class="text-secondary">Falla reportada:</span> <strong>' + esc(tk.observaciones || '-') + '</strong></div>' +
        '</div>' +
        '<div class="row g-2 small">' +
          '<div class="col-md-6">' +
            '<label class="form-label fw-semibold mb-1">Estado del Ticket *</label>' +
            '<select id="tkMStatus" class="form-select form-select-sm">' +
              ['Pendiente', 'En Proceso', 'Atendido', 'No atendido', 'Anulado'].map(function (st) {
                return '<option value="' + st + '"' + (tk.status === st ? ' selected' : '') + '>' + st + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="col-md-6">' +
            '<label class="form-label fw-semibold mb-1">Técnico / Cuadrilla asignada</label>' +
            '<select id="tkMTech" class="form-select form-select-sm">' + techOpts + '</select>' +
          '</div>' +
          '<div class="col-12 mt-2 pt-2 border-top fw-bold text-success"><i class="bi bi-box-seam me-1"></i>Control de Materiales Consumidos en Campo</div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Fibra / Cable Drop (metros)</label><input id="tkMCable" type="number" step="0.5" min="0" class="form-control form-control-sm" value="' + esc(tk.material_cable_m || 0) + '" /></div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Conectores / Rosetas (cant.)</label><input id="tkMConn" type="number" step="1" min="0" class="form-control form-control-sm" value="' + esc(tk.material_conectores || 0) + '" /></div>' +
          '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Serie ONU / Módem</label><input id="tkMOnu" type="text" class="form-control form-control-sm font-monospace" value="' + esc(tk.material_onu_serie || '') + '" placeholder="Ej: HWTC94A21B" /></div>' +
          '<div class="col-12"><label class="form-label fw-semibold mb-1">Otros materiales (tensores, patchcord, herrajes)</label><input id="tkMOtros" type="text" class="form-control form-control-sm" value="' + esc(tk.material_otros || '') + '" placeholder="Ej: 2 tensores, 1 patchcord SC/APC" /></div>' +
          '<div class="col-12"><label class="form-label fw-semibold mb-1">Nota técnica de cierre / motivo (obligatorio si es No atendido o Anulado)</label><textarea id="tkMNota" rows="2" class="form-control form-control-sm" placeholder="Ej: Fusión en caja NAP-04, potencia óptica -18.5 dBm OK.">' + esc(tk.nota_cierre || '') + '</textarea></div>' +
          '<div class="col-12"><div class="form-check mt-1"><input class="form-check-input" type="checkbox" id="tkMNotifyWa" checked /><label class="form-check-label fw-semibold text-success" for="tkMNotifyWa">Enviar aviso automático al WhatsApp del cliente al guardar</label></div></div>' +
        '</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn bn-btn-primary btn-sm fw-semibold" id="tkMSaveBtn"><i class="bi bi-check-lg me-1"></i>Guardar Ticket y Materiales</button>'
      );

      const btn = document.getElementById('tkMSaveBtn');
      btn.onclick = async function () {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
        try {
          const r = await window.BotApi.post(
            'org_isp_ticket_update',
            {
              org_id: orgId,
              row_index: tk.row_index,
              status: document.getElementById('tkMStatus').value,
              tecnico_asignado: document.getElementById('tkMTech').value,
              material_cable_m: Number(document.getElementById('tkMCable').value || 0),
              material_conectores: Number(document.getElementById('tkMConn').value || 0),
              material_onu_serie: document.getElementById('tkMOnu').value.trim(),
              material_otros: document.getElementById('tkMOtros').value.trim(),
              nota_cierre: document.getElementById('tkMNota').value.trim(),
              notificar_cliente_auto: document.getElementById('tkMNotifyWa').checked,
            },
            { useTenantShard: true }
          );
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);
          await loadData({
            expectSync: Boolean(r.auto_notified),
            syncLabel: 'Enviando notificación de ticket al cliente por WhatsApp...',
          });
        } catch (e) {
          btn.disabled = false;
          btn.textContent = 'Guardar Ticket y Materiales';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function openDispatchTechModal(tk) {
      const techs = (state.data && state.data.tecnicos || []).filter(function (t) { return t.activo; });
      if (!techs.length) {
        window.BotApp.toast('Primero registra al menos un técnico en la pestaña "Técnicos de Campo".');
        return;
      }
      const hasGps = tk.latitud && tk.longitud && tk.latitud.indexOf('No ') === -1;
      const gmaps = hasGps ? ('https://www.google.com/maps?q=' + tk.latitud + ',' + tk.longitud) : 'Sin GPS registrado';

      const opts = techs.map(function (t) {
        const sel = t.nombre === tk.tecnico_asignado ? ' selected' : '';
        return '<option value="' + esc(t.telefono) + '"' + sel + '>' + esc(t.nombre) + ' (' + esc(t.telefono) + ')</option>';
      }).join('');

      window.BotApp.openModal(
        'Enviar Orden ' + tk.ticket_id + ' a Técnico por WhatsApp',
        '<div class="small mb-3">' +
          '<label class="form-label fw-semibold">Selecciona técnico de campo</label>' +
          '<select id="dispTechSel" class="form-select form-select-sm">' + opts + '</select>' +
        '</div>' +
        '<div class="bn-stat-box small" id="dispPreview" style="white-space:pre-wrap;"></div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cerrar</button>' +
        '<a href="#" target="_blank" rel="noopener" class="btn btn-success btn-sm fw-semibold" id="dispWaBtn"><i class="bi bi-whatsapp me-1"></i>Enviar Orden por WhatsApp</a>'
      );

      const updateLink = function () {
        const sel = document.getElementById('dispTechSel');
        const msg =
          '🔧 *ORDEN TÉCNICA ' + tk.ticket_id + '*\n' +
          '• *Cliente:* ' + tk.nombre + '\n' +
          '• *Teléfono:* ' + (tk.contacto || tk.telefono) + '\n' +
          '• *Dirección:* ' + (tk.direccion || 'No especificada') + '\n' +
          '• *GPS:* ' + gmaps + '\n' +
          '• *Falla:* ' + (tk.observaciones || '-') + '\n\n' +
          'Al finalizar, reporta estado (*Atendido / No atendido*) y materiales utilizados (metros de fibra, serie ONU y conectores).';
        document.getElementById('dispPreview').textContent = msg;
        document.getElementById('dispWaBtn').href = buildWaLink(sel.value, msg);
      };
      document.getElementById('dispTechSel').onchange = updateLink;
      updateLink();
    }

    function draw() {
      const d = state.data || {
        moneda: 'USD',
        stats: {},
        tickets: [],
        clientes: [],
        tecnicos: [],
        materiales_por_tecnico: [],
      };
      const st = d.stats || {};
      const isSyncing = Boolean(state.syncTimer) || needsSync(d);

      const syncBanner = isSyncing
        ? '<div class="alert alert-info py-2 px-3 small d-flex align-items-center justify-content-between mb-3">' +
            '<div><span class="spinner-border spinner-border-sm me-2"></span><strong>' + esc(state.syncLabel || 'Sincronizando con el bot ISP...') + '</strong> Se actualizará automáticamente.</div>' +
            '<span class="badge text-bg-light border">Auto-sync activo</span>' +
          '</div>'
        : '';

      const kpiHtml =
        '<div class="row g-3 mb-3">' +
          '<div class="col-6 col-lg-3"><div class="bn-card p-3">' +
            '<div class="small text-secondary">Tickets Pendientes / Proceso</div>' +
            '<div class="fs-3 fw-black text-warning">' + ((st.tickets_pendientes || 0) + (st.tickets_proceso || 0)) + '</div>' +
            '<div class="small text-secondary">Atendidos: <strong class="text-success">' + (st.tickets_atendidos || 0) + '</strong> · No atend.: <strong>' + (st.tickets_no_atendidos || 0) + '</strong></div>' +
          '</div></div>' +
          '<div class="col-6 col-lg-3"><div class="bn-card p-3">' +
            '<div class="small text-secondary">Fibra / Cable Consumido</div>' +
            '<div class="fs-3 fw-black text-primary">' + (st.total_cable_m || 0) + ' <span class="fs-6 fw-normal">m</span></div>' +
            '<div class="small text-secondary">ONUs: <strong>' + (st.total_onus || 0) + '</strong> · Conectores: <strong>' + (st.total_conectores || 0) + '</strong></div>' +
          '</div></div>' +
          '<div class="col-6 col-lg-3"><div class="bn-card p-3">' +
            '<div class="small text-secondary">Abonados en Estado de Cuenta</div>' +
            '<div class="fs-3 fw-black text-success">' + (st.clientes_total || 0) + '</div>' +
            '<div class="small text-secondary">Mora: <strong class="text-warning-emphasis">' + (st.clientes_mora || 0) + '</strong> · Suspendidos: <strong class="text-danger">' + (st.clientes_suspendidos || 0) + '</strong></div>' +
          '</div></div>' +
          '<div class="col-6 col-lg-3"><div class="bn-card p-3">' +
            '<div class="small text-secondary">Cartera Pendiente</div>' +
            '<div class="fs-3 fw-black text-danger">' + esc(fmtMoney(st.cartera_pendiente || 0, d.moneda)) + '</div>' +
            '<div class="small text-secondary">Técnicos activos: <strong>' + (st.tecnicos_activos || 0) + '</strong></div>' +
          '</div></div>' +
        '</div>';

      const subtabsHtml =
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">' +
          '<div class="d-flex gap-2 flex-wrap">' +
            '<button type="button" data-isp-sub="tickets" class="btn btn-sm fw-semibold ' + (state.subtab === 'tickets' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-wrench-adjustable me-1"></i>Tickets y Materiales (' + (d.tickets || []).length + ')</button>' +
            '<button type="button" data-isp-sub="clientes" class="btn btn-sm fw-semibold ' + (state.subtab === 'clientes' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-wallet2 me-1"></i>Clientes y Estado de Cuenta (' + (d.clientes || []).length + ')</button>' +
            '<button type="button" data-isp-sub="tecnicos" class="btn btn-sm fw-semibold ' + (state.subtab === 'tecnicos' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-person-gear me-1"></i>Técnicos de Campo (' + (d.tecnicos || []).length + ')</button>' +
            '<button type="button" data-isp-sub="materiales" class="btn btn-sm fw-semibold ' + (state.subtab === 'materiales' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-box-seam me-1"></i>Control de Materiales</button>' +
          '</div>' +
          '<div class="d-flex gap-2">' +
            ((d.clientes || []).length === 0 ? '<button type="button" id="ispBtnSeed" class="btn btn-outline-success btn-sm fw-semibold"><i class="bi bi-magic me-1"></i>Cargar Datos Demo</button>' : '') +
            '<button type="button" id="ispBtnRefresh" class="btn btn-outline-secondary btn-sm"><i class="bi bi-arrow-clockwise me-1"></i>Actualizar</button>' +
          '</div>' +
        '</div>';

      const bodyHtml =
        state.subtab === 'tickets' ? renderTickets(d.tickets || [])
        : state.subtab === 'clientes' ? renderClientes(d.clientes || [], d.moneda)
        : state.subtab === 'tecnicos' ? renderTecnicos(d.tecnicos || [])
        : renderMateriales(d.materiales_por_tecnico || [], d.tickets || []);

      $el.innerHTML = syncBanner + kpiHtml + subtabsHtml + bodyHtml;
      bindEvents();
    }

    function renderTickets(list) {
      const q = state.ticketSearch.trim().toLowerCase();
      const filtered = list.filter(function (tk) {
        if (state.ticketStatus !== 'TODOS' && tk.status !== state.ticketStatus) return false;
        if (q) {
          const hay = (tk.ticket_id + ' ' + tk.nombre + ' ' + tk.direccion + ' ' + tk.observaciones + ' ' + tk.tecnico_asignado + ' ' + tk.material_onu_serie).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const toolbar =
        '<div class="bn-card p-3">' +
          '<div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">' +
            '<input id="ispTkSearch" type="text" class="form-control form-control-sm" value="' + esc(state.ticketSearch) + '" placeholder="Buscar ticket, cliente, sector, técnico o serie ONU..." style="flex:1;min-width:220px;" />' +
            '<select id="ispTkStatus" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.ticketStatus === 'TODOS' ? ' selected' : '') + '>Todos los estados</option>' +
              ['Pendiente', 'En Proceso', 'Atendido', 'No atendido', 'Anulado'].map(function (s) {
                return '<option value="' + s + '"' + (state.ticketStatus === s ? ' selected' : '') + '>' + s + '</option>';
              }).join('') +
            '</select>' +
            '<button id="ispTkCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>';

      if (!filtered.length) {
        return toolbar + '<div class="py-4 text-center text-secondary small">No hay tickets técnicos con este filtro.</div></div>';
      }

      const rows = filtered.map(function (tk) {
        const matParts = [];
        if (tk.material_cable_m > 0) matParts.push(tk.material_cable_m + 'm cable');
        if (tk.material_conectores > 0) matParts.push(tk.material_conectores + ' con.');
        if (tk.material_onu_serie) matParts.push('ONU: ' + tk.material_onu_serie);
        if (tk.material_otros) matParts.push(tk.material_otros);
        const matSummary = matParts.length ? matParts.join(' · ') : '<span class="text-secondary">Sin consumo</span>';

        return '<tr>' +
          '<td class="small text-nowrap"><div class="fw-bold font-monospace text-dark">' + esc(tk.ticket_id) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(tk.fecha) + '</div></td>' +
          '<td class="small"><div class="fw-semibold text-dark">' + esc(tk.nombre) + '</div><div class="text-secondary" style="font-size:12px;">' + esc(tk.direccion || '-') + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(tk.contacto || tk.telefono) + '</div></td>' +
          '<td class="small"><div>' + esc(tk.observaciones || '-') + '</div>' + (tk.nota_cierre ? '<div class="text-primary" style="font-size:12px;"><i class="bi bi-check2-square me-1"></i>' + esc(tk.nota_cierre) + '</div>' : '') + '</td>' +
          '<td class="small">' + ticketBadge(tk.status) + '<div class="text-secondary mt-1" style="font-size:12px;"><i class="bi bi-person-badge me-1"></i>' + esc(tk.tecnico_asignado || 'Sin asignar') + '</div></td>' +
          '<td class="small" style="font-size:12px;">' + matSummary + '</td>' +
          '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
            '<button type="button" data-isp-tk-edit="' + tk.row_index + '" class="btn btn-dark btn-sm py-0 px-2 fw-semibold">Cerrar / Materiales</button>' +
            '<button type="button" data-isp-tk-disp="' + tk.row_index + '" class="btn btn-outline-success btn-sm py-0 px-2" title="Enviar orden a técnico"><i class="bi bi-send"></i></button>' +
          '</div></td>' +
        '</tr>';
      }).join('');

      return toolbar +
        '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
          '<thead class="small text-secondary"><tr><th>Ticket</th><th>Cliente / Dirección</th><th>Falla / Cierre</th><th>Estado / Técnico</th><th>Materiales</th><th class="text-end">Acciones</th></tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table></div></div>';
    }

    function renderClientes(list, moneda) {
      const ed = state.editingClient || {
        row_index: 0, contrato: '', cedula_id: '', nombre: '', whatsapp: '',
        plan: 'Plan Familia Plus 250 Mbps', mensualidad: 28, dia_corte: 'Día 05 de cada mes',
        saldo_pendiente: 0, estado_servicio: 'Activo', sector_nodo: '', ultimo_pago: '', notas: ''
      };

      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small">' + (ed.row_index ? '<i class="bi bi-pencil-square me-1 text-primary"></i>Editar Abonado (' + esc(ed.contrato) + ')' : '<i class="bi bi-person-plus-fill me-1 text-success"></i>Registrar Abonado para Consulta de Estado de Cuenta') + '</div>' +
            '<span class="badge text-bg-light border small">Comando WhatsApp: /cuenta · /saldo</span>' +
          '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">N° Contrato</label><input id="cliCont" class="form-control form-control-sm font-monospace" value="' + esc(ed.contrato) + '" placeholder="GN-1001" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Cédula / ID</label><input id="cliCed" class="form-control form-control-sm" value="' + esc(ed.cedula_id) + '" placeholder="1900390921" /></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Nombre completo *</label><input id="cliNom" class="form-control form-control-sm" value="' + esc(ed.nombre) + '" placeholder="Ej: Juan Pérez" /></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">WhatsApp del cliente</label><input id="cliWa" class="form-control form-control-sm font-monospace" value="' + esc(ed.whatsapp) + '" placeholder="593984885933" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Plan contratado</label><input id="cliPlan" class="form-control form-control-sm" value="' + esc(ed.plan) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Mensualidad</label><input id="cliMens" type="number" step="0.01" class="form-control form-control-sm" value="' + esc(ed.mensualidad) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Saldo pendiente</label><input id="cliSaldo" type="number" step="0.01" class="form-control form-control-sm" value="' + esc(ed.saldo_pendiente) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Estado servicio</label><select id="cliEst" class="form-select form-select-sm">' +
              ['Activo', 'En mora', 'Suspendido', 'Cortado'].map(function (s) {
                return '<option value="' + s + '"' + (ed.estado_servicio === s ? ' selected' : '') + '>' + s + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Fecha / Día de corte</label><input id="cliCorte" class="form-control form-control-sm" value="' + esc(ed.dia_corte) + '" /></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Sector / Caja NAP</label><input id="cliSec" class="form-control form-control-sm" value="' + esc(ed.sector_nodo) + '" placeholder="Ej: Barrio Norte / NAP-04" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Último pago</label><input id="cliUlt" class="form-control form-control-sm" value="' + esc(ed.ultimo_pago) + '" placeholder="Ej: 02/12/2026" /></div>' +
            '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Notas</label><input id="cliNotas" class="form-control form-control-sm" value="' + esc(ed.notas) + '" /></div>' +
          '</div>' +
          '<div class="mt-3 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="cliBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="cliBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' + (ed.row_index ? 'Guardar Cambios' : '+ Guardar Abonado') + '</button>' +
          '</div>' +
        '</div>';

      const q = state.clientSearch.trim().toLowerCase();
      const filtered = list.filter(function (c) {
        if (state.clientStatus !== 'TODOS') {
          const low = c.estado_servicio.toLowerCase();
          if (state.clientStatus === 'ACTIVO' && (low.indexOf('suspend') !== -1 || low.indexOf('mora') !== -1 || c.saldo_pendiente > 0)) return false;
          if (state.clientStatus === 'MORA' && !(low.indexOf('mora') !== -1 || c.saldo_pendiente > 0)) return false;
          if (state.clientStatus === 'SUSPENDIDO' && low.indexOf('suspend') === -1 && low.indexOf('cort') === -1) return false;
        }
        if (q) {
          const hay = (c.contrato + ' ' + c.cedula_id + ' ' + c.nombre + ' ' + c.whatsapp + ' ' + c.sector_nodo + ' ' + c.plan).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const rows = filtered.map(function (c) {
        return '<tr>' +
          '<td class="small text-nowrap"><div class="fw-bold font-monospace">' + esc(c.contrato) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(c.cedula_id || '-') + '</div></td>' +
          '<td class="small"><div class="fw-semibold text-dark">' + esc(c.nombre) + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(c.whatsapp || 'Sin WhatsApp') + '</div></td>' +
          '<td class="small"><div>' + esc(c.plan) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(c.sector_nodo || '-') + ' · Corte: ' + esc(c.dia_corte) + '</div></td>' +
          '<td class="small text-nowrap">' + clientBadge(c.estado_servicio) + '<div class="fw-bold mt-1 ' + (c.saldo_pendiente > 0 ? 'text-danger' : 'text-success') + '">' + esc(fmtMoney(c.saldo_pendiente, moneda)) + '</div></td>' +
          '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
            '<button type="button" data-cli-edit="' + c.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
            (c.saldo_pendiente > 0 ? '<button type="button" data-cli-paid="' + c.row_index + '" class="btn btn-outline-success btn-sm py-0 px-2" title="Marcar al día (saldo $0)">Saldar</button>' : '') +
            '<button type="button" data-cli-del="' + c.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');

      const tableHtml =
        '<div class="bn-card p-3">' +
          '<div class="d-flex flex-wrap gap-2 justify-content-between mb-3">' +
            '<input id="ispCliSearch" type="text" class="form-control form-control-sm" value="' + esc(state.clientSearch) + '" placeholder="Buscar por nombre, contrato, cédula, WhatsApp o sector..." style="flex:1;min-width:220px;" />' +
            '<select id="ispCliStatus" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.clientStatus === 'TODOS' ? ' selected' : '') + '>Todos</option>' +
              '<option value="ACTIVO"' + (state.clientStatus === 'ACTIVO' ? ' selected' : '') + '>Al día (Activos)</option>' +
              '<option value="MORA"' + (state.clientStatus === 'MORA' ? ' selected' : '') + '>Con saldo / Mora</option>' +
              '<option value="SUSPENDIDO"' + (state.clientStatus === 'SUSPENDIDO' ? ' selected' : '') + '>Suspendidos</option>' +
            '</select>' +
          '</div>' +
          (!filtered.length
            ? '<div class="py-4 text-center text-secondary small">No hay abonados registrados. Usa el formulario superior o pulsa "Cargar Datos Demo".</div>'
            : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>Contrato / ID</th><th>Abonado</th><th>Plan / Sector</th><th>Estado / Saldo</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + rows + '</tbody></table></div>') +
        '</div>';

      return formHtml + tableHtml;
    }

    function renderTecnicos(list) {
      const ed = state.editingTech || { row_index: 0, telefono: '', nombre: '', zona: '', activo: true, notas: '' };
      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="fw-bold small mb-2">' + (ed.row_index ? 'Editar Técnico de Campo' : '+ Agregar Técnico / Cuadrilla de Campo') + '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">WhatsApp *</label><input id="tecTel" class="form-control form-control-sm font-monospace" value="' + esc(ed.telefono) + '" placeholder="593984885933" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Nombre *</label><input id="tecNom" class="form-control form-control-sm" value="' + esc(ed.nombre) + '" placeholder="Ej: Ing. Luis Cabrera" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Zona / Sector</label><input id="tecZona" class="form-control form-control-sm" value="' + esc(ed.zona) + '" placeholder="Centro / Norte" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Estado</label><select id="tecAct" class="form-select form-select-sm"><option value="SI"' + (ed.activo ? ' selected' : '') + '>Activo</option><option value="NO"' + (!ed.activo ? ' selected' : '') + '>Inactivo</option></select></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Notas</label><input id="tecNotas" class="form-control form-control-sm" value="' + esc(ed.notas) + '" /></div>' +
          '</div>' +
          '<div class="mt-3 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="tecBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="tecBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' + (ed.row_index ? 'Guardar Cambios' : '+ Agregar Técnico') + '</button>' +
          '</div>' +
        '</div>';

      const rows = list.map(function (t) {
        return '<tr>' +
          '<td class="small fw-semibold">' + esc(t.nombre) + '</td>' +
          '<td class="small font-monospace">' + esc(t.telefono) + '</td>' +
          '<td class="small">' + esc(t.zona || '-') + '</td>' +
          '<td>' + (t.activo ? '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">Activo</span>' : '<span class="badge rounded-pill text-bg-light border text-secondary">Inactivo</span>') + '</td>' +
          '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
            '<button type="button" data-tec-edit="' + t.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
            '<button type="button" data-tec-del="' + t.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');

      return formHtml +
        '<div class="bn-card p-3">' +
          (!list.length
            ? '<div class="py-4 text-center text-secondary small">Aún no hay técnicos registrados.</div>'
            : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>Técnico</th><th>WhatsApp</th><th>Zona</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + rows + '</tbody></table></div>') +
        '</div>';
    }

    function renderMateriales(summary, tickets) {
      const rows = summary.map(function (m) {
        return '<tr>' +
          '<td class="small fw-semibold text-dark">' + esc(m.tecnico) + '</td>' +
          '<td class="small"><span class="badge text-bg-success">' + m.atendidos + '</span></td>' +
          '<td class="small"><span class="badge text-bg-warning">' + m.no_atendidos + '</span></td>' +
          '<td class="small fw-bold text-primary">' + m.cable_m + ' m</td>' +
          '<td class="small">' + m.conectores + '</td>' +
          '<td class="small font-monospace" style="font-size:11px;">' + (m.onus.length ? esc(m.onus.join(', ')) : '<span class="text-secondary">—</span>') + '</td>' +
        '</tr>';
      }).join('');

      return '<div class="bn-card p-3">' +
        '<div class="d-flex justify-content-between align-items-center mb-3">' +
          '<div><div class="fw-bold small"><i class="bi bi-box-seam text-success me-1"></i>Auditoría de Materiales Consumidos por Técnico</div><div class="small text-secondary">Consolida cable/fibra drop, conectores y series de ONU/módem registradas al cerrar tickets.</div></div>' +
          '<button id="ispMatCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>Exportar CSV</button>' +
        '</div>' +
        (!summary.length
          ? '<div class="py-4 text-center text-secondary small">Todavía no hay consumos de material registrados. Cierra un ticket en "Tickets y Materiales" para ver el acumulado aquí.</div>'
          : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
              '<thead class="small text-secondary"><tr><th>Técnico / Cuadrilla</th><th>Atendidos</th><th>No atendidos</th><th>Cable / Fibra</th><th>Conectores</th><th>Series ONU / Módem</th></tr></thead>' +
              '<tbody>' + rows + '</tbody></table></div>') +
      '</div>';
    }

    function bindEvents() {
      const btnRef = $el.querySelector('#ispBtnRefresh');
      if (btnRef) {
        btnRef.onclick = function () {
          btnRef.disabled = true;
          if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
          loadData();
        };
      }

      const btnSeed = $el.querySelector('#ispBtnSeed');
      if (btnSeed) {
        btnSeed.onclick = async function () {
          btnSeed.disabled = true;
          btnSeed.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Cargando...';
          try {
            const r = await window.BotApi.post('org_isp_seed_demo', { org_id: orgId }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            await loadData({ expectSync: true, syncLabel: 'Sincronizando clientes demo con el bot...' });
          } catch (e) {
            btnSeed.disabled = false;
            btnSeed.textContent = 'Cargar Datos Demo';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      $el.querySelectorAll('[data-isp-sub]').forEach(function (b) {
        b.onclick = function () {
          state.subtab = b.getAttribute('data-isp-sub');
          state.editingClient = null;
          state.editingTech = null;
          draw();
        };
      });

      const tkSearch = $el.querySelector('#ispTkSearch');
      if (tkSearch) {
        tkSearch.oninput = function () {
          state.ticketSearch = tkSearch.value;
          draw();
          const f = $el.querySelector('#ispTkSearch');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }
      const tkSt = $el.querySelector('#ispTkStatus');
      if (tkSt) tkSt.onchange = function () { state.ticketStatus = tkSt.value; draw(); };

      const tkCsv = $el.querySelector('#ispTkCsv');
      if (tkCsv) tkCsv.onclick = function () { exportCsv(orgSlug + '_tickets_materiales.csv', (state.data && state.data.tickets) || []); };

      const matCsv = $el.querySelector('#ispMatCsv');
      if (matCsv) matCsv.onclick = function () { exportCsv(orgSlug + '_materiales_por_tecnico.csv', (state.data && state.data.materiales_por_tecnico) || []); };

      $el.querySelectorAll('[data-isp-tk-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-isp-tk-edit'));
          const tk = ((state.data && state.data.tickets) || []).find(function (x) { return x.row_index === idx; });
          if (tk) openManageTicketModal(tk);
        };
      });

      $el.querySelectorAll('[data-isp-tk-disp]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-isp-tk-disp'));
          const tk = ((state.data && state.data.tickets) || []).find(function (x) { return x.row_index === idx; });
          if (tk) openDispatchTechModal(tk);
        };
      });

      // Clientes CRUD
      const cliSearch = $el.querySelector('#ispCliSearch');
      if (cliSearch) {
        cliSearch.oninput = function () {
          state.clientSearch = cliSearch.value;
          draw();
          const f = $el.querySelector('#ispCliSearch');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }
      const cliSt = $el.querySelector('#ispCliStatus');
      if (cliSt) cliSt.onchange = function () { state.clientStatus = cliSt.value; draw(); };

      const btnCliSave = $el.querySelector('#cliBtnSave');
      if (btnCliSave) {
        btnCliSave.onclick = async function () {
          const payload = {
            org_id: orgId,
            row_index: state.editingClient ? state.editingClient.row_index : 0,
            contrato: ($el.querySelector('#cliCont').value || '').trim(),
            cedula_id: ($el.querySelector('#cliCed').value || '').trim(),
            nombre: ($el.querySelector('#cliNom').value || '').trim(),
            whatsapp: ($el.querySelector('#cliWa').value || '').trim(),
            plan: ($el.querySelector('#cliPlan').value || '').trim(),
            mensualidad: Number($el.querySelector('#cliMens').value || 0),
            saldo_pendiente: Number($el.querySelector('#cliSaldo').value || 0),
            estado_servicio: $el.querySelector('#cliEst').value,
            dia_corte: ($el.querySelector('#cliCorte').value || '').trim(),
            sector_nodo: ($el.querySelector('#cliSec').value || '').trim(),
            ultimo_pago: ($el.querySelector('#cliUlt').value || '').trim(),
            notas: ($el.querySelector('#cliNotas').value || '').trim(),
          };
          btnCliSave.disabled = true;
          btnCliSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            const r = await window.BotApi.post('org_isp_client_save', payload, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingClient = null;
            await loadData({ expectSync: true, syncLabel: 'Sincronizando abonado con el bot WhatsApp...' });
          } catch (e) {
            btnCliSave.disabled = false;
            btnCliSave.textContent = state.editingClient ? 'Guardar Cambios' : '+ Guardar Abonado';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      const btnCliCancel = $el.querySelector('#cliBtnCancel');
      if (btnCliCancel) btnCliCancel.onclick = function () { state.editingClient = null; draw(); };

      $el.querySelectorAll('[data-cli-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-cli-edit'));
          const found = ((state.data && state.data.clientes) || []).find(function (x) { return x.row_index === idx; });
          if (found) { state.editingClient = Object.assign({}, found); draw(); }
        };
      });

      $el.querySelectorAll('[data-cli-paid]').forEach(function (b) {
        b.onclick = async function () {
          const idx = Number(b.getAttribute('data-cli-paid'));
          const found = ((state.data && state.data.clientes) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          b.disabled = true;
          const today = new Date();
          const dStr = String(today.getDate()).padStart(2, '0') + '/' + String(today.getMonth() + 1).padStart(2, '0') + '/' + today.getFullYear();
          try {
            const r = await window.BotApi.post('org_isp_client_save', Object.assign({}, found, {
              org_id: orgId,
              saldo_pendiente: 0,
              estado_servicio: 'Activo',
              ultimo_pago: dStr
            }), { useTenantShard: true });
            window.BotApp.toast('Pago aplicado: ' + found.nombre + ' al día ($0).');
            await loadData({ expectSync: true, syncLabel: 'Actualizando saldo en el bot...' });
          } catch (e) {
            b.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      });

      $el.querySelectorAll('[data-cli-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-cli-del'));
          const found = ((state.data && state.data.clientes) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar abonado',
            '<p class="small mb-0">¿Eliminar a <strong>' + esc(found.nombre) + '</strong> (' + esc(found.contrato) + ') de Clientes_ISP?</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-danger btn-sm fw-semibold" id="btnDelCliOk">Eliminar</button>'
          );
          document.getElementById('btnDelCliOk').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_isp_client_delete', { org_id: orgId, row_index: idx }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await loadData({ expectSync: true });
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      });

      // Técnicos CRUD
      const btnTecSave = $el.querySelector('#tecBtnSave');
      if (btnTecSave) {
        btnTecSave.onclick = async function () {
          btnTecSave.disabled = true;
          try {
            const r = await window.BotApi.post('org_isp_tech_save', {
              org_id: orgId,
              row_index: state.editingTech ? state.editingTech.row_index : 0,
              telefono: ($el.querySelector('#tecTel').value || '').trim(),
              nombre: ($el.querySelector('#tecNom').value || '').trim(),
              zona: ($el.querySelector('#tecZona').value || '').trim(),
              activo: $el.querySelector('#tecAct').value === 'SI',
              notas: ($el.querySelector('#tecNotas').value || '').trim(),
            }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingTech = null;
            await loadData({ expectSync: true });
          } catch (e) {
            btnTecSave.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }
      const btnTecCancel = $el.querySelector('#tecBtnCancel');
      if (btnTecCancel) btnTecCancel.onclick = function () { state.editingTech = null; draw(); };

      $el.querySelectorAll('[data-tec-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-tec-edit'));
          const found = ((state.data && state.data.tecnicos) || []).find(function (x) { return x.row_index === idx; });
          if (found) { state.editingTech = Object.assign({}, found); draw(); }
        };
      });

      $el.querySelectorAll('[data-tec-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-tec-del'));
          const found = ((state.data && state.data.tecnicos) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar técnico',
            '<p class="small mb-0">¿Eliminar a <strong>' + esc(found.nombre) + '</strong> del directorio de técnicos?</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-danger btn-sm fw-semibold" id="btnDelTecOk">Eliminar</button>'
          );
          document.getElementById('btnDelTecOk').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_isp_tech_delete', { org_id: orgId, row_index: idx }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await loadData();
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      });
    }

    try {
      await loadData();
    } catch (e) {
      $el.innerHTML = '<div class="alert alert-danger small">No se pudo cargar Operaciones ISP: ' + esc(e.message) + '</div>';
    }
  }

  window.BotIspUI = { render: render };
})();
