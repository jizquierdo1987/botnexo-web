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

  function cleanSerial(str) {
    return String(str || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function fmtMoney(num, currency) {
    const val = Number(num || 0);
    const cur = String(currency || 'USD').toUpperCase();
    return cur === 'MXN' ? '$' + val.toFixed(2) + ' MXN' : '$' + val.toFixed(2);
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

  function ontBadge(estado) {
    const s = String(estado || 'En Bodega');
    if (s === 'Instalada') return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">Instalada</span>';
    if (s === 'Asignada a Técnico') return '<span class="badge rounded-pill" style="background:#dbeafe;color:#1e40af;">Asignada a Técnico</span>';
    if (s === 'Retirada') return '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;">Retirada</span>';
    if (s === 'Dañada') return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">Dañada</span>';
    return '<span class="badge rounded-pill text-bg-light border text-dark">En Bodega</span>';
  }

  function moveTypeBadge(tipo) {
    const t = String(tipo || '').toUpperCase();
    if (t === 'INGRESO_BODEGA') return '<span class="badge" style="background:#dcfce7;color:#166534;">+ Ingreso Bodega</span>';
    if (t === 'DESPACHO_TECNICO') return '<span class="badge" style="background:#dbeafe;color:#1e40af;">→ Despacho Cuadrilla</span>';
    if (t === 'DEVOLUCION_BODEGA') return '<span class="badge" style="background:#fef3c7;color:#92400e;">↩ Devolución Bodega</span>';
    if (t === 'DEVENGO_TICKET') return '<span class="badge text-bg-dark">✓ Devengo Ticket</span>';
    return '<span class="badge text-bg-light border text-secondary">' + esc(t) + '</span>';
  }

  function buildWaLink(phone, text) {
    const d = cleanDigits(phone);
    if (!d) return '#';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text || '');
  }

  function exportCsv(filename, rows) {
    if (!rows || !rows.length) { window.BotApp.toast('No hay datos para exportar.'); return; }
    const keys = Object.keys(rows[0]).filter(function (k) { return k !== 'materiales_items'; });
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



  function buildPagerHtml(prefix, totalItems, currentPage, pageSize) {
    if (totalItems <= pageSize) return '';
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const startIdx = (safePage - 1) * pageSize + 1;
    const endIdx = Math.min(totalItems, safePage * pageSize);
    return (
      '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-2 border-top small">' +
        '<div class="text-secondary">Mostrando <strong>' + startIdx + '–' + endIdx + '</strong> de <strong>' + totalItems.toLocaleString() + '</strong></div>' +
        '<div class="d-flex align-items-center gap-2">' +
          '<select data-pg-size="' + esc(prefix) + '" class="form-select form-select-sm w-auto" title="Filas por página">' +
            [25, 50, 100].map(function (n) {
              return '<option value="' + n + '"' + (pageSize === n ? ' selected' : '') + '>' + n + ' / pág</option>';
            }).join('') +
          '</select>' +
          '<div class="btn-group btn-group-sm">' +
            '<button type="button" class="btn btn-outline-secondary" data-pg-nav="' + esc(prefix) + '" data-pg-to="' + (safePage - 1) + '"' + (safePage <= 1 ? ' disabled' : '') + '><i class="bi bi-chevron-left"></i> Anterior</button>' +
            '<span class="btn btn-light border disabled text-dark fw-semibold">' + safePage + ' / ' + totalPages + '</span>' +
            '<button type="button" class="btn btn-outline-secondary" data-pg-nav="' + esc(prefix) + '" data-pg-to="' + (safePage + 1) + '"' + (safePage >= totalPages ? ' disabled' : '') + '>Siguiente <i class="bi bi-chevron-right"></i></button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function paymentBadge(estado) {
    const s = String(estado || 'Pendiente');
    if (s === 'Aprobado') return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">Aprobado</span>';
    if (s === 'Rechazado') return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">Rechazado</span>';
    return '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;">Pendiente</span>';
  }

  function notifBadge(estado) {
    const s = String(estado || 'PENDIENTE').toUpperCase();
    if (s === 'ENVIADO') return '<span class="badge text-bg-success">Enviado</span>';
    if (s === 'ERROR') return '<span class="badge text-bg-danger">Error</span>';
    return '<span class="badge text-bg-warning">En cola</span>';
  }

  function compressReceiptImageToBase64(file) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = function () {
        try {
          const maxW = 720;
          const scale = img.naturalWidth > maxW ? (maxW / img.naturalWidth) : 1;
          const cw = Math.max(1, Math.round(img.naturalWidth * scale));
          const ch = Math.max(1, Math.round(img.naturalHeight * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          URL.revokeObjectURL(url);

          let q = 0.72;
          let dataUrl = canvas.toDataURL('image/jpeg', q);
          let b64 = dataUrl.split(',')[1] || '';
          while (b64.length > 44000 && q > 0.25) {
            q -= 0.12;
            dataUrl = canvas.toDataURL('image/jpeg', q);
            b64 = dataUrl.split(',')[1] || '';
          }
          if (b64.length > 48000) {
            return reject(new Error('La imagen es demasiado grande. Intenta con una captura más ligera.'));
          }
          resolve({ mime: 'image/jpeg', base64: b64 });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo leer el archivo de imagen.'));
      };
      img.src = url;
    });
  }

  function parseCsvText(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const firstLine = text.split('\n').find(function (l) { return l.trim().length > 0; }) || '';
    const semiCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    const delim = semiCount > commaCount ? ';' : ',';

    const rows = [];
    let curRow = [];
    let curVal = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const nxt = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && nxt === '"') { curVal += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { curVal += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === delim) { curRow.push(curVal.trim()); curVal = ''; }
        else if (ch === '\n') {
          curRow.push(curVal.trim());
          if (curRow.some(function (x) { return x !== ''; })) rows.push(curRow);
          curRow = [];
          curVal = '';
        } else { curVal += ch; }
      }
    }
    curRow.push(curVal.trim());
    if (curRow.some(function (x) { return x !== ''; })) rows.push(curRow);
    return rows;
  }

  function mapCsvRowsToClients(rawText) {
    const matrix = parseCsvText(rawText);
    if (matrix.length < 2) return [];
    const normHdr = function (s) {
      return String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
    };
    const headers = matrix[0].map(normHdr);

    const aliases = {
      contrato: ['contrato', 'n_contrato', 'num_contrato', 'codigo', 'id_cliente', 'id', 'servicio', 'cuenta'],
      cedula_id: ['cedula_id', 'cedula', 'ruc', 'dni', 'identificacion', 'documento', 'curp', 'rfc', 'ci'],
      nombre: ['nombre', 'nombre_completo', 'cliente', 'abonado', 'titular', 'razon_social'],
      whatsapp: ['whatsapp', 'telefono', 'celular', 'movil', 'contacto', 'phone', 'tel'],
      plan: ['plan', 'plan_contratado', 'paquete', 'velocidad', 'perfil'],
      mensualidad: ['mensualidad', 'tarifa', 'precio', 'valor', 'cuota', 'monto_plan'],
      dia_corte: ['dia_corte', 'corte', 'fecha_corte', 'vencimiento'],
      saldo_pendiente: ['saldo_pendiente', 'saldo', 'deuda', 'por_pagar', 'pendiente', 'balance'],
      estado_servicio: ['estado_servicio', 'estado', 'status', 'situacion'],
      sector_nodo: ['sector_nodo', 'sector', 'nodo', 'nap', 'caja_nap', 'zona', 'barrio'],
      ultimo_pago: ['ultimo_pago', 'fecha_ultimo_pago', 'ultimo_abono'],
      notas: ['notas', 'observaciones', 'comentario'],
      ont_serie: ['ont_serie', 'serie_ont', 'onu_serie', 'onu', 'ont', 'serie', 'sn'],
      ont_modelo: ['ont_modelo', 'modelo_ont', 'modelo_onu', 'modelo', 'equipo']
    };

    const colMap = {};
    Object.keys(aliases).forEach(function (field) {
      for (let i = 0; i < headers.length; i++) {
        if (aliases[field].indexOf(headers[i]) !== -1) {
          colMap[field] = i;
          break;
        }
      }
    });

    const out = [];
    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r];
      const get = function (f) {
        const idx = colMap[f];
        return idx !== undefined && idx < row.length ? String(row[idx] || '').trim() : '';
      };
      const nombre = get('nombre');
      const contrato = get('contrato');
      if (!nombre && !contrato) continue;
      out.push({
        contrato: contrato,
        cedula_id: get('cedula_id'),
        nombre: nombre,
        whatsapp: get('whatsapp'),
        plan: get('plan'),
        mensualidad: get('mensualidad'),
        dia_corte: get('dia_corte'),
        saldo_pendiente: get('saldo_pendiente'),
        estado_servicio: get('estado_servicio'),
        sector_nodo: get('sector_nodo'),
        ultimo_pago: get('ultimo_pago'),
        notas: get('notas'),
        ont_serie: get('ont_serie'),
        ont_modelo: get('ont_modelo')
      });
    }
    return out;
  }

  function downloadClientsCsvTemplate(orgSlug) {
    const headers = [
      'contrato', 'cedula_id', 'nombre', 'whatsapp', 'plan', 'mensualidad',
      'dia_corte', 'saldo_pendiente', 'estado_servicio', 'sector_nodo',
      'ultimo_pago', 'notas', 'ont_serie', 'ont_modelo'
    ];
    const sample = [
      ['ISP-2001', '1900112233', 'Ana Lucía Paredes', '593991112233', 'Plan Fibra Plus 500 Mbps', '23.90', 'Día 05 de cada mes', '0', 'Activo', 'Barrio Norte / NAP-04', '03/12/2026', 'Migrado desde Excel', 'HWTC90112233', 'Huawei EG8145X6'],
      ['ISP-2002', '1900445566', 'Pedro Antonio Loja', '593982223344', 'Plan Fibra Hogar 300 Mbps', '19.90', 'Día 10 de cada mes', '19.90', 'En mora', 'Sector Sur / NAP-08', '10/11/2026', '1 factura pendiente', 'ZTEG88223344', 'ZTE F6600P']
    ];
    const csvLines = [headers.join(',')].concat(sample.map(function (r) {
      return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
    }));
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plantilla_clientes_' + (orgSlug || 'isp') + '.csv';
    a.click();
  }


  function napColorFor(semaforo) {
    if (semaforo === 'rojo') return '#ef4444';
    if (semaforo === 'amarillo') return '#f59e0b';
    if (semaforo === 'gris') return '#64748b';
    return '#10b981';
  }

  function ensureNapLabelCss() {
    if (document.getElementById('bnNapLabelStyle')) return;
    const st = document.createElement('style');
    st.id = 'bnNapLabelStyle';
    st.textContent =
      '.bn-nap-lbl{background:rgba(15,23,42,.86);color:#fff;border:1px solid rgba(255,255,255,.45);' +
      'border-radius:4px;padding:1px 5px;font-size:10px;font-weight:700;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;' +
      'white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.35);pointer-events:none;line-height:1.25;}' +
      '.bn-nap-lbl-wrap{background:transparent!important;border:0!important;}';
    document.head.appendChild(st);
  }

  function napBadge(nap) {
    const sem = nap.semaforo || 'verde';
    const pct = Number(nap.porcentaje_uso || 0);
    if (sem === 'rojo') return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">' + pct + '% · Saturada</span>';
    if (sem === 'amarillo') return '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;">' + pct + '% · Alerta</span>';
    if (sem === 'gris') return '<span class="badge rounded-pill text-bg-secondary">' + esc(nap.estado || 'Mant.') + '</span>';
    return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">' + pct + '% · Vender</span>';
  }

  function demandClassBadge(cls) {
    const c = String(cls || '').toUpperCase();
    if (c === 'COBERTURA_OK') return '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">Cobertura OK</span>';
    if (c === 'SATURADA') return '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">NAP Saturada</span>';
    if (c === 'AMPLIACION_PROYECTO') return '<span class="badge rounded-pill" style="background:#ede9fe;color:#5b21b6;">Ampliación / Proyecto</span>';
    return '<span class="badge rounded-pill text-bg-light border text-secondary">Sin Cobertura</span>';
  }

  function downloadNapsCsvTemplate(orgSlug) {
    const headers = ['codigo_nap', 'sector', 'troncal', 'latitud', 'longitud', 'coordenada', 'puertos_totales', 'puertos_ocupados', 'puertos_danados', 'puertos_libres', 'porcentaje_uso', 'radio_cobertura_m', 'estado', 'notas'];
    const sample = [
      ['NAP-04', 'Centro / Av. Amazonas', 'F01M01 / A1', '-4.065900', '-78.956200', '-4.065900, -78.956200', '16', '5', '0', '11', '31.3', '250', 'Activa', 'Baja ocupación - vender'],
      ['NAP-08', 'Sector Sur / El Limón', 'F01M02 / B3', '-4.071400', '-78.954800', '-4.071400, -78.954800', '8', '7', '0', '1', '87.5', '250', 'Activa', 'Queda 1 puerto libre'],
      ['NAP-12', 'Barrio Norte / Av. del Maestro', 'F01M01 / C4', '-4.063100', '-78.952900', '-4.063100, -78.952900', '8', '8', '0', '0', '100', '250', 'Saturada', 'Evaluar splitter adicional']
    ];
    const lines = [headers.join(',')].concat(sample.map(function (r) {
      return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
    }));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plantilla_naps_' + (orgSlug || 'isp') + '.csv';
    a.click();
  }

  function exportNapsGeoJson(orgSlug, naps) {
    if (!naps || !naps.length) { window.BotApp.toast('No hay cajas NAP para exportar.'); return; }
    const fc = {
      type: 'FeatureCollection',
      name: (orgSlug || 'isp') + '_naps',
      crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
      features: naps.filter(function (n) { return n.latitud !== null && n.longitud !== null; }).map(function (n) {
        return {
          type: 'Feature',
          properties: {
            codigo_nap: n.codigo_nap,
            sector: n.sector,
            troncal: n.troncal,
            puertos_totales: n.puertos_totales,
            puertos_ocupados: n.puertos_ocupados,
            puertos_libres: n.puertos_libres,
            porcentaje_uso: n.porcentaje_uso,
            radio_cobertura_m: n.radio_cobertura_m,
            estado: n.estado,
            notas: n.notas
          },
          geometry: { type: 'Point', coordinates: [Number(n.longitud), Number(n.latitud)] }
        };
      })
    };
    const blob = new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (orgSlug || 'isp') + '_naps_qgis.geojson';
    a.click();
  }

  function parseNapNumeric(v) {
    const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.,-]/g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }

  function normalizeNapProps(rawObj, fallbackIdx) {
    const norm = {};
    Object.keys(rawObj || {}).forEach(function (k) {
      const nk = String(k || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      norm[nk] = rawObj[k];
    });
    const pick = function (keys, defVal) {
      for (let i = 0; i < keys.length; i++) {
        const v = norm[keys[i]];
        if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
      }
      return defVal;
    };

    const lat = parseNapNumeric(pick(['latitud', 'lat', 'y', 'latitude', 'coord_y'], ''));
    const lng = parseNapNumeric(pick(['longitud', 'lng', 'lon', 'long', 'x', 'longitude', 'coord_x'], ''));
    if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) {
      return null;
    }

    const tot = Math.max(1, Math.round(parseNapNumeric(pick(['puertos_totales', 'puertos', 'capacidad', 'total_puertos', 'ports', 'splitter', 'total'], '8')) || 8));
    let ocu = parseNapNumeric(pick(['puertos_ocupados', 'ocupados', 'usados', 'activos', 'used', 'clientes', 'abonados'], ''));
    if (ocu === null) {
      const pct = parseNapNumeric(pick(['porcentaje_uso', 'porcentaje', 'uso_pct', 'ocupacion'], ''));
      if (pct !== null) ocu = Math.round((pct / 100) * tot);
      else ocu = 0;
    }
    ocu = Math.max(0, Math.min(tot, Math.round(ocu)));

    return {
      codigo_nap: pick(['codigo_nap', 'codigo', 'nap', 'name', 'nombre', 'id', 'etiqueta', 'label'], 'NAP-' + String(fallbackIdx + 1).padStart(2, '0')),
      sector: pick(['sector', 'barrio', 'zona', 'nodo', 'ubicacion', 'folder'], 'General'),
      troncal: pick(['troncal', 'olt', 'pon', 'hilo', 'feeder', 'puerto_pon'], ''),
      latitud: Number(lat.toFixed(6)),
      longitud: Number(lng.toFixed(6)),
      puertos_totales: tot,
      puertos_ocupados: ocu,
      radio_cobertura_m: Math.max(50, Math.round(parseNapNumeric(pick(['radio_cobertura_m', 'radio', 'cobertura', 'radius'], '250')) || 250)),
      estado: pick(['estado', 'status'], ocu >= tot ? 'Saturada' : 'Activa'),
      notas: pick(['notas', 'nota', 'observaciones', 'description', 'descripcion'], '')
    };
  }

  function parseNapsFromFileText(filename, rawText) {
    const ext = String(filename || '').toLowerCase();
    const trimmed = String(rawText || '').trim();

    // 1. GeoJSON (exportado directo desde QGIS en EPSG:4326)
    if (ext.endsWith('.geojson') || ext.endsWith('.json') || trimmed.charAt(0) === '{') {
      try {
        const gj = JSON.parse(trimmed);
        const feats = Array.isArray(gj.features) ? gj.features : [];
        const out = [];
        feats.forEach(function (ft, idx) {
          const geom = ft && ft.geometry;
          if (!geom || !Array.isArray(geom.coordinates)) return;
          let coords = null;
          if (geom.type === 'Point') coords = geom.coordinates;
          else if (geom.type === 'MultiPoint' && Array.isArray(geom.coordinates[0])) coords = geom.coordinates[0];
          if (!coords || coords.length < 2) return;
          const props = Object.assign({}, ft.properties || {}, { longitud: coords[0], latitud: coords[1] });
          const item = normalizeNapProps(props, idx);
          if (item) out.push(item);
        });
        return out;
      } catch (e) {
        return [];
      }
    }

    // 2. KML (exportado desde QGIS o Google Earth)
    if (ext.endsWith('.kml') || trimmed.indexOf('<kml') !== -1 || trimmed.indexOf('<Placemark') !== -1) {
      try {
        const parser = new DOMParser();
        const xml = parser.parseFromString(trimmed, 'text/xml');
        const placemarks = Array.from(xml.getElementsByTagName('Placemark'));
        const out = [];
        placemarks.forEach(function (pm, idx) {
          const ptEl = pm.getElementsByTagName('Point')[0];
          const coordEl = ptEl ? ptEl.getElementsByTagName('coordinates')[0] : pm.getElementsByTagName('coordinates')[0];
          if (!coordEl || !coordEl.textContent) return;
          const firstTuple = coordEl.textContent.trim().split(/\s+/)[0] || '';
          const parts = firstTuple.split(',');
          if (parts.length < 2) return;
          const props = {
            longitud: parts[0],
            latitud: parts[1]
          };
          const nameEl = pm.getElementsByTagName('name')[0];
          if (nameEl && nameEl.textContent) props.codigo_nap = nameEl.textContent.trim();
          const descEl = pm.getElementsByTagName('description')[0];
          if (descEl && descEl.textContent) {
            const plainDesc = descEl.textContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            props.notas = plainDesc.slice(0, 140);
            const mPorts = plainDesc.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
            if (mPorts) {
              props.puertos_ocupados = mPorts[1];
              props.puertos_totales = mPorts[2];
            }
          }
          // Leer ExtendedData / SimpleData / Data (QGIS exporta todos los atributos aquí)
          Array.from(pm.getElementsByTagName('SimpleData')).forEach(function (sd) {
            const k = sd.getAttribute('name');
            if (k) props[k] = (sd.textContent || '').trim();
          });
          Array.from(pm.getElementsByTagName('Data')).forEach(function (dt) {
            const k = dt.getAttribute('name');
            const valEl = dt.getElementsByTagName('value')[0];
            if (k && valEl) props[k] = (valEl.textContent || '').trim();
          });
          const parentFolder = pm.parentNode && pm.parentNode.nodeName === 'Folder'
            ? pm.parentNode.getElementsByTagName('name')[0]
            : null;
          if (!props.sector && parentFolder && parentFolder.textContent) {
            props.sector = parentFolder.textContent.trim();
          }
          const item = normalizeNapProps(props, idx);
          if (item) out.push(item);
        });
        return out;
      } catch (e) {
        return [];
      }
    }

    // 3. CSV (Excel / QGIS Export CSV)
    const matrix = parseCsvText(trimmed);
    if (matrix.length < 2) return [];
    const headers = matrix[0];
    const out = [];
    for (let r = 1; r < matrix.length; r++) {
      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = matrix[r][c] !== undefined ? matrix[r][c] : '';
      }
      const item = normalizeNapProps(obj, r - 1);
      if (item) out.push(item);
    }
    return out;
  }

  // ============================================================================
  // ESCÁNER DE CÓDIGO DE BARRAS / QR WEB v3 (HD + Zoom/Linterna + Foto HD iOS)
  // ============================================================================
  let qrLibPromise = null;
  function ensureQrLibrary() {
    if (window.Html5Qrcode) return Promise.resolve(window.Html5Qrcode);
    if (qrLibPromise) return qrLibPromise;
    qrLibPromise = new Promise(function (resolve, reject) {
      const urls = [
        'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js',
        'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js'
      ];
      let idx = 0;
      function tryNext() {
        if (idx >= urls.length) {
          qrLibPromise = null;
          reject(new Error('No se pudo cargar la librería de escáner. Revisa tu conexión a internet.'));
          return;
        }
        const s = document.createElement('script');
        s.src = urls[idx++];
        s.async = true;
        s.onload = function () {
          if (window.Html5Qrcode) resolve(window.Html5Qrcode);
          else tryNext();
        };
        s.onerror = tryNext;
        document.head.appendChild(s);
      }
      tryNext();
    });
    return qrLibPromise;
  }

  function playScanBeep() {
    try {
      if (navigator.vibrate) navigator.vibrate(80);
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ac = new Ctx();
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = 1150;
      g.gain.value = 0.08;
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      setTimeout(function () { osc.stop(); ac.close(); }, 110);
    } catch (e) {}
  }

  function prepareImageFileForScan(file, maxWidth, cropCenterBand) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = function () {
        try {
          let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
          if (cropCenterBand) {
            sy = Math.floor(sh * 0.25);
            sh = Math.floor(sh * 0.50);
          }
          const scale = sw > maxWidth ? (maxWidth / sw) : 1;
          const cw = Math.max(1, Math.round(sw * scale));
          const ch = Math.max(1, Math.round(sh * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
          URL.revokeObjectURL(url);
          canvas.toBlob(function (blob) {
            if (!blob) return reject(new Error('No se pudo procesar la foto.'));
            resolve(new File([blob], 'scan.jpg', { type: 'image/jpeg' }));
          }, 'image/jpeg', 0.92);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo leer la imagen.'));
      };
      img.src = url;
    });
  }

  async function openBarcodeScanner(opts) {
    const title = (opts && opts.title) || 'Escanear Serie ONT (Código de Barras / QR)';
    const onDetected = (opts && opts.onDetected) || function () {};

    const existing = document.getElementById('bnBarcodeOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'bnBarcodeOverlay';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:2060;background:rgba(15,23,42,.85);backdrop-filter:blur(3px);' +
      'display:flex;align-items:center;justify-content:center;padding:12px;';

    overlay.innerHTML =
      '<div class="bg-white rounded-4 shadow-lg p-3" style="width:100%;max-width:460px;">' +
        '<div class="d-flex justify-content-between align-items-center mb-2">' +
          '<div class="fw-bold small text-dark"><i class="bi bi-upc-scan text-success me-1"></i>' + esc(title) + '</div>' +
          '<button type="button" class="btn-close btn-sm" id="bnScanClose"></button>' +
        '</div>' +
        '<div id="bnScanStatus" class="small text-secondary mb-2">Iniciando cámara HD...</div>' +
        '<div style="position:relative;width:100%;min-height:240px;background:#0f172a;border-radius:12px;overflow:hidden;">' +
          '<div id="bnScanReader" style="width:100%;min-height:240px;"></div>' +
          '<div style="pointer-events:none;position:absolute;left:6%;right:6%;top:50%;height:2px;background:rgba(239,68,68,.75);box-shadow:0 0 6px rgba(239,68,68,.9);"></div>' +
        '</div>' +
        '<div id="bnScanTools" class="d-none align-items-center gap-2 mt-2">' +
          '<span class="small text-secondary text-nowrap" id="bnZoomLbl">Zoom 1.0x</span>' +
          '<input type="range" id="bnZoomRange" class="form-range flex-grow-1 mb-0" min="1" max="3" step="0.1" value="1" />' +
          '<button type="button" class="btn btn-outline-warning btn-sm d-none text-nowrap" id="bnTorchBtn"><i class="bi bi-lightning-charge-fill"></i> Luz</button>' +
        '</div>' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center mt-2 gap-2">' +
          '<select id="bnScanCamSel" class="form-select form-select-sm d-none" style="flex:1;min-width:150px;"></select>' +
          '<button type="button" class="btn btn-success btn-sm fw-semibold text-nowrap" id="bnScanPhotoBtn" title="Usa el enfoque macro nativo del celular (0 tokens IA)"><i class="bi bi-camera-fill me-1"></i>Foto HD</button>' +
          '<input type="file" id="bnScanFileInput" accept="image/*" capture="environment" class="d-none" />' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" id="bnScanCancel">Cancelar</button>' +
        '</div>' +
        '<div class="text-secondary mt-2" style="font-size:11px;line-height:1.35;">' +
          '<i class="bi bi-lightbulb me-1 text-warning"></i><strong>Tip iPhone / etiquetas pequeñas:</strong> mantén el celular a ~20 cm (sube el Zoom o alinea la línea roja sobre <strong>una sola barra</strong>). Si está muy borroso, toca <strong>Foto HD</strong> para usar el enfoque macro nativo.' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    let html5Qr = null;
    let closed = false;
    let isRunning = false;
    let torchOn = false;

    async function stopRunningStream() {
      if (html5Qr && isRunning) {
        try { await html5Qr.stop(); } catch (e) {}
        isRunning = false;
      }
    }

    async function closeScanner() {
      if (closed) return;
      closed = true;
      await stopRunningStream();
      if (html5Qr) {
        try { await html5Qr.clear(); } catch (e) {}
      }
      overlay.remove();
    }

    overlay.querySelector('#bnScanClose').onclick = closeScanner;
    overlay.querySelector('#bnScanCancel').onclick = closeScanner;
    overlay.onclick = function (e) { if (e.target === overlay) closeScanner(); };

    const $status = overlay.querySelector('#bnScanStatus');
    const $camSel = overlay.querySelector('#bnScanCamSel');
    const $tools = overlay.querySelector('#bnScanTools');
    const $zoomRange = overlay.querySelector('#bnZoomRange');
    const $zoomLbl = overlay.querySelector('#bnZoomLbl');
    const $torchBtn = overlay.querySelector('#bnTorchBtn');
    const $photoBtn = overlay.querySelector('#bnScanPhotoBtn');
    const $fileInput = overlay.querySelector('#bnScanFileInput');

    function getActiveVideoTrack() {
      const videoEl = overlay.querySelector('#bnScanReader video');
      if (!videoEl || !videoEl.srcObject || !videoEl.srcObject.getVideoTracks) return null;
      const tracks = videoEl.srcObject.getVideoTracks();
      return tracks && tracks.length ? tracks[0] : null;
    }

    function setupTrackControls() {
      const track = getActiveVideoTrack();
      if (!track || typeof track.getCapabilities !== 'function') return;
      try {
        const caps = track.getCapabilities() || {};
        let hasAny = false;

        if (caps.zoom && caps.zoom.max > caps.zoom.min) {
          hasAny = true;
          $zoomRange.min = String(caps.zoom.min);
          $zoomRange.max = String(Math.min(caps.zoom.max, 4));
          $zoomRange.step = String(caps.zoom.step || 0.1);
          const initZoom = Math.min(Number($zoomRange.max), Math.max(Number($zoomRange.min), 1.5));
          $zoomRange.value = String(initZoom);
          $zoomLbl.textContent = 'Zoom ' + Number(initZoom).toFixed(1) + 'x';
          track.applyConstraints({ advanced: [{ zoom: initZoom }] }).catch(function () {});
          $zoomRange.oninput = function () {
            const val = Number($zoomRange.value);
            $zoomLbl.textContent = 'Zoom ' + val.toFixed(1) + 'x';
            track.applyConstraints({ advanced: [{ zoom: val }] }).catch(function () {});
          };
        }

        if (caps.torch) {
          hasAny = true;
          torchOn = false;
          $torchBtn.classList.remove('d-none');
          $torchBtn.classList.remove('btn-warning');
          $torchBtn.classList.add('btn-outline-warning');
          $torchBtn.onclick = function () {
            torchOn = !torchOn;
            track.applyConstraints({ advanced: [{ torch: torchOn }] }).then(function () {
              $torchBtn.classList.toggle('btn-warning', torchOn);
              $torchBtn.classList.toggle('btn-outline-warning', !torchOn);
            }).catch(function () {});
          };
        }

        if (hasAny) {
          $tools.classList.remove('d-none');
          $tools.classList.add('d-flex');
        }
      } catch (e) {}
    }

    async function handleDecoded(decodedText) {
      const clean = cleanSerial(decodedText);
      if (!clean || closed) return;
      playScanBeep();
      await closeScanner();
      window.BotApp.toast('Código escaneado: ' + clean);
      onDetected(clean);
    }

    // Botón Foto HD (enfoque macro nativo del celular, 100% local, 0 tokens IA)
    $photoBtn.onclick = function () { $fileInput.value = ''; $fileInput.click(); };
    $fileInput.onchange = async function () {
      const file = $fileInput.files && $fileInput.files[0];
      if (!file || !html5Qr) return;
      $status.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Leyendo código desde la foto HD...';
      await stopRunningStream();
      try {
        let decoded = '';
        try {
          decoded = await html5Qr.scanFile(file, false);
        } catch (e1) {
          // Reintento 1: redimensionar foto 12MP a 1600px para ZXing
          const resized = await prepareImageFileForScan(file, 1600, false);
          try {
            decoded = await html5Qr.scanFile(resized, false);
          } catch (e2) {
            // Reintento 2: recortar franja central para aislar la barra principal
            const cropped = await prepareImageFileForScan(file, 1600, true);
            decoded = await html5Qr.scanFile(cropped, false);
          }
        }
        if (decoded) {
          await handleDecoded(decoded);
          return;
        }
      } catch (scanErr) {
        $status.innerHTML = '<span class="text-danger fw-semibold">No se detectó un código nítido en la foto.</span> Acércate solo hasta que se vea enfocado, con buena luz, y vuelve a intentar.';
        // Reanudar cámara si sigue abierto
        if (!closed) {
          const selVal = $camSel.value || { facingMode: 'environment' };
          startCamera(selVal).catch(function () {});
        }
      }
    };

    let startCamera = async function () {};

    try {
      const Html5Qrcode = await ensureQrLibrary();
      if (closed) return;

      const formats = window.Html5QrcodeSupportedFormats
        ? [
            window.Html5QrcodeSupportedFormats.CODE_128,
            window.Html5QrcodeSupportedFormats.CODE_39,
            window.Html5QrcodeSupportedFormats.CODE_93,
            window.Html5QrcodeSupportedFormats.ITF,
            window.Html5QrcodeSupportedFormats.QR_CODE,
            window.Html5QrcodeSupportedFormats.DATA_MATRIX,
            window.Html5QrcodeSupportedFormats.EAN_13,
            window.Html5QrcodeSupportedFormats.UPC_A
          ]
        : undefined;

      // IMPORTANTE: formatsToSupport y useBarCodeDetectorIfSupported van en el CONSTRUCTOR
      html5Qr = new Html5Qrcode('bnScanReader', {
        formatsToSupport: formats,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false
      });

      const buildScanConfig = function (deviceIdOrNull) {
        const cfg = {
          fps: 15,
          qrbox: function (vw, vh) {
            return {
              width: Math.max(220, Math.floor(vw * 0.92)),
              height: Math.max(95, Math.min(130, Math.floor(vh * 0.40)))
            };
          },
          disableFlip: false
        };
        if (deviceIdOrNull && typeof deviceIdOrNull === 'string') {
          cfg.videoConstraints = {
            deviceId: { exact: deviceIdOrNull },
            width: { ideal: 1920, min: 1280 },
            height: { ideal: 1080, min: 720 },
            focusMode: { ideal: 'continuous' }
          };
        } else {
          cfg.videoConstraints = {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920, min: 1280 },
            height: { ideal: 1080, min: 720 },
            focusMode: { ideal: 'continuous' }
          };
        }
        return cfg;
      };

      startCamera = async function (cameraIdOrConfig) {
        await stopRunningStream();
        $status.textContent = 'Alinea la línea roja sobre UNA sola barra (S/N) a ~20 cm...';
        const isId = typeof cameraIdOrConfig === 'string';
        try {
          await html5Qr.start(
            cameraIdOrConfig,
            buildScanConfig(isId ? cameraIdOrConfig : null),
            handleDecoded,
            function () {}
          );
          isRunning = true;
          setTimeout(setupTrackControls, 350);
        } catch (hdErr) {
          // Respaldo si el navegador rechaza las restricciones Full HD
          await html5Qr.start(
            cameraIdOrConfig,
            {
              fps: 12,
              qrbox: function (vw, vh) {
                return {
                  width: Math.max(220, Math.floor(vw * 0.92)),
                  height: Math.max(95, Math.min(130, Math.floor(vh * 0.40)))
                };
              }
            },
            handleDecoded,
            function () {}
          );
          isRunning = true;
          setTimeout(setupTrackControls, 350);
        }
      };

      try {
        const cams = await Html5Qrcode.getCameras();
        if (cams && cams.length > 1) {
          $camSel.classList.remove('d-none');
          $camSel.innerHTML = cams.map(function (c, i) {
            return '<option value="' + esc(c.id) + '">' + esc(c.label || ('Cámara ' + (i + 1))) + '</option>';
          }).join('');
          // En iPhone, priorizar cámara trasera principal / gran angular (evitar ultra-wide borrosa o teleobjetivo)
          const mainBack =
            cams.find(function (c) { return /back camera|cámara trasera$/i.test((c.label || '').trim()); }) ||
            cams.find(function (c) { return /(back|rear|trasera|environment)/i.test(c.label || '') && !/ultra|tele/i.test(c.label || ''); }) ||
            cams.find(function (c) { return /(back|rear|trasera|environment)/i.test(c.label || ''); });
          const startId = mainBack ? mainBack.id : cams[cams.length - 1].id;
          $camSel.value = startId;
          $camSel.onchange = async function () {
            await startCamera($camSel.value).catch(function () {});
          };
          await startCamera(startId);
        } else {
          await startCamera({ facingMode: 'environment' });
        }
      } catch (camErr) {
        await startCamera({ facingMode: 'environment' });
      }
    } catch (err) {
      if (!closed) {
        $status.innerHTML = '<span class="text-danger fw-semibold">No se pudo abrir la cámara en vivo:</span> usa el botón verde <strong>Foto HD</strong> abajo para escanear con la cámara nativa.';
      }
    }
  }

  // ============================================================================
  // RENDER PRINCIPAL DE OPERACIONES ISP
  // ============================================================================
  async function render($el, orgData) {
    const orgId = orgData && orgData.organization ? orgData.organization.org_id : '';
    const orgSlug = orgData && orgData.organization ? orgData.organization.slug : 'isp';
    const state = {
      subtab: 'tickets', // 'tickets' | 'clientes' | 'pagos' | 'avisos' | 'onts' | 'materiales' | 'tecnicos'
      ticketStatus: 'TODOS',
      ticketSearch: '',
      clientStatus: 'TODOS',
      clientSearch: '',
      ontStatus: 'TODOS',
      ontSearch: '',
      payStatus: 'TODOS',
      paySearch: '',
      noticeSector: 'TODOS',
      noticeEstado: 'TODOS',
      noticeSearch: '',
      noticeTipo: 'ISP_AVISO_NAP',
      noticeRef: 'Mantenimiento Nodo NAP',
      noticeText: '🔧 *Aviso Técnico — {empresa}*\n\nHola {nombre}, informamos trabajos de mantenimiento preventivo en el sector *{sector}*. El servicio podría presentar intermitencia breve y se restablecerá automáticamente.\n\nAgradecemos tu comprensión.',
      noticeExcluded: {},
      napFilter: 'TODOS',
      napSectorFilter: 'TODOS',
      napSearch: '',
      napBasemap: 'streets',
      napShowRadius: true,
      napShowDemand: true,
      napShowLabels: true,
      showNapMap: true,
      showNapForm: false,
      showNapTable: null, // null = auto (oculto si > 30 filas para evitar scroll infinito)
      napPage: 1,
      napPageSize: 25,
      showCliTable: true,
      cliPage: 1,
      cliPageSize: 25,
      showOntTable: true,
      ontPage: 1,
      ontPageSize: 25,
      showPayTable: true,
      payPage: 1,
      payPageSize: 25,
      editingNap: null,
      napMapInstance: null,
      editingClient: null,
      editingTech: null,
      editingMat: null,
      editingOnt: null,
      deptsConfig: null,
      deptsLoaded: false,
      deptsLoading: false,
      deptsTestScope: 'todos',
      data: null,
      syncTimer: null,
      syncAttempts: 0,
      syncLabel: '',
      isLoading: false,
    };

    $el.innerHTML =
      '<div class="bn-card p-4 text-center text-secondary small"><div class="spinner-border spinner-border-sm text-success me-2"></div>Cargando Operaciones ISP (Tickets, Inventario ONT, Bodega y Estado de Cuenta)...</div>';

    function stopAutoSync() {
      if (state.syncTimer) { clearTimeout(state.syncTimer); state.syncTimer = null; }
      state.syncAttempts = 0;
      state.syncLabel = '';
    }

    function needsSync(d) {
      if (!d) return false;
      const cmd = String(d.bot_command || 'NINGUNO').toUpperCase();
      const pendNot = Number(d.notificaciones_pendientes || (d.stats && d.stats.notificaciones_pendientes) || 0);
      return pendNot > 0 || cmd === 'RECARGAR_ISP_CLIENTES' || cmd === 'RECARGAR_ISP_NAPS' || cmd === 'ENVIAR_NOTIFICACIONES' || cmd === 'RECARGAR_ISP_DEPTOS' || cmd.indexOf('PROBAR_ISP_DEPTOS') === 0;
    }

    function scheduleAutoSync(label) {
      if (state.syncTimer) clearTimeout(state.syncTimer);
      if (label) state.syncLabel = label;
      if (state.syncAttempts >= 8) { stopAutoSync(); draw(); return; }

      state.syncTimer = setTimeout(async function () {
        if (!document.body.contains($el)) { stopAutoSync(); return; }
        const activeId = document.activeElement ? document.activeElement.id : '';
        if (/^(cli|tec|isp|mat|mov|ont|pay|av|nap|dem|dep)/.test(activeId)) { scheduleAutoSync(state.syncLabel); return; }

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
          state.syncLabel = options.syncLabel || 'Sincronizando base ISP con el servidor del bot...';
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

    function findClientForTicket(tk) {
      const clients = (state.data && state.data.clientes) || [];
      const susc = String(tk.suscriptor || '').trim().toUpperCase();
      const srv = String(tk.numeroServicio || '').trim().toUpperCase();
      const tel = cleanDigits(tk.telefono || tk.contacto);
      return clients.find(function (c) {
        if (srv && srv !== 'NO PROPORCIONADO' && String(c.contrato || '').toUpperCase() === srv) return true;
        if (susc && (String(c.cedula_id || '').toUpperCase() === susc || String(c.contrato || '').toUpperCase() === susc)) return true;
        if (tel && tel.length >= 9 && cleanDigits(c.whatsapp).slice(-9) === tel.slice(-9)) return true;
        return false;
      }) || null;
    }

    function techHasDispatchedStock(techName) {
      if (!techName) return false;
      const kd = (state.data && state.data.kardex_tecnicos) || [];
      return kd.some(function (x) { return x.tecnico === techName && Number(x.saldo_vehiculo || 0) > 0; });
    }

    function openManageTicketModal(tk) {
      const d = state.data || {};
      const techs = (d.tecnicos || []).filter(function (t) { return t.activo; });
      const catalog = (d.materiales || []).filter(function (m) { return m.activo; });
      const allOnts = d.onts || [];
      const matchedCli = findClientForTicket(tk);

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

      // Materiales ya guardados en este ticket
      const selectedItems = Array.isArray(tk.materiales_items) && tk.materiales_items.length
        ? tk.materiales_items.map(function (x) { return Object.assign({}, x); })
        : [];

      const defaultOrigen = selectedItems.length
        ? (selectedItems[0].origen || 'BODEGA')
        : (techHasDispatchedStock(tk.tecnico_asignado) ? 'CUADRILLA' : 'BODEGA');

      const availOnts = allOnts.filter(function (o) {
        return o.estado === 'En Bodega' || o.estado === 'Asignada a Técnico' || o.serie === tk.material_onu_serie;
      });

      const ontQuickOpts = '<option value="">— Seleccionar del inventario (opcional) —</option>' +
        availOnts.map(function (o) {
          const label = o.serie + (o.modelo ? ' · ' + o.modelo : '') + ' [' + o.estado + (o.tecnico_asignado ? ' - ' + o.tecnico_asignado : '') + ']';
          return '<option value="' + esc(o.serie) + '" data-mod="' + esc(o.modelo || '') + '"' + (o.serie === tk.material_onu_serie ? ' selected' : '') + '>' + esc(label) + '</option>';
        }).join('');

      const matOpts = catalog.length
        ? catalog.map(function (m) {
            return '<option value="' + esc(m.codigo) + '">' + esc(m.nombre) + ' (' + esc(m.unidad) + ' · Bodega: ' + m.stock_bodega + ')</option>';
          }).join('')
        : '<option value="">Sin catálogo aún (ve a Bodega y Materiales)</option>';

      const hasLegacyFields = catalog.length === 0;
      const showRetiroInit = Boolean(tk.ont_retirada_serie);

      window.BotApp.openModal(
        'Gestionar Ticket ' + tk.ticket_id + ' — ' + tk.nombre,
        '<div class="bn-stat-box small mb-3">' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Cliente / ID:</span><strong>' + esc(tk.nombre) + ' (' + esc(tk.suscriptor || '-') + ')</strong></div>' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Dirección:</span><span>' + esc(tk.direccion || '-') + (gmapsUrl ? ' <a href="' + gmapsUrl + '" target="_blank" class="ms-1 fw-semibold">Ver GPS</a>' : '') + '</span></div>' +
          (matchedCli
            ? '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">ONT actual del abonado:</span><strong class="font-monospace text-primary">' + (matchedCli.ont_serie ? esc(matchedCli.ont_serie + (matchedCli.ont_modelo ? ' (' + matchedCli.ont_modelo + ')' : '')) : 'Sin ONT registrada') + '</strong></div>'
            : '') +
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

          // SECCIÓN MATERIALES DESDE CATÁLOGO
          '<div class="col-12 mt-2 pt-2 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">' +
            '<span class="fw-bold text-success"><i class="bi bi-box-seam me-1"></i>Materiales Devengados</span>' +
            '<select id="tkMOrigen" class="form-select form-select-sm w-auto" title="Define de dónde descontar el material">' +
              '<option value="BODEGA"' + (defaultOrigen === 'BODEGA' ? ' selected' : '') + '>Descontar directo de Bodega</option>' +
              '<option value="CUADRILLA"' + (defaultOrigen === 'CUADRILLA' ? ' selected' : '') + '>Devengar de Stock de Cuadrilla</option>' +
            '</select>' +
          '</div>' +

          (catalog.length
            ? '<div class="col-7"><select id="tkMMatSel" class="form-select form-select-sm">' + matOpts + '</select></div>' +
              '<div class="col-3"><input id="tkMMatQty" type="number" step="0.5" min="0.1" class="form-control form-control-sm" placeholder="Cant." value="1" /></div>' +
              '<div class="col-2"><button type="button" id="tkMMatAdd" class="btn btn-outline-success btn-sm w-100 fw-semibold">+ Add</button></div>' +
              '<div class="col-12" id="tkMMatList"></div>'
            : '<div class="col-md-6"><label class="form-label fw-semibold mb-1">Fibra / Cable Drop (m)</label><input id="tkMCable" type="number" step="0.5" min="0" class="form-control form-control-sm" value="' + esc(tk.material_cable_m || 0) + '" /></div>' +
              '<div class="col-md-6"><label class="form-label fw-semibold mb-1">Conectores / Rosetas</label><input id="tkMConn" type="number" step="1" min="0" class="form-control form-control-sm" value="' + esc(tk.material_conectores || 0) + '" /></div>') +

          '<div class="col-12"><input id="tkMOtros" type="text" class="form-control form-control-sm" value="' + esc(hasLegacyFields ? (tk.material_otros || '') : '') + '" placeholder="Otros materiales adicionales (opcional)" /></div>' +

          // SECCIÓN EQUIPO ONT + ESCÁNER
          '<div class="col-12 mt-2 pt-2 border-top fw-bold text-primary"><i class="bi bi-router me-1"></i>Equipo ONT / Módem del Cliente</div>' +
          (availOnts.length ? '<div class="col-12"><select id="tkMOntPick" class="form-select form-select-sm">' + ontQuickOpts + '</select></div>' : '') +
          '<div class="col-md-7">' +
            '<label class="form-label fw-semibold mb-1">Serie ONT instalada (escanea o escribe)</label>' +
            '<div class="input-group input-group-sm">' +
              '<input id="tkMOnu" type="text" class="form-control font-monospace" value="' + esc(tk.material_onu_serie || '') + '" placeholder="Ej: HWTC903040" />' +
              '<button type="button" id="tkMScanOnu" class="btn btn-outline-primary fw-semibold" title="Escanear código de barras o QR"><i class="bi bi-upc-scan me-1"></i>Escanear</button>' +
            '</div>' +
          '</div>' +
          '<div class="col-md-5">' +
            '<label class="form-label fw-semibold mb-1">Modelo ONT (opcional)</label>' +
            '<input id="tkMOnuMod" type="text" class="form-control form-control-sm" value="' + esc((matchedCli && matchedCli.ont_modelo) || '') + '" placeholder="Ej: Huawei WiFi 6" />' +
          '</div>' +

          '<div class="col-12">' +
            '<div class="form-check mt-1">' +
              '<input class="form-check-input" type="checkbox" id="tkMHasRetiro"' + (showRetiroInit ? ' checked' : '') + ' />' +
              '<label class="form-check-label fw-semibold text-secondary" for="tkMHasRetiro">Hubo cambio / retiro de ONT anterior</label>' +
            '</div>' +
          '</div>' +
          '<div class="col-12 ' + (showRetiroInit ? '' : 'd-none') + '" id="tkMRetiroBox">' +
            '<div class="row g-2 p-2 rounded-3 bg-light border">' +
              '<div class="col-md-7">' +
                '<label class="form-label fw-semibold mb-1">Serie ONT retirada</label>' +
                '<div class="input-group input-group-sm">' +
                  '<input id="tkMRetSerie" type="text" class="form-control font-monospace" value="' + esc(tk.ont_retirada_serie || (matchedCli ? matchedCli.ont_serie : '')) + '" placeholder="Serie equipo retirado" />' +
                  '<button type="button" id="tkMScanRet" class="btn btn-outline-secondary"><i class="bi bi-upc-scan"></i></button>' +
                '</div>' +
              '</div>' +
              '<div class="col-md-5">' +
                '<label class="form-label fw-semibold mb-1">Estado equipo retirado</label>' +
                '<select id="tkMRetEst" class="form-select form-select-sm"><option value="Retirada">Retirada (Bodega)</option><option value="Dañada">Dañada / Garantía</option></select>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="col-12 mt-2"><label class="form-label fw-semibold mb-1">Nota técnica de cierre / motivo (obligatorio si es No atendido o Anulado)</label><textarea id="tkMNota" rows="2" class="form-control form-control-sm" placeholder="Ej: Fusión en roseta óptica, potencia -18.5 dBm OK.">' + esc(tk.nota_cierre || '') + '</textarea></div>' +
          '<div class="col-12"><div class="form-check mt-1"><input class="form-check-input" type="checkbox" id="tkMNotifyWa" checked /><label class="form-check-label fw-semibold text-success" for="tkMNotifyWa">Enviar aviso automático al WhatsApp del cliente al guardar</label></div></div>' +
        '</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn bn-btn-primary btn-sm fw-semibold" id="tkMSaveBtn"><i class="bi bi-check-lg me-1"></i>Guardar Ticket y Materiales</button>'
      );

      // Render dinámico de ítems de catálogo seleccionados
      function drawSelectedItems() {
        const box = document.getElementById('tkMMatList');
        if (!box) return;
        if (!selectedItems.length) {
          box.innerHTML = '<div class="text-secondary" style="font-size:11px;">Sin materiales agregados todavía. Selecciona un ítem del catálogo y pulsa "+ Add".</div>';
          return;
        }
        box.innerHTML = '<div class="d-flex flex-wrap gap-1 mt-1">' +
          selectedItems.map(function (it, idx) {
            return '<span class="badge text-bg-light border text-dark d-inline-flex align-items-center gap-1 py-1 px-2">' +
              '<strong>' + it.cantidad + ' ' + esc(it.unidad) + '</strong> ' + esc(it.nombre) +
              '<button type="button" class="btn-close" style="font-size:9px;" data-rm-mat="' + idx + '"></button>' +
            '</span>';
          }).join('') +
        '</div>';
        box.querySelectorAll('[data-rm-mat]').forEach(function (rb) {
          rb.onclick = function () {
            selectedItems.splice(Number(rb.getAttribute('data-rm-mat')), 1);
            drawSelectedItems();
          };
        });
      }
      drawSelectedItems();

      const btnAddMat = document.getElementById('tkMMatAdd');
      if (btnAddMat) {
        btnAddMat.onclick = function () {
          const sel = document.getElementById('tkMMatSel');
          const qtyInp = document.getElementById('tkMMatQty');
          const cod = sel.value;
          const qty = Number(qtyInp.value || 0);
          if (!cod || qty <= 0) return;
          const found = catalog.find(function (m) { return m.codigo === cod; });
          if (!found) return;
          const exist = selectedItems.find(function (x) { return x.codigo === cod; });
          if (exist) exist.cantidad = Math.round((Number(exist.cantidad) + qty) * 100) / 100;
          else selectedItems.push({ codigo: found.codigo, nombre: found.nombre, unidad: found.unidad, cantidad: qty });
          qtyInp.value = '1';
          drawSelectedItems();
        };
      }

      const techSel = document.getElementById('tkMTech');
      if (techSel) {
        techSel.onchange = function () {
          const origSel = document.getElementById('tkMOrigen');
          if (origSel) origSel.value = techHasDispatchedStock(techSel.value) ? 'CUADRILLA' : 'BODEGA';
        };
      }

      const ontPick = document.getElementById('tkMOntPick');
      if (ontPick) {
        ontPick.onchange = function () {
          if (!ontPick.value) return;
          document.getElementById('tkMOnu').value = ontPick.value;
          const opt = ontPick.options[ontPick.selectedIndex];
          const mod = opt ? opt.getAttribute('data-mod') : '';
          if (mod) document.getElementById('tkMOnuMod').value = mod;
        };
      }

      document.getElementById('tkMScanOnu').onclick = function () {
        openBarcodeScanner({
          title: 'Escanear Serie ONT a Instalar',
          onDetected: function (code) {
            const inp = document.getElementById('tkMOnu');
            if (inp) inp.value = code;
            const foundOnt = allOnts.find(function (o) { return o.serie === code; });
            if (foundOnt && foundOnt.modelo) {
              const mInp = document.getElementById('tkMOnuMod');
              if (mInp) mInp.value = foundOnt.modelo;
            }
          }
        });
      };

      const chkRet = document.getElementById('tkMHasRetiro');
      const boxRet = document.getElementById('tkMRetiroBox');
      chkRet.onchange = function () { boxRet.classList.toggle('d-none', !chkRet.checked); };
      document.getElementById('tkMScanRet').onclick = function () {
        openBarcodeScanner({
          title: 'Escanear Serie ONT Retirada',
          onDetected: function (code) {
            const inp = document.getElementById('tkMRetSerie');
            if (inp) inp.value = code;
          }
        });
      };

      const btn = document.getElementById('tkMSaveBtn');
      btn.onclick = async function () {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
        try {
          const orig = document.getElementById('tkMOrigen').value;
          const itemsPayload = selectedItems.map(function (it) {
            return Object.assign({}, it, { origen: orig });
          });
          const cableEl = document.getElementById('tkMCable');
          const connEl = document.getElementById('tkMConn');

          const r = await window.BotApi.post(
            'org_isp_ticket_update',
            {
              org_id: orgId,
              row_index: tk.row_index,
              status: document.getElementById('tkMStatus').value,
              tecnico_asignado: document.getElementById('tkMTech').value,
              origen_stock: orig,
              materiales_items: itemsPayload,
              material_cable_m: cableEl ? Number(cableEl.value || 0) : 0,
              material_conectores: connEl ? Number(connEl.value || 0) : 0,
              material_onu_serie: document.getElementById('tkMOnu').value.trim(),
              material_onu_modelo: document.getElementById('tkMOnuMod').value.trim(),
              ont_retirada_serie: chkRet.checked ? document.getElementById('tkMRetSerie').value.trim() : '',
              ont_retirada_estado: chkRet.checked ? document.getElementById('tkMRetEst').value : '',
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
          btn.innerHTML = '<i class="bi bi-check-lg me-1"></i>Guardar Ticket y Materiales';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function openDispatchTechModal(tk) {
      const techs = ((state.data && state.data.tecnicos) || []).filter(function (t) { return t.activo; });
      if (!techs.length) {
        window.BotApp.toast('Primero registra al menos un técnico en la pestaña "Técnicos".');
        return;
      }
      const matchedCli = findClientForTicket(tk);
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
          (matchedCli && matchedCli.ont_serie ? '• *ONT actual:* ' + matchedCli.ont_serie + (matchedCli.ont_modelo ? ' (' + matchedCli.ont_modelo + ')' : '') + '\n' : '') +
          '• *Dirección:* ' + (tk.direccion || 'No especificada') + '\n' +
          '• *GPS:* ' + gmaps + '\n' +
          '• *Falla:* ' + (tk.observaciones || '-') + '\n\n' +
          'Al finalizar, reporta estado (*Atendido / No atendido*), materiales consumidos y serie ONT si hubo instalación o cambio.';
        document.getElementById('dispPreview').textContent = msg;
        document.getElementById('dispWaBtn').href = buildWaLink(sel.value, msg);
      };
      document.getElementById('dispTechSel').onchange = updateLink;
      updateLink();
    }


    async function openPaymentProofModal(pg) {
      window.BotApp.openModal(
        'Comprobante ' + pg.pago_id + ' — ' + pg.nombre,
        '<div class="text-center py-4 small text-secondary"><div class="spinner-border spinner-border-sm text-success me-2"></div>Cargando imagen del comprobante...</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cerrar</button>'
      );
      try {
        const res = await window.BotApi.post('org_isp_payment_proof', { org_id: orgId, row_index: pg.row_index }, { useTenantShard: true });
        window.BotApp.openModal(
          'Comprobante ' + res.pago_id + ' — ' + res.nombre,
          '<div class="bn-stat-box small mb-2">' +
            '<div class="d-flex justify-content-between"><span>Contrato: <strong>' + esc(res.contrato || '-') + '</strong></span><span>Monto: <strong class="text-success">' + esc(fmtMoney(res.monto, (state.data && state.data.moneda) || 'USD')) + '</strong></span></div>' +
            '<div class="text-secondary mt-1">Referencia: <strong>' + esc(res.referencia || '-') + '</strong></div>' +
          '</div>' +
          '<div class="text-center"><img src="' + esc(res.data_url) + '" class="img-fluid rounded-3 border" style="max-height:65vh;object-fit:contain;" alt="Comprobante" /></div>',
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cerrar</button>' +
          (pg.estado === 'Pendiente'
            ? '<button type="button" class="btn btn-success btn-sm fw-semibold" id="proofGoApprove"><i class="bi bi-check-lg me-1"></i>Aprobar Pago</button>'
            : '')
        );
        const btnGo = document.getElementById('proofGoApprove');
        if (btnGo) {
          btnGo.onclick = function () {
            window.BotApp.closeModal();
            setTimeout(function () { openReviewPaymentModal(pg, 'Aprobado'); }, 180);
          };
        }
      } catch (e) {
        window.BotApp.toast('Error: ' + e.message);
        window.BotApp.closeModal();
      }
    }

    function openReviewPaymentModal(pg, decision) {
      const isApprove = decision === 'Aprobado';
      const moneda = (state.data && state.data.moneda) || 'USD';
      const dupWarn = Array.isArray(pg.duplicate_ref_ids) && pg.duplicate_ref_ids.length
        ? '<div class="alert alert-danger py-2 px-3 small mb-2"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Alerta de referencia repetida:</strong> esta referencia ya aparece en ' + esc(pg.duplicate_ref_ids.join(', ')) + '. Verifica en tu banco antes de aprobar.</div>'
        : '';

      window.BotApp.openModal(
        (isApprove ? 'Aprobar Pago ' : 'Rechazar Comprobante ') + pg.pago_id,
        dupWarn +
        '<div class="bn-stat-box small mb-3">' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Abonado / Contrato:</span><strong>' + esc(pg.nombre) + (pg.contrato ? (' (' + esc(pg.contrato) + ')') : '') + '</strong></div>' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Referencia reportada:</span><strong>' + esc(pg.referencia || '-') + '</strong></div>' +
          '<div class="d-flex justify-content-between py-1"><span class="text-secondary">Monto reportado:</span><strong class="text-success">' + esc(fmtMoney(pg.monto, moneda)) + '</strong></div>' +
        '</div>' +
        (isApprove
          ? '<div class="row g-2 small mb-2">' +
              '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Monto verificado</label><input id="revPayMonto" type="number" step="0.01" class="form-control form-control-sm" value="' + esc(pg.monto) + '" /></div>' +
              '<div class="col-md-7"><label class="form-label fw-semibold mb-1">Aplicación en estado de cuenta</label><select id="revPayModo" class="form-select form-select-sm"><option value="SALDAR">Saldar cuenta ($0) y Activar servicio</option><option value="ABONAR">Abonar este monto al saldo pendiente</option></select></div>' +
            '</div>'
          : '') +
        '<div class="small mb-2">' +
          '<label class="form-label fw-semibold mb-1">' + (isApprove ? 'Nota interna / recibo (opcional)' : 'Motivo del rechazo * (se enviará al cliente)') + '</label>' +
          '<textarea id="revPayNota" rows="2" class="form-control form-control-sm" placeholder="' + (isApprove ? 'Ej: Acreditado en Banco Pichincha' : 'Ej: Comprobante ilegible o monto incompleto') + '"></textarea>' +
        '</div>' +
        '<div class="form-check small"><input class="form-check-input" type="checkbox" id="revPayWa" checked /><label class="form-check-label fw-semibold text-success" for="revPayWa">Enviar aviso automático al WhatsApp del cliente</label></div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn ' + (isApprove ? 'btn-success' : 'btn-danger') + ' btn-sm fw-semibold" id="revPayConfirmBtn">' +
          (isApprove ? '<i class="bi bi-check-lg me-1"></i>Confirmar Aprobación' : '<i class="bi bi-x-lg me-1"></i>Rechazar Comprobante') +
        '</button>'
      );

      const btn = document.getElementById('revPayConfirmBtn');
      btn.onclick = async function () {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Procesando...';
        try {
          const montoEl = document.getElementById('revPayMonto');
          const modoEl = document.getElementById('revPayModo');
          const r = await window.BotApi.post('org_isp_payment_review', {
            org_id: orgId,
            row_index: pg.row_index,
            decision: decision,
            monto_aprobado: montoEl ? Number(montoEl.value || pg.monto) : pg.monto,
            modo_aplicacion: modoEl ? modoEl.value : 'SALDAR',
            nota_revision: (document.getElementById('revPayNota').value || '').trim(),
            notificar_cliente_auto: document.getElementById('revPayWa').checked
          }, { useTenantShard: true });
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);
          await loadData({
            expectSync: Boolean(r.auto_notified || r.client_updated),
            syncLabel: 'Actualizando saldo y enviando recibo por WhatsApp...'
          });
        } catch (e) {
          btn.disabled = false;
          btn.textContent = isApprove ? 'Confirmar Aprobación' : 'Rechazar Comprobante';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function openImportCsvModal() {
      const existingClients = (state.data && state.data.clientes) || [];
      const existingCont = {};
      const existingCed = {};
      existingClients.forEach(function (c) {
        if (c.contrato) existingCont[String(c.contrato).toUpperCase()] = true;
        if (c.cedula_id) existingCed[String(c.cedula_id).toUpperCase().replace(/[^A-Z0-9]/g, '')] = true;
      });

      let parsedRows = [];

      window.BotApp.openModal(
        'Importar Abonados desde CSV (Wisphub / MikroWisp / Excel)',
        '<div class="small text-secondary mb-2">Sube un archivo <strong>.csv</strong> (separado por comas o punto y coma). Si un <code>contrato</code> o <code>cedula_id</code> ya existe, se actualizará su saldo, plan, sector y ONT sin duplicarlo.</div>' +
        '<div class="d-flex flex-wrap gap-2 mb-3">' +
          '<input type="file" id="csvCliFile" accept=".csv,text/csv" class="form-control form-control-sm" style="flex:1;min-width:200px;" />' +
          '<button type="button" id="csvBtnDlTpl" class="btn btn-outline-success btn-sm text-nowrap"><i class="bi bi-download me-1"></i>Plantilla CSV</button>' +
        '</div>' +
        '<div id="csvPreviewBox" class="small text-secondary py-2">Selecciona un archivo CSV para previsualizar los registros...</div>' +
        '<div class="form-check small mt-2"><input class="form-check-input" type="checkbox" id="csvSyncOnts" checked /><label class="form-check-label fw-semibold" for="csvSyncOnts">Sincronizar series ONT del archivo en el <strong>Inventario de ONTs</strong></label></div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn bn-btn-primary btn-sm fw-semibold" id="csvBtnRun" disabled><i class="bi bi-upload me-1"></i>Importar Abonados</button>'
      );

      document.getElementById('csvBtnDlTpl').onclick = function () { downloadClientsCsvTemplate(orgSlug); };

      const fileInp = document.getElementById('csvCliFile');
      const runBtn = document.getElementById('csvBtnRun');
      const prevBox = document.getElementById('csvPreviewBox');

      fileInp.onchange = function () {
        const f = fileInp.files && fileInp.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          parsedRows = mapCsvRowsToClients(ev.target.result || '');
          if (!parsedRows.length) {
            runBtn.disabled = true;
            prevBox.innerHTML = '<div class="alert alert-warning py-2 mb-0">No se reconocieron columnas válidas (<code>nombre</code> o <code>contrato</code>). Descarga la Plantilla CSV de ejemplo.</div>';
            return;
          }
          let nNew = 0, nUpd = 0, nOnt = 0;
          parsedRows.forEach(function (r) {
            const k1 = String(r.contrato || '').toUpperCase();
            const k2 = String(r.cedula_id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            if ((k1 && existingCont[k1]) || (k2 && existingCed[k2])) nUpd++;
            else nNew++;
            if (r.ont_serie) nOnt++;
          });
          const sampleHtml = parsedRows.slice(0, 6).map(function (r) {
            return '<tr><td class="font-monospace">' + esc(r.contrato || '(auto)') + '</td><td>' + esc(r.nombre) + '</td><td>' + esc(r.whatsapp || '-') + '</td><td>' + esc(r.saldo_pendiente || '0') + '</td><td>' + esc(r.sector_nodo || '-') + '</td><td class="font-monospace">' + esc(r.ont_serie || '-') + '</td></tr>';
          }).join('');
          prevBox.innerHTML =
            '<div class="d-flex flex-wrap gap-2 mb-2">' +
              '<span class="badge text-bg-dark">' + parsedRows.length + ' filas detectadas</span>' +
              '<span class="badge text-bg-success">' + nNew + ' nuevos</span>' +
              '<span class="badge text-bg-primary">' + nUpd + ' a actualizar</span>' +
              '<span class="badge text-bg-info">' + nOnt + ' con ONT</span>' +
            '</div>' +
            '<div class="table-responsive" style="max-height:210px;"><table class="table table-sm table-bordered mb-0" style="font-size:11px;">' +
              '<thead class="table-light"><tr><th>Contrato</th><th>Nombre</th><th>WhatsApp</th><th>Saldo</th><th>Sector/NAP</th><th>ONT</th></tr></thead>' +
              '<tbody>' + sampleHtml + '</tbody>' +
            '</table></div>' +
            (parsedRows.length > 6 ? '<div class="text-secondary mt-1" style="font-size:11px;">Mostrando 6 de ' + parsedRows.length + ' registros (límite 500 por lote).</div>' : '');
          runBtn.disabled = false;
          runBtn.innerHTML = '<i class="bi bi-upload me-1"></i>Importar ' + Math.min(parsedRows.length, 500) + ' Abonados';
        };
        reader.readAsText(f, 'UTF-8');
      };

      runBtn.onclick = async function () {
        if (!parsedRows.length) return;
        runBtn.disabled = true;
        runBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Importando...';
        try {
          const r = await window.BotApi.post('org_isp_clients_import', {
            org_id: orgId,
            rows: parsedRows.slice(0, 500),
            sync_onts: document.getElementById('csvSyncOnts').checked
          }, { useTenantShard: true });
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);
          await loadData({ expectSync: true, syncLabel: 'Sincronizando abonados importados con el bot...' });
        } catch (e) {
          runBtn.disabled = false;
          runBtn.textContent = 'Importar Abonados';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }


    function openImportNapsModal() {
      const existingNaps = (state.data && state.data.naps) || [];
      const existingCodes = {};
      existingNaps.forEach(function (n) {
        if (n.codigo_nap) existingCodes[String(n.codigo_nap).toUpperCase().replace(/[^A-Z0-9_-]/g, '')] = true;
      });
      const CHUNK_SIZE = 500;
      let parsedNaps = [];

      window.BotApp.openModal(
        'Importar Cajas NAP (CSV / KML / GeoJSON de QGIS)',
        '<div class="small text-secondary mb-2">Carga tus cajas NAP directamente desde <strong>QGIS</strong> (<code>.geojson</code>, <code>.kml</code> o <code>.csv</code> en WGS84 EPSG:4326) o <strong>Google Earth</strong>. Si el archivo supera 500 cajas, se envía automáticamente en lotes hasta importar el 100%.</div>' +
        '<div class="d-flex flex-wrap gap-2 mb-3">' +
          '<input type="file" id="napImpFile" accept=".csv,.kml,.geojson,.json,text/csv,application/vnd.google-earth.kml+xml" class="form-control form-control-sm" style="flex:1;min-width:200px;" />' +
          '<button type="button" id="napBtnDlTpl" class="btn btn-outline-success btn-sm text-nowrap"><i class="bi bi-download me-1"></i>Plantilla CSV</button>' +
        '</div>' +
        '<div id="napImpPreview" class="small text-secondary py-2">Selecciona un archivo <code>.csv</code>, <code>.kml</code> o <code>.geojson</code> para previsualizar las cajas detectadas...</div>' +
        (existingNaps.length > 0
          ? '<div class="form-check small mt-2 p-2 rounded-3 bg-light border">' +
              '<input class="form-check-input ms-0 me-2" type="checkbox" id="napImpReplaceAll" />' +
              '<label class="form-check-label fw-semibold text-danger" for="napImpReplaceAll">Reemplazar base actual (eliminar las ' + existingNaps.length.toLocaleString() + ' cajas existentes antes de importar)</label>' +
            '</div>'
          : '') +
        '<div id="napImpProgressWrap" class="d-none mt-2">' +
          '<div class="small fw-semibold text-primary mb-1" id="napImpProgressLbl">Preparando lotes...</div>' +
          '<div class="progress" style="height:8px;"><div id="napImpProgressBar" class="progress-bar bg-success progress-bar-striped progress-bar-animated" style="width:0%"></div></div>' +
        '</div>' +
        '<div class="text-secondary mt-2" style="font-size:11px;"><i class="bi bi-info-circle me-1"></i>En QGIS: clic derecho sobre tu capa de NAPs → <em>Exportar → Guardar objetos como...</em> → formato <strong>GeoJSON</strong>, <strong>KML</strong> o <strong>CSV</strong> en SRC <strong>EPSG:4326 (WGS 84)</strong>.</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn bn-btn-primary btn-sm fw-semibold" id="napImpRunBtn" disabled><i class="bi bi-upload me-1"></i>Importar NAPs</button>'
      );

      document.getElementById('napBtnDlTpl').onclick = function () { downloadNapsCsvTemplate(orgSlug); };
      const fileInp = document.getElementById('napImpFile');
      const runBtn = document.getElementById('napImpRunBtn');
      const prevBox = document.getElementById('napImpPreview');
      const progWrap = document.getElementById('napImpProgressWrap');
      const progLbl = document.getElementById('napImpProgressLbl');
      const progBar = document.getElementById('napImpProgressBar');

      fileInp.onchange = function () {
        const f = fileInp.files && fileInp.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          parsedNaps = parseNapsFromFileText(f.name, ev.target.result || '');
          if (!parsedNaps.length) {
            runBtn.disabled = true;
            prevBox.innerHTML = '<div class="alert alert-warning py-2 mb-0">No se detectaron puntos con coordenadas WGS84 válidas (latitud/longitud). Verifica que tu capa esté en <strong>EPSG:4326</strong> (no UTM) o usa la Plantilla CSV.</div>';
            return;
          }
          let nNew = 0, nUpd = 0;
          parsedNaps.forEach(function (n) {
            const k = String(n.codigo_nap || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
            if (existingCodes[k]) nUpd++;
            else nNew++;
          });
          const totalBatches = Math.ceil(parsedNaps.length / CHUNK_SIZE);
          const sampleHtml = parsedNaps.slice(0, 6).map(function (n) {
            const pct = Math.round((n.puertos_ocupados / Math.max(1, n.puertos_totales)) * 100);
            return '<tr><td class="font-monospace fw-bold">' + esc(n.codigo_nap) + '</td><td>' + esc(n.sector) + '</td><td class="font-monospace">' + n.latitud + ', ' + n.longitud + '</td><td>' + n.puertos_ocupados + '/' + n.puertos_totales + ' (' + pct + '%)</td><td>' + n.radio_cobertura_m + 'm</td></tr>';
          }).join('');
          prevBox.innerHTML =
            '<div class="d-flex flex-wrap gap-2 mb-2">' +
              '<span class="badge text-bg-dark">' + parsedNaps.length + ' cajas detectadas</span>' +
              '<span class="badge text-bg-success">' + nNew + ' nuevas</span>' +
              '<span class="badge text-bg-primary">' + nUpd + ' a actualizar</span>' +
              (totalBatches > 1 ? '<span class="badge text-bg-info">' + totalBatches + ' lotes automáticos</span>' : '') +
            '</div>' +
            '<div class="table-responsive" style="max-height:210px;"><table class="table table-sm table-bordered mb-0" style="font-size:11px;">' +
              '<thead class="table-light"><tr><th>Código NAP</th><th>Sector</th><th>GPS (Lat, Lng)</th><th>Uso</th><th>Radio</th></tr></thead>' +
              '<tbody>' + sampleHtml + '</tbody>' +
            '</table></div>' +
            (parsedNaps.length > 6 ? '<div class="text-secondary mt-1" style="font-size:11px;">Mostrando 6 de ' + parsedNaps.length + ' cajas. Se importarán todas automáticamente en ' + totalBatches + ' lote(s) de ' + CHUNK_SIZE + '.</div>' : '');
          runBtn.disabled = false;
          runBtn.innerHTML = '<i class="bi bi-upload me-1"></i>Importar ' + parsedNaps.length + ' Cajas NAP';
        };
        reader.readAsText(f, 'UTF-8');
      };

      runBtn.onclick = async function () {
        if (!parsedNaps.length) return;
        runBtn.disabled = true;
        fileInp.disabled = true;
        progWrap.classList.remove('d-none');

        const total = parsedNaps.length;
        const totalBatches = Math.ceil(total / CHUNK_SIZE);
        let sumCreated = 0, sumUpdated = 0, sumSkipped = 0;

        try {
          const replaceChk = document.getElementById('napImpReplaceAll');
          if (replaceChk && replaceChk.checked && existingNaps.length > 0) {
            progLbl.textContent = 'Vaciando base NAP anterior (' + existingNaps.length + ' cajas)...';
            progBar.style.width = '5%';
            runBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Limpiando base...';
            await window.BotApi.post('org_isp_naps_clear', { org_id: orgId, scope: 'ALL' }, { useTenantShard: true });
          }
          for (let b = 0; b < totalBatches; b++) {
            const start = b * CHUNK_SIZE;
            const chunk = parsedNaps.slice(start, start + CHUNK_SIZE);
            const endNum = Math.min(total, start + chunk.length);
            const pct = Math.round(((b) / totalBatches) * 100);
            progLbl.textContent = 'Importando lote ' + (b + 1) + ' de ' + totalBatches + ' (' + (start + 1) + '–' + endNum + ' de ' + total + ')...';
            progBar.style.width = Math.max(8, pct) + '%';
            runBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Lote ' + (b + 1) + '/' + totalBatches + '...';

            const r = await window.BotApi.post('org_isp_naps_import', {
              org_id: orgId,
              rows: chunk
            }, { useTenantShard: true });

            sumCreated += Number(r.created || 0);
            sumUpdated += Number(r.updated || 0);
            sumSkipped += Number(r.skipped || 0);
            progBar.style.width = Math.round(((b + 1) / totalBatches) * 100) + '%';
          }

          window.BotApp.closeModal();
          if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
          window.BotApp.toast(
            'Importación completa (' + total + ' filas): ' + sumCreated + ' creadas, ' + sumUpdated + ' actualizadas' +
            (sumSkipped ? (' · ' + sumSkipped + ' omitidas') : '') + '.'
          );
          await loadData({ expectSync: true, syncLabel: 'Sincronizando ' + (sumCreated + sumUpdated) + ' cajas NAP con el bot WhatsApp...' });
        } catch (e) {
          runBtn.disabled = false;
          fileInp.disabled = false;
          runBtn.innerHTML = '<i class="bi bi-upload me-1"></i>Reintentar Importación';
          progLbl.innerHTML = '<span class="text-danger">Error en lote: ' + esc(e.message) + '</span>';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }


    function openClearNapsModal() {
      const naps = (state.data && state.data.naps) || [];
      if (!naps.length) {
        window.BotApp.toast('No hay cajas NAP para eliminar.');
        return;
      }
      const sectorCounts = {};
      naps.forEach(function (n) {
        const s = String(n.sector || '').trim();
        if (s) sectorCounts[s] = (sectorCounts[s] || 0) + 1;
      });
      const sectors = Object.keys(sectorCounts).sort();
      const preSector = (state.napSectorFilter && state.napSectorFilter !== 'TODOS' && sectorCounts[state.napSectorFilter])
        ? state.napSectorFilter
        : (sectors[0] || '');

      const sectorOpts = sectors.map(function (s) {
        return '<option value="' + esc(s) + '"' + (s === preSector ? ' selected' : '') + '>' + esc(s) + ' (' + sectorCounts[s] + ' cajas)</option>';
      }).join('');

      window.BotApp.openModal(
        'Eliminar Base de Cajas NAP',
        '<div class="alert alert-danger py-2 px-3 small mb-3">' +
          '<i class="bi bi-exclamation-triangle-fill me-1"></i>Esta acción elimina registros de la <strong>base de Cajas NAP</strong> y actualiza de inmediato la cobertura en el bot de WhatsApp.' +
        '</div>' +
        '<div class="mb-3 small">' +
          '<label class="form-label fw-semibold mb-1">¿Qué deseas eliminar?</label>' +
          '<div class="form-check mb-1">' +
            '<input class="form-check-input" type="radio" name="clrNapScope" id="clrScopeAll" value="ALL"' + (state.napSectorFilter === 'TODOS' ? ' checked' : '') + ' />' +
            '<label class="form-check-label fw-semibold" for="clrScopeAll">Eliminar TODAS las cajas NAP (' + naps.length.toLocaleString() + ' registros)</label>' +
          '</div>' +
          (sectors.length > 0
            ? '<div class="form-check">' +
                '<input class="form-check-input" type="radio" name="clrNapScope" id="clrScopeSec" value="SECTOR"' + (state.napSectorFilter !== 'TODOS' ? ' checked' : '') + ' />' +
                '<label class="form-check-label fw-semibold" for="clrScopeSec">Eliminar solo un Sector / Distribuidor específico</label>' +
              '</div>'
            : '') +
        '</div>' +
        (sectors.length > 0
          ? '<div class="mb-3 small ' + (state.napSectorFilter !== 'TODOS' ? '' : 'd-none') + '" id="clrNapSecWrap">' +
              '<label class="form-label fw-semibold mb-1">Sector a eliminar</label>' +
              '<select id="clrNapSecSel" class="form-select form-select-sm">' + sectorOpts + '</select>' +
            '</div>'
          : '') +
        '<div class="small">' +
          '<label class="form-label fw-semibold mb-1">Escribe <code>ELIMINAR</code> para confirmar *</label>' +
          '<input id="clrNapConfirmInput" type="text" class="form-control form-control-sm font-monospace" placeholder="ELIMINAR" autocomplete="off" />' +
        '</div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn btn-danger btn-sm fw-semibold" id="clrNapRunBtn" disabled><i class="bi bi-trash3-fill me-1"></i>Eliminar Cajas NAP</button>'
      );

      const scopeAll = document.getElementById('clrScopeAll');
      const scopeSec = document.getElementById('clrScopeSec');
      const secWrap = document.getElementById('clrNapSecWrap');
      const confInp = document.getElementById('clrNapConfirmInput');
      const runBtn = document.getElementById('clrNapRunBtn');

      const syncScopeUi = function () {
        if (secWrap) secWrap.classList.toggle('d-none', !(scopeSec && scopeSec.checked));
      };
      if (scopeAll) scopeAll.onchange = syncScopeUi;
      if (scopeSec) scopeSec.onchange = syncScopeUi;

      confInp.oninput = function () {
        runBtn.disabled = confInp.value.trim().toUpperCase() !== 'ELIMINAR';
      };

      runBtn.onclick = async function () {
        const isSector = Boolean(scopeSec && scopeSec.checked);
        const sectorVal = isSector && document.getElementById('clrNapSecSel') ? document.getElementById('clrNapSecSel').value : '';
        runBtn.disabled = true;
        runBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Eliminando...';
        try {
          const r = await window.BotApi.post('org_isp_naps_clear', {
            org_id: orgId,
            scope: isSector ? 'SECTOR' : 'ALL',
            sector: sectorVal
          }, { useTenantShard: true });
          window.BotApp.closeModal();
          if (window.BotApi && window.BotApi.invalidateCache) window.BotApi.invalidateCache();
          state.napSectorFilter = 'TODOS';
          state.napPage = 1;
          state.editingNap = null;
          window.BotApp.toast(r.message);
          await loadData({ expectSync: true, syncLabel: 'Sincronizando eliminación de NAPs con el bot WhatsApp...' });
        } catch (e) {
          runBtn.disabled = false;
          runBtn.innerHTML = '<i class="bi bi-trash3-fill me-1"></i>Eliminar Cajas NAP';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function openManageDemandModal(dm) {
      const gmaps = (dm.latitud !== null && dm.longitud !== null)
        ? ('https://www.google.com/maps?q=' + dm.latitud + ',' + dm.longitud)
        : '';
      window.BotApp.openModal(
        'Gestionar Demanda / Proyecto ' + dm.demanda_id,
        '<div class="bn-stat-box small mb-3">' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Interesado:</span><strong>' + esc(dm.nombre) + ' (' + esc(dm.whatsapp || '-') + ')</strong></div>' +
          '<div class="d-flex justify-content-between py-1 border-bottom"><span class="text-secondary">Referencia:</span><span>' + esc(dm.direccion || '-') + (gmaps ? ' <a href="' + gmaps + '" target="_blank" class="ms-1 fw-semibold">Ver GPS</a>' : '') + '</span></div>' +
          '<div class="d-flex justify-content-between py-1"><span class="text-secondary">NAP más cercana:</span><strong>' + esc(dm.nap_cercana || 'Ninguna') + (dm.distancia_m ? (' a ' + dm.distancia_m + ' m') : '') + '</strong></div>' +
        '</div>' +
        '<div class="mb-2 small"><label class="form-label fw-semibold mb-1">Estado en Proyectos / Comercial</label><select id="demMEst" class="form-select form-select-sm">' +
          ['Nuevo', 'En evaluación', 'En proyecto', 'Notificado', 'Descartado'].map(function (st) {
            return '<option value="' + st + '"' + (dm.estado === st ? ' selected' : '') + '>' + st + '</option>';
          }).join('') +
        '</select></div>' +
        '<div class="mb-2 small"><label class="form-label fw-semibold mb-1">Nota técnica / comercial</label><textarea id="demMNota" rows="2" class="form-control form-control-sm" placeholder="Ej: Programada ampliación de 150m de fibra en calle Amazonas para la próxima semana.">' + esc(dm.nota || '') + '</textarea></div>' +
        '<div class="form-check small"><input class="form-check-input" type="checkbox" id="demMNotifyWa" /><label class="form-check-label fw-semibold text-success" for="demMNotifyWa">Notificar ahora por WhatsApp que ya hay cobertura / visita disponible</label></div>',
        '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="button" class="btn bn-btn-primary btn-sm fw-semibold" id="demMSaveBtn"><i class="bi bi-check-lg me-1"></i>Guardar Gestión</button>'
      );

      const btn = document.getElementById('demMSaveBtn');
      btn.onclick = async function () {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
        try {
          const r = await window.BotApi.post('org_isp_demand_update', {
            org_id: orgId,
            row_index: dm.row_index,
            estado: document.getElementById('demMEst').value,
            nota: (document.getElementById('demMNota').value || '').trim(),
            notificar_whatsapp: document.getElementById('demMNotifyWa').checked
          }, { useTenantShard: true });
          window.BotApp.closeModal();
          window.BotApp.toast(r.message);
          await loadData({
            expectSync: Boolean(r.auto_notified),
            syncLabel: 'Enviando aviso de cobertura disponible por WhatsApp...'
          });
        } catch (e) {
          btn.disabled = false;
          btn.textContent = 'Guardar Gestión';
          window.BotApp.toast('Error: ' + e.message);
        }
      };
    }

    function draw() {
      const d = state.data || {
        moneda: 'USD',
        stats: {},
        tickets: [],
        clientes: [],
        tecnicos: [],
        materiales: [],
        movimientos: [],
        kardex_tecnicos: [],
        onts: [],
        pagos: [],
        notificaciones: [],
        sectores: [],
        naps: [],
        demanda: [],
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
            '<div class="small text-secondary">Inventario ONTs</div>' +
            '<div class="fs-3 fw-black text-primary">' + (st.onts_total || 0) + '</div>' +
            '<div class="small text-secondary">Bodega: <strong>' + (st.onts_bodega || 0) + '</strong> · Cuadrilla: <strong>' + (st.onts_asignadas || 0) + '</strong> · Instal.: <strong class="text-success">' + (st.onts_instaladas || 0) + '</strong></div>' +
          '</div></div>' +
          '<div class="col-6 col-lg-3"><div class="bn-card p-3">' +
            '<div class="small text-secondary">Materiales / Catálogo</div>' +
            '<div class="fs-3 fw-black text-dark">' + (st.materiales_total || 0) + ' <span class="fs-6 fw-normal text-secondary">ítems</span></div>' +
            '<div class="small text-secondary">Drop usado: <strong>' + (st.total_cable_m || 0) + 'm</strong>' + (st.materiales_stock_bajo > 0 ? ' · <strong class="text-danger">Stock bajo: ' + st.materiales_stock_bajo + '</strong>' : ' · Stock OK') + '</div>' +
          '</div></div>' +
          '<div class="col-6 col-lg-3"><div class="bn-card p-3">' +
            '<div class="small text-secondary">Abonados / Cartera</div>' +
            '<div class="fs-3 fw-black text-success">' + (st.clientes_total || 0) + '</div>' +
            '<div class="small text-secondary">Pendiente: <strong class="text-danger">' + esc(fmtMoney(st.cartera_pendiente || 0, d.moneda)) + '</strong> · Mora: <strong>' + ((st.clientes_mora || 0) + (st.clientes_suspendidos || 0)) + '</strong></div>' +
          '</div></div>' +
        '</div>';

      const subtabsHtml =
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">' +
          '<div class="d-flex gap-2 flex-wrap">' +
            '<button type="button" data-isp-sub="tickets" class="btn btn-sm fw-semibold ' + (state.subtab === 'tickets' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-wrench-adjustable me-1"></i>Tickets (' + (d.tickets || []).length + ')</button>' +
            '<button type="button" data-isp-sub="clientes" class="btn btn-sm fw-semibold ' + (state.subtab === 'clientes' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-people me-1"></i>Clientes y ONT (' + (d.clientes || []).length + ')</button>' +
            '<button type="button" data-isp-sub="pagos" class="btn btn-sm fw-semibold ' + (state.subtab === 'pagos' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-receipt-cutoff me-1"></i>Cobranza' + (st.pagos_pendientes > 0 ? ' <span class="badge text-bg-warning ms-1">' + st.pagos_pendientes + '</span>' : ' (' + (d.pagos || []).length + ')') + '</button>' +
            '<button type="button" data-isp-sub="avisos" class="btn btn-sm fw-semibold ' + (state.subtab === 'avisos' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-broadcast me-1"></i>Avisos NAP' + (st.notificaciones_pendientes > 0 ? ' <span class="badge text-bg-warning ms-1">' + st.notificaciones_pendientes + '</span>' : '') + '</button>' +
            '<button type="button" data-isp-sub="naps" class="btn btn-sm fw-semibold ' + (state.subtab === 'naps' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-diagram-3 me-1"></i>Cajas NAP (' + (d.naps || []).length + ')' + (st.demanda_proyectos > 0 ? ' <span class="badge text-bg-primary ms-1">' + st.demanda_proyectos + '</span>' : '') + '</button>' +
            '<button type="button" data-isp-sub="onts" class="btn btn-sm fw-semibold ' + (state.subtab === 'onts' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-upc-scan me-1"></i>ONTs (' + (d.onts || []).length + ')</button>' +
            '<button type="button" data-isp-sub="materiales" class="btn btn-sm fw-semibold ' + (state.subtab === 'materiales' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-box-seam me-1"></i>Bodega' + (st.materiales_stock_bajo > 0 ? ' <span class="badge text-bg-danger ms-1">' + st.materiales_stock_bajo + '</span>' : '') + '</button>' +
            '<button type="button" data-isp-sub="tecnicos" class="btn btn-sm fw-semibold ' + (state.subtab === 'tecnicos' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-person-gear me-1"></i>Técnicos (' + (d.tecnicos || []).length + ')</button>' +
            '<button type="button" data-isp-sub="deptos" class="btn btn-sm fw-semibold ' + (state.subtab === 'deptos' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-diagram-2 me-1"></i>Departamentos WA' + (state.deptsConfig && state.deptsConfig.activo ? ' <span class="badge text-bg-light text-success ms-1">ON</span>' : '') + '</button>' +
          '</div>' +
          '<div class="d-flex gap-2">' +
            ((d.clientes || []).length === 0 ? '<button type="button" id="ispBtnSeed" class="btn btn-outline-success btn-sm fw-semibold"><i class="bi bi-magic me-1"></i>Cargar Datos Demo</button>' : '') +
            '<button type="button" id="ispBtnRefresh" class="btn btn-outline-secondary btn-sm"><i class="bi bi-arrow-clockwise me-1"></i>Actualizar</button>' +
          '</div>' +
        '</div>';

      const bodyHtml =
        state.subtab === 'tickets' ? renderTickets(d.tickets || [])
        : state.subtab === 'clientes' ? renderClientes(d.clientes || [], d.moneda)
        : state.subtab === 'pagos' ? renderPagos(d)
        : state.subtab === 'avisos' ? renderAvisos(d)
        : state.subtab === 'naps' ? renderNaps(d)
        : state.subtab === 'onts' ? renderOnts(d.onts || [], d.tecnicos || [], d.clientes || [])
        : state.subtab === 'materiales' ? renderMateriales(d)
        : state.subtab === 'deptos' ? renderDeptos()
        : renderTecnicos(d.tecnicos || [], d.onts || []);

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
            '<input id="ispTkSearch" type="text" class="form-control form-control-sm" value="' + esc(state.ticketSearch) + '" placeholder="Buscar ticket, cliente, sector, técnico o serie ONT..." style="flex:1;min-width:220px;" />' +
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
        if (Array.isArray(tk.materiales_items) && tk.materiales_items.length) {
          tk.materiales_items.forEach(function (it) {
            matParts.push(it.cantidad + ' ' + it.unidad + ' ' + it.nombre);
          });
        } else {
          if (tk.material_cable_m > 0) matParts.push(tk.material_cable_m + 'm cable');
          if (tk.material_conectores > 0) matParts.push(tk.material_conectores + ' con.');
          if (tk.material_otros) matParts.push(tk.material_otros);
        }
        const ontHtml = tk.material_onu_serie
          ? '<div class="mt-1"><span class="badge text-bg-primary-subtle text-primary border border-primary-subtle font-monospace">ONT: ' + esc(tk.material_onu_serie) + '</span>' +
            (tk.ont_retirada_serie ? ' <span class="badge text-bg-warning-subtle text-warning-emphasis border font-monospace">Ret: ' + esc(tk.ont_retirada_serie) + '</span>' : '') + '</div>'
          : '';
        const matSummary = (matParts.length ? esc(matParts.join(' · ')) : '<span class="text-secondary">Sin consumo</span>') + ontHtml;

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
          '<thead class="small text-secondary"><tr><th>Ticket</th><th>Cliente / Dirección</th><th>Falla / Cierre</th><th>Estado / Técnico</th><th>Materiales y ONT</th><th class="text-end">Acciones</th></tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table></div></div>';
    }

    function renderClientes(list, moneda) {
      const ed = state.editingClient || {
        row_index: 0, contrato: '', cedula_id: '', nombre: '', whatsapp: '',
        plan: 'Plan Fibra Plus 500 Mbps', mensualidad: 23.90, dia_corte: 'Día 05 de cada mes',
        saldo_pendiente: 0, estado_servicio: 'Activo', sector_nodo: '', ultimo_pago: '', notas: '',
        ont_serie: '', ont_modelo: ''
      };

      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small">' + (ed.row_index ? '<i class="bi bi-pencil-square me-1 text-primary"></i>Editar Abonado y ONT (' + esc(ed.contrato) + ')' : '<i class="bi bi-person-plus-fill me-1 text-success"></i>Registrar Abonado, Estado de Cuenta y Equipo ONT') + '</div>' +
            '<span class="badge text-bg-light border small">WhatsApp: /cuenta · /saldo</span>' +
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
            '<div class="col-md-4">' +
              '<label class="form-label fw-semibold mb-1 text-primary">Serie ONT instalada</label>' +
              '<div class="input-group input-group-sm">' +
                '<input id="cliOntSerie" class="form-control font-monospace" value="' + esc(ed.ont_serie || '') + '" placeholder="Ej: HWTC903040" />' +
                '<button type="button" id="cliBtnScanOnt" class="btn btn-outline-primary"><i class="bi bi-upc-scan me-1"></i>Escanear</button>' +
              '</div>' +
            '</div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1 text-primary">Modelo ONT</label><input id="cliOntMod" class="form-control form-control-sm" value="' + esc(ed.ont_modelo || '') + '" placeholder="Ej: Huawei WiFi 6" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Sector / Caja NAP</label><input id="cliSec" class="form-control form-control-sm" value="' + esc(ed.sector_nodo) + '" placeholder="Barrio Norte / NAP-04" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Último pago</label><input id="cliUlt" class="form-control form-control-sm" value="' + esc(ed.ultimo_pago) + '" placeholder="02/12/2026" /></div>' +
            '<div class="col-12"><label class="form-label fw-semibold mb-1">Notas</label><input id="cliNotas" class="form-control form-control-sm" value="' + esc(ed.notas) + '" /></div>' +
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
          const hay = (c.contrato + ' ' + c.cedula_id + ' ' + c.nombre + ' ' + c.whatsapp + ' ' + c.sector_nodo + ' ' + c.plan + ' ' + (c.ont_serie || '') + ' ' + (c.ont_modelo || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const cliTotalPages = Math.max(1, Math.ceil(filtered.length / state.cliPageSize));
      if (state.cliPage > cliTotalPages) state.cliPage = cliTotalPages;
      if (state.cliPage < 1) state.cliPage = 1;

      let cliBodyHtml = '';
      if (!state.showCliTable) {
        cliBodyHtml = '<div class="py-3 text-center text-secondary small">Listado de abonados oculto (' + filtered.length + ' registros). Pulsa <strong>Ver listado</strong> para desplegarlo.</div>';
      } else if (!filtered.length) {
        cliBodyHtml = '<div class="py-4 text-center text-secondary small">No hay abonados registrados. Usa el formulario superior o pulsa "Cargar Datos Demo".</div>';
      } else {
        const cliStart = (state.cliPage - 1) * state.cliPageSize;
        const rows = filtered.slice(cliStart, cliStart + state.cliPageSize).map(function (c) {
          return '<tr>' +
            '<td class="small text-nowrap"><div class="fw-bold font-monospace">' + esc(c.contrato) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(c.cedula_id || '-') + '</div></td>' +
            '<td class="small"><div class="fw-semibold text-dark">' + esc(c.nombre) + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(c.whatsapp || 'Sin WhatsApp') + '</div></td>' +
            '<td class="small"><div>' + esc(c.plan) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(c.sector_nodo || '-') + ' · Corte: ' + esc(c.dia_corte) + '</div></td>' +
            '<td class="small">' + (c.ont_serie ? '<span class="badge text-bg-primary-subtle text-primary border border-primary-subtle font-monospace">' + esc(c.ont_serie) + '</span><div class="text-secondary" style="font-size:11px;">' + esc(c.ont_modelo || '') + '</div>' : '<span class="text-secondary" style="font-size:11px;">Sin ONT</span>') + '</td>' +
            '<td class="small text-nowrap">' + clientBadge(c.estado_servicio) + '<div class="fw-bold mt-1 ' + (c.saldo_pendiente > 0 ? 'text-danger' : 'text-success') + '">' + esc(fmtMoney(c.saldo_pendiente, moneda)) + '</div></td>' +
            '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
              '<button type="button" data-cli-edit="' + c.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
              (c.saldo_pendiente > 0 ? '<button type="button" data-cli-paid="' + c.row_index + '" class="btn btn-outline-success btn-sm py-0 px-2" title="Marcar al día (saldo $0)">Saldar</button>' : '') +
              '<button type="button" data-cli-del="' + c.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
            '</div></td>' +
          '</tr>';
        }).join('');
        cliBodyHtml =
          '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead class="small text-secondary"><tr><th>Contrato / ID</th><th>Abonado</th><th>Plan / Sector</th><th>Equipo ONT</th><th>Estado / Saldo</th><th class="text-end">Acciones</th></tr></thead>' +
            '<tbody>' + rows + '</tbody></table></div>' +
          buildPagerHtml('cli', filtered.length, state.cliPage, state.cliPageSize);
      }

      const tableHtml =
        '<div class="bn-card p-3">' +
          '<div class="d-flex flex-wrap gap-2 justify-content-between mb-3">' +
            '<input id="ispCliSearch" type="text" class="form-control form-control-sm" value="' + esc(state.clientSearch) + '" placeholder="Buscar por nombre, contrato, cédula, WhatsApp o serie ONT..." style="flex:1;min-width:220px;" />' +
            '<select id="ispCliStatus" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.clientStatus === 'TODOS' ? ' selected' : '') + '>Todos</option>' +
              '<option value="ACTIVO"' + (state.clientStatus === 'ACTIVO' ? ' selected' : '') + '>Al día (Activos)</option>' +
              '<option value="MORA"' + (state.clientStatus === 'MORA' ? ' selected' : '') + '>Con saldo / Mora</option>' +
              '<option value="SUSPENDIDO"' + (state.clientStatus === 'SUSPENDIDO' ? ' selected' : '') + '>Suspendidos</option>' +
            '</select>' +
            '<button id="ispCliToggleTable" type="button" class="btn btn-outline-secondary btn-sm text-nowrap"><i class="bi ' + (state.showCliTable ? 'bi-eye-slash' : 'bi-eye') + ' me-1"></i>' + (state.showCliTable ? 'Ocultar' : 'Ver listado (' + filtered.length + ')') + '</button>' +
            '<button id="ispCliBtnImport" type="button" class="btn btn-outline-primary btn-sm fw-semibold text-nowrap"><i class="bi bi-file-earmark-spreadsheet me-1"></i>Importar CSV</button>' +
            '<button id="ispCliBtnExport" type="button" class="btn btn-outline-secondary btn-sm text-nowrap"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>' +
          cliBodyHtml +
        '</div>';

      return formHtml + tableHtml;
    }


    function renderPagos(d) {
      const list = d.pagos || [];
      const clients = d.clientes || [];
      const moneda = d.moneda || 'USD';

      const cliOpts = '<option value="">— Seleccionar abonado —</option>' +
        clients.map(function (c) {
          return '<option value="' + esc(c.contrato) + '" data-saldo="' + esc(c.saldo_pendiente || c.mensualidad || 0) + '">' +
            esc(c.contrato + ' — ' + c.nombre + (c.saldo_pendiente > 0 ? (' (Saldo: ' + fmtMoney(c.saldo_pendiente, moneda) + ')') : '')) +
          '</option>';
        }).join('');

      const manualForm =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small"><i class="bi bi-cash-coin text-success me-1"></i>Registrar Pago Manual (Oficina / Transferencia)</div>' +
            '<span class="badge text-bg-light border small">Clientes por WhatsApp usan: /pagar (0 tokens IA)</span>' +
          '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Abonado *</label><select id="payCliSel" class="form-select form-select-sm">' + cliOpts + '</select></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Monto *</label><input id="payMonto" type="number" step="0.01" min="0.01" class="form-control form-control-sm" placeholder="23.90" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Banco / Referencia</label><input id="payRef" class="form-control form-control-sm" placeholder="Ej: Pichincha #884512" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Comprobante (opcional)</label><input id="payFile" type="file" accept="image/*" class="form-control form-control-sm" /></div>' +
            '<div class="col-12 d-flex flex-wrap justify-content-between align-items-center gap-2 mt-1">' +
              '<div class="d-flex flex-wrap gap-3">' +
                '<div class="form-check"><input class="form-check-input" type="checkbox" id="payApproveNow" checked /><label class="form-check-label fw-semibold" for="payApproveNow">Aprobar y aplicar al saldo inmediatamente</label></div>' +
                '<div class="form-check"><input class="form-check-input" type="checkbox" id="paySendWa" checked /><label class="form-check-label fw-semibold text-success" for="paySendWa">Enviar recibo por WhatsApp</label></div>' +
              '</div>' +
              '<button id="payBtnCreate" type="button" class="btn bn-btn-primary btn-sm fw-semibold">+ Registrar Pago</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      const q = state.paySearch.trim().toLowerCase();
      const filtered = list.filter(function (p) {
        if (state.payStatus !== 'TODOS' && p.estado !== state.payStatus) return false;
        if (q) {
          const hay = (p.pago_id + ' ' + p.contrato + ' ' + p.nombre + ' ' + p.whatsapp + ' ' + p.referencia).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const payTotalPages = Math.max(1, Math.ceil(filtered.length / state.payPageSize));
      if (state.payPage > payTotalPages) state.payPage = payTotalPages;
      if (state.payPage < 1) state.payPage = 1;

      let payBodyHtml = '';
      if (!state.showPayTable) {
        payBodyHtml = '<div class="py-3 text-center text-secondary small">Historial de comprobantes oculto (' + filtered.length + ' registros). Pulsa <strong>Ver listado</strong> para desplegarlo.</div>';
      } else if (!filtered.length) {
        payBodyHtml = '<div class="py-4 text-center text-secondary small">Aún no hay comprobantes registrados. Los abonados pueden enviar su comprobante por WhatsApp escribiendo <strong>/pagar</strong>.</div>';
      } else {
        const payStart = (state.payPage - 1) * state.payPageSize;
        const rows = filtered.slice(payStart, payStart + state.payPageSize).map(function (p) {
          const isPend = p.estado === 'Pendiente';
          const dupHtml = Array.isArray(p.duplicate_ref_ids) && p.duplicate_ref_ids.length
            ? '<div class="mt-1"><span class="badge text-bg-danger" title="Referencia repetida en: ' + esc(p.duplicate_ref_ids.join(', ')) + '"><i class="bi bi-exclamation-triangle-fill me-1"></i>Ref. repetida</span></div>'
            : '';
          return '<tr>' +
            '<td class="small text-nowrap"><div class="fw-bold font-monospace text-dark">' + esc(p.pago_id) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(p.fecha) + '</div></td>' +
            '<td class="small"><div class="fw-semibold text-dark">' + esc(p.nombre) + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(p.contrato || 'Sin contrato') + ' · ' + esc(p.whatsapp || '-') + '</div></td>' +
            '<td class="small fw-bold text-success text-nowrap">' + esc(fmtMoney(p.monto, moneda)) + '</td>' +
            '<td class="small"><div>' + esc(p.referencia || 'Sin referencia') + '</div>' + dupHtml + (p.has_proof ? '<button type="button" data-pay-proof="' + p.row_index + '" class="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"><i class="bi bi-image me-1"></i>Ver comprobante</button>' : '<span class="text-secondary" style="font-size:11px;">Sin foto adjunta</span>') + '</td>' +
            '<td class="small">' + paymentBadge(p.estado) + (p.nota_revision ? '<div class="text-secondary mt-1" style="font-size:11px;">' + esc(p.nota_revision) + '</div>' : '') + '</td>' +
            '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
              (isPend
                ? '<button type="button" data-pay-act="Aprobado" data-pay-row="' + p.row_index + '" class="btn btn-success btn-sm py-0 px-2 fw-semibold"><i class="bi bi-check-lg me-1"></i>Aprobar</button>' +
                  '<button type="button" data-pay-act="Rechazado" data-pay-row="' + p.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2" title="Rechazar"><i class="bi bi-x-lg"></i></button>'
                : (p.whatsapp ? '<a href="' + buildWaLink(p.whatsapp, 'Hola ' + p.nombre + ', tu pago ' + p.pago_id + ' (' + fmtMoney(p.monto, moneda) + ') figura en estado: ' + p.estado + '.') + '" target="_blank" class="btn btn-outline-success btn-sm py-0 px-2"><i class="bi bi-whatsapp"></i></a>' : '<span class="text-secondary small">—</span>')) +
            '</div></td>' +
          '</tr>';
        }).join('');
        payBodyHtml =
          '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead class="small text-secondary"><tr><th>Pago / Fecha</th><th>Abonado</th><th>Monto</th><th>Referencia / Foto</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead>' +
            '<tbody>' + rows + '</tbody></table></div>' +
          buildPagerHtml('pay', filtered.length, state.payPage, state.payPageSize);
      }

      const tableCard =
        '<div class="bn-card p-3">' +
          '<div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">' +
            '<input id="ispPaySearch" type="text" class="form-control form-control-sm" value="' + esc(state.paySearch) + '" placeholder="Buscar pago, contrato, cliente o referencia..." style="flex:1;min-width:220px;" />' +
            '<select id="ispPayStatus" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.payStatus === 'TODOS' ? ' selected' : '') + '>Todos (' + list.length + ')</option>' +
              '<option value="Pendiente"' + (state.payStatus === 'Pendiente' ? ' selected' : '') + '>Pendientes</option>' +
              '<option value="Aprobado"' + (state.payStatus === 'Aprobado' ? ' selected' : '') + '>Aprobados</option>' +
              '<option value="Rechazado"' + (state.payStatus === 'Rechazado' ? ' selected' : '') + '>Rechazados</option>' +
            '</select>' +
            '<button id="ispPayToggleTable" type="button" class="btn btn-outline-secondary btn-sm text-nowrap"><i class="bi ' + (state.showPayTable ? 'bi-eye-slash' : 'bi-eye') + ' me-1"></i>' + (state.showPayTable ? 'Ocultar' : 'Ver listado (' + filtered.length + ')') + '</button>' +
            '<button id="ispPayCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>' +
          payBodyHtml +
        '</div>';

      return manualForm + tableCard;
    }

    function getFilteredNoticeRecipients(clients) {
      const q = state.noticeSearch.trim().toLowerCase();
      return (clients || []).filter(function (c) {
        if (state.noticeSector !== 'TODOS' && String(c.sector_nodo || '').trim() !== state.noticeSector) return false;
        const low = String(c.estado_servicio || '').toLowerCase();
        if (state.noticeEstado === 'MORA' && !(low.indexOf('mora') !== -1 || c.saldo_pendiente > 0)) return false;
        if (state.noticeEstado === 'SUSPENDIDO' && low.indexOf('suspend') === -1 && low.indexOf('cort') === -1) return false;
        if (state.noticeEstado === 'SALDO' && !(Number(c.saldo_pendiente || 0) > 0)) return false;
        if (state.noticeEstado === 'ACTIVO' && (low.indexOf('suspend') !== -1 || low.indexOf('cort') !== -1 || low.indexOf('mora') !== -1 || c.saldo_pendiente > 0)) return false;
        if (q) {
          const hay = (c.contrato + ' ' + c.nombre + ' ' + c.whatsapp + ' ' + c.sector_nodo + ' ' + c.dia_corte).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
    }

    function renderAvisos(d) {
      const clients = d.clientes || [];
      const sectores = d.sectores || [];
      const notifs = d.notificaciones || [];
      const moneda = d.moneda || 'USD';
      const orgName = (orgData && orgData.organization && orgData.organization.nombre) || 'Tu Proveedor ISP';

      const filtered = getFilteredNoticeRecipients(clients);
      const selectedValid = filtered.filter(function (c) {
        return cleanDigits(c.whatsapp).length >= 9 && !state.noticeExcluded[c.contrato || c.row_index];
      });

      const sampleCli = selectedValid[0] || filtered[0] || {
        nombre: 'Juan Pérez', contrato: 'GN-1001', saldo_pendiente: 23.90,
        plan: 'Plan Fibra Plus 500 Mbps', sector_nodo: 'Barrio Norte / NAP-04', dia_corte: 'Día 05 de cada mes'
      };
      const previewMsg = String(state.noticeText || '')
        .replace(/\{nombre\}/gi, sampleCli.nombre || 'Cliente')
        .replace(/\{contrato\}/gi, sampleCli.contrato || '')
        .replace(/\{saldo\}/gi, fmtMoney(sampleCli.saldo_pendiente || 0, moneda))
        .replace(/\{plan\}/gi, sampleCli.plan || '')
        .replace(/\{sector\}/gi, sampleCli.sector_nodo || '')
        .replace(/\{dia_corte\}/gi, sampleCli.dia_corte || '')
        .replace(/\{empresa\}/gi, orgName);

      const sectorOpts = '<option value="TODOS">Todos los sectores / Nodos NAP (' + sectores.length + ')</option>' +
        sectores.map(function (s) {
          return '<option value="' + esc(s) + '"' + (state.noticeSector === s ? ' selected' : '') + '>' + esc(s) + '</option>';
        }).join('');

      const composerCard =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div><div class="fw-bold small"><i class="bi bi-broadcast text-warning me-1"></i>Avisos Masivos por Nodo NAP y Recordatorios de Corte</div><div class="small text-secondary">Filtra abonados afectados, elige una plantilla y el servidor del bot despachará los mensajes por WhatsApp de forma dosificada (~2 seg/mensaje).</div></div>' +
          '</div>' +
          '<div class="row g-2 small mb-3">' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Sector / Caja NAP</label><select id="avSector" class="form-select form-select-sm">' + sectorOpts + '</select></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Estado / Cartera</label><select id="avEstado" class="form-select form-select-sm">' +
              '<option value="TODOS"' + (state.noticeEstado === 'TODOS' ? ' selected' : '') + '>Todos los estados</option>' +
              '<option value="SALDO"' + (state.noticeEstado === 'SALDO' ? ' selected' : '') + '>Con saldo pendiente (&gt; $0)</option>' +
              '<option value="MORA"' + (state.noticeEstado === 'MORA' ? ' selected' : '') + '>En mora</option>' +
              '<option value="SUSPENDIDO"' + (state.noticeEstado === 'SUSPENDIDO' ? ' selected' : '') + '>Suspendidos</option>' +
              '<option value="ACTIVO"' + (state.noticeEstado === 'ACTIVO' ? ' selected' : '') + '>Al día (Activos)</option>' +
            '</select></div>' +
            '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Buscar cliente / día de corte</label><input id="avSearch" class="form-control form-control-sm" value="' + esc(state.noticeSearch) + '" placeholder="Ej: Día 05, NAP-04, nombre..." /></div>' +
          '</div>' +

          '<div class="d-flex flex-wrap gap-1 mb-2">' +
            '<span class="small text-secondary fw-semibold me-1 align-self-center">Plantillas rápidas:</span>' +
            '<button type="button" class="btn btn-outline-warning btn-sm py-0 px-2" data-av-tpl="nap">🔧 Falla / Mant. NAP</button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" data-av-tpl="corte">💳 Recordatorio Corte</button>' +
            '<button type="button" class="btn btn-outline-success btn-sm py-0 px-2" data-av-tpl="ok">✅ Servicio Restablecido</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" data-av-tpl="general">📢 Comunicado</button>' +
          '</div>' +

          '<div class="row g-3 small">' +
            '<div class="col-lg-7">' +
              '<div class="row g-2 mb-2">' +
                '<div class="col-md-5"><label class="form-label fw-semibold mb-1">Etiqueta / Referencia</label><input id="avRef" class="form-control form-control-sm" value="' + esc(state.noticeRef) + '" /></div>' +
                '<div class="col-md-7 d-flex flex-wrap align-items-end gap-1">' +
                  ['{nombre}', '{contrato}', '{saldo}', '{sector}', '{dia_corte}', '{plan}'].map(function (v) {
                    return '<button type="button" class="btn btn-light border btn-sm py-0 px-1 font-monospace" style="font-size:11px;" data-av-var="' + v + '">' + v + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              '<textarea id="avText" rows="5" class="form-control form-control-sm">' + esc(state.noticeText) + '</textarea>' +
            '</div>' +
            '<div class="col-lg-5">' +
              '<label class="form-label fw-semibold mb-1">Vista previa WhatsApp (' + esc(sampleCli.nombre) + ')</label>' +
              '<div class="p-3 rounded-3 border" style="background:#dcf8c6;white-space:pre-wrap;min-height:132px;font-size:12px;color:#111827;" id="avPreview">' + esc(previewMsg) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      const recipRows = filtered.map(function (c) {
        const key = c.contrato || String(c.row_index);
        const hasWa = cleanDigits(c.whatsapp).length >= 9;
        const checked = hasWa && !state.noticeExcluded[key];
        return '<tr class="' + (hasWa ? '' : 'table-light text-secondary') + '">' +
          '<td><input type="checkbox" class="form-check-input av-chk" data-av-key="' + esc(key) + '"' + (checked ? ' checked' : '') + (hasWa ? '' : ' disabled') + ' /></td>' +
          '<td class="small fw-semibold">' + esc(c.nombre) + ' <span class="text-secondary font-monospace" style="font-size:11px;">(' + esc(c.contrato) + ')</span></td>' +
          '<td class="small font-monospace">' + (hasWa ? esc(c.whatsapp) : '<span class="text-danger">Sin WhatsApp</span>') + '</td>' +
          '<td class="small">' + esc(c.sector_nodo || '-') + '</td>' +
          '<td class="small">' + clientBadge(c.estado_servicio) + ' <span class="ms-1 fw-semibold">' + esc(fmtMoney(c.saldo_pendiente, moneda)) + '</span></td>' +
        '</tr>';
      }).join('');

      const recipCard =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small">Destinatarios seleccionados: <span class="text-success">' + selectedValid.length + '</span> de ' + filtered.length + ' filtrados</div>' +
            '<div class="d-flex gap-2">' +
              '<button id="avBtnAll" type="button" class="btn btn-outline-secondary btn-sm py-0 px-2">Marcar todos</button>' +
              '<button id="avBtnNone" type="button" class="btn btn-outline-secondary btn-sm py-0 px-2">Desmarcar</button>' +
              '<button id="avBtnSend" type="button" class="btn btn-warning btn-sm fw-semibold"' + (selectedValid.length === 0 ? ' disabled' : '') + '><i class="bi bi-send-fill me-1"></i>Enviar Aviso Masivo (' + selectedValid.length + ')</button>' +
            '</div>' +
          '</div>' +
          (!filtered.length
            ? '<div class="py-3 text-center text-secondary small">No hay abonados que coincidan con este filtro.</div>'
            : '<div class="table-responsive" style="max-height:260px;"><table class="table table-sm table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th style="width:30px;"></th><th>Abonado</th><th>WhatsApp</th><th>Sector / Nodo NAP</th><th>Estado / Saldo</th></tr></thead>' +
                '<tbody>' + recipRows + '</tbody></table></div>') +
        '</div>';

      const notifRows = notifs.slice(0, 25).map(function (n) {
        return '<tr>' +
          '<td class="small text-secondary text-nowrap" style="font-size:11px;">' + esc(n.fecha_creacion) + '</td>' +
          '<td class="small font-monospace">' + esc(n.telefono) + '</td>' +
          '<td class="small"><span class="badge text-bg-light border">' + esc(n.tipo) + '</span> <span class="text-secondary">' + esc(n.referencia) + '</span></td>' +
          '<td class="small">' + notifBadge(n.estado) + (n.fecha_envio ? ' <span class="text-secondary" style="font-size:11px;">' + esc(n.fecha_envio) + '</span>' : '') + (n.detalle_error ? '<div class="text-danger" style="font-size:11px;">' + esc(n.detalle_error) + '</div>' : '') + '</td>' +
        '</tr>';
      }).join('');

      const outboxCard =
        '<div class="bn-card p-3">' +
          '<div class="fw-bold small mb-2"><i class="bi bi-whatsapp text-success me-1"></i>Monitor de Envíos Automáticos (Cola WhatsApp)</div>' +
          (!notifs.length
            ? '<div class="py-3 text-center text-secondary small">Aún no se han enviado avisos automáticos.</div>'
            : '<div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead class="small text-secondary"><tr><th>Fecha</th><th>Destino</th><th>Tipo / Referencia</th><th>Estado</th></tr></thead><tbody>' + notifRows + '</tbody></table></div>') +
        '</div>';

      return composerCard + recipCard + outboxCard;
    }


    function renderNaps(d) {
      const naps = d.naps || [];
      const demanda = d.demanda || [];
      const st = d.stats || {};
      const ed = state.editingNap || {
        row_index: 0, codigo_nap: '', sector: '', troncal: '',
        latitud: '', longitud: '', puertos_totales: 16, puertos_ocupados: 0,
        radio_cobertura_m: 250, estado: 'Activa', notas: ''
      };

      const pctGlobal = st.naps_puertos_totales > 0
        ? Math.round((st.naps_puertos_ocupados / st.naps_puertos_totales) * 100)
        : 0;

      // Renderizado condicional: si hay >30 NAPs y el usuario no la abrió ni buscó, la tabla arranca plegada (0 nodos <tr> en DOM)
      const isFormOpen = Boolean(ed.row_index) || state.showNapForm || naps.length === 0;
      const isTableOpen = state.showNapTable !== null
        ? state.showNapTable
        : (naps.length <= 30 || state.napSearch.trim().length > 0);

      const summaryStrip =
        '<div class="row g-2 mb-3">' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3 h-100">' +
            '<div class="small text-secondary">Puertos Libres (Venta)</div>' +
            '<div class="fs-4 fw-black text-success">' + (st.naps_puertos_libres || 0) + ' <span class="fs-6 fw-normal text-secondary">/ ' + (st.naps_puertos_totales || 0) + '</span></div>' +
            '<div class="small text-secondary">Uso global de red: <strong>' + pctGlobal + '%</strong></div>' +
          '</div></div>' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3 h-100">' +
            '<div class="small text-secondary">Oportunidad Comercial (&lt;70%)</div>' +
            '<div class="fs-4 fw-black text-success">' + (st.naps_baja_ocupacion || 0) + ' <span class="fs-6 fw-normal text-secondary">NAPs</span></div>' +
            '<div class="small text-secondary">Prioridad para pauta y ventas</div>' +
          '</div></div>' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3 h-100">' +
            '<div class="small text-secondary">Alerta / Saturadas</div>' +
            '<div class="fs-4 fw-black text-danger">' + (st.naps_saturadas || 0) + ' <span class="fs-6 fw-normal text-warning-emphasis">+ ' + (st.naps_alerta || 0) + ' alerta</span></div>' +
            '<div class="small text-secondary">Evaluar nuevo splitter / caja</div>' +
          '</div></div>' +
          '<div class="col-6 col-md-3"><div class="bn-card p-3 h-100">' +
            '<div class="small text-secondary">Radar Demanda / Proyectos</div>' +
            '<div class="fs-4 fw-black" style="color:#6d28d9;">' + (st.demanda_proyectos || 0) + ' <span class="fs-6 fw-normal text-secondary">activas</span></div>' +
            '<div class="small text-secondary">Comando WA: <strong>/cobertura</strong></div>' +
          '</div></div>' +
        '</div>';

      // Sectores / Distribuidores únicos presentes en NAPs_ISP
      const napSectorSet = {};
      naps.forEach(function (n) {
        const s = String(n.sector || '').trim();
        if (s) napSectorSet[s] = (napSectorSet[s] || 0) + 1;
      });
      const napSectorList = Object.keys(napSectorSet).sort();
      const napSectorOpts = '<option value="TODOS">Todos los sectores (' + naps.length + ')</option>' +
        napSectorList.map(function (s) {
          return '<option value="' + esc(s) + '"' + (state.napSectorFilter === s ? ' selected' : '') + '>' + esc(s) + ' (' + napSectorSet[s] + ')</option>';
        }).join('');

      // Mapa GIS interactivo (con renderizado condicional para mostrar/ocultar)
      const mapCard =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2' + (state.showNapMap ? ' mb-2' : '') + '">' +
            '<div class="d-flex flex-wrap align-items-center gap-2 small">' +
              '<span class="fw-bold"><i class="bi bi-map-fill text-success me-1"></i>Mapa Comercial y Técnico de Cajas NAP</span>' +
              (state.showNapMap
                ? '<span class="badge rounded-pill" style="background:#dcfce7;color:#166534;">● &lt;70% Vender</span>' +
                  '<span class="badge rounded-pill" style="background:#fef3c7;color:#92400e;">● 70–99% Alerta</span>' +
                  '<span class="badge rounded-pill" style="background:#fee2e2;color:#991b1b;">● 100% Saturada</span>' +
                  '<span class="badge rounded-pill" style="background:#ede9fe;color:#5b21b6;">◆ Demanda / Proyecto</span>' +
                  '<span id="napLabelHint" class="badge text-bg-light border text-secondary d-none" style="font-size:11px;"></span>'
                : '<span class="text-secondary">Vista oculta para mayor velocidad</span>') +
            '</div>' +
            '<div class="d-flex flex-wrap align-items-center gap-2">' +
              (state.showNapMap && napSectorList.length > 1 ? '<select id="napMapSectorSel" class="form-select form-select-sm w-auto" style="max-width:200px;">' + napSectorOpts + '</select>' : '') +
              (state.showNapMap
                ? '<div class="form-check form-check-inline small mb-0"><input class="form-check-input" type="checkbox" id="napToggleLbl"' + (state.napShowLabels ? ' checked' : '') + ' /><label class="form-check-label fw-semibold" for="napToggleLbl">Etiquetas</label></div>' +
                  '<div class="form-check form-check-inline small mb-0"><input class="form-check-input" type="checkbox" id="napToggleRad"' + (state.napShowRadius ? ' checked' : '') + ' /><label class="form-check-label" for="napToggleRad">Radios</label></div>' +
                  '<div class="form-check form-check-inline small mb-0"><input class="form-check-input" type="checkbox" id="napToggleDem"' + (state.napShowDemand ? ' checked' : '') + ' /><label class="form-check-label" for="napToggleDem">Demanda</label></div>' +
                  '<div class="btn-group btn-group-sm">' +
                    '<button type="button" class="btn ' + (state.napBasemap === 'streets' ? 'btn-dark' : 'btn-outline-secondary') + '" id="napMapStreets">Calles</button>' +
                    '<button type="button" class="btn ' + (state.napBasemap === 'satellite' ? 'btn-dark' : 'btn-outline-secondary') + '" id="napMapSat">Satélite</button>' +
                  '</div>'
                : '') +
              '<button type="button" id="napBtnToggleMap" class="btn btn-outline-secondary btn-sm text-nowrap">' +
                '<i class="bi ' + (state.showNapMap ? 'bi-eye-slash' : 'bi-eye') + ' me-1"></i>' + (state.showNapMap ? 'Ocultar mapa' : 'Mostrar mapa') +
              '</button>' +
            '</div>' +
          '</div>' +
          (state.showNapMap ? '<div id="ispNapMap" style="height:400px;width:100%;border-radius:12px;background:#e2e8f0;z-index:1;"></div>' : '') +
        '</div>';

      // Barra de gestión de Base NAP + Formulario colapsable (renderizado condicional)
      const formBody = isFormOpen
        ? '<div class="row g-2 small mt-2 pt-2 border-top">' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Código NAP *</label><input id="napCod" class="form-control form-control-sm font-monospace" value="' + esc(ed.codigo_nap) + '" placeholder="NAP-04" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Sector / Barrio</label><input id="napSec" class="form-control form-control-sm" value="' + esc(ed.sector) + '" placeholder="Centro / Av. Amazonas" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">OLT / Troncal</label><input id="napTronc" class="form-control form-control-sm" value="' + esc(ed.troncal) + '" placeholder="OLT-01 / PON-1" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Latitud *</label><input id="napLat" class="form-control form-control-sm font-monospace" value="' + esc(ed.latitud != null ? ed.latitud : '') + '" placeholder="-4.065900" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Longitud *</label><input id="napLng" class="form-control form-control-sm font-monospace" value="' + esc(ed.longitud != null ? ed.longitud : '') + '" placeholder="-78.956200" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Puertos Totales</label><input id="napTot" type="number" min="1" max="64" class="form-control form-control-sm" value="' + esc(ed.puertos_totales) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Puertos Ocupados</label><input id="napOcu" type="number" min="0" max="64" class="form-control form-control-sm" value="' + esc(ed.puertos_ocupados) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Radio (metros)</label><input id="napRad" type="number" min="50" max="1000" step="10" class="form-control form-control-sm" value="' + esc(ed.radio_cobertura_m) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Estado</label><select id="napEst" class="form-select form-select-sm">' +
              ['Activa', 'Saturada', 'Mantenimiento', 'Proyectada'].map(function (s) {
                return '<option value="' + s + '"' + (ed.estado === s ? ' selected' : '') + '>' + s + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="col-md-4"><label class="form-label fw-semibold mb-1">Notas</label><input id="napNotas" class="form-control form-control-sm" value="' + esc(ed.notas) + '" placeholder="Poste #12, splitter 1:16..." /></div>' +
          '</div>' +
          '<div class="mt-2 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="napBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="napBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' + (ed.row_index ? 'Guardar Cambios' : '+ Guardar Caja NAP') + '</button>' +
          '</div>'
        : '';

      const formCard =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
            '<div class="fw-bold small">' + (ed.row_index ? '<i class="bi bi-pencil-square text-primary me-1"></i>Editar Caja ' + esc(ed.codigo_nap) : '<i class="bi bi-database-gear text-success me-1"></i>Gestión de Base Geográfica NAP') + '</div>' +
            '<div class="d-flex flex-wrap gap-1">' +
              (!ed.row_index
                ? '<button type="button" id="napBtnToggleForm" class="btn ' + (isFormOpen ? 'btn-secondary' : 'btn-outline-success') + ' btn-sm fw-semibold">' +
                    '<i class="bi ' + (isFormOpen ? 'bi-chevron-up' : 'bi-plus-lg') + ' me-1"></i>' + (isFormOpen ? 'Ocultar formulario' : 'Nueva Caja NAP') +
                  '</button>'
                : '') +
              (naps.length === 0 ? '<button type="button" id="napBtnSeedDemo" class="btn btn-outline-success btn-sm fw-semibold"><i class="bi bi-magic me-1"></i>Cargar NAPs Demo</button>' : '') +
              '<button type="button" id="napBtnImport" class="btn btn-outline-primary btn-sm fw-semibold"><i class="bi bi-geo-alt me-1"></i>Importar CSV / KML / GeoJSON</button>' +
              (naps.length > 0 ? '<button type="button" id="napBtnRecalc" class="btn btn-outline-dark btn-sm" title="Actualiza la ocupación cruzando la base de abonados activos"><i class="bi bi-arrow-repeat me-1"></i>Recalcular Uso</button>' : '') +
              (naps.length > 0 ? '<button type="button" id="napBtnExpGeo" class="btn btn-outline-secondary btn-sm" title="Descargar GeoJSON para QGIS"><i class="bi bi-download me-1"></i>GeoJSON</button>' : '') +
              (naps.length > 0 ? '<button type="button" id="napBtnClearAll" class="btn btn-outline-danger btn-sm fw-semibold" title="Vaciar base NAP completa o eliminar un sector"><i class="bi bi-trash3 me-1"></i>Vaciar NAPs</button>' : '') +
            '</div>' +
          '</div>' +
          formBody +
        '</div>';

      // Tabla de Cajas NAP con renderizado condicional + paginación (25/50/100 por página)
      const q = state.napSearch.trim().toLowerCase();
      const filteredNaps = naps.filter(function (n) {
        if (state.napSectorFilter !== 'TODOS' && String(n.sector || '').trim() !== state.napSectorFilter) return false;
        if (state.napFilter !== 'TODOS' && n.semaforo !== state.napFilter) return false;
        if (q) {
          const hay = (n.codigo_nap + ' ' + n.sector + ' ' + n.troncal + ' ' + n.estado + ' ' + n.notas).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const napTotalPages = Math.max(1, Math.ceil(filteredNaps.length / state.napPageSize));
      if (state.napPage > napTotalPages) state.napPage = napTotalPages;
      if (state.napPage < 1) state.napPage = 1;

      let napTableBodyHtml = '';
      if (!isTableOpen) {
        napTableBodyHtml =
          '<div class="py-3 px-2 rounded-3 bg-light border d-flex flex-wrap justify-content-between align-items-center gap-2 small">' +
            '<div class="text-secondary"><i class="bi bi-lightning-charge-fill text-success me-1"></i>Listado de <strong>' + filteredNaps.length.toLocaleString() + ' cajas NAP</strong> oculto para mantener la pantalla rápida y acceder directo al Radar de Demanda.</div>' +
            '<button type="button" id="napBtnExpandTableInline" class="btn btn-outline-dark btn-sm fw-semibold"><i class="bi bi-table me-1"></i>Mostrar tabla paginada (' + filteredNaps.length.toLocaleString() + ')</button>' +
          '</div>';
      } else if (!filteredNaps.length) {
        napTableBodyHtml = '<div class="py-4 text-center text-secondary small">Aún no hay cajas NAP que coincidan con este filtro. Pulsa <strong>Importar CSV / KML / GeoJSON</strong> o <strong>Cargar NAPs Demo</strong>.</div>';
      } else {
        const startI = (state.napPage - 1) * state.napPageSize;
        const pageSlice = filteredNaps.slice(startI, startI + state.napPageSize);
        const napRows = pageSlice.map(function (n) {
          const barColor = napColorFor(n.semaforo);
          return '<tr>' +
            '<td class="small text-nowrap"><div class="fw-bold font-monospace text-dark">' + esc(n.codigo_nap) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(n.troncal || '-') + '</div></td>' +
            '<td class="small"><div class="fw-semibold">' + esc(n.sector) + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + (n.latitud != null ? (n.latitud + ', ' + n.longitud) : '-') + ' · r=' + n.radio_cobertura_m + 'm</div></td>' +
            '<td class="small" style="min-width:155px;">' +
              '<div class="d-flex justify-content-between mb-1"><span><strong>' + n.puertos_ocupados + '/' + n.puertos_totales + '</strong></span><span class="text-success fw-semibold">' + n.puertos_libres + ' libres</span></div>' +
              '<div class="progress" style="height:6px;"><div class="progress-bar" style="width:' + n.porcentaje_uso + '%;background:' + barColor + ';"></div></div>' +
            '</td>' +
            '<td class="small text-nowrap">' + napBadge(n) + '</td>' +
            '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
              '<button type="button" data-nap-fly="' + esc(n.codigo_nap) + '" class="btn btn-outline-success btn-sm py-0 px-2" title="Ubicar en mapa"><i class="bi bi-crosshair"></i></button>' +
              '<button type="button" data-nap-edit="' + n.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
              '<button type="button" data-nap-del="' + n.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
            '</div></td>' +
          '</tr>';
        }).join('');

        napTableBodyHtml =
          '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead class="small text-secondary"><tr><th>NAP / Troncal</th><th>Sector / GPS</th><th>Ocupación de Puertos</th><th>Semáforo</th><th class="text-end">Acciones</th></tr></thead>' +
            '<tbody>' + napRows + '</tbody></table></div>' +
          buildPagerHtml('nap', filteredNaps.length, state.napPage, state.napPageSize);
      }

      const napsTableCard =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">' +
            '<input id="ispNapSearch" type="text" class="form-control form-control-sm" value="' + esc(state.napSearch) + '" placeholder="Buscar código NAP, sector o troncal..." style="flex:1;min-width:200px;" />' +
            '<select id="ispNapFilter" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.napFilter === 'TODOS' ? ' selected' : '') + '>Todas las NAPs (' + naps.length + ')</option>' +
              '<option value="verde"' + (state.napFilter === 'verde' ? ' selected' : '') + '>🟢 Baja ocupación (&lt;70% — Vender)</option>' +
              '<option value="amarillo"' + (state.napFilter === 'amarillo' ? ' selected' : '') + '>🟡 Alerta (70%–99%)</option>' +
              '<option value="rojo"' + (state.napFilter === 'rojo' ? ' selected' : '') + '>🔴 Saturadas (100%)</option>' +
              '<option value="gris"' + (state.napFilter === 'gris' ? ' selected' : '') + '>⚪ Mantenimiento / Proyectada</option>' +
            '</select>' +
            '<button id="napBtnToggleTable" type="button" class="btn ' + (isTableOpen ? 'btn-outline-secondary' : 'btn-dark') + ' btn-sm fw-semibold text-nowrap">' +
              '<i class="bi ' + (isTableOpen ? 'bi-eye-slash' : 'bi-eye') + ' me-1"></i>' + (isTableOpen ? 'Ocultar listado' : 'Ver listado (' + filteredNaps.length + ')') +
            '</button>' +
            '<button id="napBtnExpCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>' +
          napTableBodyHtml +
        '</div>';

      // Tabla Radar de Demanda y Proyectos (Demanda_NAP)
      const demRows = demanda.map(function (dm) {
        const gmaps = (dm.latitud !== null && dm.longitud !== null) ? ('https://www.google.com/maps?q=' + dm.latitud + ',' + dm.longitud) : '';
        return '<tr>' +
          '<td class="small text-nowrap"><div class="fw-bold font-monospace">' + esc(dm.demanda_id) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(dm.fecha) + '</div></td>' +
          '<td class="small"><div class="fw-semibold">' + esc(dm.nombre) + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(dm.whatsapp || '-') + '</div></td>' +
          '<td class="small"><div>' + esc(dm.direccion || 'Pin GPS sin texto') + '</div>' + (gmaps ? '<a href="' + gmaps + '" target="_blank" style="font-size:11px;">Abrir en Google Maps</a>' : '') + '</td>' +
          '<td class="small">' + demandClassBadge(dm.clasificacion) + '<div class="text-secondary mt-1" style="font-size:11px;">' + (dm.nap_cercana ? (esc(dm.nap_cercana) + ' · ' + dm.distancia_m + ' m') : 'Sin NAP cercana') + '</div></td>' +
          '<td class="small"><span class="badge text-bg-light border">' + esc(dm.estado) + '</span>' + (dm.nota ? '<div class="text-secondary mt-1" style="font-size:11px;">' + esc(dm.nota) + '</div>' : '') + '</td>' +
          '<td class="text-end text-nowrap"><button type="button" data-dem-edit="' + dm.row_index + '" class="btn btn-dark btn-sm py-0 px-2 fw-semibold">Gestionar / Avisar</button></td>' +
        '</tr>';
      }).join('');

      const demCard =
        '<div class="bn-card p-3">' +
          '<div class="d-flex justify-content-between align-items-center mb-2">' +
            '<div><div class="fw-bold small"><i class="bi bi-radar me-1" style="color:#6d28d9;"></i>Radar de Demanda, Saturación y Proyectos de Ampliación (' + demanda.length + ')</div><div class="small text-secondary">Interesados que consultaron cobertura por WhatsApp (<strong>/cobertura</strong>) donde la caja está saturada o fuera del radio inmediato.</div></div>' +
            (demanda.length ? '<button id="demBtnExpCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' : '') +
          '</div>' +
          (!demanda.length
            ? '<div class="py-3 text-center text-secondary small">Aún no hay solicitudes de ampliación o sin cobertura. Cuando alguien comparta su ubicación con <strong>/cobertura</strong>, aparecerá aquí y en el mapa en color morado.</div>'
            : '<div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>ID / Fecha</th><th>Interesado</th><th>Ubicación</th><th>Diagnóstico / NAP</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + demRows + '</tbody></table></div>') +
        '</div>';

      return summaryStrip + mapCard + formCard + napsTableCard + demCard;
    }

    function initNapLeafletMap() {
      const mapEl = $el.querySelector('#ispNapMap');
      if (!mapEl || !window.L) return;
      ensureNapLabelCss();

      if (state.napMapInstance) {
        try { state.napMapInstance.remove(); } catch (e) {}
        state.napMapInstance = null;
      }

      const d = state.data || {};
      const allNaps = d.naps || [];
      const naps = allNaps.filter(function (n) {
        if (state.napSectorFilter !== 'TODOS' && String(n.sector || '').trim() !== state.napSectorFilter) return false;
        if (state.napFilter !== 'TODOS' && n.semaforo !== state.napFilter) return false;
        return n.latitud !== null && n.longitud !== null;
      });
      const demanda = d.demanda || [];

      const map = window.L.map(mapEl, { preferCanvas: true }).setView([-4.0669, -78.9549], 14);
      state.napMapInstance = map;

      const tileUrl = state.napBasemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      window.L.tileLayer(tileUrl, { maxZoom: 19, attribution: state.napBasemap === 'satellite' ? '&copy; Esri' : '&copy; OSM' }).addTo(map);

      const bounds = [];
      const markerByNap = {};
      const labelLayer = window.L.layerGroup().addTo(map);

      naps.forEach(function (n) {
        const col = napColorFor(n.semaforo);
        const latlng = [n.latitud, n.longitud];
        bounds.push(latlng);

        if (state.napShowRadius && n.estado !== 'Mantenimiento') {
          window.L.circle(latlng, {
            radius: Number(n.radio_cobertura_m || 250),
            color: col,
            weight: 1.3,
            opacity: 0.6,
            fillColor: col,
            fillOpacity: n.semaforo === 'verde' ? 0.11 : 0.08
          }).addTo(map);
        }

        const popup =
          '<div style="min-width:210px;font-size:12px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
              '<strong style="font-family:monospace;font-size:13px;">' + esc(n.codigo_nap) + '</strong>' +
              '<span style="background:' + col + ';color:#fff;padding:1px 7px;border-radius:999px;font-weight:700;font-size:11px;">' + n.porcentaje_uso + '%</span>' +
            '</div>' +
            '<div style="margin-bottom:2px;"><strong>Sector:</strong> ' + esc(n.sector) + '</div>' +
            (n.troncal ? '<div style="color:#475569;margin-bottom:2px;"><strong>Troncal:</strong> ' + esc(n.troncal) + '</div>' : '') +
            '<div style="margin-bottom:4px;"><strong>Puertos:</strong> ' + n.puertos_ocupados + '/' + n.puertos_totales + ' (<strong style="color:#059669;">' + n.puertos_libres + ' libres</strong>) · Radio ' + n.radio_cobertura_m + 'm</div>' +
            (n.notas ? '<div style="color:#64748b;font-size:11px;margin-bottom:6px;">' + esc(n.notas) + '</div>' : '') +
            '<a href="https://www.google.com/maps?q=' + n.latitud + ',' + n.longitud + '" target="_blank" style="display:block;text-align:center;background:#0f172a;color:#fff;padding:4px 8px;border-radius:6px;text-decoration:none;font-weight:600;">Abrir en Google Maps</a>' +
          '</div>';

        const mk = window.L.circleMarker(latlng, {
          radius: 8,
          fillColor: col,
          color: '#ffffff',
          weight: 2,
          fillOpacity: 0.95
        })
          .bindTooltip(esc(n.codigo_nap) + ' · ' + n.porcentaje_uso + '%', { direction: 'top', offset: [0, -8] })
          .bindPopup(popup)
          .addTo(map);
        markerByNap[n.codigo_nap] = mk;
      });

      if (state.napShowDemand) {
        demanda.forEach(function (dm) {
          if (dm.latitud === null || dm.longitud === null) return;
          const latlng = [dm.latitud, dm.longitud];
          bounds.push(latlng);
          const popup =
            '<div style="min-width:200px;font-size:12px;">' +
              '<div style="font-weight:700;color:#6d28d9;margin-bottom:2px;">◆ ' + esc(dm.demanda_id) + ' · ' + esc(dm.clasificacion) + '</div>' +
              '<div><strong>' + esc(dm.nombre) + '</strong></div>' +
              '<div style="color:#475569;">' + esc(dm.direccion || 'Sin referencia escrita') + '</div>' +
              '<div style="color:#64748b;font-size:11px;margin:4px 0;">NAP cercana: ' + esc(dm.nap_cercana || '-') + (dm.distancia_m ? (' (' + dm.distancia_m + ' m)') : '') + '</div>' +
              '<a href="https://www.google.com/maps?q=' + dm.latitud + ',' + dm.longitud + '" target="_blank" style="display:block;text-align:center;background:#6d28d9;color:#fff;padding:4px 8px;border-radius:6px;text-decoration:none;font-weight:600;">Ver en Google Maps</a>' +
            '</div>';
          window.L.circleMarker(latlng, {
            radius: 8,
            fillColor: '#7c3aed',
            color: '#ffffff',
            weight: 2.5,
            fillOpacity: 0.92
          })
            .bindTooltip('◆ ' + esc(dm.demanda_id) + ' · ' + esc(dm.nombre), { direction: 'top', offset: [0, -8] })
            .bindPopup(popup)
            .addTo(map);
        });
      }

      if (bounds.length) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
      }

      // Render dinámico de etiquetas (solo las visibles en pantalla al hacer zoom >= 16 o <= 60 cajas visibles)
      function syncVisibleLabels() {
        labelLayer.clearLayers();
        const hintEl = $el.querySelector('#napLabelHint');
        if (!state.napShowLabels) {
          if (hintEl) hintEl.classList.add('d-none');
          return;
        }
        const z = map.getZoom();
        const viewBounds = map.getBounds();
        const inView = naps.filter(function (n) {
          return viewBounds.contains([n.latitud, n.longitud]);
        });

        const shouldDraw = z >= 16 || inView.length <= 50;
        if (!shouldDraw) {
          if (hintEl) {
            hintEl.textContent = 'Acerca el mapa (zoom 16+) para mostrar ' + inView.length + ' etiquetas';
            hintEl.classList.remove('d-none');
          }
          return;
        }

        if (hintEl) {
          hintEl.textContent = 'Mostrando ' + Math.min(inView.length, 140) + ' etiqueta(s)';
          hintEl.classList.remove('d-none');
        }

        inView.slice(0, 140).forEach(function (n) {
          const shortCode = String(n.codigo_nap || '').trim();
          const icon = window.L.divIcon({
            className: 'bn-nap-lbl-wrap',
            html: '<div class="bn-nap-lbl" style="transform:translate(-50%,-24px);">' + esc(shortCode) + '</div>',
            iconSize: [0, 0],
            iconAnchor: [0, 0]
          });
          window.L.marker([n.latitud, n.longitud], { icon: icon, interactive: false }).addTo(labelLayer);
        });
      }

      map.on('zoomend moveend', syncVisibleLabels);
      setTimeout(syncVisibleLabels, 120);

      // Permitir centrar en una NAP desde la tabla
      $el.querySelectorAll('[data-nap-fly]').forEach(function (btn) {
        btn.onclick = function () {
          const code = btn.getAttribute('data-nap-fly');
          const mk = markerByNap[code];
          if (!mk) return;
          map.flyTo(mk.getLatLng(), 17, { duration: 0.5 });
          setTimeout(function () { mk.openPopup(); }, 350);
          mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
      });
    }

    function renderOnts(onts, tecnicos, clientes) {
      const ed = state.editingOnt || {
        row_index: 0, serie: '', modelo: '', marca: 'Huawei', mac: '',
        estado: 'En Bodega', tecnico_asignado: '', contrato_cliente: '', nombre_cliente: '', notas: ''
      };

      const techOpts = '<option value="">— Ninguno (Bodega) —</option>' +
        tecnicos.filter(function (t) { return t.activo; }).map(function (t) {
          return '<option value="' + esc(t.nombre) + '"' + (ed.tecnico_asignado === t.nombre ? ' selected' : '') + '>' + esc(t.nombre) + '</option>';
        }).join('');

      const cliOpts = '<option value="">— Sin cliente —</option>' +
        clientes.map(function (c) {
          return '<option value="' + esc(c.contrato) + '" data-cnom="' + esc(c.nombre) + '"' + (ed.contrato_cliente === c.contrato ? ' selected' : '') + '>' + esc(c.contrato + ' — ' + c.nombre) + '</option>';
        }).join('');

      const formHtml =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small">' + (ed.row_index ? '<i class="bi bi-pencil-square me-1 text-primary"></i>Editar ONT (' + esc(ed.serie) + ')' : '<i class="bi bi-upc-scan me-1 text-success"></i>Registrar / Escanear Equipo ONT en Inventario') + '</div>' +
            '<span class="badge text-bg-light border small">Compatible con cámara móvil y lector láser USB</span>' +
          '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-4">' +
              '<label class="form-label fw-semibold mb-1">Número de Serie (SN / GPON) *</label>' +
              '<div class="input-group input-group-sm">' +
                '<input id="ontSerie" class="form-control font-monospace" value="' + esc(ed.serie) + '" placeholder="Escanea o escribe serie..." />' +
                '<button type="button" id="ontBtnScan" class="btn btn-success fw-semibold"><i class="bi bi-upc-scan me-1"></i>Escanear</button>' +
              '</div>' +
            '</div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Marca</label><input id="ontMarca" class="form-control form-control-sm" value="' + esc(ed.marca) + '" placeholder="Huawei / ZTE" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Modelo</label><input id="ontModelo" class="form-control form-control-sm" value="' + esc(ed.modelo) + '" placeholder="EG8145X6 WiFi 6" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">MAC (opcional)</label><input id="ontMac" class="form-control form-control-sm font-monospace" value="' + esc(ed.mac) + '" placeholder="AA:BB:CC:11:22:33" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Estado</label><select id="ontEst" class="form-select form-select-sm">' +
              ['En Bodega', 'Asignada a Técnico', 'Instalada', 'Retirada', 'Dañada'].map(function (s) {
                return '<option value="' + s + '"' + (ed.estado === s ? ' selected' : '') + '>' + s + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Técnico asignado</label><select id="ontTec" class="form-select form-select-sm">' + techOpts + '</select></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Cliente (si está Instalada)</label><select id="ontCli" class="form-select form-select-sm">' + cliOpts + '</select></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Notas</label><input id="ontNotas" class="form-control form-control-sm" value="' + esc(ed.notas) + '" placeholder="Lote, garantía, etc." /></div>' +
          '</div>' +
          '<div class="mt-3 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="ontBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="ontBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' + (ed.row_index ? 'Guardar Cambios' : '+ Registrar ONT') + '</button>' +
          '</div>' +
        '</div>';

      const q = state.ontSearch.trim().toLowerCase();
      const filtered = onts.filter(function (o) {
        if (state.ontStatus !== 'TODOS' && o.estado !== state.ontStatus) return false;
        if (q) {
          const hay = (o.serie + ' ' + o.modelo + ' ' + o.marca + ' ' + o.mac + ' ' + o.tecnico_asignado + ' ' + o.contrato_cliente + ' ' + o.nombre_cliente).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      const ontTotalPages = Math.max(1, Math.ceil(filtered.length / state.ontPageSize));
      if (state.ontPage > ontTotalPages) state.ontPage = ontTotalPages;
      if (state.ontPage < 1) state.ontPage = 1;

      let ontBodyHtml = '';
      if (!state.showOntTable) {
        ontBodyHtml = '<div class="py-3 text-center text-secondary small">Listado de ONTs oculto (' + filtered.length + ' equipos). Pulsa <strong>Ver listado</strong> para desplegarlo.</div>';
      } else if (!filtered.length) {
        ontBodyHtml = '<div class="py-4 text-center text-secondary small">No hay ONTs con este filtro. Escanea el primer equipo arriba o carga los datos demo.</div>';
      } else {
        const ontStart = (state.ontPage - 1) * state.ontPageSize;
        const rows = filtered.slice(ontStart, ontStart + state.ontPageSize).map(function (o) {
          return '<tr>' +
            '<td class="small text-nowrap"><div class="fw-bold font-monospace text-dark">' + esc(o.serie) + '</div>' + (o.mac ? '<div class="text-secondary font-monospace" style="font-size:11px;">' + esc(o.mac) + '</div>' : '') + '</td>' +
            '<td class="small"><div class="fw-semibold">' + esc(o.marca || '-') + '</div><div class="text-secondary" style="font-size:12px;">' + esc(o.modelo || '-') + '</div></td>' +
            '<td class="small">' + ontBadge(o.estado) + '<div class="text-secondary mt-1" style="font-size:11px;">' + esc(o.fecha_actualizacion || o.fecha_ingreso) + '</div></td>' +
            '<td class="small">' + (o.nombre_cliente || o.contrato_cliente ? '<div class="fw-semibold">' + esc(o.nombre_cliente || '-') + '</div><div class="text-secondary font-monospace" style="font-size:11px;">' + esc(o.contrato_cliente || '') + (o.ticket_id ? ' · ' + esc(o.ticket_id) : '') + '</div>' : '<span class="text-secondary">—</span>') + '</td>' +
            '<td class="small">' + esc(o.tecnico_asignado || 'Bodega') + '</td>' +
            '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
              '<button type="button" data-ont-edit="' + o.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
              '<button type="button" data-ont-del="' + o.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
            '</div></td>' +
          '</tr>';
        }).join('');
        ontBodyHtml =
          '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead class="small text-secondary"><tr><th>Serie / MAC</th><th>Marca / Modelo</th><th>Estado</th><th>Cliente / Contrato</th><th>Ubicación / Técnico</th><th class="text-end">Acciones</th></tr></thead>' +
            '<tbody>' + rows + '</tbody></table></div>' +
          buildPagerHtml('ont', filtered.length, state.ontPage, state.ontPageSize);
      }

      const tableHtml =
        '<div class="bn-card p-3">' +
          '<div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">' +
            '<div class="input-group input-group-sm" style="flex:1;min-width:220px;">' +
              '<input id="ispOntSearch" type="text" class="form-control" value="' + esc(state.ontSearch) + '" placeholder="Buscar serie, MAC, modelo, técnico o cliente..." />' +
              '<button id="ispOntSearchScan" type="button" class="btn btn-outline-secondary" title="Buscar escaneando código"><i class="bi bi-upc-scan"></i></button>' +
            '</div>' +
            '<select id="ispOntStatus" class="form-select form-select-sm w-auto">' +
              '<option value="TODOS"' + (state.ontStatus === 'TODOS' ? ' selected' : '') + '>Todos los estados</option>' +
              ['En Bodega', 'Asignada a Técnico', 'Instalada', 'Retirada', 'Dañada'].map(function (s) {
                return '<option value="' + s + '"' + (state.ontStatus === s ? ' selected' : '') + '>' + s + '</option>';
              }).join('') +
            '</select>' +
            '<button id="ispOntToggleTable" type="button" class="btn btn-outline-secondary btn-sm text-nowrap"><i class="bi ' + (state.showOntTable ? 'bi-eye-slash' : 'bi-eye') + ' me-1"></i>' + (state.showOntTable ? 'Ocultar' : 'Ver listado (' + filtered.length + ')') + '</button>' +
            '<button id="ispOntCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>' +
          ontBodyHtml +
        '</div>';

      return formHtml + tableHtml;
    }

    function renderMateriales(d) {
      const mats = d.materiales || [];
      const techs = (d.tecnicos || []).filter(function (t) { return t.activo; });
      const kardex = d.kardex_tecnicos || [];
      const movs = d.movimientos || [];
      const ed = state.editingMat || {
        row_index: 0, codigo: '', nombre: '', categoria: 'Fibra Óptica',
        unidad: 'm', stock_bodega: 0, stock_minimo: 10, costo_unitario: 0, activo: true, notas: ''
      };

      // Panel 1: Catálogo configurable de materiales
      const catForm =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div class="fw-bold small">' + (ed.row_index ? '<i class="bi bi-pencil-square me-1 text-primary"></i>Editar Material (' + esc(ed.codigo) + ')' : '<i class="bi bi-plus-circle-fill me-1 text-success"></i>Catálogo de Materiales FTTH (configurable por el ISP)') + '</div>' +
            (mats.length === 0 ? '<button type="button" id="matBtnSeedCat" class="btn btn-outline-success btn-sm fw-semibold"><i class="bi bi-magic me-1"></i>Cargar Catálogo FTTH Base</button>' : '<span class="badge text-bg-light border small">' + mats.length + ' ítems configurados</span>') +
          '</div>' +
          '<div class="row g-2 small">' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Código</label><input id="matCod" class="form-control form-control-sm font-monospace" value="' + esc(ed.codigo) + '" placeholder="MAT-DROP" /></div>' +
            '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Nombre del material *</label><input id="matNom" class="form-control form-control-sm" value="' + esc(ed.nombre) + '" placeholder="Cable Drop 1 Hilo" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Categoría</label><input id="matCat" class="form-control form-control-sm" value="' + esc(ed.categoria) + '" placeholder="Fibra Óptica" /></div>' +
            '<div class="col-md-1"><label class="form-label fw-semibold mb-1">Unidad</label><select id="matUni" class="form-select form-select-sm">' +
              ['m', 'u', 'rollo', 'caja', 'kit'].map(function (u) {
                return '<option value="' + u + '"' + (ed.unidad === u ? ' selected' : '') + '>' + u + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Stock Bodega</label><input id="matStock" type="number" step="0.5" class="form-control form-control-sm" value="' + esc(ed.stock_bodega) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Stock Mínimo</label><input id="matMin" type="number" step="0.5" class="form-control form-control-sm" value="' + esc(ed.stock_minimo) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Costo Unit.</label><input id="matCosto" type="number" step="0.01" class="form-control form-control-sm" value="' + esc(ed.costo_unitario) + '" /></div>' +
            '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Estado</label><select id="matAct" class="form-select form-select-sm"><option value="SI"' + (ed.activo ? ' selected' : '') + '>Activo</option><option value="NO"' + (!ed.activo ? ' selected' : '') + '>Inactivo</option></select></div>' +
            '<div class="col-md-8"><label class="form-label fw-semibold mb-1">Notas</label><input id="matNotas" class="form-control form-control-sm" value="' + esc(ed.notas) + '" placeholder="Detalle o especificación técnica" /></div>' +
          '</div>' +
          '<div class="mt-2 d-flex gap-2 justify-content-end">' +
            (ed.row_index ? '<button id="matBtnCancel" type="button" class="btn btn-outline-secondary btn-sm">Cancelar</button>' : '') +
            '<button id="matBtnSave" type="button" class="btn bn-btn-primary btn-sm fw-semibold">' + (ed.row_index ? 'Guardar Cambios' : '+ Guardar Material') + '</button>' +
          '</div>' +
        '</div>';

      const catRows = mats.map(function (m) {
        const isLow = m.stock_minimo > 0 && m.stock_bodega <= m.stock_minimo;
        return '<tr>' +
          '<td class="small font-monospace fw-bold">' + esc(m.codigo) + '</td>' +
          '<td class="small"><div class="fw-semibold text-dark">' + esc(m.nombre) + '</div><div class="text-secondary" style="font-size:11px;">' + esc(m.categoria) + '</div></td>' +
          '<td class="small fw-bold ' + (isLow ? 'text-danger' : 'text-success') + '">' + m.stock_bodega + ' ' + esc(m.unidad) + (isLow ? ' <span class="badge text-bg-danger ms-1">Bajo</span>' : '') + '</td>' +
          '<td class="small text-secondary">' + m.stock_minimo + ' ' + esc(m.unidad) + '</td>' +
          '<td class="small">' + esc(fmtMoney(m.costo_unitario, d.moneda)) + '</td>' +
          '<td class="text-end text-nowrap"><div class="d-inline-flex gap-1">' +
            '<button type="button" data-mat-edit="' + m.row_index + '" class="btn btn-outline-secondary btn-sm py-0 px-2">Editar</button>' +
            '<button type="button" data-mat-del="' + m.row_index + '" class="btn btn-outline-danger btn-sm py-0 px-2">Eliminar</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');

      const catTable =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="fw-bold small mb-2"><i class="bi bi-boxes text-primary me-1"></i>Stock en Bodega Central</div>' +
          (!mats.length
            ? '<div class="py-3 text-center text-secondary small">Aún no hay materiales configurados. Pulsa "Cargar Catálogo FTTH Base" o crea tu primer material arriba.</div>'
            : '<div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>Código</th><th>Material</th><th>Stock Bodega</th><th>Mínimo</th><th>Costo Unit.</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + catRows + '</tbody></table></div>') +
        '</div>';

      // Panel 2: Movimiento rápido (Ingreso a Bodega / Despacho a Técnico / Devolución)
      const moveBox = mats.length
        ? '<div class="bn-card p-3 mb-3 border-primary">' +
            '<div class="fw-bold small mb-2"><i class="bi bi-arrow-left-right text-primary me-1"></i>Registrar Movimiento (Ingreso a Bodega / Despacho a Cuadrilla / Devolución)</div>' +
            '<div class="row g-2 small">' +
              '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Tipo de movimiento</label><select id="movTipo" class="form-select form-select-sm">' +
                '<option value="DESPACHO_TECNICO">→ Despachar a Técnico (Cuadrilla)</option>' +
                '<option value="INGRESO_BODEGA">+ Ingreso / Compra a Bodega</option>' +
                '<option value="DEVOLUCION_BODEGA">↩ Devolución de Técnico a Bodega</option>' +
              '</select></div>' +
              '<div class="col-md-3"><label class="form-label fw-semibold mb-1">Material</label><select id="movMat" class="form-select form-select-sm">' +
                mats.filter(function (m) { return m.activo; }).map(function (m) {
                  return '<option value="' + esc(m.codigo) + '">' + esc(m.nombre) + ' (' + m.stock_bodega + ' ' + esc(m.unidad) + ')</option>';
                }).join('') +
              '</select></div>' +
              '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Cantidad</label><input id="movQty" type="number" step="0.5" min="0.1" class="form-control form-control-sm" value="10" /></div>' +
              '<div class="col-md-2"><label class="form-label fw-semibold mb-1">Técnico / Cuadrilla</label><select id="movTec" class="form-select form-select-sm">' +
                '<option value="">— Seleccionar —</option>' +
                techs.map(function (t) { return '<option value="' + esc(t.nombre) + '">' + esc(t.nombre) + '</option>'; }).join('') +
              '</select></div>' +
              '<div class="col-md-2 d-flex align-items-end"><button id="movBtnSave" type="button" class="btn btn-primary btn-sm w-100 fw-semibold">Aplicar</button></div>' +
              '<div class="col-12"><input id="movNota" class="form-control form-control-sm" placeholder="Nota o guía de despacho (opcional)" /></div>' +
            '</div>' +
          '</div>'
        : '';

      // Panel 3: Kardex / Devengo por Técnico (Entregado vs Devengado vs Saldo en Vehículo)
      const kdRows = kardex.map(function (k) {
        const saldoCls = k.saldo_vehiculo < 0 ? 'text-danger fw-bold' : (k.saldo_vehiculo > 0 ? 'text-primary fw-bold' : 'text-secondary');
        return '<tr>' +
          '<td class="small fw-semibold text-dark">' + esc(k.tecnico) + '</td>' +
          '<td class="small"><span class="font-monospace text-secondary">' + esc(k.codigo) + '</span> · ' + esc(k.nombre) + '</td>' +
          '<td class="small">' + k.entregado + ' ' + esc(k.unidad) + '</td>' +
          '<td class="small">' + k.devuelto + ' ' + esc(k.unidad) + '</td>' +
          '<td class="small fw-semibold text-success">' + k.devengado_cuadrilla + ' ' + esc(k.unidad) + '</td>' +
          '<td class="small text-secondary">' + k.devengado_bodega + ' ' + esc(k.unidad) + '</td>' +
          '<td class="small ' + saldoCls + '">' + k.saldo_vehiculo + ' ' + esc(k.unidad) + '</td>' +
        '</tr>';
      }).join('');

      const kardexCard =
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex justify-content-between align-items-center mb-2">' +
            '<div><div class="fw-bold small"><i class="bi bi-clipboard2-data text-success me-1"></i>Devengo y Balance de Materiales por Técnico</div><div class="small text-secondary">Compara lo entregado a cada cuadrilla contra lo devengado en tickets (soporta tanto despacho por cuadrilla como consumo directo de bodega).</div></div>' +
            '<button id="ispKdCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>' +
          (!kardex.length
            ? '<div class="py-3 text-center text-secondary small">Aún no hay despachos ni devengos registrados desde el catálogo.</div>'
            : '<div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>Técnico</th><th>Material</th><th>Entregado</th><th>Devuelto</th><th>Deveng. Cuadrilla</th><th>Deveng. Bodega</th><th>Saldo en Vehículo</th></tr></thead>' +
                '<tbody>' + kdRows + '</tbody></table></div>') +
        '</div>';

      // Panel 4: Historial reciente de movimientos
      const movRows = movs.slice(0, 25).map(function (mv) {
        return '<tr>' +
          '<td class="small text-secondary text-nowrap" style="font-size:11px;">' + esc(mv.fecha) + '</td>' +
          '<td class="small text-nowrap">' + moveTypeBadge(mv.tipo) + '</td>' +
          '<td class="small"><strong>' + mv.cantidad + ' ' + esc(mv.unidad) + '</strong> · ' + esc(mv.nombre_material) + '</td>' +
          '<td class="small">' + esc(mv.tecnico || '-') + (mv.ticket_id ? ' <span class="badge text-bg-light border font-monospace">' + esc(mv.ticket_id) + '</span>' : '') + '</td>' +
          '<td class="small text-secondary" style="font-size:11px;">' + esc(mv.nota || '-') + '</td>' +
        '</tr>';
      }).join('');

      const movCard =
        '<div class="bn-card p-3">' +
          '<div class="fw-bold small mb-2"><i class="bi bi-clock-history text-secondary me-1"></i>Últimos Movimientos de Bodega y Devengos</div>' +
          (!movs.length
            ? '<div class="py-3 text-center text-secondary small">Sin movimientos registrados todavía.</div>'
            : '<div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead class="small text-secondary"><tr><th>Fecha</th><th>Movimiento</th><th>Material</th><th>Técnico / Ticket</th><th>Nota</th></tr></thead><tbody>' + movRows + '</tbody></table></div>') +
        '</div>';

      return catForm + catTable + moveBox + kardexCard + movCard;
    }

    function renderTecnicos(list, onts) {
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
        const assignedOnts = (onts || []).filter(function (o) { return o.estado === 'Asignada a Técnico' && o.tecnico_asignado === t.nombre; }).length;
        return '<tr>' +
          '<td class="small fw-semibold">' + esc(t.nombre) + '</td>' +
          '<td class="small font-monospace">' + esc(t.telefono) + '</td>' +
          '<td class="small">' + esc(t.zona || '-') + '</td>' +
          '<td class="small">' + (assignedOnts > 0 ? '<span class="badge text-bg-primary">' + assignedOnts + ' ONT(s)</span>' : '<span class="text-secondary">0</span>') + '</td>' +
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
                '<thead class="small text-secondary"><tr><th>Técnico</th><th>WhatsApp</th><th>Zona</th><th>ONTs en Custodia</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + rows + '</tbody></table></div>') +
        '</div>';
    }


    async function loadDeptsConfig(force) {
      if (state.deptsLoading) return;
      if (state.deptsLoaded && !force) return;
      state.deptsLoading = true;
      try {
        const res = await window.BotApi.post(
          'org_isp_depts_get',
          { org_id: orgId },
          { useTenantShard: true, bypassCache: true }
        );
        state.deptsConfig = (res && res.config) || {
          activo: false,
          comandos_habilitados: true,
          ventas: { activo: true, destinos: [] },
          tecnico: { activo: true, destinos: [] },
          financiero: { activo: true, destinos: [] },
          asesor: { activo: false, destinos: [] }
        };
        state.deptsLoaded = true;
      } catch (e) {
        state.deptsConfig = state.deptsConfig || {
          activo: false,
          comandos_habilitados: true,
          ventas: { activo: true, destinos: [] },
          tecnico: { activo: true, destinos: [] },
          financiero: { activo: true, destinos: [] },
          asesor: { activo: false, destinos: [] }
        };
        window.BotApp.toast('No se pudo cargar Departamentos WA: ' + e.message);
      } finally {
        state.deptsLoading = false;
        if (state.subtab === 'deptos') draw();
      }
    }

    function readDeptsFromForm() {
      const parseArea = function (pfx) {
        const chk = $el.querySelector('#dep_' + pfx + '_act');
        const ta = $el.querySelector('#dep_' + pfx + '_dest');
        const list = String(ta ? ta.value : '')
          .split(/[\n,;]+/)
          .map(function (x) { return x.trim(); })
          .filter(Boolean);
        return {
          activo: chk ? chk.checked : false,
          destinos: list
        };
      };
      const chkAll = $el.querySelector('#depMasterAct');
      const chkCmd = $el.querySelector('#depCmdsAct');
      return {
        activo: chkAll ? chkAll.checked : false,
        comandos_habilitados: chkCmd ? chkCmd.checked : true,
        ventas: parseArea('ventas'),
        tecnico: parseArea('tecnico'),
        financiero: parseArea('financiero'),
        asesor: parseArea('asesor')
      };
    }

    function renderDeptos() {
      if (!state.deptsLoaded && !state.deptsConfig) {
        return '<div class="bn-card p-4 text-center text-secondary small"><div class="spinner-border spinner-border-sm text-success me-2"></div>Cargando configuración de Departamentos WhatsApp...</div>';
      }
      const cfg = state.deptsConfig || {
        activo: false,
        comandos_habilitados: true,
        ventas: { activo: true, destinos: [] },
        tecnico: { activo: true, destinos: [] },
        financiero: { activo: true, destinos: [] },
        asesor: { activo: false, destinos: [] }
      };

      const cardsMeta = [
        {
          key: 'ventas',
          title: 'Comercial / Ventas',
          icon: 'bi-rocket-takeoff-fill text-success',
          desc: 'Recibe nuevas solicitudes de instalación (/contratar) con cálculo automático de caja NAP más cercana, distancia y puertos libres, más alertas del Radar de Demanda (/cobertura).',
          cmds: 'VENTAS · TOMAR V-XX · CERRAR V-XX nota'
        },
        {
          key: 'tecnico',
          title: 'Técnico / Soporte',
          icon: 'bi-wrench-adjustable-circle-fill text-danger',
          desc: 'Recibe tickets técnicos (/soporte) con pin GPS y cruce automático del abonado (plan, sector y serie ONT). Permite asignar y reenviar la orden al técnico por WhatsApp.',
          cmds: 'TICKETS · ASIGNAR TK-XXXX Luis · ATENDIDO TK-XXXX nota'
        },
        {
          key: 'financiero',
          title: 'Financiero / Cobranza',
          icon: 'bi-receipt-cutoff text-primary',
          desc: 'Recibe al instante la foto del comprobante (/pagar), saldo actual, alerta de referencia duplicada y permite aprobar o rechazar con envío automático de recibo al cliente.',
          cmds: 'PAGOS · APROBAR PAG-XXXX · RECHAZAR PAG-XXXX motivo'
        },
        {
          key: 'asesor',
          title: 'Atención / Recepción',
          icon: 'bi-headset text-warning',
          desc: 'Recibe derivaciones cuando un cliente solicita hablar con un asesor humano (/agente) con sus datos y motivo resumido.',
          cmds: 'AGENTES · CERRAR A-XX nota'
        }
      ];

      const areaCardsHtml = cardsMeta.map(function (m) {
        const a = cfg[m.key] || { activo: false, destinos: [] };
        const destStr = Array.isArray(a.destinos) ? a.destinos.join(', ') : '';
        return '<div class="col-lg-6">' +
          '<div class="bn-card p-3 h-100">' +
            '<div class="d-flex justify-content-between align-items-center gap-2 mb-2">' +
              '<div class="fw-bold small"><i class="bi ' + m.icon + ' me-1"></i>' + esc(m.title) + '</div>' +
              '<div class="form-check form-switch mb-0">' +
                '<input class="form-check-input" type="checkbox" id="dep_' + m.key + '_act"' + (a.activo ? ' checked' : '') + ' />' +
                '<label class="form-check-label small fw-semibold" for="dep_' + m.key + '_act">' + (a.activo ? 'Activo' : 'Inactivo') + '</label>' +
              '</div>' +
            '</div>' +
            '<p class="small text-secondary mb-2" style="font-size:12px;">' + esc(m.desc) + '</p>' +
            '<label class="form-label small fw-semibold mb-1">WhatsApp(s) autorizados o ID de Grupo (separados por coma)</label>' +
            '<textarea id="dep_' + m.key + '_dest" rows="2" class="form-control form-control-sm font-monospace" placeholder="Ej: 593984885933, 593991234567 o 120363...@g.us">' + esc(destStr) + '</textarea>' +
            '<div class="mt-2 small text-secondary" style="font-size:11px;"><strong>Comandos WA:</strong> <code>' + esc(m.cmds) + '</code></div>' +
          '</div>' +
        '</div>';
      }).join('');

      return (
        '<div class="bn-card p-3 mb-3 border-success">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
            '<div>' +
              '<div class="fw-bold small"><i class="bi bi-diagram-2-fill text-success me-1"></i>Despacho y Gestión por Departamentos WhatsApp (0 tokens IA)</div>' +
              '<div class="small text-secondary">Configura opcionalmente qué áreas internas reciben alertas automáticas en WhatsApp y pueden gestionar pedidos, tickets o comprobantes desde su celular.</div>' +
            '</div>' +
            '<span class="badge ' + (cfg.activo ? 'text-bg-success' : 'text-bg-secondary') + '">' + (cfg.activo ? 'Canal Interno ACTIVO' : 'Desactivado') + '</span>' +
          '</div>' +
          '<div class="row g-2 small mt-1 pt-2 border-top">' +
            '<div class="col-md-6">' +
              '<div class="form-check form-switch">' +
                '<input class="form-check-input" type="checkbox" id="depMasterAct"' + (cfg.activo ? ' checked' : '') + ' />' +
                '<label class="form-check-label fw-bold" for="depMasterAct">Activar alertas automáticas a Departamentos WhatsApp</label>' +
              '</div>' +
            '</div>' +
            '<div class="col-md-6">' +
              '<div class="form-check form-switch">' +
                '<input class="form-check-input" type="checkbox" id="depCmdsAct"' + (cfg.comandos_habilitados ? ' checked' : '') + ' />' +
                '<label class="form-check-label fw-semibold text-primary" for="depCmdsAct">Permitir comandos bidireccionales desde WhatsApp (APROBAR, ASIGNAR, TOMAR...)</label>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="row g-3 mb-3">' + areaCardsHtml + '</div>' +
        '<div class="bn-card p-3 mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
            '<div class="d-flex flex-wrap align-items-center gap-2 small">' +
              '<label class="fw-semibold mb-0">Probar envío a:</label>' +
              '<select id="depTestScope" class="form-select form-select-sm w-auto">' +
                '<option value="todos"' + (state.deptsTestScope === 'todos' ? ' selected' : '') + '>Todos los activos</option>' +
                '<option value="ventas"' + (state.deptsTestScope === 'ventas' ? ' selected' : '') + '>Comercial / Ventas</option>' +
                '<option value="tecnico"' + (state.deptsTestScope === 'tecnico' ? ' selected' : '') + '>Técnico / Soporte</option>' +
                '<option value="financiero"' + (state.deptsTestScope === 'financiero' ? ' selected' : '') + '>Financiero / Cobranza</option>' +
                '<option value="asesor"' + (state.deptsTestScope === 'asesor' ? ' selected' : '') + '>Atención / Recepción</option>' +
              '</select>' +
              '<button type="button" id="depBtnTest" class="btn btn-outline-primary btn-sm fw-semibold"><i class="bi bi-send me-1"></i>Enviar Alerta de Prueba</button>' +
            '</div>' +
            '<button type="button" id="depBtnSave" class="btn bn-btn-primary btn-sm fw-semibold"><i class="bi bi-save me-1"></i>Guardar y Sincronizar con el Bot</button>' +
          '</div>' +
        '</div>' +
        '<div class="bn-card p-3 bg-light">' +
          '<div class="fw-bold small mb-1"><i class="bi bi-info-circle text-primary me-1"></i>Tips de operación interna</div>' +
          '<ul class="small text-secondary mb-0 ps-3">' +
            '<li>Un mismo número (por ejemplo, el dueño del ISP) puede estar en varios departamentos a la vez.</li>' +
            '<li>Cada número solo puede ejecutar comandos de los departamentos donde esté autorizado (un técnico no puede aprobar pagos).</li>' +
            '<li>Si prefieres recibir alertas en un <strong>grupo interno de WhatsApp</strong> (ej. "Cuadrillas Fibra"), agrega el bot al grupo, escribe <code>/idgrupo</code> y pega el código <code>120363...@g.us</code> arriba.</li>' +
            '<li>Cualquier encargado autorizado puede escribir <code>PENDIENTES</code> o <code>/deptos</code> al bot para ver su resumen y guía rápida.</li>' +
          '</ul>' +
        '</div>'
      );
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
          state.editingMat = null;
          state.editingOnt = null;
          state.editingNap = null;
          draw();
          if (state.subtab === 'deptos') loadDeptsConfig(false);
        };
      });

      // --- Tickets ---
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

      // --- Clientes ---
      const cliScanBtn = $el.querySelector('#cliBtnScanOnt');
      if (cliScanBtn) {
        cliScanBtn.onclick = function () {
          openBarcodeScanner({
            title: 'Escanear ONT Instalada en Cliente',
            onDetected: function (code) {
              const inp = $el.querySelector('#cliOntSerie');
              if (inp) inp.value = code;
              const foundOnt = ((state.data && state.data.onts) || []).find(function (o) { return o.serie === code; });
              if (foundOnt && foundOnt.modelo) {
                const mInp = $el.querySelector('#cliOntMod');
                if (mInp) mInp.value = foundOnt.modelo;
              }
            }
          });
        };
      }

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
            ont_serie: ($el.querySelector('#cliOntSerie').value || '').trim(),
            ont_modelo: ($el.querySelector('#cliOntMod').value || '').trim(),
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
            await window.BotApi.post('org_isp_client_save', Object.assign({}, found, {
              org_id: orgId, saldo_pendiente: 0, estado_servicio: 'Activo', ultimo_pago: dStr
            }), { useTenantShard: true });
            window.BotApp.toast('Pago aplicado: ' + found.nombre + ' al día ($0).');
            await loadData({ expectSync: true, syncLabel: 'Actualizando saldo en el bot...' });
          } catch (e) { b.disabled = false; window.BotApp.toast('Error: ' + e.message); }
        };
      });
      $el.querySelectorAll('[data-cli-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-cli-del'));
          const found = ((state.data && state.data.clientes) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar abonado',
            '<p class="small mb-0">¿Eliminar a <strong>' + esc(found.nombre) + '</strong> (' + esc(found.contrato) + ') de la base de abonados?</p>',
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


      // --- Importar / Exportar CSV de Abonados ---
      const btnCliImp = $el.querySelector('#ispCliBtnImport');
      if (btnCliImp) btnCliImp.onclick = openImportCsvModal;
      const btnCliExp = $el.querySelector('#ispCliBtnExport');
      if (btnCliExp) btnCliExp.onclick = function () { exportCsv(orgSlug + '_clientes_isp.csv', (state.data && state.data.clientes) || []); };

      // --- Cobranza y Comprobantes ---
      const payCliSel = $el.querySelector('#payCliSel');
      if (payCliSel) {
        payCliSel.onchange = function () {
          const opt = payCliSel.options[payCliSel.selectedIndex];
          const s = opt ? opt.getAttribute('data-saldo') : '';
          const mInp = $el.querySelector('#payMonto');
          if (mInp && s && Number(s) > 0) mInp.value = Number(s).toFixed(2);
        };
      }
      const btnPayCreate = $el.querySelector('#payBtnCreate');
      if (btnPayCreate) {
        btnPayCreate.onclick = async function () {
          const contrato = ($el.querySelector('#payCliSel').value || '').trim();
          const monto = Number($el.querySelector('#payMonto').value || 0);
          const ref = ($el.querySelector('#payRef').value || '').trim();
          if (!contrato) { window.BotApp.toast('Selecciona un abonado.'); return; }
          if (monto <= 0) { window.BotApp.toast('Ingresa un monto mayor a 0.'); return; }
          btnPayCreate.disabled = true;
          btnPayCreate.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            let compMime = '', compB64 = '';
            const fInp = $el.querySelector('#payFile');
            if (fInp && fInp.files && fInp.files[0]) {
              const comp = await compressReceiptImageToBase64(fInp.files[0]);
              compMime = comp.mime;
              compB64 = comp.base64;
            }
            const r = await window.BotApi.post('org_isp_payment_create', {
              org_id: orgId,
              contrato: contrato,
              monto: monto,
              referencia: ref,
              comprobante_mime: compMime,
              comprobante_b64: compB64,
              aprobar_ahora: $el.querySelector('#payApproveNow').checked,
              notificar_whatsapp: $el.querySelector('#paySendWa').checked
            }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            await loadData({
              expectSync: Boolean(r.auto_notified || r.client_updated),
              syncLabel: 'Actualizando saldo y enviando recibo por WhatsApp...'
            });
          } catch (e) {
            btnPayCreate.disabled = false;
            btnPayCreate.textContent = '+ Registrar Pago';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      const paySearch = $el.querySelector('#ispPaySearch');
      if (paySearch) {
        paySearch.oninput = function () {
          state.paySearch = paySearch.value;
          draw();
          const f = $el.querySelector('#ispPaySearch');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }
      const paySt = $el.querySelector('#ispPayStatus');
      if (paySt) paySt.onchange = function () { state.payStatus = paySt.value; draw(); };
      const payCsv = $el.querySelector('#ispPayCsv');
      if (payCsv) payCsv.onclick = function () { exportCsv(orgSlug + '_pagos_isp.csv', (state.data && state.data.pagos) || []); };

      $el.querySelectorAll('[data-pay-proof]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-pay-proof'));
          const pg = ((state.data && state.data.pagos) || []).find(function (x) { return x.row_index === idx; });
          if (pg) openPaymentProofModal(pg);
        };
      });
      $el.querySelectorAll('[data-pay-act]').forEach(function (b) {
        b.onclick = function () {
          const dec = b.getAttribute('data-pay-act');
          const idx = Number(b.getAttribute('data-pay-row'));
          const pg = ((state.data && state.data.pagos) || []).find(function (x) { return x.row_index === idx; });
          if (pg) openReviewPaymentModal(pg, dec);
        };
      });

      // --- Avisos Masivos NAP y Corte ---
      const avSec = $el.querySelector('#avSector');
      if (avSec) avSec.onchange = function () { state.noticeSector = avSec.value; draw(); };
      const avEst = $el.querySelector('#avEstado');
      if (avEst) avEst.onchange = function () { state.noticeEstado = avEst.value; draw(); };
      const avSearch = $el.querySelector('#avSearch');
      if (avSearch) {
        avSearch.oninput = function () {
          state.noticeSearch = avSearch.value;
          draw();
          const f = $el.querySelector('#avSearch');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }
      const avRef = $el.querySelector('#avRef');
      if (avRef) avRef.oninput = function () { state.noticeRef = avRef.value; };
      const avText = $el.querySelector('#avText');
      if (avText) {
        avText.oninput = function () {
          state.noticeText = avText.value;
          const prevEl = $el.querySelector('#avPreview');
          if (prevEl) {
            const clients = (state.data && state.data.clientes) || [];
            const filtered = getFilteredNoticeRecipients(clients);
            const sample = filtered[0] || { nombre: 'Juan Pérez', contrato: 'GN-1001', saldo_pendiente: 23.90, plan: 'Plan Fibra Plus 500 Mbps', sector_nodo: 'Barrio Norte / NAP-04', dia_corte: 'Día 05' };
            const mon = (state.data && state.data.moneda) || 'USD';
            const orgName = (orgData && orgData.organization && orgData.organization.nombre) || 'Tu Proveedor ISP';
            prevEl.textContent = String(state.noticeText || '')
              .replace(/\{nombre\}/gi, sample.nombre || 'Cliente')
              .replace(/\{contrato\}/gi, sample.contrato || '')
              .replace(/\{saldo\}/gi, fmtMoney(sample.saldo_pendiente || 0, mon))
              .replace(/\{plan\}/gi, sample.plan || '')
              .replace(/\{sector\}/gi, sample.sector_nodo || '')
              .replace(/\{dia_corte\}/gi, sample.dia_corte || '')
              .replace(/\{empresa\}/gi, orgName);
          }
        };
      }

      $el.querySelectorAll('[data-av-tpl]').forEach(function (b) {
        b.onclick = function () {
          const k = b.getAttribute('data-av-tpl');
          if (k === 'nap') {
            state.noticeTipo = 'ISP_AVISO_NAP';
            state.noticeRef = 'Mantenimiento ' + (state.noticeSector !== 'TODOS' ? state.noticeSector : 'Nodo NAP');
            state.noticeText = '🔧 *Aviso Técnico — {empresa}*\n\nHola {nombre}, nuestro equipo técnico está realizando mantenimiento en el sector *{sector}*.\nEl servicio podría presentar una breve intermitencia y se restablecerá automáticamente.\n\nAgradecemos tu comprensión.';
          } else if (k === 'corte') {
            state.noticeTipo = 'ISP_RECORDATORIO_CORTE';
            state.noticeRef = 'Recordatorio de Corte';
            state.noticeEstado = 'SALDO';
            state.noticeText = '💳 *Recordatorio de Pago — {empresa}*\n\nHola {nombre}, te recordamos que tu contrato *{contrato}* ({plan}) presenta un saldo pendiente de *{saldo}* (fecha de corte: {dia_corte}).\n\nSi ya realizaste tu transferencia, envía tu comprobante escribiendo */pagar* para evitar suspensión del servicio.';
          } else if (k === 'ok') {
            state.noticeTipo = 'ISP_SERVICIO_RESTABLECIDO';
            state.noticeRef = 'Servicio Restablecido';
            state.noticeText = '✅ *Servicio Restablecido — {empresa}*\n\nHola {nombre}, te informamos que el servicio de fibra óptica en el sector *{sector}* ya fue restablecido con normalidad.\n\nSi tu router sigue sin señal, reinícialo por 30 segundos o escribe */soporte*.';
          } else {
            state.noticeTipo = 'ISP_COMUNICADO';
            state.noticeRef = 'Comunicado General';
            state.noticeText = '📢 *Comunicado — {empresa}*\n\nHola {nombre}, te saludamos de {empresa}. ';
          }
          draw();
        };
      });

      $el.querySelectorAll('[data-av-var]').forEach(function (b) {
        b.onclick = function () {
          const v = b.getAttribute('data-av-var');
          const ta = $el.querySelector('#avText');
          if (!ta) return;
          const s = ta.selectionStart || ta.value.length;
          const e = ta.selectionEnd || ta.value.length;
          ta.value = ta.value.slice(0, s) + v + ta.value.slice(e);
          state.noticeText = ta.value;
          ta.focus();
          ta.dispatchEvent(new Event('input'));
        };
      });

      $el.querySelectorAll('.av-chk').forEach(function (chk) {
        chk.onchange = function () {
          const key = chk.getAttribute('data-av-key');
          if (chk.checked) delete state.noticeExcluded[key];
          else state.noticeExcluded[key] = true;
          draw();
        };
      });
      const avAll = $el.querySelector('#avBtnAll');
      if (avAll) {
        avAll.onclick = function () {
          getFilteredNoticeRecipients((state.data && state.data.clientes) || []).forEach(function (c) {
            delete state.noticeExcluded[c.contrato || String(c.row_index)];
          });
          draw();
        };
      }
      const avNone = $el.querySelector('#avBtnNone');
      if (avNone) {
        avNone.onclick = function () {
          getFilteredNoticeRecipients((state.data && state.data.clientes) || []).forEach(function (c) {
            state.noticeExcluded[c.contrato || String(c.row_index)] = true;
          });
          draw();
        };
      }
      const avSend = $el.querySelector('#avBtnSend');
      if (avSend) {
        avSend.onclick = function () {
          const selected = getFilteredNoticeRecipients((state.data && state.data.clientes) || []).filter(function (c) {
            return cleanDigits(c.whatsapp).length >= 9 && !state.noticeExcluded[c.contrato || String(c.row_index)];
          });
          if (!selected.length) return;
          const estSec = Math.max(5, selected.length * 2);
          window.BotApp.openModal(
            'Confirmar Envío Masivo por WhatsApp',
            '<div class="small">' +
              '<p class="mb-2">Se encolarán <strong>' + selected.length + ' mensajes personalizados</strong> en la cola Outbox de WhatsApp.</p>' +
              '<div class="bn-stat-box mb-2">' +
                '<div><strong>Referencia:</strong> ' + esc(state.noticeRef || 'Aviso ISP') + '</div>' +
                '<div><strong>Tiempo estimado de despacho dosificado:</strong> ~' + estSec + ' segundos</div>' +
              '</div>' +
              '<div class="text-secondary">El servidor del bot enviará cada mensaje con pausa anti-bloqueo (~2 seg) y actualizará el estado en el monitor.</div>' +
            '</div>',
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>' +
            '<button type="button" class="btn btn-warning btn-sm fw-semibold" id="avConfirmSendBtn"><i class="bi bi-send-fill me-1"></i>Confirmar y Enviar (' + selected.length + ')</button>'
          );
          const cb = document.getElementById('avConfirmSendBtn');
          cb.onclick = async function () {
            cb.disabled = true;
            cb.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Encolando...';
            try {
              const r = await window.BotApi.post('org_isp_mass_notice', {
                org_id: orgId,
                tipo: state.noticeTipo,
                referencia: state.noticeRef,
                mensaje_plantilla: state.noticeText,
                recipients: selected
              }, { useTenantShard: true });
              window.BotApp.closeModal();
              window.BotApp.toast(r.message);
              await loadData({
                expectSync: true,
                syncLabel: 'Despachando ' + r.queued + ' avisos masivos por WhatsApp...'
              });
            } catch (e) {
              cb.disabled = false;
              cb.textContent = 'Confirmar y Enviar';
              window.BotApp.toast('Error: ' + e.message);
            }
          };
        };
      }


      // --- Paginación universal y toggles de tablas grandes ---
      $el.querySelectorAll('[data-pg-nav]').forEach(function (b) {
        b.onclick = function () {
          const pfx = b.getAttribute('data-pg-nav');
          const to = Math.max(1, Number(b.getAttribute('data-pg-to') || 1));
          if (pfx === 'nap') state.napPage = to;
          else if (pfx === 'cli') state.cliPage = to;
          else if (pfx === 'ont') state.ontPage = to;
          else if (pfx === 'pay') state.payPage = to;
          draw();
        };
      });
      $el.querySelectorAll('[data-pg-size]').forEach(function (sel) {
        sel.onchange = function () {
          const pfx = sel.getAttribute('data-pg-size');
          const sz = Math.max(10, Number(sel.value || 25));
          if (pfx === 'nap') { state.napPageSize = sz; state.napPage = 1; }
          else if (pfx === 'cli') { state.cliPageSize = sz; state.cliPage = 1; }
          else if (pfx === 'ont') { state.ontPageSize = sz; state.ontPage = 1; }
          else if (pfx === 'pay') { state.payPageSize = sz; state.payPage = 1; }
          draw();
        };
      });

      const cliTgl = $el.querySelector('#ispCliToggleTable');
      if (cliTgl) cliTgl.onclick = function () { state.showCliTable = !state.showCliTable; draw(); };
      const ontTgl = $el.querySelector('#ispOntToggleTable');
      if (ontTgl) ontTgl.onclick = function () { state.showOntTable = !state.showOntTable; draw(); };
      const payTgl = $el.querySelector('#ispPayToggleTable');
      if (payTgl) payTgl.onclick = function () { state.showPayTable = !state.showPayTable; draw(); };

      // --- Cajas NAP y Radar de Demanda ---
      if (state.subtab === 'naps' && state.showNapMap) {
        setTimeout(initNapLeafletMap, 60);
      } else if (state.napMapInstance) {
        try { state.napMapInstance.remove(); } catch (e) {}
        state.napMapInstance = null;
      }

      const napBtnTglMap = $el.querySelector('#napBtnToggleMap');
      if (napBtnTglMap) napBtnTglMap.onclick = function () { state.showNapMap = !state.showNapMap; draw(); };

      const napBtnTglForm = $el.querySelector('#napBtnToggleForm');
      if (napBtnTglForm) napBtnTglForm.onclick = function () { state.showNapForm = !state.showNapForm; draw(); };

      const toggleNapTableFn = function () {
        const curOpen = state.showNapTable !== null
          ? state.showNapTable
          : ((((state.data && state.data.naps) || []).length <= 30) || state.napSearch.trim().length > 0);
        state.showNapTable = !curOpen;
        draw();
      };
      const napBtnTglTable = $el.querySelector('#napBtnToggleTable');
      if (napBtnTglTable) napBtnTglTable.onclick = toggleNapTableFn;
      const napBtnExpandInline = $el.querySelector('#napBtnExpandTableInline');
      if (napBtnExpandInline) napBtnExpandInline.onclick = function () { state.showNapTable = true; draw(); };

      const napBtnClearAll = $el.querySelector('#napBtnClearAll');
      if (napBtnClearAll) napBtnClearAll.onclick = openClearNapsModal;

      const napMapSecSel = $el.querySelector('#napMapSectorSel');
      if (napMapSecSel) napMapSecSel.onchange = function () { state.napSectorFilter = napMapSecSel.value; state.napPage = 1; draw(); };
      const napToggleLbl = $el.querySelector('#napToggleLbl');
      if (napToggleLbl) napToggleLbl.onchange = function () { state.napShowLabels = napToggleLbl.checked; initNapLeafletMap(); };
      const napToggleRad = $el.querySelector('#napToggleRad');
      if (napToggleRad) napToggleRad.onchange = function () { state.napShowRadius = napToggleRad.checked; initNapLeafletMap(); };
      const napToggleDem = $el.querySelector('#napToggleDem');
      if (napToggleDem) napToggleDem.onchange = function () { state.napShowDemand = napToggleDem.checked; initNapLeafletMap(); };
      const napMapStreets = $el.querySelector('#napMapStreets');
      if (napMapStreets) napMapStreets.onclick = function () { state.napBasemap = 'streets'; draw(); };
      const napMapSat = $el.querySelector('#napMapSat');
      if (napMapSat) napMapSat.onclick = function () { state.napBasemap = 'satellite'; draw(); };

      const napBtnSeed = $el.querySelector('#napBtnSeedDemo');
      if (napBtnSeed) {
        napBtnSeed.onclick = async function () {
          napBtnSeed.disabled = true;
          napBtnSeed.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Cargando...';
          try {
            const r = await window.BotApi.post('org_isp_naps_seed_demo', { org_id: orgId }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            await loadData({ expectSync: true, syncLabel: 'Sincronizando NAPs demo con el bot...' });
          } catch (e) { napBtnSeed.disabled = false; napBtnSeed.textContent = 'Cargar NAPs Demo'; window.BotApp.toast('Error: ' + e.message); }
        };
      }
      const napBtnImp = $el.querySelector('#napBtnImport');
      if (napBtnImp) napBtnImp.onclick = openImportNapsModal;
      const napBtnRecalc = $el.querySelector('#napBtnRecalc');
      if (napBtnRecalc) {
        napBtnRecalc.onclick = async function () {
          napBtnRecalc.disabled = true;
          try {
            const r = await window.BotApi.post('org_isp_naps_recalc', { org_id: orgId }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            await loadData({ expectSync: r.updated > 0, syncLabel: 'Sincronizando ocupación NAP...' });
          } catch (e) { napBtnRecalc.disabled = false; window.BotApp.toast('Error: ' + e.message); }
        };
      }
      const napBtnExpGeo = $el.querySelector('#napBtnExpGeo');
      if (napBtnExpGeo) napBtnExpGeo.onclick = function () { exportNapsGeoJson(orgSlug, (state.data && state.data.naps) || []); };
      const napBtnExpCsv = $el.querySelector('#napBtnExpCsv');
      if (napBtnExpCsv) napBtnExpCsv.onclick = function () { exportCsv(orgSlug + '_naps_isp.csv', (state.data && state.data.naps) || []); };
      const demBtnExpCsv = $el.querySelector('#demBtnExpCsv');
      if (demBtnExpCsv) demBtnExpCsv.onclick = function () { exportCsv(orgSlug + '_demanda_proyectos.csv', (state.data && state.data.demanda) || []); };

      const napSearch = $el.querySelector('#ispNapSearch');
      if (napSearch) {
        napSearch.oninput = function () {
          state.napSearch = napSearch.value;
          state.napPage = 1;
          if (state.napSearch.trim().length > 0) state.showNapTable = true;
          draw();
          const f = $el.querySelector('#ispNapSearch');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }
      const napFlt = $el.querySelector('#ispNapFilter');
      if (napFlt) napFlt.onchange = function () { state.napFilter = napFlt.value; state.napPage = 1; draw(); };

      const btnNapSave = $el.querySelector('#napBtnSave');
      if (btnNapSave) {
        btnNapSave.onclick = async function () {
          btnNapSave.disabled = true;
          btnNapSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            const r = await window.BotApi.post('org_isp_nap_save', {
              org_id: orgId,
              row_index: state.editingNap ? state.editingNap.row_index : 0,
              codigo_nap: ($el.querySelector('#napCod').value || '').trim(),
              sector: ($el.querySelector('#napSec').value || '').trim(),
              troncal: ($el.querySelector('#napTronc').value || '').trim(),
              latitud: ($el.querySelector('#napLat').value || '').trim(),
              longitud: ($el.querySelector('#napLng').value || '').trim(),
              puertos_totales: Number($el.querySelector('#napTot').value || 8),
              puertos_ocupados: Number($el.querySelector('#napOcu').value || 0),
              radio_cobertura_m: Number($el.querySelector('#napRad').value || 250),
              estado: $el.querySelector('#napEst').value,
              notas: ($el.querySelector('#napNotas').value || '').trim(),
            }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingNap = null;
            await loadData({ expectSync: true, syncLabel: 'Sincronizando caja NAP con el bot...' });
          } catch (e) {
            btnNapSave.disabled = false;
            btnNapSave.textContent = state.editingNap ? 'Guardar Cambios' : '+ Guardar Caja NAP';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }
      const btnNapCancel = $el.querySelector('#napBtnCancel');
      if (btnNapCancel) btnNapCancel.onclick = function () { state.editingNap = null; draw(); };

      $el.querySelectorAll('[data-nap-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-nap-edit'));
          const found = ((state.data && state.data.naps) || []).find(function (x) { return x.row_index === idx; });
          if (found) { state.editingNap = Object.assign({}, found); state.showNapForm = true; draw(); }
        };
      });
      $el.querySelectorAll('[data-nap-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-nap-del'));
          const found = ((state.data && state.data.naps) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar Caja NAP',
            '<p class="small mb-0">¿Eliminar la caja <strong class="font-monospace">' + esc(found.codigo_nap) + '</strong> (' + esc(found.sector) + ')?</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-danger btn-sm fw-semibold" id="btnDelNapOk">Eliminar</button>'
          );
          document.getElementById('btnDelNapOk').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_isp_nap_delete', { org_id: orgId, row_index: idx }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await loadData({ expectSync: true });
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      });
      $el.querySelectorAll('[data-dem-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-dem-edit'));
          const found = ((state.data && state.data.demanda) || []).find(function (x) { return x.row_index === idx; });
          if (found) openManageDemandModal(found);
        };
      });

      // --- Inventario ONTs ---
      const ontScan = $el.querySelector('#ontBtnScan');
      if (ontScan) {
        ontScan.onclick = function () {
          openBarcodeScanner({
            title: 'Escanear Serie ONT para Inventario',
            onDetected: function (code) {
              const inp = $el.querySelector('#ontSerie');
              if (inp) { inp.value = code; inp.focus(); }
            }
          });
        };
      }
      const ontSearchScan = $el.querySelector('#ispOntSearchScan');
      if (ontSearchScan) {
        ontSearchScan.onclick = function () {
          openBarcodeScanner({
            title: 'Buscar ONT Escaneando Código',
            onDetected: function (code) {
              state.ontSearch = code;
              draw();
            }
          });
        };
      }
      const ontSearch = $el.querySelector('#ispOntSearch');
      if (ontSearch) {
        ontSearch.oninput = function () {
          state.ontSearch = ontSearch.value;
          draw();
          const f = $el.querySelector('#ispOntSearch');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
      }
      const ontSt = $el.querySelector('#ispOntStatus');
      if (ontSt) ontSt.onchange = function () { state.ontStatus = ontSt.value; draw(); };
      const ontCsv = $el.querySelector('#ispOntCsv');
      if (ontCsv) ontCsv.onclick = function () { exportCsv(orgSlug + '_inventario_onts.csv', (state.data && state.data.onts) || []); };

      const btnOntSave = $el.querySelector('#ontBtnSave');
      if (btnOntSave) {
        btnOntSave.onclick = async function () {
          const cliSel = $el.querySelector('#ontCli');
          const cliOpt = cliSel && cliSel.selectedIndex >= 0 ? cliSel.options[cliSel.selectedIndex] : null;
          btnOntSave.disabled = true;
          btnOntSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            const r = await window.BotApi.post('org_isp_ont_save', {
              org_id: orgId,
              row_index: state.editingOnt ? state.editingOnt.row_index : 0,
              serie: ($el.querySelector('#ontSerie').value || '').trim(),
              marca: ($el.querySelector('#ontMarca').value || '').trim(),
              modelo: ($el.querySelector('#ontModelo').value || '').trim(),
              mac: ($el.querySelector('#ontMac').value || '').trim(),
              estado: $el.querySelector('#ontEst').value,
              tecnico_asignado: $el.querySelector('#ontTec').value,
              contrato_cliente: cliSel ? cliSel.value : '',
              nombre_cliente: cliOpt ? (cliOpt.getAttribute('data-cnom') || '') : '',
              notas: ($el.querySelector('#ontNotas').value || '').trim(),
            }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingOnt = null;
            await loadData();
          } catch (e) {
            btnOntSave.disabled = false;
            btnOntSave.textContent = state.editingOnt ? 'Guardar Cambios' : '+ Registrar ONT';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }
      const btnOntCancel = $el.querySelector('#ontBtnCancel');
      if (btnOntCancel) btnOntCancel.onclick = function () { state.editingOnt = null; draw(); };

      $el.querySelectorAll('[data-ont-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-ont-edit'));
          const found = ((state.data && state.data.onts) || []).find(function (x) { return x.row_index === idx; });
          if (found) { state.editingOnt = Object.assign({}, found); draw(); }
        };
      });
      $el.querySelectorAll('[data-ont-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-ont-del'));
          const found = ((state.data && state.data.onts) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar ONT del inventario',
            '<p class="small mb-0">¿Eliminar el equipo <strong class="font-monospace">' + esc(found.serie) + '</strong>?</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-danger btn-sm fw-semibold" id="btnDelOntOk">Eliminar</button>'
          );
          document.getElementById('btnDelOntOk').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_isp_ont_delete', { org_id: orgId, row_index: idx }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await loadData();
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      });

      // --- Catálogo Materiales y Movimientos ---
      const btnSeedCat = $el.querySelector('#matBtnSeedCat');
      if (btnSeedCat) {
        btnSeedCat.onclick = async function () {
          btnSeedCat.disabled = true;
          try {
            const r = await window.BotApi.post('org_isp_seed_catalog', { org_id: orgId }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            await loadData();
          } catch (e) { btnSeedCat.disabled = false; window.BotApp.toast('Error: ' + e.message); }
        };
      }

      const btnMatSave = $el.querySelector('#matBtnSave');
      if (btnMatSave) {
        btnMatSave.onclick = async function () {
          btnMatSave.disabled = true;
          try {
            const r = await window.BotApi.post('org_isp_material_save', {
              org_id: orgId,
              row_index: state.editingMat ? state.editingMat.row_index : 0,
              codigo: ($el.querySelector('#matCod').value || '').trim(),
              nombre: ($el.querySelector('#matNom').value || '').trim(),
              categoria: ($el.querySelector('#matCat').value || '').trim(),
              unidad: $el.querySelector('#matUni').value,
              stock_bodega: Number($el.querySelector('#matStock').value || 0),
              stock_minimo: Number($el.querySelector('#matMin').value || 0),
              costo_unitario: Number($el.querySelector('#matCosto').value || 0),
              activo: $el.querySelector('#matAct').value === 'SI',
              notas: ($el.querySelector('#matNotas').value || '').trim(),
            }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            state.editingMat = null;
            await loadData();
          } catch (e) { btnMatSave.disabled = false; window.BotApp.toast('Error: ' + e.message); }
        };
      }
      const btnMatCancel = $el.querySelector('#matBtnCancel');
      if (btnMatCancel) btnMatCancel.onclick = function () { state.editingMat = null; draw(); };

      $el.querySelectorAll('[data-mat-edit]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-mat-edit'));
          const found = ((state.data && state.data.materiales) || []).find(function (x) { return x.row_index === idx; });
          if (found) { state.editingMat = Object.assign({}, found); draw(); }
        };
      });
      $el.querySelectorAll('[data-mat-del]').forEach(function (b) {
        b.onclick = function () {
          const idx = Number(b.getAttribute('data-mat-del'));
          const found = ((state.data && state.data.materiales) || []).find(function (x) { return x.row_index === idx; });
          if (!found) return;
          window.BotApp.openModal(
            'Eliminar material del catálogo',
            '<p class="small mb-0">¿Eliminar <strong>' + esc(found.nombre) + '</strong> (' + esc(found.codigo) + ')?</p>',
            '<button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-danger btn-sm fw-semibold" id="btnDelMatOk">Eliminar</button>'
          );
          document.getElementById('btnDelMatOk').onclick = async function () {
            window.BotApp.closeModal();
            try {
              const r = await window.BotApi.post('org_isp_material_delete', { org_id: orgId, row_index: idx }, { useTenantShard: true });
              window.BotApp.toast(r.message);
              await loadData();
            } catch (e) { window.BotApp.toast('Error: ' + e.message); }
          };
        };
      });

      const btnMovSave = $el.querySelector('#movBtnSave');
      if (btnMovSave) {
        btnMovSave.onclick = async function () {
          btnMovSave.disabled = true;
          btnMovSave.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
          try {
            const r = await window.BotApi.post('org_isp_material_move', {
              org_id: orgId,
              tipo: $el.querySelector('#movTipo').value,
              codigo_material: $el.querySelector('#movMat').value,
              cantidad: Number($el.querySelector('#movQty').value || 0),
              tecnico: $el.querySelector('#movTec').value,
              nota: ($el.querySelector('#movNota').value || '').trim(),
            }, { useTenantShard: true });
            window.BotApp.toast(r.message);
            await loadData();
          } catch (e) {
            btnMovSave.disabled = false;
            btnMovSave.textContent = 'Aplicar';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      const kdCsv = $el.querySelector('#ispKdCsv');
      if (kdCsv) kdCsv.onclick = function () { exportCsv(orgSlug + '_kardex_materiales_tecnicos.csv', (state.data && state.data.kardex_tecnicos) || []); };

      // --- Técnicos ---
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

      // --- Departamentos WA ---
      const depScope = $el.querySelector('#depTestScope');
      if (depScope) depScope.onchange = function () { state.deptsTestScope = depScope.value; };

      const depBtnSave = $el.querySelector('#depBtnSave');
      if (depBtnSave) {
        depBtnSave.onclick = async function () {
          const newCfg = readDeptsFromForm();
          depBtnSave.disabled = true;
          depBtnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';
          try {
            const r = await window.BotApi.post(
              'org_isp_depts_save',
              { org_id: orgId, config: newCfg },
              { useTenantShard: true }
            );
            state.deptsConfig = r.config || newCfg;
            state.deptsLoaded = true;
            window.BotApp.toast(r.message);
            await loadData({ expectSync: true, syncLabel: 'Sincronizando Departamentos WA con el servidor del bot...' });
          } catch (e) {
            depBtnSave.disabled = false;
            depBtnSave.innerHTML = '<i class="bi bi-save me-1"></i>Guardar y Sincronizar con el Bot';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }

      const depBtnTest = $el.querySelector('#depBtnTest');
      if (depBtnTest) {
        depBtnTest.onclick = async function () {
          const curCfg = readDeptsFromForm();
          depBtnTest.disabled = true;
          depBtnTest.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Enviando...';
          try {
            const r = await window.BotApi.post(
              'org_isp_depts_test',
              { org_id: orgId, departamento: state.deptsTestScope || 'todos', config: curCfg },
              { useTenantShard: true }
            );
            state.deptsConfig = r.config || curCfg;
            state.deptsLoaded = true;
            window.BotApp.toast(r.message);
            await loadData({ expectSync: true, syncLabel: 'Enviando alerta de prueba a Departamentos WA...' });
          } catch (e) {
            depBtnTest.disabled = false;
            depBtnTest.innerHTML = '<i class="bi bi-send me-1"></i>Enviar Alerta de Prueba';
            window.BotApp.toast('Error: ' + e.message);
          }
        };
      }
    }

    try {
      await loadData();
    } catch (e) {
      $el.innerHTML = '<div class="alert alert-danger small">No se pudo cargar Operaciones ISP: ' + esc(e.message) + '</div>';
    }
  }

  window.BotIspUI = { render: render };
})();
