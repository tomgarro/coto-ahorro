// Popup de Coto Ahorro: mi lista, oportunidades y ajustes.
(function () {
  "use strict";

  const H = window.CotoAhorro.historial;
  const $ = (s) => document.querySelector(s);
  const ORDER = { minimo: 0, baja: 1, normal: 2, nuevo: 3, sube: 4, inflada: 5 };
  const COLOR = { minimo: "#0a7a3c", baja: "#0a7a3c", sube: "#b3122c", inflada: "#9a4f00", nuevo: "#3954b8", normal: "#6e737b" };
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z"/></svg>';
  const X = '<svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
  const SITE = "https://www.coto.com.ar/";

  let data = { hist: {}, favs: {} };
  let refreshing = false;

  // ---------- Tabs ----------
  const tabs = [...document.querySelectorAll(".tabs button")];
  tabs.forEach((b, i) => b.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.toggle("on", t === b));
    document.querySelectorAll(".pane").forEach((p) => p.classList.toggle("on", p.id === "t-" + b.dataset.tab));
    $(".tab-ind").style.transform = `translateX(${i * 100}%)`;
    try { localStorage.setItem("tab", b.dataset.tab); } catch (e) {}
  }));

  // ---------- Render ----------
  function analysisFor(rec, live) {
    // Si lo vi hoy, comparo contra días anteriores; si no, contra lo previo a la última vez.
    return H.analyze(rec, null, live ? H.today() : (rec && rec.v) || H.today());
  }

  function itemHTML(id, rec, fav, opts) {
    const now = H.today();
    const name = (rec && rec.n) || (fav && fav.n) || id;
    const img = (rec && rec.i) || (fav && fav.i) || "";
    const url = (rec && rec.u) || (fav && fav.u) || SITE;
    if (!rec || !rec.s || !rec.s.length) {
      return `<a class="item st-nuevo" href="${H.esc(url)}" target="_blank" data-id="${H.esc(id)}">
        ${img ? `<img src="${H.esc(img)}" alt="" loading="lazy">` : `<span class="ph"></span>`}
        <div class="mid"><div class="name">${H.esc(name)}</div><div class="meta"><span class="pill">Sin precio todavía</span></div></div>
        <div class="right"></div>${actHTML(id, opts)}</a>`;
    }
    const a = analysisFor(rec, rec.v === now);
    const last = rec.s[rec.s.length - 1];
    const delta = a.usual ? Math.round(a.pct * 100) : 0;
    const tone = a.state === "inflada" ? "" : delta < 0 ? "down" : "up";
    const deltaHTML = delta ? `<span class="delta ${tone}">${delta > 0 ? "+" : "−"}${Math.abs(delta)}% vs. habitual</span>` : "";
    const promo = last[4] ? `<span class="promo">${H.esc(last[4])}</span>` : "";
    return `<a class="item st-${a.state}" href="${H.esc(url)}" target="_blank" data-id="${H.esc(id)}" title="${H.esc(a.why || "")}">
      ${img ? `<img src="${H.esc(img)}" alt="" loading="lazy">` : `<span class="ph"></span>`}
      <div class="mid"><div class="name">${H.esc(name)}</div>
        <div class="meta"><span class="pill">${H.esc(a.label)}</span><span class="seen">${H.ago(rec.v || last[1], now)}</span></div>
        ${promo ? `<div class="meta">${promo}</div>` : ""}</div>
      <div class="right"><span class="price">${H.money(last[2])}</span>${deltaHTML}
        ${a.state === "nuevo" ? "" : `<span class="spark">${H.sparkSVG(rec, 64, 20, { color: COLOR[a.state], now })}</span>`}</div>
      ${actHTML(id, opts)}</a>`;
  }

  function actHTML(id, opts) {
    if (opts && opts.star) {
      const on = !!data.favs[id];
      return `<button class="act star ${on ? "on" : ""}" data-star="${H.esc(id)}" title="${on ? "Quitar de mi lista" : "Agregar a mi lista"}">${STAR}</button>`;
    }
    return `<button class="act" data-remove="${H.esc(id)}" title="Quitar de mi lista">${X}</button>`;
  }

  function renderLista() {
    const ids = Object.keys(data.favs);
    $("#n-lista").textContent = ids.length || "";
    const pane = $("#t-lista");
    if (!ids.length) {
      pane.innerHTML = `<div class="empty">
        <svg viewBox="0 0 64 64" fill="none" stroke="#e20025" stroke-width="2.4" stroke-linejoin="round"><path d="M32 8l7 14.6 16 2.2-11.6 11.2 2.9 15.8L32 44.2l-14.3 7.6 2.9-15.8L9 24.8l16-2.2z" fill="#fde9ec"/></svg>
        <h3>Armá tu lista de siempre</h3><p>Seguí lo que comprás seguido y te aviso cuándo está realmente barato.</p>
        <ol class="steps"><li>Buscá tus productos en Coto Digital.</li><li>Tocá la ☆ que aparece en cada producto.</li><li>Volvé acá: actualizo los precios solo.</li></ol>
        <a class="cta" href="${SITE}" target="_blank">Ir a Coto Digital</a></div>`;
      return;
    }
    const rows = ids.map((id) => {
      const rec = data.hist[id];
      const a = rec && rec.s && rec.s.length ? analysisFor(rec, rec.v === H.today()) : { state: "nuevo", pct: 0 };
      return { id, rec, a };
    }).sort((x, y) => (ORDER[x.a.state] - ORDER[y.a.state]) || ((x.a.pct || 0) - (y.a.pct || 0)));

    const buy = rows.filter((r) => r.a.state === "minimo" || r.a.state === "baja");
    const saving = buy.reduce((t, r) => t + Math.max(0, (r.a.usual || 0) - r.a.cur.paid), 0);
    const summary = buy.length
      ? `<div class="summary"><div class="big">${buy.length}</div><p><b>${buy.length === 1 ? "producto conviene" : "productos convienen"} hoy.</b><br>Ahorrás ${H.money(saving)} contra su precio habitual.</p></div>`
      : `<div class="summary"><div class="big zero">0</div><p><b>Nada en oferta real por ahora.</b><br>Tu lista está a precio habitual o más cara.</p></div>`;
    pane.innerHTML = summary + `<div class="list">${rows.map((r) => itemHTML(r.id, r.rec, data.favs[r.id])).join("")}</div>` +
      `<p class="note">Comparo cada precio con lo que vos viste antes en Coto. Cuantos más días, mejor el veredicto.</p>`;
  }

  function renderOpor() {
    const now = H.today();
    const recent = Object.entries(data.hist).filter(([, r]) => r && r.s && r.v >= now - 3);
    const good = [], inflated = [];
    for (const [id, rec] of recent) {
      const a = analysisFor(rec, rec.v === now);
      if (a.state === "minimo" || a.state === "baja") good.push({ id, rec, a });
      else if (a.state === "inflada") inflated.push({ id, rec, a });
    }
    good.sort((x, y) => x.a.pct - y.a.pct);
    $("#n-opor").textContent = good.length || "";
    const pane = $("#t-opor");
    if (!Object.keys(data.hist).length) {
      pane.innerHTML = `<div class="empty"><h3>Todavía no hay historial</h3><p>Navegá Coto Digital como siempre: guardo el precio de cada producto que ves. Con “Vista Ligera” guardo la categoría entera de una.</p></div>`;
      return;
    }
    let html = "";
    if (good.length) {
      html += `<h2><span>Bajaron de verdad</span><span>${good.length}</span></h2><div class="list">${good.slice(0, 40).map((r) => itemHTML(r.id, r.rec, data.favs[r.id], { star: true })).join("")}</div>`;
    } else {
      html += `<div class="empty"><h3>Sin bajas reales en lo que viste estos días</h3><p>Aparecen acá cuando algo está por debajo de su precio habitual o en su mínimo.</p></div>`;
    }
    if (inflated.length) {
      html += `<details><summary>Ofertas infladas (${inflated.length})</summary><div class="list">${inflated.slice(0, 30).map((r) => itemHTML(r.id, r.rec, data.favs[r.id], { star: true })).join("")}</div></details>`;
    }
    html += `<p class="note">Sólo productos que viste en los últimos 3 días.</p>`;
    pane.innerHTML = html;
  }

  function renderHeader() {
    const n = Object.keys(data.hist).length;
    const first = Math.min(...Object.values(data.hist).map((r) => (r.s && r.s[0] ? r.s[0][0] : Infinity)));
    $("#sub").textContent = n
      ? `Siguiendo ${n.toLocaleString("es-AR")} productos desde el ${H.fmtDay(first)}`
      : "Precio real, historial y tu lista";
    const runs = Object.values(data.hist).reduce((t, r) => t + ((r.s && r.s.length) || 0), 0);
    $("#data-stats").textContent = n
      ? `${n.toLocaleString("es-AR")} productos · ${runs.toLocaleString("es-AR")} precios distintos guardados · ${Object.keys(data.favs).length} en tu lista`
      : "Todavía no guardé ningún precio.";
  }

  function renderAll() { renderHeader(); renderLista(); renderOpor(); }

  async function reload() {
    data = await H.loadAll();
    renderAll();
  }

  // Foto rota → placeholder prolijo (sin handlers inline por la CSP).
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName === "IMG" && img.closest(".item")) {
      const ph = document.createElement("span");
      ph.className = "ph";
      img.replaceWith(ph);
    }
  }, true);

  // ---------- Acciones ----------
  document.addEventListener("click", async (e) => {
    const rm = e.target.closest("[data-remove]");
    const st = e.target.closest("[data-star]");
    if (!rm && !st) return;
    e.preventDefault(); e.stopPropagation();
    const id = (rm || st).dataset.remove || st.dataset.star;
    if (rm || data.favs[id]) {
      await H.setFav(id, null);
      delete data.favs[id];
    } else {
      const r = data.hist[id] || {};
      const info = { n: r.n, i: r.i, u: r.u };
      await H.setFav(id, info);
      data.favs[id] = info;
    }
    renderAll();
  });

  async function refreshPrices(auto) {
    if (refreshing) return;
    const ids = Object.keys(data.favs);
    if (!ids.length) return;
    refreshing = true;
    const btn = $("#refresh"), bar = $("#progress");
    btn.classList.add("spin"); bar.classList.add("on");
    let done = 0, fails = 0;
    const queue = ids.slice();
    async function worker() {
      while (queue.length) {
        const id = queue.shift();
        try {
          const o = await H.fetchCurrent(id);
          if (o) {
            const f = data.favs[id];
            if (f && (!f.i || !f.u)) H.setFav(id, { n: o.name, i: o.img, u: f.u || o.url });
            H.record(o);
          } else fails++;
        } catch (err) { fails++; }
        done++;
        bar.firstElementChild.style.width = `${(done / ids.length) * 100}%`;
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    await H.flush();
    await H.set({ lastRefresh: Date.now() });
    data = await H.loadAll();
    renderAll();
    btn.classList.remove("spin");
    setTimeout(() => { bar.classList.remove("on"); bar.firstElementChild.style.width = "0"; }, 400);
    if (fails && !auto) $("#sub").textContent = `No pude actualizar ${fails} de ${ids.length}. Probá en un rato.`;
    refreshing = false;
  }
  $("#refresh").addEventListener("click", () => refreshPrices(false));

  // ---------- Ajustes ----------
  const debugToggle = $("#debug-toggle"), extrasToggle = $("#extras-toggle");
  H.get(["debug", "extras"]).then((r) => {
    debugToggle.checked = r.debug === true;
    extrasToggle.checked = r.extras === true;
  });
  debugToggle.addEventListener("change", () => H.set({ debug: debugToggle.checked }));
  extrasToggle.addEventListener("change", () => H.set({ extras: extrasToggle.checked }));
  try { $("#ver").textContent = chrome.runtime.getManifest().version; } catch (e) {}

  const msg = (t) => { $("#data-msg").textContent = t; };

  $("#export").addEventListener("click", async () => {
    const all = await H.get(null);
    const out = {};
    for (const k in all) if (k.startsWith(H.HIST) || k.startsWith(H.FAV)) out[k] = all[k];
    const blob = new Blob([JSON.stringify({ app: "coto-ahorro", v: 1, at: new Date().toISOString(), data: out })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `coto-ahorro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    msg("Backup descargado.");
  });

  $("#import").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      if (j.app !== "coto-ahorro" || !j.data) throw new Error("formato");
      const current = await H.get(Object.keys(j.data));
      const out = {};
      for (const k in j.data) {
        if (k.startsWith(H.FAV)) out[k] = j.data[k];
        else if (k.startsWith(H.HIST)) out[k] = mergeRecords(current[k], j.data[k]);
      }
      await H.set(out);
      msg(`Importados ${Object.keys(out).length} registros.`);
      reload();
    } catch (err) {
      msg("Ese archivo no es un backup de Coto Ahorro.");
    }
    e.target.value = "";
  });

  /** Une dos historiales del mismo producto reaplicando las observaciones en orden. */
  function mergeRecords(a, b) {
    if (!a) return b;
    if (!b) return a;
    const obs = [];
    for (const r of [...a.s, ...b.s]) {
      obs.push({ day: r[0], paid: r[2], regular: r[3], promo: r[4] });
      if (r[1] !== r[0]) obs.push({ day: r[1], paid: r[2], regular: r[3], promo: r[4] });
    }
    obs.sort((x, y) => x.day - y.day);
    let rec = { n: b.n || a.n, i: b.i || a.i, u: b.u || a.u, t: b.t || a.t, k: b.k || a.k, s: [] };
    obs.forEach((o) => { rec = H.merge(rec, o); });
    return rec;
  }

  let wipeT = null;
  $("#wipe").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (!b.classList.contains("armed")) {
      b.classList.add("armed"); b.textContent = "Tocá de nuevo para borrar";
      wipeT = setTimeout(() => { b.classList.remove("armed"); b.textContent = "Borrar historial"; }, 4000);
      return;
    }
    clearTimeout(wipeT);
    const all = await H.get(null);
    await H.del(Object.keys(all).filter((k) => k.startsWith(H.HIST)));
    b.classList.remove("armed"); b.textContent = "Borrar historial";
    msg("Historial borrado. Tu lista quedó intacta.");
    reload();
  });

  // ---------- Inicio ----------
  (async () => {
    let tab = "lista";
    try { tab = localStorage.getItem("tab") || "lista"; } catch (e) {}
    await reload();
    const btn = tabs.find((t) => t.dataset.tab === tab);
    if (btn && tab !== "lista") btn.click();
    // Si algo de la lista no tiene precio de hoy, lo actualizo solo.
    const now = H.today();
    if (Object.keys(data.favs).some((id) => !data.hist[id] || data.hist[id].v !== now)) refreshPrices(true);
  })();
})();
