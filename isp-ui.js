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
      subtab: 'tickets', // 'tickets' | 'clientes' | 'onts' | 'materiales' | 'tecnicos'
      ticketStatus: 'TODOS',
      ticketSearch: '',
      clientStatus: 'TODOS',
      clientSearch: '',
      ontStatus: 'TODOS',
      ontSearch: '',
      editingClient: null,
      editingTech: null,
      editingMat: null,
      editingOnt: null,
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
      return cmd === 'RECARGAR_ISP_CLIENTES' || cmd === 'ENVIAR_NOTIFICACIONES';
    }

    function scheduleAutoSync(label) {
      if (state.syncTimer) clearTimeout(state.syncTimer);
      if (label) state.syncLabel = label;
      if (state.syncAttempts >= 8) { stopAutoSync(); draw(); return; }

      state.syncTimer = setTimeout(async function () {
        if (!document.body.contains($el)) { stopAutoSync(); return; }
        const activeId = document.activeElement ? document.activeElement.id : '';
        if (/^(cli|tec|isp|mat|mov|ont)/.test(activeId)) { scheduleAutoSync(state.syncLabel); return; }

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
            '<button type="button" data-isp-sub="clientes" class="btn btn-sm fw-semibold ' + (state.subtab === 'clientes' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-wallet2 me-1"></i>Clientes y ONT (' + (d.clientes || []).length + ')</button>' +
            '<button type="button" data-isp-sub="onts" class="btn btn-sm fw-semibold ' + (state.subtab === 'onts' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-upc-scan me-1"></i>Inventario ONTs (' + (d.onts || []).length + ')</button>' +
            '<button type="button" data-isp-sub="materiales" class="btn btn-sm fw-semibold ' + (state.subtab === 'materiales' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-box-seam me-1"></i>Bodega y Materiales' + (st.materiales_stock_bajo > 0 ? ' <span class="badge text-bg-danger ms-1">' + st.materiales_stock_bajo + '</span>' : '') + '</button>' +
            '<button type="button" data-isp-sub="tecnicos" class="btn btn-sm fw-semibold ' + (state.subtab === 'tecnicos' ? 'btn-success' : 'btn-outline-secondary') + '"><i class="bi bi-person-gear me-1"></i>Técnicos (' + (d.tecnicos || []).length + ')</button>' +
          '</div>' +
          '<div class="d-flex gap-2">' +
            ((d.clientes || []).length === 0 ? '<button type="button" id="ispBtnSeed" class="btn btn-outline-success btn-sm fw-semibold"><i class="bi bi-magic me-1"></i>Cargar Datos Demo</button>' : '') +
            '<button type="button" id="ispBtnRefresh" class="btn btn-outline-secondary btn-sm"><i class="bi bi-arrow-clockwise me-1"></i>Actualizar</button>' +
          '</div>' +
        '</div>';

      const bodyHtml =
        state.subtab === 'tickets' ? renderTickets(d.tickets || [])
        : state.subtab === 'clientes' ? renderClientes(d.clientes || [], d.moneda)
        : state.subtab === 'onts' ? renderOnts(d.onts || [], d.tecnicos || [], d.clientes || [])
        : state.subtab === 'materiales' ? renderMateriales(d)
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
        plan: 'Plan GoPlus 850 Mbps', mensualidad: 23.90, dia_corte: 'Día 05 de cada mes',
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

      const rows = filtered.map(function (c) {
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
          '</div>' +
          (!filtered.length
            ? '<div class="py-4 text-center text-secondary small">No hay abonados registrados. Usa el formulario superior o pulsa "Cargar Datos Demo".</div>'
            : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>Contrato / ID</th><th>Abonado</th><th>Plan / Sector</th><th>Equipo ONT</th><th>Estado / Saldo</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + rows + '</tbody></table></div>') +
        '</div>';

      return formHtml + tableHtml;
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

      const rows = filtered.map(function (o) {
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
            '<button id="ispOntCsv" type="button" class="btn btn-outline-secondary btn-sm"><i class="bi bi-download me-1"></i>CSV</button>' +
          '</div>' +
          (!filtered.length
            ? '<div class="py-4 text-center text-secondary small">No hay ONTs con este filtro. Escanea el primer equipo arriba o carga los datos demo.</div>'
            : '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
                '<thead class="small text-secondary"><tr><th>Serie / MAC</th><th>Marca / Modelo</th><th>Estado</th><th>Cliente / Contrato</th><th>Ubicación / Técnico</th><th class="text-end">Acciones</th></tr></thead>' +
                '<tbody>' + rows + '</tbody></table></div>') +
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
          draw();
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
    }

    try {
      await loadData();
    } catch (e) {
      $el.innerHTML = '<div class="alert alert-danger small">No se pudo cargar Operaciones ISP: ' + esc(e.message) + '</div>';
    }
  }

  window.BotIspUI = { render: render };
})();
