# F09 — Coto Ahorro: historial, veredicto y lista

- Files: `src/historial.js` (storage + `analyze` + `sparkSVG` + Constructor fetch; shared by content script and popup), `src/ahorroUI.js` (card row: chip + star, popover, toast), `popup/*`.
- Hooks: `badges.injectBadgeOnProduct` → `CotoAhorro.ui.decorate(wrapper, data)` (also for `no-data`); `api.parseBffRecord` adds `_ahorro` obs; `api.scrapeAllPages` records every batch.
- Storage: `h:<prodId>` = `{n,i,u,t,k,v,s:[[d0,d1,paid,regular,promo]]}` (runs of constant price, local day numbers, max 300 runs); `f:<prodId>` = favorite info; `eeOff` disables the easter egg.
- Invariants: `decorate` is idempotent per `id|paid|regular` signature (`data-ca-sig`); analysis only uses days before the compared day, so recording today never changes today's verdict; first `h4.card-title` is the general price (a second h4 may be "Comunidad" price — ignored).
- Tests: `node tests/historial.test.js`.
- NEEDS_CODE_CHECK: no
