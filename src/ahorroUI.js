// ahorroUI.js — En cada card: veredicto del historial, estrella de "habitual" y ficha con gráfico.
window.CotoAhorro = window.CotoAhorro || {};

window.CotoAhorro.ui = (function () {
  "use strict";

  const H = window.CotoAhorro.historial;
  const { parsePrice } = window.CotoSorter.utils;

  const recs = new Map();     // id → registro guardado (antes de hoy + hoy)
  const favs = new Map();     // id → info si es habitual
  const cards = new Map();    // id → { wrapper, obs }
  const pending = new Set();
  let loadTimer = null;
  let eeOff = false;
  H.get(["eeOff"]).then((r) => { eeOff = r.eeOff === true; });

  const ICON = {
    minimo: '<path d="M5 1v7M2 5l3 3 3-3"/>',
    baja: '<path d="M5 1v7M2 5l3 3 3-3"/>',
    sube: '<path d="M5 9V2M2 5l3-3 3 3"/>',
    inflada: '<path d="M5 1.5v4M5 7.6v.4"/>',
    normal: '<path d="M2 5h6"/>',
    nuevo: '<circle cx="5" cy="5" r="2.6"/>',
  };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z"/></svg>';

  // ---------- Lectura de la card ----------
  function readCard(wrapper, data) {
    const cc = wrapper.querySelector("[data-cnstrc-item-id]");
    if (!cc) return null;
    const id = cc.getAttribute("data-cnstrc-item-id");
    if (!id || !/^prod\d+/i.test(id)) return null;

    let paid = data && data.displayedPrice;
    let regular = data && data.regularPrice;
    if (!(paid > 0)) {
      const h4 = wrapper.querySelector("h4.card-title");
      paid = h4 ? parsePrice(h4.textContent) : NaN;
      if (!(paid > 0)) paid = parseFloat(cc.getAttribute("data-cnstrc-item-price"));
    }
    if (!(paid > 0)) return null;
    if (!(regular > 0)) {
      const m = wrapper.textContent.match(/Precio\s+Regular\s*:\s*\$([\d.,]+)/i);
      regular = m ? parsePrice(m[1]) : paid;
    }
    const img = wrapper.querySelector("img.product-image, img");
    const link = wrapper.querySelector('a[href*="/productos/"]');
    const promo = [...wrapper.querySelectorAll(".cucarda-promo")]
      .map((e) => e.textContent.trim()).filter((t) => t && !/acumulable/i.test(t)).join(" · ");
    return {
      id,
      name: cc.getAttribute("data-cnstrc-item-name") ||
        (wrapper.querySelector("h3.nombre-producto") || {}).textContent || "",
      img: img ? String(img.src).split("?")[0] : "",
      url: link ? location.origin + link.getAttribute("href") : "",
      unitType: data ? data.unitType : "",
      k: data && data.listedUnitPrice && regular ? data.listedUnitPrice / regular : NaN,
      paid, regular, promo,
    };
  }

  // ---------- Decoración ----------
  function decorate(wrapper, data) {
    const obs = readCard(wrapper, data);
    if (!obs) return;
    const sig = `${obs.id}|${obs.paid}|${obs.regular}`;
    const row = wrapper.querySelector(".ca-row");
    if (wrapper.dataset.caSig === sig && row) return;
    wrapper.dataset.caSig = sig;

    cards.set(obs.id, { wrapper, obs });
    H.record(obs);
    ensureRow(wrapper, obs);
    if (recs.has(obs.id) || loaded.has(obs.id)) paint(obs.id);
    else { pending.add(obs.id); clearTimeout(loadTimer); loadTimer = setTimeout(loadPending, 120); }
  }

  const loaded = new Set();
  async function loadPending() {
    const ids = [...pending]; pending.clear();
    if (!ids.length) return;
    const [r, f] = await Promise.all([H.getRecords(ids), H.getFavs(ids)]);
    ids.forEach((id) => {
      loaded.add(id);
      if (r[id]) recs.set(id, r[id]);
      if (f[id]) favs.set(id, f[id]);
      paint(id);
    });
  }

  function ensureRow(wrapper, obs) {
    let row = wrapper.querySelector(".ca-row");
    if (!row) {
      row = document.createElement("div");
      row.className = "ca-row";
      row.innerHTML = `<button type="button" class="ca-chip ca-st-load"><span>…</span></button>` +
        `<button type="button" class="ca-star" title="Agregar a mi lista" aria-pressed="false">${STAR}</button>`;
      const host = wrapper.querySelector(".card-container") || wrapper;
      const badge = host.querySelector(".coto-sorter-badge");
      host.insertBefore(row, badge ? badge.nextSibling : host.firstChild);
      wireRow(row);
    }
    row.dataset.id = obs.id;
    return row;
  }

  function currentRec(id) {
    const c = cards.get(id);
    const saved = recs.get(id);
    const rec = saved ? JSON.parse(JSON.stringify(saved)) : null;
    return c ? H.merge(rec, c.obs) : rec;
  }

  function paint(id) {
    const c = cards.get(id);
    if (!c) return;
    const row = c.wrapper.querySelector(".ca-row");
    if (!row) return;
    const a = H.analyze(recs.get(id), c.obs);
    const chip = row.querySelector(".ca-chip");
    chip.className = `ca-chip ca-st-${a.state}`;
    chip.innerHTML = `<svg viewBox="0 0 10 10" aria-hidden="true">${ICON[a.state]}</svg><span>${H.esc(a.label)}</span>`;
    chip.setAttribute("aria-label", `${a.label}. Ver historial de precio`);
    if (a.newMin && !eeOff) easterCoin(chip);
    const star = row.querySelector(".ca-star");
    const on = favs.has(id);
    star.classList.toggle("on", on);
    star.setAttribute("aria-pressed", String(on));
    star.title = on ? "Quitar de mi lista" : "Agregar a mi lista";
  }

  // 🥚
  function easterCoin(chip) {
    if (chip.querySelector(".ca-coin")) return;
    const coin = document.createElement("i");
    coin.className = "ca-coin";
    coin.title = "¡Cazado!";
    chip.prepend(coin);
    chip.classList.add("ca-shine");
  }

  // ---------- Estrella ----------
  function wireRow(row) {
    const star = row.querySelector(".ca-star");
    star.addEventListener("click", async (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const id = row.dataset.id;
      const c = cards.get(id);
      if (!c) return;
      const on = !favs.has(id);
      if (on) favs.set(id, { n: c.obs.name, i: c.obs.img, u: c.obs.url });
      else favs.delete(id);
      paint(id);
      star.classList.remove("pop"); void star.offsetWidth; star.classList.add("pop");
      await H.setFav(id, on ? favs.get(id) : null);
      toast(on ? "Agregado a tu lista" : "Quitado de tu lista", on);
    });

    const chip = row.querySelector(".ca-chip");
    chip.addEventListener("mouseenter", () => openPop(row, 140));
    chip.addEventListener("mouseleave", schedClose);
    chip.addEventListener("focus", () => openPop(row, 0));
    chip.addEventListener("blur", schedClose);
    chip.addEventListener("click", (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (popEl && popEl.classList.contains("show") && popFor === row) closePop();
      else openPop(row, 0);
    });
  }

  // ---------- Toast ----------
  let toastEl = null, toastT = null;
  function toast(text, good) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "ca-toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = `<span class="ca-toast-ic ${good ? "on" : ""}">${STAR}</span>${H.esc(text)}` +
      (good ? `<small>Lo ves en el ícono de la extensión</small>` : "");
    toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  // ---------- Ficha (popover) ----------
  let popEl = null, popFor = null, openT = null, closeT = null;

  function ensurePop() {
    if (popEl) return popEl;
    popEl = document.createElement("div");
    popEl.className = "ca-pop";
    popEl.setAttribute("role", "dialog");
    popEl.addEventListener("mouseenter", () => clearTimeout(closeT));
    popEl.addEventListener("mouseleave", schedClose);
    document.body.appendChild(popEl);
    window.addEventListener("scroll", closePop, { passive: true });
    document.addEventListener("click", (e) => { if (popEl && !popEl.contains(e.target)) closePop(); });
    return popEl;
  }

  function schedClose() { clearTimeout(openT); clearTimeout(closeT); closeT = setTimeout(closePop, 180); }
  function closePop() { clearTimeout(openT); if (popEl) popEl.classList.remove("show"); popFor = null; }

  function openPop(row, delay) {
    clearTimeout(closeT); clearTimeout(openT);
    openT = setTimeout(() => {
      const id = row.dataset.id;
      const c = cards.get(id);
      if (!c) return;
      const pop = ensurePop();
      const a = H.analyze(recs.get(id), c.obs);
      const rec = currentRec(id);
      const now = H.today();
      const color = { minimo: "#0a8a43", baja: "#0a8a43", sube: "#c4122f", inflada: "#b25e00" }[a.state] || "#4a5563";
      const stat = (label, val, cls) => `<div class="ca-stat ${cls || ""}"><span>${label}</span><b>${val}</b></div>`;
      const unit = rec && rec.k && rec.t ? ` <em>${H.money(c.obs.paid * rec.k)}/${unitShort(rec.t)}</em>` : "";
      pop.innerHTML =
        `<div class="ca-pop-head"><span class="ca-pill ca-st-${a.state}">${H.esc(a.label)}</span>` +
        `<span class="ca-pop-days">${a.days ? `${a.days} días de datos` : "Primer registro"}</span></div>` +
        `<div class="ca-pop-name">${H.esc(c.obs.name)}</div>` +
        `<div class="ca-pop-price">${H.money(c.obs.paid)}${unit}</div>` +
        (a.why ? `<p class="ca-pop-why">${H.esc(a.why)}</p>` : `<p class="ca-pop-why">Desde hoy guardo su precio cada vez que lo veas. En unos días te digo si conviene.</p>`) +
        `<div class="ca-pop-chart" style="color:${color}">${H.sparkSVG(rec, 268, 64, { regular: true, color, now })}` +
        `<div class="ca-pop-axis"><span>${rec ? H.fmtDay(rec.s[0][0]) : ""}</span><span>hoy</span></div></div>` +
        (a.usual ? `<div class="ca-stats">${stat("Habitual", H.money(a.usual))}${stat("Mínimo", H.money(Math.min(a.min, c.obs.paid)), "good")}${stat("Máximo", H.money(Math.max(a.max, c.obs.paid)), "bad")}</div>` : "") +
        `<div class="ca-pop-foot"><i class="ca-leg"></i>Pagado <i class="ca-leg dash"></i>Regular` +
        (c.obs.promo ? `<span class="ca-pop-promo">${H.esc(c.obs.promo)}</span>` : "") + `</div>`;

      const r = row.querySelector(".ca-chip").getBoundingClientRect();
      pop.style.visibility = "hidden";
      pop.classList.add("show");
      const pw = pop.offsetWidth, ph = pop.offsetHeight;
      let left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8);
      let top = r.bottom + 8;
      if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 8);
      pop.style.left = left + "px";
      pop.style.top = top + "px";
      pop.style.visibility = "";
      popFor = row;
    }, delay);
  }

  function unitShort(t) {
    const x = String(t).toLowerCase();
    if (x.startsWith("weight") || x.startsWith("kilo")) return "kg";
    if (x.startsWith("volume") || x.startsWith("litro")) return "L";
    if (x === "100g" || x.startsWith("100")) return "100g";
    if (x.startsWith("square") || x.includes("cuadr")) return "m²";
    return "u";
  }

  // Cambios de la lista desde el popup → repintar estrellas.
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      for (const k in changes) {
        if (k === "eeOff") eeOff = changes[k].newValue === true;
        if (!k.startsWith(H.FAV)) continue;
        const id = k.slice(2);
        if (changes[k].newValue) favs.set(id, changes[k].newValue); else favs.delete(id);
        paint(id);
      }
    });
  } catch (e) {}

  /** Guarda productos traídos por la API (Vista Ligera recorre la categoría entera). */
  function recordApiProducts(list) {
    (list || []).forEach((p) => { if (p && p._ahorro) H.record(p._ahorro); });
  }

  return { decorate, recordApiProducts };
})();
