global.self = global; require(require('path').join(__dirname,'../src/historial.js'));
const H = self.CotoAhorro.historial;
const T = H.today();
let ok = 0, bad = 0;
const eq = (name, got, exp) => { if (got === exp) ok++; else { bad++; console.log('FAIL', name, 'got', got, 'exp', exp); } };
// merge
let r = H.merge(null, { day: T-10, paid: 100, regular: 100 });
r = H.merge(r, { day: T-9, paid: 100, regular: 100 });
eq('extend', r.s.length + ':' + r.s[0][1], '1:' + (T-9));
r = H.merge(r, { day: T-5, paid: 90, regular: 100, promo: '10%' });
eq('new run', r.s.length, 2);
r = H.merge(r, { day: T-5, paid: 95, regular: 100 });
eq('same day change', r.s[1][2], 95);
r = H.merge(r, { day: T-8, paid: 50, regular: 50 });
eq('old ignored', r.s.length, 2);
// analyze
const mk = (runs) => ({ s: runs });
eq('nuevo', H.analyze(mk([[T, T, 100, 100, '']]), { paid: 100, regular: 100 }, T).state, 'nuevo');
eq('minimo-new', H.analyze(mk([[T-30, T-1, 4000, 5000, '']]), { paid: 3315, regular: 5100 }, T).state, 'minimo');
eq('newMin flag', !!H.analyze(mk([[T-30, T-1, 4000, 5000, '']]), { paid: 3315, regular: 5100 }, T).newMin, true);
eq('inflada', H.analyze(mk([[T-40, T-1, 1600, 1600, '']]), { paid: 1592.5, regular: 2450 }, T).state, 'inflada');
eq('inflada+sube', H.analyze(mk([[T-20, T-1, 1700, 1700, '']]), { paid: 1949, regular: 2600 }, T).why.includes('más que'), true); eq('sube', H.analyze(mk([[T-20, T-1, 1700, 1700, '']]), { paid: 1949, regular: 1949 }, T).state, 'sube');
eq('normal', H.analyze(mk([[T-20, T-1, 1000, 1000, '']]), { paid: 1010, regular: 1010 }, T).state, 'normal');
eq('promo siempre', H.analyze(mk([[T-20, T-1, 800, 1000, '20%']]), { paid: 800, regular: 1000 }, T).label, 'Promo de siempre');
eq('baja', H.analyze(mk([[T-60, T-50, 900, 900, ''], [T-49, T-1, 1200, 1200, '']]), { paid: 1092, regular: 1092 }, T).state, 'baja');
eq('minimo-eq', H.analyze(mk([[T-60, T-50, 900, 900, ''], [T-49, T-1, 1200, 1200, '']]), { paid: 900, regular: 900 }, T).state, 'minimo');
// run that spans into today
eq('span today', H.analyze(mk([[T-5, T, 1000, 1000, '']]), null, T).state, 'normal');
// obsFromApi with real BFF fixture
const j = require(require('path').join(__dirname,'../temp/networkExample.json'));
const o = H.obsFromApi(j.response.results[0].data, 'https://www.coto.com.ar');
console.log(o);
eq('api paid', o.paid, 1498.9); eq('api reg', o.regular, 2999);
const all = j.response.results.map(x => H.obsFromApi(x.data)).filter(Boolean);
eq('api all parsed', all.length, j.response.results.length);
console.log(H.money(1234.5), H.money(1000), H.sparkSVG(r, 60, 20).slice(0, 80));
console.log(ok, 'ok', bad, 'fail');
