(function () {
  const COUNTRIES = {
    EC: { name: 'Ecuador', currency: 'USD', locale: 'es-EC', dial: '593', lang: 'es', tz: 'America/Guayaquil', docLabel: 'Cédula / RUC' },
    CO: { name: 'Colombia', currency: 'COP', locale: 'es-CO', dial: '57', lang: 'es', tz: 'America/Bogota', docLabel: 'Cédula (CC) / NIT' },
    PE: { name: 'Perú', currency: 'PEN', locale: 'es-PE', dial: '51', lang: 'es', tz: 'America/Lima', docLabel: 'DNI / RUC' },
    MX: { name: 'México', currency: 'MXN', locale: 'es-MX', dial: '52', lang: 'es', tz: 'America/Mexico_City', docLabel: 'CURP / RFC' },
    BR: { name: 'Brasil', currency: 'BRL', locale: 'pt-BR', dial: '55', lang: 'pt', tz: 'America/Sao_Paulo', docLabel: 'CPF / CNPJ' },
    CL: { name: 'Chile', currency: 'CLP', locale: 'es-CL', dial: '56', lang: 'es', tz: 'America/Santiago', docLabel: 'RUT' },
    US: { name: 'Estados Unidos', currency: 'USD', locale: 'en-US', dial: '1', lang: 'es', tz: 'America/New_York', docLabel: 'ID / SSN' }
  };

  const INDUSTRIES = {
    telecom: {
      label: 'Telecomunicaciones / ISP',
      icon: 'bi-router-fill',
      badge: 'Suite FTTH',
      queues: { Ventas: 'Contrataciones', Reparaciones: 'Soporte / Fallas', Agente: 'Asesor Humano' },
      highlights: [
        'Ventas con GPS y Despacho Técnico',
        'Estado de Cuenta (/cuenta) y Cobranza (/pagar)',
        'Bodega FTTH, Escáner ONT y Avisos NAP'
      ],
      kbHints: {
        identidad: 'Nombre del ISP, horarios de oficina y cuadrillas técnicas.',
        planes: 'Planes de fibra óptica (Mbps, precio con/sin IVA, instalación).',
        cobertura: 'Cantones, parroquias o barrios con cajas NAP activas.',
        soporte: 'Descarte de luz roja LOS, reinicio 30 s, tiempos de visita.',
        pagos: 'Bancos, recaudación, fechas de corte y requisitos de contrato.',
        reglas: 'Límites del bot, traslados, cambio de clave Wi-Fi.'
      }
    },
    salud: {
      label: 'Clínicas y Hospitales',
      icon: 'bi-heart-pulse-fill',
      badge: 'Suite Salud',
      queues: { Ventas: 'Citas Médicas', Reparaciones: 'Consultas / Triaje', Agente: 'Recepción Humana' },
      highlights: [
        'Citas Médicas y Triaje Administrativo',
        'Agenda de Quirófanos y Lista Blanca',
        'Informes con PIN y Reagendación Masiva'
      ],
      kbHints: {
        identidad: 'Nombre de la clínica/hospital, especialidades y horarios de atención.',
        planes: 'Consultas, exámenes, tarifas referenciales y seguros aceptados.',
        cobertura: 'Dirección de sedes, parqueadero y cómo llegar.',
        soporte: 'Preparación para exámenes, urgencias (indicar llamar a emergencias 911).',
        pagos: 'Formas de pago, facturación, convenios y requisitos para agendar.',
        reglas: 'Nunca emitir diagnósticos médicos ni recetar medicamentos.'
      }
    },
    oficina: {
      label: 'Oficinas y Servicios Profesionales',
      icon: 'bi-building-check',
      queues: { Ventas: 'Cotizaciones / Leads', Reparaciones: 'Casos / Trámites', Agente: 'Ejecutivo Humano' },
      highlights: [
        'Cotizaciones, Leads y Seguimiento',
        'Gestión de Casos y Trámites',
        'Derivación Inteligente a Ejecutivo'
      ],
      kbHints: {
        identidad: 'Nombre de la firma/oficina, enfoque de servicio y horarios.',
        planes: 'Catálogo de servicios, asesorías, paquetes y precios referenciales.',
        cobertura: 'Oficinas físicas y ciudades/países donde operan.',
        soporte: 'Seguimiento de trámites, documentos requeridos y tiempos de entrega.',
        pagos: 'Métodos de pago, transferencias y políticas de facturación.',
        reglas: 'No dar asesoría legal o contable vinculante sin revisión de un especialista.'
      }
    },
    comercio: {
      label: 'Comercios, Tiendas y Delivery',
      icon: 'bi-bag-check-fill',
      queues: { Ventas: 'Pedidos / Ventas', Reparaciones: 'Reclamos / Garantía', Agente: 'Vendedor Humano' },
      highlights: [
        'Catálogo, Pedidos y Ventas 24/7',
        'Ubicación GPS para Entregas',
        'Reclamos, Garantías y Asesor'
      ],
      kbHints: {
        identidad: 'Nombre de la tienda, horarios de despacho y canales oficiales.',
        planes: 'Productos destacados, combos, precios y promociones vigentes.',
        cobertura: 'Zonas de entrega a domicilio y costos de envío.',
        soporte: 'Políticas de cambios, devoluciones y garantías.',
        pagos: 'Transferencias, tarjetas, contra entrega y requisitos de factura.',
        reglas: 'Confirmar disponibilidad antes de prometer entrega inmediata.'
      }
    },
    bingos: {
      label: 'Bingos y Eventos',
      icon: 'bi-ticket-perforated-fill',
      badge: 'Suite Bingos',
      queues: { Ventas: 'Pedidos Bingo', Reparaciones: 'Consultas / Reclamos', Agente: 'Organizador' },
      highlights: [
        'Venta de Cartones 24/7 conectada a BingoPro',
        'Lectura de Comprobantes con Visión IA (BYOK)',
        'Aprobación por WhatsApp y Entrega Automática de PDF'
      ],
      kbHints: {
        identidad: 'Nombre del bingo/organización, ciudad, canal oficial de YouTube/WhatsApp y horarios.',
        planes: 'Modalidad (75 o 90 bolas), premios por línea/cartón lleno, promos y dinámica del juego.',
        cobertura: 'Enlace de transmisión en vivo, modalidad online/mixta y forma de entrega de premios.',
        soporte: 'Cómo cantar/reclamar BINGO en vivo, tiempos de tolerancia y reglas en empates.',
        pagos: 'Instrucciones de pago, bancos aceptados y confirmación con foto del comprobante.',
        reglas: 'Nunca inventar stock ni precios fuera del catálogo en vivo de BingoPro; nunca entregar cartones sin aprobación del admin.'
      }
    }
  };

  const DICT = {
    es: {
      nav_home: 'Inicio',
      nav_sectors: 'Sectores',
      nav_plans: 'Planes',
      nav_request: 'Solicitar',
      nav_login: 'Ingresar',
      hero_eyebrow: 'BOTNEXO · SUITE OPERATIVA Y BOTS WHATSAPP CON IA',
      hero_title: 'Automatiza WhatsApp y la operación diaria de tu empresa.',
      hero_sub: 'Asistentes IA aislados con módulos operativos reales para ISPs (Bodega FTTH, ONTs, Cobranza y Avisos NAP), clínicas, oficinas y comercios. Sin costo por conversación y con opción BYOK (OpenAI, Gemini o Claude).',
      btn_enter_panel: 'Ingresar al panel',
      btn_request_demo: 'Solicitar demostración',
      sec_sectors: 'Diseñado para múltiples industrias',
      sec_plans: 'Planes transparentes',
      sec_request: 'Solicita tu plataforma o demostración'
    },
    pt: {
      nav_home: 'Início',
      nav_sectors: 'Setores',
      nav_plans: 'Planos',
      nav_request: 'Solicitar',
      nav_login: 'Entrar',
      hero_eyebrow: 'BOTNEXO · SUÍTE OPERACIONAL E BOTS WHATSAPP COM IA',
      hero_title: 'Automatize o WhatsApp e a operação diária da sua empresa.',
      hero_sub: 'Assistentes IA isolados com módulos operacionais reais para provedores ISP, clínicas, escritórios e lojas. Sem custo por conversa e com opção BYOK (OpenAI, Gemini ou Claude).',
      btn_enter_panel: 'Acessar painel',
      btn_request_demo: 'Solicitar demonstração',
      sec_sectors: 'Projetado para vários setores',
      sec_plans: 'Planos transparentes',
      sec_request: 'Solicite sua plataforma ou demonstração'
    }
  };

  function getCountry(code) {
    return COUNTRIES[String(code || 'EC').toUpperCase()] || COUNTRIES.EC;
  }

  function getIndustry(key) {
    return INDUSTRIES[String(key || 'telecom').toLowerCase()] || INDUSTRIES.telecom;
  }

  function t(key, lang) {
    const l = (lang === 'pt' || lang === 'pt-br') ? 'pt' : 'es';
    return (DICT[l] && DICT[l][key]) || DICT.es[key] || key;
  }

  function formatMoney(amount, countryCode, currencyOverride) {
    const c = getCountry(countryCode);
    const curr = currencyOverride || c.currency;
    try {
      return new Intl.NumberFormat(c.locale, { style: 'currency', currency: curr }).format(Number(amount || 0));
    } catch (e) {
      return curr + ' ' + Number(amount || 0).toFixed(2);
    }
  }

  function validateDocument(countryCode, value) {
    const clean = String(value || '').replace(/[^a-zA-Z0-9]/g, '');
    if (!clean) return false;
    const c = String(countryCode || 'EC').toUpperCase();
    if (c === 'EC') return /^\d{10}(\d{3})?$/.test(clean);
    if (c === 'PE') return /^\d{8}(\d{3})?$/.test(clean);
    if (c === 'BR') return /^\d{11}$|^\d{14}$/.test(clean);
    return clean.length >= 6 && clean.length <= 18;
  }

  function hexToRgb(hex) {
    const m = String(hex || '').replace('#', '').trim();
    const full = m.length === 3 ? m.split('').map(function (ch) { return ch + ch; }).join('') : m;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return { r: 16, g: 185, b: 129 };
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16)
    };
  }

  function relLuminance(hex) {
    const rgb = hexToRgb(hex);
    const conv = function (v) {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * conv(rgb.r) + 0.7152 * conv(rgb.g) + 0.0722 * conv(rgb.b);
  }

  function contrastRatio(hex1, hex2) {
    const l1 = relLuminance(hex1);
    const l2 = relLuminance(hex2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function contrastFor(bgHex) {
    return relLuminance(bgHex) > 0.42 ? '#0f172a' : '#ffffff';
  }

  function resolveAccent(primaryHex, bgHex) {
    const p = primaryHex || '#10b981';
    const b = bgHex || '#f8fafc';
    if (contrastRatio(p, b) < 1.8) {
      const fallback = relLuminance(b) > 0.5 ? '#0f172a' : '#10b981';
      return { bg: fallback, fg: contrastFor(fallback) };
    }
    return { bg: p, fg: contrastFor(p) };
  }

  window.BotI18n = {
    COUNTRIES: COUNTRIES,
    INDUSTRIES: INDUSTRIES,
    getCountry: getCountry,
    getIndustry: getIndustry,
    t: t,
    formatMoney: formatMoney,
    validateDocument: validateDocument,
    contrastFor: contrastFor,
    resolveAccent: resolveAccent
  };
})();
