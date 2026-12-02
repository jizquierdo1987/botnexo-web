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

  function badgeHtml(estado) {
    const low = String(estado || '').toLowerCase();
    if (low.indexOf('confirm') !== -1 || low.indexOf('aprob') !== -1) {
      return '<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#dcfce7;color:#166534;">Confirmado</span>';
    }
    if (low.indexOf('rechaz') !== -1 || low.indexOf('cancel') !== -1) {
      return '<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#fee2e2;color:#991b1b;">Rechazado</span>';
    }
    return '<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#fef3c7;color:#92400e;">Pendiente de aprobación</span>';
  }

  function buildWaLink(phone, text) {
    const d = cleanDigits(phone);
    if (!d) return '#';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text || '');
  }

  async function render($el, orgData) {
    const orgId = orgData && orgData.organization ? orgData.organization.org_id : '';
    const state = {
      subtab: 'solicitudes', // 'solicitudes' | 'medicos'
      filterEstado: 'TODOS',
      search: '',
      editingMedico: null,
      data: null,
    };

    $el.innerHTML =
      '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:24px;text-align:center;color:#64748b;">Cargando agenda de quirófanos y directorio de médicos...</div>';

    async function loadData() {
      const r = await window.BotApi.post(
        'org_quirofanos_list',
        { org_id: orgId },
        { useTenantShard: true }
      );
      state.data = r;
      draw();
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

      const accessBannerBg = isOpen ? '#fffbeb' : '#ecfdf5';
      const accessBannerBorder = isOpen ? '#fde68a' : '#a7f3d0';
      const accessTitleColor = isOpen ? '#92400e' : '#065f46';

      const accessHtml =
        '<div style="background:' + accessBannerBg + ';border:1px solid ' + accessBannerBorder + ';border-radius:14px;padding:16px 20px;margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">' +
          '<div style="min-width:260px;flex:1;">' +
            '<div style="font-size:14px;font-weight:700;color:' + accessTitleColor + ';margin-bottom:4px;">' +
              (isOpen
                ? '🧪 Control de Acceso: Modo Pruebas Abierto (cualquier WhatsApp puede usar /quirofano)'
                : '🔒 Control de Acceso: Solo Médicos Acreditados (Producción)') +
            '</div>' +
            '<div style="font-size:13px;color:#475569;">' +
              (isOpen
                ? 'Útil para demostraciones rápidas. Cuando entregues al hospital, cámbialo a "Solo médicos acreditados" para restringir a la lista blanca.'
                : 'Únicamente los números activos registrados en la pestaña "Médicos Acreditados" pueden consultar disponibilidad o solicitar quirófano.') +
            '</div>' +
            (noActiveDoctorsWarning
              ? '<div style="margin-top:8px;font-size:12px;font-weight:600;color:#b45309;">⚠️ Aún no tienes médicos activos en la lista blanca. Agrega al menos un número en "Médicos Acreditados" o activa temporalmente el Modo Pruebas.</div>'
              : '') +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button id="qfBtnToggleAccess" type="button" style="cursor:pointer;border:none;border-radius:10px;padding:10px 16px;font-size:13px;font-weight:600;' +
              (isOpen
                ? 'background:#065f46;color:#fff;">🔒 Activar Solo Médicos Acreditados'
                : 'background:#d97706;color:#fff;">🧪 Cambiar a Modo Pruebas Abierto') +
            '</button>' +
            '<button id="qfBtnRefresh" type="button" style="cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:10px;padding:10px 14px;font-size:13px;font-weight:600;">↻ Actualizar</button>' +
          '</div>' +
        '</div>';

      const kpiHtml =
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px;">' +
          '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;">' +
            '<div style="font-size:12px;color:#64748b;">Pendientes de aprobación</div>' +
            '<div style="font-size:24px;font-weight:700;color:#b45309;margin-top:4px;">' + (stats.pendientes || 0) + '</div>' +
          '</div>' +
          '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;">' +
            '<div style="font-size:12px;color:#64748b;">Quirófanos confirmados</div>' +
            '<div style="font-size:24px;font-weight:700;color:#15803d;margin-top:4px;">' + (stats.confirmados || 0) + '</div>' +
          '</div>' +
          '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;">' +
            '<div style="font-size:12px;color:#64748b;">Rechazados / Liberados</div>' +
            '<div style="font-size:24px;font-weight:700;color:#b91c1c;margin-top:4px;">' + (stats.rechazados || 0) + '</div>' +
          '</div>' +
          '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;">' +
            '<div style="font-size:12px;color:#64748b;">Médicos acreditados activos</div>' +
            '<div style="font-size:24px;font-weight:700;color:#0f172a;margin-top:4px;">' + (stats.medicos_activos || 0) + ' <span style="font-size:13px;font-weight:500;color:#64748b;">/ ' + (stats.medicos_total || 0) + '</span></div>' +
          '</div>' +
        '</div>';

      const subtabsHtml =
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">' +
          '<button type="button" data-qf-subtab="solicitudes" style="cursor:pointer;border-radius:10px;padding:9px 16px;font-size:13px;font-weight:600;border:1px solid ' +
            (state.subtab === 'solicitudes' ? '#15803d;background:#15803d;color:#fff;' : '#d1d5db;background:#fff;color:#334155;') +
          '">🏥 Solicitudes de Quirófano (' + (d.quirofanos || []).length + ')</button>' +
          '<button type="button" data-qf-subtab="medicos" style="cursor:pointer;border-radius:10px;padding:9px 16px;font-size:13px;font-weight:600;border:1px solid ' +
            (state.subtab === 'medicos' ? '#15803d;background:#15803d;color:#fff;' : '#d1d5db;background:#fff;color:#334155;') +
          '">👨‍⚕️ Médicos Acreditados — Lista Blanca (' + (d.medicos || []).length + ')</button>' +
        '</div>';

      const bodyHtml = state.subtab === 'solicitudes' ? renderSolicitudes(d.quirofanos || []) : renderMedicos(d.medicos || []);

      $el.innerHTML = accessHtml + kpiHtml + subtabsHtml + bodyHtml;
      bindEvents();
    }

    function renderSolicitudes(list) {
      const q = state.search.trim().toLowerCase();
      const filtered = list.filter(function (item) {
        if (state.filterEstado !== 'TODOS') {
          const st = String(item.estado || '').toLowerCase();
          if (state.filterEstado === 'PENDIENTE' && (st.indexOf('confirm') !== -1 || st.indexOf('rechaz') !== -1)) return false;
          if (state.filterEstado === 'CONFIRMADO' && st.indexOf('confirm') === -1) return false;
          if (state.filterEstado === 'RECHAZADO' && st.indexOf('rechaz') === -1) return false;
        }
        if (q) {
          const hay = (item.medico + ' ' + item.paciente + ' ' + item.procedimiento + ' ' + item.quirofano + ' ' + item.fecha_cirugia).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const toolbar =
        '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:16px;">' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:14px;">' +
            '<input id="qfSearchInput" type="text" value="' + esc(state.search) + '" placeholder="Buscar médico, paciente, cirugía o sala..." style="flex:1;min-width:220px;padding:9px 12px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;" />' +
            '<select id="qfFilterEstado" style="padding:9px 12px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;background:#fff;">' +
              '<option value="TODOS"' + (state.filterEstado === 'TODOS' ? ' selected' : '') + '>Todos los estados</option>' +
              '<option value="PENDIENTE"' + (state.filterEstado === 'PENDIENTE' ? ' selected' : '') + '>Pendientes</option>' +
              '<option value="CONFIRMADO"' + (state.filterEstado === 'CONFIRMADO' ? ' selected' : '') + '>Confirmados</option>' +
              '<option value="RECHAZADO"' + (state.filterEstado === 'RECHAZADO' ? ' selected' : '') + '>Rechazados</option>' +
            '</select>' +
          '</div>';

      if (filtered.length === 0) {
        return toolbar +
          '<div style="padding:28px;text-align:center;color:#64748b;font-size:13px;">No hay solicitudes de quirófano con este filtro.</div></div>';
      }

      let rowsHtml = '';
      filtered.forEach(function (item) {
        const isConfirmed = item.estado.toLowerCase().indexOf('confirm') !== -1;
        const isRejected = item.estado.toLowerCase().indexOf('rechaz') !== -1;
        const syncNote = item.calendar_sync
          ? '<div style="font-size:11px;color:#15803d;margin-top:4px;">✓ Calendar: ' + esc(item.calendar_sync) + '</div>'
          : (isConfirmed || isRejected
            ? '<div style="font-size:11px;color:#b45309;margin-top:4px;">⏳ Sincronizando Calendar...</div>'
            : '<div style="font-size:11px;color:#64748b;margin-top:4px;">📅 Evento tentativo amarillo</div>');

        const waMsg = isConfirmed
          ? 'Hola ' + item.medico + ', confirmamos tu reserva de ' + item.quirofano + ' el ' + item.fecha_cirugia + ' (' + item.hora_inicio + ' a ' + item.hora_fin + ') para ' + item.procedimiento + '.' + (item.nota_coordinacion ? ' Nota: ' + item.nota_coordinacion : '')
          : isRejected
            ? 'Hola ' + item.medico + ', tu solicitud de ' + item.quirofano + ' el ' + item.fecha_cirugia + ' (' + item.hora_inicio + ' a ' + item.hora_fin + ') no pudo ser aprobada.' + (item.nota_coordinacion ? ' Motivo: ' + item.nota_coordinacion : '')
            : 'Hola ' + item.medico + ', te escribimos de Coordinación de Quirófanos respecto a tu solicitud de ' + item.quirofano + ' el ' + item.fecha_cirugia + ' (' + item.hora_inicio + ').';

        rowsHtml +=
          '<tr style="border-top:1px solid #f1f5f9;">' +
            '<td style="padding:12px 10px;vertical-align:top;font-size:13px;">' +
              '<div style="font-weight:700;color:#0f172a;">' + esc(item.fecha_cirugia) + '</div>' +
              '<div style="color:#334155;">' + esc(item.hora_inicio) + ' – ' + esc(item.hora_fin) + '</div>' +
              '<div style="font-size:12px;color:#0f766e;font-weight:600;margin-top:2px;">' + esc(item.quirofano) + '</div>' +
            '</td>' +
            '<td style="padding:12px 10px;vertical-align:top;font-size:13px;">' +
              '<div style="font-weight:600;color:#0f172a;">' + esc(item.medico) + '</div>' +
              '<div style="font-size:12px;color:#64748b;">' + esc(item.especialidad || '') + ' · ' + esc(item.telefono_medico) + '</div>' +
            '</td>' +
            '<td style="padding:12px 10px;vertical-align:top;font-size:13px;">' +
              '<div style="font-weight:600;color:#0f172a;">' + esc(item.procedimiento) + '</div>' +
              '<div style="font-size:12px;color:#475569;">Paciente: ' + esc(item.paciente) + ' · Equipo: ' + esc(item.equipo_requerido) + '</div>' +
              (item.nota_coordinacion ? '<div style="font-size:12px;color:#0369a1;margin-top:3px;">Nota: ' + esc(item.nota_coordinacion) + '</div>' : '') +
            '</td>' +
            '<td style="padding:12px 10px;vertical-align:top;">' + badgeHtml(item.estado) + syncNote + '</td>' +
            '<td style="padding:12px 10px;vertical-align:top;white-space:nowrap;">' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                (!isConfirmed ? '<button type="button" data-qf-decide="Confirmado" data-row="' + item.row_index + '" style="cursor:pointer;border:none;background:#15803d;color:#fff;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:600;">✓ Aprobar</button>' : '') +
                (!isRejected ? '<button type="button" data-qf-decide="Rechazado" data-row="' + item.row_index + '" style="cursor:pointer;border:none;background:#dc2626;color:#fff;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:600;">✕ Rechazar</button>' : '') +
                '<a href="' + buildWaLink(item.telefono_medico, waMsg) + '" target="_blank" rel="noopener" style="text-decoration:none;background:#0f172a;color:#fff;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:600;">WA</a>' +
              '</div>' +
            '</td>' +
          '</tr>';
      });

      return toolbar +
        '<div style="overflow-x:auto;">' +
          '<table style="width:100%;border-collapse:collapse;text-align:left;">' +
            '<thead><tr style="font-size:12px;color:#64748b;text-transform:uppercase;background:#f8fafc;">' +
              '<th style="padding:10px;">Fecha / Sala</th>' +
              '<th style="padding:10px;">Médico</th>' +
              '<th style="padding:10px;">Cirugía y Paciente</th>' +
              '<th style="padding:10px;">Estado / Calendar</th>' +
              '<th style="padding:10px;">Acciones</th>' +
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
        '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:18px;margin-bottom:16px;">' +
          '<div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:12px;">' +
            (ed.row_index ? '✏️ Editar Médico Acreditado' : '➕ Agregar Médico a la Lista Blanca de WhatsApp') +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">' +
            '<div>' +
              '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">WhatsApp (10 dígitos o con código país) *</label>' +
              '<input id="medTel" type="text" value="' + esc(ed.telefono) + '" placeholder="Ej: 5217441234567 o 7441234567" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;" />' +
            '</div>' +
            '<div>' +
              '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Nombre completo *</label>' +
              '<input id="medNombre" type="text" value="' + esc(ed.nombre) + '" placeholder="Ej: Dr. Carlos Ruiz" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;" />' +
            '</div>' +
            '<div>' +
              '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Especialidad</label>' +
              '<input id="medEsp" type="text" value="' + esc(ed.especialidad) + '" placeholder="Ej: Traumatología" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;" />' +
            '</div>' +
            '<div>' +
              '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Cédula Profesional (opcional)</label>' +
              '<input id="medCedula" type="text" value="' + esc(ed.cedula_profesional) + '" placeholder="Ej: 8745123" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;" />' +
            '</div>' +
            '<div>' +
              '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Estado</label>' +
              '<select id="medActivo" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;background:#fff;">' +
                '<option value="SI"' + (ed.activo ? ' selected' : '') + '>Activo (autorizado)</option>' +
                '<option value="NO"' + (!ed.activo ? ' selected' : '') + '>Inactivo (bloqueado)</option>' +
              '</select>' +
            '</div>' +
            '<div>' +
              '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Notas internas</label>' +
              '<input id="medNotas" type="text" value="' + esc(ed.notas) + '" placeholder="Ej: Consultorio piso 3" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font-size:13px;" />' +
            '</div>' +
          '</div>' +
          '<div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end;">' +
            (ed.row_index ? '<button id="medBtnCancel" type="button" style="cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:9px;padding:9px 14px;font-size:13px;font-weight:600;">Cancelar</button>' : '') +
            '<button id="medBtnSave" type="button" style="cursor:pointer;border:none;background:#15803d;color:#fff;border-radius:9px;padding:9px 18px;font-size:13px;font-weight:600;">' +
              (ed.row_index ? 'Guardar Cambios' : '+ Agregar Médico') +
            '</button>' +
          '</div>' +
        '</div>';

      let rowsHtml = '';
      list.forEach(function (m) {
        rowsHtml +=
          '<tr style="border-top:1px solid #f1f5f9;">' +
            '<td style="padding:11px 10px;font-size:13px;font-weight:600;color:#0f172a;">' + esc(m.nombre) + '</td>' +
            '<td style="padding:11px 10px;font-size:13px;color:#334155;">' + esc(m.telefono) + '</td>' +
            '<td style="padding:11px 10px;font-size:13px;color:#334155;">' + esc(m.especialidad || '—') + '</td>' +
            '<td style="padding:11px 10px;font-size:13px;color:#64748b;">' + esc(m.cedula_profesional || '—') + '</td>' +
            '<td style="padding:11px 10px;">' +
              (m.activo
                ? '<span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#dcfce7;color:#166534;">Autorizado</span>'
                : '<span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#f1f5f9;color:#475569;">Inactivo</span>') +
            '</td>' +
            '<td style="padding:11px 10px;white-space:nowrap;">' +
              '<div style="display:flex;gap:6px;">' +
                '<button type="button" data-med-edit="' + m.row_index + '" style="cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:600;">Editar</button>' +
                '<button type="button" data-med-toggle="' + m.row_index + '" style="cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:600;">' + (m.activo ? 'Desactivar' : 'Activar') + '</button>' +
                '<button type="button" data-med-del="' + m.row_index + '" style="cursor:pointer;border:none;background:#fee2e2;color:#b91c1c;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:600;">Eliminar</button>' +
              '</div>' +
            '</td>' +
          '</tr>';
      });

      const tableHtml =
        '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:16px;">' +
          (list.length === 0
            ? '<div style="padding:24px;text-align:center;color:#64748b;font-size:13px;">Aún no hay médicos registrados. Agrega arriba el primer número de WhatsApp autorizado.</div>'
            : '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;text-align:left;">' +
                '<thead><tr style="font-size:12px;color:#64748b;text-transform:uppercase;background:#f8fafc;">' +
                  '<th style="padding:10px;">Médico</th>' +
                  '<th style="padding:10px;">WhatsApp</th>' +
                  '<th style="padding:10px;">Especialidad</th>' +
                  '<th style="padding:10px;">Cédula Prof.</th>' +
                  '<th style="padding:10px;">Estado</th>' +
                  '<th style="padding:10px;">Acciones</th>' +
                '</tr></thead>' +
                '<tbody>' + rowsHtml + '</tbody>' +
              '</table></div>') +
        '</div>';

      return formHtml + tableHtml;
    }

    function bindEvents() {
      const btnRefresh = $el.querySelector('#qfBtnRefresh');
      if (btnRefresh) btnRefresh.onclick = function () { loadData(); };

      const btnToggleAccess = $el.querySelector('#qfBtnToggleAccess');
      if (btnToggleAccess) {
        btnToggleAccess.onclick = async function () {
          const nextOpen = !(state.data && state.data.acceso_abierto);
          const msg = nextOpen
            ? '¿Activar Modo Pruebas Abierto? Cualquier número de WhatsApp podrá consultar y solicitar quirófanos temporalmente.'
            : '¿Activar Solo Médicos Acreditados? Únicamente los números activos de tu lista blanca podrán usar /quirofano.';
          if (!confirm(msg)) return;
          btnToggleAccess.disabled = true;
          try {
            const r = await window.BotApi.post(
              'org_quirofano_access_save',
              { org_id: orgId, acceso_abierto: nextOpen },
              { useTenantShard: true }
            );
            window.BotApp.toast(r.message);
            await loadData();
          } catch (e) {
            btnToggleAccess.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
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
        b.onclick = async function () {
          const decision = b.getAttribute('data-qf-decide');
          const rowIndex = Number(b.getAttribute('data-row'));
          const promptLabel = decision === 'Confirmado'
            ? 'Nota opcional de confirmación para el médico (ej: Confirmado con enfermería, llegar 30 min antes):'
            : 'Motivo del rechazo para el médico (ej: Quirófano reservado por urgencia, disponible a las 18:00):';
          const nota = prompt(promptLabel, '');
          if (nota === null) return;
          b.disabled = true;
          try {
            const r = await window.BotApi.post(
              'org_quirofano_decision',
              { org_id: orgId, row_index: rowIndex, decision: decision, nota_coordinacion: nota },
              { useTenantShard: true }
            );
            window.BotApp.toast(r.message);
            await loadData();
          } catch (e) {
            b.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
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
          try {
            const r = await window.BotApi.post('org_medico_save', payload, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingMedico = null;
            await loadData();
          } catch (e) {
            btnMedSave.disabled = false;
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
            await loadData();
          } catch (e) {
            b.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      });

      $el.querySelectorAll('[data-med-del]').forEach(function (b) {
        b.onclick = async function () {
          const idx = Number(b.getAttribute('data-med-del'));
          if (!confirm('¿Eliminar este médico de la lista blanca de WhatsApp?')) return;
          b.disabled = true;
          try {
            const r = await window.BotApi.post(
              'org_medico_delete',
              { org_id: orgId, row_index: idx },
              { useTenantShard: true }
            );
            window.BotApp.toast(r.message);
            await loadData();
          } catch (e) {
            b.disabled = false;
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      });
    }

    try {
      await loadData();
    } catch (e) {
      $el.innerHTML =
        '<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:12px;padding:16px;font-size:13px;">No se pudo cargar el módulo de Quirófanos: ' + esc(e.message) + '</div>';
    }
  }

  window.BotQuirofanosUI = { render: render };
})();
