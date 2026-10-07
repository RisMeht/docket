/* Photo files live in ./img. Swap any entry for a different file or URL. */
const PH = {
  grilled: 'img/grilled.jpg',
  eggs: 'img/eggs.jpg',
  avocado: 'img/avocado.jpg',
  pancakes: 'img/pancakes.jpg',
  soup: 'img/soup.jpg',
  carbonara: 'img/carbonara.jpg',
  friedrice: 'img/friedrice.jpg',
  bolognese: 'img/bolognese.jpg',
  padthai: 'img/padthai.jpg',
  curry: 'img/curry.jpg',
  tacos: 'img/tacos.jpg',
  chili: 'img/chili.jpg',
  risotto: 'img/risotto.jpg',
  salmon: 'img/salmon.jpg',
  steak: 'img/steak.jpg',
  chicken: 'img/chicken.jpg',
  grilledBig: 'img/grilledBig.jpg',
};
const NAME = { grilled: 'Golden Grilled Cheese', eggs: 'Perfect Scrambled Eggs', avocado: 'Avocado Toast', pancakes: 'Fluffy Pancakes', soup: 'Tomato Soup', carbonara: 'Spaghetti Carbonara', friedrice: 'Fried Rice', bolognese: 'Spicy Bolognese', padthai: 'Pad Thai', curry: 'Chicken Curry', tacos: 'Fish Tacos', chili: 'Classic Chili', risotto: 'Mushroom Risotto', salmon: 'Pan-Seared Salmon', steak: 'Butter-Basted Steak', chicken: 'Roasted Chicken' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const img = (id, alt = NAME[id] || '') => `<img src="${PH[id]}" alt="${alt}" loading="lazy" draggable="false">`;
document.querySelectorAll('img[data-ph]').forEach(el => { el.src = PH[el.dataset.ph]; if (!el.alt && NAME[el.dataset.ph]) el.alt = ''; });

/* router hook: the real app already has goTo('signup' | 'login') */
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); if (typeof window.goTo === 'function') window.goTo(a.dataset.go); });

const mark = s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="7" fill="#C6E78B"/><path d="M12 19V10" stroke="#141414" stroke-width="2" stroke-linecap="round"/><path d="M12 13c-3 0-4.5-2-4.5-4.5C10.5 8.5 12 10 12 13Z" fill="#141414"/><path d="M12 11c2.6 0 4-1.8 4-4-2.6 0-4 1.6-4 4Z" fill="#141414"/></svg>`;
document.querySelectorAll('[data-mark]').forEach(el => el.innerHTML = mark(el.dataset.mark));
const CHECK = (s = 12, w = 3) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg>`;

/* ---------- hero ---------- */
$('#faces').innerHTML = ['grilled', 'eggs', 'carbonara', 'curry'].map(id => img(id, '')).join('');
$('#orbit').innerHTML = [['carbonara', 20], ['tacos', 110], ['pancakes', 200], ['curry', 290]].map(([id, a]) => `<div class="orb" style="--a:${a}deg">${img(id, '')}</div>`).join('');
const ic = p => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
$('#cats').innerHTML = [
  ['Breakfast', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'],
  ['Lunch', '<path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M9 7c0-1.500 1-1.500 1-3M14 7c0-1.500 1-1.500 1-3"/>'],
  ['Dinner', '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M17 21V3c-2 1-3 4-3 8h3"/>'],
  ['Snacks', '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="14" cy="10" r="1" fill="currentColor"/><circle cx="11" cy="15" r="1" fill="currentColor"/>'],
  ['Dessert', '<path d="M5 20h14M6 20l1.500-8h9L18 20M9 12c0-3 1.500-5 3-5s3 2 3 5"/>'],
  ['More', '<rect x="4" y="4" width="6" height="6" rx="1.500"/><rect x="14" y="4" width="6" height="6" rx="1.500"/><rect x="4" y="14" width="6" height="6" rx="1.500"/><rect x="14" y="14" width="6" height="6" rx="1.500"/>'],
].map(([n, p], i) => `<div class="cat ${i === 5 ? 'on' : ''}">${ic(p)}${n}</div>`).join('');
$('#trending').innerHTML = [['grilled', '12 min · Seedling'], ['friedrice', '25 min · Sprout']].map(([id, m], i) => `<div class="tcard">${img(id)}<button class="heart" type="button" aria-label="Save recipe" aria-pressed="${i === 0}"><svg width="12" height="12" viewBox="0 0 24 24" stroke-width="2.6" stroke-linejoin="round"><path d="M12 21s-8-5.200-8-11a4.600 4.600 0 0 1 8-3 4.600 4.600 0 0 1 8 3c0 5.800-8 11-8 11Z"/></svg></button><span class="tname">${NAME[id]}<small>${m}</small></span></div>`).join('');
document.querySelectorAll('.heart').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));

/* mouse parallax on the device + glass specular light */
const hero = $('#hero'), device = $('#device'); let tx = 0, ty = 0, cx = 0, cy = 0;
if (matchMedia('(pointer: fine)').matches && !still) {
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width) * 2 - 1; ty = ((e.clientY - r.top) / r.height) * 2 - 1; });
  hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; });
  (function loop() { cx += (tx - cx) * .07; cy += (ty - cy) * .07; device.style.setProperty('--rx', cx.toFixed(3)); device.style.setProperty('--ry', cy.toFixed(3)); requestAnimationFrame(loop); })();
}
document.addEventListener('pointermove', e => { const g = e.target.closest && e.target.closest('.glass'); if (!g) return; const r = g.getBoundingClientRect(); g.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); g.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%'); });
const nav = $('#nav'); addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 40), { passive: true });

/* ---------- features ---------- */
$('#mosaic').innerHTML = ['eggs', 'grilled', 'avocado', 'pancakes', 'soup', 'carbonara'].map((id, i) => `<div style="--i:${i}">${img(id)}</div>`).join('');
$('#week').innerHTML = ['M','T','W','T','F','S','S'].map((d, i) => `<div class="day ${i < 5 ? 'on' : i === 5 ? 'today' : ''}" style="--i:${i}"><i>${CHECK(12, 3.2)}</i>${d}</div>`).join('');
const flame = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12.6 2.2c.3 2.6-.9 4-2.2 5.4C9 9 7.5 10.4 7.5 13a4.5 4.5 0 0 0 9 0c0-1.2-.4-2.1-.9-3 .9.2 1.9 1 2.4 2.2.1-1.2.1-2.3-.4-3.5-.7-1.8-2.3-3.1-3.4-4.3-.6-.7-1.2-1.4-1.6-2.2Z"/></svg>';
$('#badges').innerHTML = [['First Bite', CHECK(14, 3)], ['Three in a Row', flame], ['One Week Strong', flame]].map(([n, i], k) => `<div class="badge" style="--i:${k}"><i>${i}</i>${n}</div>`).join('');
$('#board').innerHTML = [['Maya R.', 'carbonara', '860 XP'], ['Jonas K.', 'tacos', '790 XP'], ['You', 'grilled', '720 XP']].map(([n, p, x], i) => `<div class="r ${n === 'You' ? 'me' : ''}" style="--i:${i}">${img(p, '')}<b>${n}</b><span>${x}</span></div>`).join('');

/* ---------- cook along demo ---------- */
const shot = $('#shot'), ol = $('#ol'), toast = $('#toast'), conf = $('#confetti'), tp = $('#tp'), tt = $('#tt');
conf.innerHTML = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283, d = 90 + Math.random() * 130; return `<s style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d * .8 - 20).toFixed(0)}px;--r:${(Math.random() * 540 - 270).toFixed(0)}deg;--dl:${(Math.random() * .15).toFixed(2)}s;background:${['#C6E78B', '#FFC19B', '#fff', '#E5484D'][i % 4]}"></s>`; }).join('');
const steps = [...ol.children]; let phase = 0, cookTimer = null;
function paint() {
  steps.forEach((li, i) => { li.classList.toggle('on', i === phase); li.classList.toggle('done', i < phase); });
  const p = Math.min(1, phase / 3), left = Math.round(480 * (1 - p)), m = Math.floor(left / 60), s = String(left % 60).padStart(2, '0');
  tt.textContent = m + ':' + s; tp.style.transition = 'stroke-dashoffset 2.4s linear'; tp.style.strokeDashoffset = 125.7 * (1 - p);
}
function tick() {
  phase++;
  if (phase === 3) { steps.forEach(li => { li.classList.remove('on'); li.classList.add('done'); }); tt.textContent = '0:00'; tp.style.strokeDashoffset = 0; toast.classList.add('show'); conf.classList.remove('go'); void conf.offsetWidth; conf.classList.add('go'); }
  else if (phase > 3) { phase = 0; toast.classList.remove('show'); conf.classList.remove('go'); tp.style.transition = 'none'; tp.style.strokeDashoffset = 125.7; paint(); }
  else paint();
}
function startCook() { if (cookTimer || still) return; shot.classList.add('run'); paint(); cookTimer = setInterval(tick, 2600); }
function stopCook() { clearInterval(cookTimer); cookTimer = null; shot.classList.remove('run'); }
new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? startCook() : stopCook()), { threshold: .4 }).observe(shot);
if (still) { phase = 2; paint(); }

/* ---------- levels ---------- */
const LV = [
  ['Seedling', 0, 'Everyday basics: eggs, toast, and simple sides.', ['eggs', 'grilled', 'avocado']],
  ['Sprout', 180, 'Building confidence with pastas, stir-fries, and weeknight wins.', ['friedrice', 'bolognese', 'carbonara']],
  ['Sprig', 360, 'Weeknight mains: curries, tacos, and one-pot meals.', ['curry', 'tacos', 'chili']],
  ['Bloom', 540, 'Dinner-party starters like risotto and fish.', ['risotto', 'salmon', 'padthai']],
  ['Harvest', 720, 'Showpiece mains: roasts, braises, and layered bakes.', ['chicken', 'steak', 'salmon']],
  ['Sage', 900, 'Master-level dishes, confit and beyond.', ['steak', 'risotto', 'chicken']],
];
$('#lvList').innerHTML = LV.map(([n, xp, d, ex], i) => `<div class="lv-row"><span class="n">0${i + 1}</span><div><h3>${n}</h3><span class="xp">from ${xp} XP</span></div><p>${d}</p><div class="thumbs">${ex.map((id, k) => img(id).replace('<img', `<img style="--rot:${(k - 1) * 6}deg"`)).join('')}</div></div>`).join('');

/* ---------- dish marquee ---------- */
const lvOf = id => (LV.find(l => l[3].includes(id)) || LV[0])[0];
const card = id => `<div class="dc">${img(id)}<div class="cap glass dark"><b>${NAME[id]}</b><small>${lvOf(id)}</small></div></div>`;
const A = ['grilled', 'carbonara', 'curry', 'salmon', 'pancakes', 'chili', 'risotto', 'tacos'], B = ['eggs', 'friedrice', 'steak', 'soup', 'padthai', 'chicken', 'bolognese', 'avocado'];
$('#trackA').innerHTML = [...A, ...A].map(card).join(''); $('#trackB').innerHTML = [...B, ...B].map(card).join('');

/* ---------- plans ---------- */
const P = [
  ['Seedling', 'Free', '', 'Everything you need to start climbing.', ['One suggested dish at a time', 'Full recipe path, Seedling to Sage', 'Streaks, XP and badges', 'Progress saved to your profile'], 'Start free', 'btn-line', false],
  ['Sprout+', '$4.99', '/mo', 'For cooks who want to move at their own pace.', ['Everything in Seedling', 'Unlock any level immediately', 'Adjust ingredient yields on every recipe', 'Ad-free, always'], 'Get Sprout+', 'btn-white', true],
  ['Vintner Pro', '$9.99', '/mo', 'For the ones cooking dinner parties on a Tuesday.', ['Everything in Sprout+', 'Upload and track your own recipes', 'Priority recipe requests', 'Early access to new dishes'], 'Get Vintner Pro', 'btn-line', false],
];
$('#plansEl').innerHTML = P.map(([n, p, per, d, f, cta, bc, feat], i) => `<article class="plan rv ${feat ? 'feat' : ''}" style="--d:${i * .08}s"><div class="top">${n}${feat ? '<span class="pop">Most popular</span>' : ''}</div><div><div class="price">${p}<span>${per}</span></div><p class="d">${d}</p></div><ul>${f.map(x => `<li><i>${CHECK(11, 3.4)}</i>${x}</li>`).join('')}</ul><a class="btn ${bc}" href="#signup" data-go="signup">${cta}</a></article>`).join('');

/* ---------- reveal + count-up ---------- */
function count(el) { const to = +el.dataset.count, t0 = performance.now(), d = 1400; (function f(t) { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e); if (p < 1) requestAnimationFrame(f); })(t0); }
const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; e.target.classList.add('in'); e.target.querySelectorAll('[data-count]').forEach(c => still ? c.textContent = c.dataset.count : count(c)); io.unobserve(e.target); }), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.rv').forEach(el => io.observe(el));
