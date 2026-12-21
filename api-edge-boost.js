/**
 * BotNexo Client Speed Booster (Caché en memoria + Auto-Invalidación por Epoch)
 * Carga este archivo en index.html justo DESPUÉS de api.js (antes de views-admin.js).
 *
 * - Cambios entre pestañas (Resumen, Operaciones ISP, Quirófanos, Plataforma) en ~0 ms.
 * - No cachea estados en transición (QR pendiente, comandos en ejecución o auto-sync).
 * - Cada escritura sube el epoch local y limpia memoria para evitar datos viejos.
 */
(function () {
  if (!window.BotApi || typeof window.BotApi.post !== 'function') return;

  const READ_ACTIONS = {
    platform_console: 30000,
    platform_overview: 30000,
    platform_dashboard: 30000,
    org_dashboard: 20000,
    org_quirofanos_list: 15000,
    org_encamados_list: 15000,
    org_notificaciones_list: 10000,
    org_isp_overview: 20000,
    org_bingo_config_get: 15000,
    org_kb_get: 45000,
    org_team_list: 45000,
    public_org_portal: 60000,
  };

  const NEVER_CACHE = {
    auth_login: true,
    auth_me: true,
    mfa_verify: true,
    org_bot_command: true,
  };

  const memCache = new Map();
  let cacheEpoch = Number(sessionStorage.getItem('bn_cache_epoch') || '1');

  function bumpEpoch() {
    cacheEpoch += 1;
    try { sessionStorage.setItem('bn_cache_epoch', String(cacheEpoch)); } catch (e) {}
    memCache.clear();
  }

  function isVolatile(res) {
    if (!res || typeof res !== 'object') return true;
    if (res.ok === false || res.error) return true;
    if (Number(res.pending_sync || 0) > 0) return true;
    if (Number(res.notificaciones_pendientes || 0) > 0) return true;
    const cmd = String(res.bot_command || (res.system && res.system.comando) || 'NINGUNO').toUpperCase();
    if (cmd && cmd !== 'NINGUNO') return true;
    const wa = String((res.system && res.system.estado_whatsapp) || '').toUpperCase();
    if (wa === 'ESPERANDO_QR' || wa === 'INICIANDO' || wa === 'REINICIANDO') return true;
    return false;
  }

  function makeKey(action, payload, opts) {
    const orgId = (payload && (payload.org_id || payload.slug)) || '';
    const shard = opts && opts.useTenantShard ? '1' : '0';
    return action + '|' + orgId + '|' + shard + '|' + JSON.stringify(payload || {});
  }

  const origPost = window.BotApi.post.bind(window.BotApi);

  window.BotApi.getCacheEpoch = function () {
    return String(cacheEpoch);
  };

  window.BotApi.invalidateCache = function () {
    bumpEpoch();
  };

  window.BotApi.post = async function (action, payload, opts) {
    const options = opts || {};
    const ttlMs = READ_ACTIONS[action] || 0;
    const isRead = ttlMs > 0 && !NEVER_CACHE[action];
    const bypass = Boolean(options.bypassCache || options.fresh);

    if (isRead && !bypass) {
      const key = makeKey(action, payload, options);
      const entry = memCache.get(key);
      if (entry && Date.now() < entry.expiresAt) {
        return entry.data;
      }
    }

    const safePayload = payload && typeof payload === 'object' ? Object.assign({}, payload) : {};
    if (bypass) {
      safePayload._bypass_cache = true;
    } else if (isRead) {
      safePayload._cache_epoch = String(cacheEpoch);
    }

    const result = await origPost(action, safePayload, options);

    if (isRead) {
      if (!isVolatile(result)) {
        const key = makeKey(action, payload, options);
        memCache.set(key, {
          data: result,
          expiresAt: Date.now() + ttlMs,
        });
      }
    } else if (!NEVER_CACHE[action] || action === 'org_bot_command') {
      bumpEpoch();
    }

    return result;
  };
})();
