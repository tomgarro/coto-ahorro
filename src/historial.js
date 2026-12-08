// historial.js — Historial de precios local + análisis "¿es una oferta real?"
// Corre en el content script y en el popup (no depende del DOM de Coto).
(function (root) {
  "use strict";

  const HIST = "h:";   // h:<id>  → registro de precios del producto
  const FAV = "f:";    // f:<id>  → producto marcado como habitual
  const MAX_RUNS = 300;
  const CNSTRC_KEY = "key_r6xzz4IAoTWcipni";

  // ---------- Fechas ----------
  /** Día local (número entero) — no depende del huso del navegador. */
  function today(ts) {
    const d = ts ? new Date(ts) : new Date();
    return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  }
  function dayToDate(day) {
    const d = new Date(day * 86400000);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  function fmtDay(day) {
    return dayToDate(day).toLocaleDateString("es-AR", { day: "numeric", month: "short" });
  }
  function ago(day, now) {
    const n = (now || today()) - day;
    if (n <= 0) return "hoy";
    if (n === 1) return "ayer";
    if (n < 30) return `hace ${n} días`;
    const m = Math.round(n / 30);
    return m === 1 ? "hace 1 mes" : `hace ${m} meses`;
  }

  function money(n) {
    if (!Number.isFinite(n)) return "—";
    const fixed = n.toFixed(2);
    const [int, dec] = fixed.split(".");
    const body = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return dec === "00" ? `$${body}` : `$${body},${dec}`;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------- Storage ----------
  const st = () => root.chrome && root.chrome.storage && root.chrome.storage.local;
  const get = (keys) => new Promise((res) => {
    try { st().get(keys, (r) => res(r || {})); } catch (e) { res({}); }
  });
  const set = (obj) => new Promise((res) => {
    try { st().set(obj, () => res(true)); } catch (e) { res(false); }
  });
  const del = (keys) => new Promise((res) => {
    try { st().remove(keys, () => res(true)); } catch (e) { res(false); }
  });

  /** Fusiona una observación en el registro (runs de precio constante). */
  function merge(rec, o) {
    rec = rec || { s: [] };
    if (o.name) rec.n = o.name;
    if (o.img) rec.i = o.img;
    if (o.url) rec.u = o.url;
    if (o.unitType) rec.t = o.unitType;
    if (Number.isFinite(o.k) && o.k > 0) rec.k = +o.k.toPrecision(6);

    const day = o.day || today();
    const paid = Math.round(o.paid * 100) / 100;
    const reg = Math.round((o.regular || o.paid) * 100) / 100;
    const promo = o.promo || "";
    const runs = rec.s;
    const last = runs[runs.length - 1];

    if (!last) {
      runs.push([day, day, paid, reg, promo]);
    } else if (day < last[1]) {
      return rec; // observación vieja, la ignoramos
    } else if (last[2] === paid && last[3] === reg) {
      last[1] = day;
      if (promo) last[4] = promo;
    } else if (last[0] === day) {
      last[2] = paid; last[3] = reg; last[4] = promo; // cambió en el día: gana la última
    } else {
      if (last[1] === day) last[1] = day - 1;
      runs.push([day, day, paid, reg, promo]);
    }
    if (runs.length > MAX_RUNS) runs.splice(0, runs.length - MAX_RUNS);
    rec.v = day; // último día visto
    return rec;
  }

  // Cola de escritura: agrupa observaciones de toda la página en un solo set().
  let queue = new Map();
  let timer = null;
  const listeners = new Set();

  function record(o) {
    if (!o || !o.id || !Number.isFinite(o.paid) || o.paid <= 0) return;
    queue.set(o.id, Object.assign(queue.get(o.id) || {}, o));
    clearTimeout(timer);
    timer = setTimeout(flush, 600);
  }

  async function flush() {
    if (!queue.size) return {};
    const batch = queue; queue = new Map();
    const keys = [...batch.keys()].map((id) => HIST + id);
    const existing = await get(keys);
    const out = {};
    for (const [id, o] of batch) out[HIST + id] = merge(existing[HIST + id], o);
    await set(out);
    const byId = {};
    for (const id of batch.keys()) byId[id] = out[HIST + id];
    listeners.forEach((fn) => { try { fn(byId); } catch (e) {} });
    return byId;
  }

  function onFlush(fn) { listeners.add(fn); }

  async function getRecords(ids) {
    const r = await get(ids.map((id) => HIST + id));
    const out = {};
    ids.forEach((id) => { if (r[HIST + id]) out[id] = r[HIST + id]; });
    return out;
  }

  async function loadAll() {
    const all = await get(null);
    const hist = {}, favs = {};
    for (const k in all) {
      if (k.startsWith(HIST)) hist[k.slice(2)] = all[k];
      else if (k.startsWith(FAV)) favs[k.slice(2)] = all[k];
    }
    return { hist, favs, settings: all };
  }

  async function getFavs(ids) {
    const r = await get(ids.map((id) => FAV + id));
    const out = {};
    ids.forEach((id) => { if (r[FAV + id]) out[id] = r[FAV + id]; });
    return out;
  }
  async function setFav(id, info) {
    if (info) await set({ [FAV + id]: Object.assign({ at: Date.now() }, info) });
    else await del([FAV + id]);
  }

  // ---------- Análisis ----------
  function weightedMedian(samples) {
    if (!samples.length) return NaN;
    const s = samples.slice().sort((a, b) => a[0] - b[0]);
    const total = s.reduce((t, x) => t + x[1], 0);
    let acc = 0;
    for (const [v, w] of s) { acc += w; if (acc >= total / 2) return v; }
    return s[s.length - 1][0];
  }

  /**
   * Compara el precio actual contra lo que se vio en días anteriores.
   * state: nuevo | minimo | baja | normal | sube | inflada
   */
  function analyze(rec, cur, now) {
    now = now || today();
    if (!rec || !rec.s || !rec.s.length) return { state: "nuevo", label: "Siguiendo desde hoy", days: 0 };
    const runs = rec.s;
    const last = runs[runs.length - 1];
    cur = cur || { paid: last[2], regular: last[3] };
    const regular = cur.regular || cur.paid;
    const onPromo = cur.paid < regular * 0.995;

    // "Antes de hoy": cada run recortado al día anterior.
    const prior = [];
    for (const r of runs) {
      if (r[0] >= now) continue;
      const end = Math.min(r[1], now - 1);
      prior.push({ d0: r[0], d1: end, paid: r[2], reg: r[3], w: end - r[0] + 1 });
    }
    const first = runs[0][0];
    const days = Math.max(0, now - first);
    if (!prior.length) return { state: "nuevo", label: "Siguiendo desde hoy", days: 0, cur };

    const win = prior.filter((p) => p.d1 >= now - 90);
    const base = win.length ? win : prior;
    const usual = weightedMedian(base.map((p) => [p.paid, p.w]));
    const usualReg = weightedMedian(base.map((p) => [p.reg, p.w]));
    const recent = prior.filter((p) => p.d1 >= now - 180);
    const min = Math.min(...recent.map((p) => p.paid));
    const max = Math.max(...recent.map((p) => p.paid));
    const promoShare = base.reduce((t, p) => t + (p.paid < p.reg * 0.995 ? p.w : 0), 0) /
      base.reduce((t, p) => t + p.w, 0);
    const pct = cur.paid / usual - 1;
    const pctTxt = Math.round(Math.abs(pct) * 100);
    const out = { cur, usual, usualReg, min, max, pct, days, changes: runs.length - 1, onPromo };

    if (onPromo && regular > usualReg * 1.08 && cur.paid >= usual * 0.97) {
      const up = Math.round((regular / usualReg - 1) * 100);
      return Object.assign(out, {
        state: "inflada", label: "Oferta inflada",
        why: pct >= 0.05
          ? `Dice oferta, pero subieron el regular ${up}% y terminás pagando ${pctTxt}% más que lo habitual.`
          : `Subieron el precio regular ${up}% y con el descuento pagás lo de siempre.`,
      });
    }
    if (cur.paid < min * 0.995 && pct <= -0.02) {
      return Object.assign(out, {
        state: "minimo", label: "Nuevo mínimo", newMin: true,
        why: `Nunca lo viste tan barato en ${days} días: ${pctTxt}% bajo lo habitual.`,
      });
    }
    if (cur.paid <= min * 1.005 && pct <= -0.02) {
      return Object.assign(out, {
        state: "minimo", label: `Mínimo en ${days} días`,
        why: `Igual al precio más bajo que viste, ${pctTxt}% bajo lo habitual.`,
      });
    }
    if (pct <= -0.05) {
      return Object.assign(out, { state: "baja", label: `${pctTxt}% bajo lo habitual`,
        why: `Pagás ${money(usual - cur.paid)} menos que lo que suele costar.` });
    }
    if (pct >= 0.05) {
      return Object.assign(out, { state: "sube", label: `${pctTxt}% sobre lo habitual`,
        why: `Está ${money(cur.paid - usual)} más caro que lo habitual. Si podés, esperá.` });
    }
    if (onPromo && promoShare >= 0.7) {
      return Object.assign(out, { state: "normal", label: "Promo de siempre",
        why: "Casi siempre tiene este descuento: no es una oportunidad." });
    }
    return Object.assign(out, { state: "normal", label: "Precio habitual",
      why: "Ni más caro ni más barato que de costumbre." });
  }

  /** Mini gráfico escalonado (SVG en string) del precio pagado en el tiempo. */
  function sparkSVG(rec, w, h, opts) {
    opts = opts || {};
    const runs = (rec && rec.s) || [];
    if (!runs.length) return "";
    const now = opts.now || today();
    const d0 = Math.min(runs[0][0], now - 6);
    const d1 = Math.max(runs[runs.length - 1][1], now);
    const vals = runs.flatMap((r) => [r[2], opts.regular ? r[3] : r[2]]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < hi * 0.04) { const m = (hi + lo) / 2; lo = m * 0.97; hi = m * 1.03; }
    const pad = 3;
    const X = (d) => pad + ((d - d0) / Math.max(1, d1 - d0 + 1)) * (w - pad * 2);
    const Y = (v) => pad + (1 - (v - lo) / (hi - lo)) * (h - pad * 2);
    const path = (idx) => runs.map((r, i) => {
      const a = X(r[0]), b = X(r[1] + 1), y = Y(r[idx]).toFixed(1);
      return `${i ? "L" : "M"}${a.toFixed(1)} ${y}H${b.toFixed(1)}`;
    }).join("");
    const lastR = runs[runs.length - 1];
    const color = opts.color || "currentColor";
    const regLine = opts.regular
      ? `<path d="${path(3)}" fill="none" stroke="${color}" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="2 3"/>`
      : "";
    const area = `${path(2)}V${h}H${X(runs[0][0]).toFixed(1)}Z`;
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">` +
      `<path d="${area}" fill="${color}" fill-opacity=".09"/>` + regLine +
      `<path d="${path(2)}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<circle cx="${X(lastR[1] + 1).toFixed(1)}" cy="${Y(lastR[2]).toFixed(1)}" r="2.6" fill="${color}"/></svg>`;
  }

  // ---------- Precios desde la API de Coto (Constructor.io) ----------
  function parseMoney(v) {
    if (typeof v === "number") return v;
    const n = parseFloat(String(v || "").replace(/[^\d.,]/g, "").replace(/,(?=\d{1,2}$)/, "."));
    return Number.isFinite(n) ? n : NaN;
  }

  /** Convierte un registro de Constructor/BFF en observación. */
  function obsFromApi(data, origin) {
    if (!data || !data.id) return null;
    const list = parseMoney(data.product_list_price);
    if (!(list > 0)) return null;
    let paid = list, promo = "";
    for (const d of data.discounts || []) {
      const p = parseMoney(d.discountPrice);
      if (p > 0 && p < paid) {
        paid = p;
        promo = [d.discountText, d.takingText].filter(Boolean).join(" · ");
      }
    }
    const entry = (data.price || []).find((p) => +p.listPrice === list && +p.formatPrice > 0);
    const k = entry ? entry.formatPrice / list : NaN;
    const u = String(data.url || "");
    return {
      id: data.id,
      name: data.sku_display_name || data.sku_description || "",
      img: data.product_large_image_url || data.product_medium_image_url || data.image_url || "",
      url: u ? (/^https?:/.test(u) ? u : (origin || "https://www.coto.com.ar") + "/productos/" + u.replace(/^\/+/, "")) : "",
      unitType: data.product_format || "",
      paid, regular: list, promo, k, src: "api",
    };
  }

  /** Consulta el precio actual de un producto por su PLU (prod00566206 → 566206). */
  async function fetchCurrent(id) {
    const plu = String(parseInt(String(id).replace(/\D/g, ""), 10));
    const url = `https://ac.cnstrc.com/search/${plu}?key=${CNSTRC_KEY}&section=Products&num_results_per_page=5`;
    const res = await fetch(url, { credentials: "omit", cache: "no-store" });
    if (!res.ok) throw new Error("http " + res.status);
    const j = await res.json();
    const results = (j.response && j.response.results) || [];
    const hit = results.find((r) => r.data && r.data.id === id);
    return hit ? obsFromApi(hit.data) : null;
  }

  root.CotoAhorro = root.CotoAhorro || {};
  root.CotoAhorro.historial = {
    today, fmtDay, ago, money, esc,
    record, flush, onFlush, getRecords, loadAll, getFavs, setFav,
    analyze, sparkSVG, obsFromApi, fetchCurrent, merge,
    get, set, del, HIST, FAV,
  };
})(typeof window !== "undefined" ? window : self);
