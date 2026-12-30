import { icoon, hartje, sticker, STICKERS } from './tekeningen.js';

/* ---------- vaste gegevens ---------- */
const THEMA = {
  marketing: ['Marketing & business', 'lippenstift'], mindset: ['Zelfvertrouwen, mindset & communicatie', 'spiegel'], cultuur: ['Kunst, cultuur & geschiedenis', 'kader'],
  maatschappij: ['Politiek & maatschappij', 'krant'], geld: ['Geld & investeren', 'handtas'], literatuur: ['Literatuur & muziek', 'platen'], romantiseren: ['Productiviteit, creativiteit & je leven romantiseren', 'kaars']
};
const PER_DAG = ['romantiseren', 'marketing', 'mindset', 'cultuur', 'maatschappij', 'geld', 'literatuur']; // zondag eerst
const KAARTEN = [{ id: 'vandaag', naam: 'Vandaag', ic: 'kop' }, { id: 'lees', naam: 'Lees', ic: 'boek', zand: 1 }, { id: 'luister', naam: 'Luister', ic: 'koptelefoon' }, { id: 'kijk', naam: 'Kijk', ic: 'tv', zand: 1 }];
const TAAL = { nl: 'Nederlands', en: 'Engels' }, SLEUTEL = 'homework';

/* ---------- hulpjes ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const veilig = u => /^https:\/\//.test(u ?? '') ? esc(u) : '#';
const twee = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
const naarDatum = s => { const [j, m, d] = s.split('-').map(Number); return new Date(j, m - 1, d, 12); };
const plus = (s, n) => { const d = naarDatum(s); d.setDate(d.getDate() + n); return iso(d); };
const lang = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('nl-BE', o).format(naarDatum(s));
const uur = d => `${twee(d.getHours())}.${twee(d.getMinutes())} uur`;
const testdag = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('dag') : null;
const vandaagIs = () => testdag || iso(new Date());

/* ---------- geheugen: alleen op dit toestel ---------- */
const leeg = () => ({ v: 1, start: vandaagIs(), dagen: {}, bewaard: [], gezien: {} });
function laad() { try { const s = JSON.parse(localStorage.getItem(SLEUTEL)); if (s?.v === 1) return { ...leeg(), ...s }; } catch { /* onleesbaar: begin opnieuw */ } return leeg(); }
let staat = laad(), dag = vandaagIs(), menus = null, nieuws = null, menuDag = null;
function bewaar() { try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); } catch { meld('Bewaren lukt niet: het geheugen is vol'); } }
const mijn = (d = dag) => staat.dagen[d] ??= { klaar: [], wissel: {}, notitie: '', items: {} };
const isKlaar = k => mijn().klaar.includes(k);

/* ---------- wat staat er op elke kaart ---------- */
const nieuwVoorMij = i => { const g = staat.gezien[i.id]; return !g || g === dag || g === menuDag; };
function keuzes(k) {
  if (k !== 'vandaag') return (menus?.dagen[menuDag]?.[k] ?? []).filter(nieuwVoorMij).map(i => [i]);
  const l = (nieuws?.artikels ?? []).filter(nieuwVoorMij), be = l.filter(i => i.regio === 'België'), w = l.filter(i => i.regio === 'Wereld'), rest = [...l.filter(i => i.regio === 'Nederland'), ...be.slice(1)], uit = [];
  // altijd: één Belgisch stuk, één uit de wereld en één extra
  while (w.length) { const a = w.shift(), b = rest.shift() ?? w.shift(); const drie = [be[0], a, b].filter(Boolean); if (drie.length < 3 && uit.length) break; uit.push(drie); }
  return uit.length ? uit : l.length ? [l.slice(0, 3)] : [];
}
function huidig(k) {
  const m = mijn(); if (isKlaar(k) && m.items[k]) return { items: m.items[k], over: 0 };
  const l = keuzes(k), n = Math.min(m.wissel[k] ?? 0, Math.max(0, l.length - 1)); return { items: l[n] ?? [], over: l.length - 1 - n };
}
const spotify = i => 'https://open.spotify.com/search/' + encodeURIComponent(`${i.titel} ${i.bron}`.replace(/[|#/]/g, ' ').replace(/\s+/g, ' ').slice(0, 120)) + '/episodes';
const adres = i => i.url || spotify(i);
const link = (tekst, u, klas = '') => `<a ${klas ? `class="${klas}"` : ''} href="${veilig(u)}" target="_blank" rel="noopener">${tekst}</a>`;

/* ---------- kaarten tekenen ---------- */
function wanneer(s) { const d = new Date(s); if (isNaN(d)) return ''; const x = iso(d); return `${x === iso(new Date()) ? 'vandaag' : x === plus(iso(new Date()), -1) ? 'gisteren' : lang(x, { day: 'numeric', month: 'long' })} om ${uur(d)}`; }
function vandaagKaart(items) {
  const w = menus?.dagen[dag]?.weetje, p = nieuws?.podcast, vers = p && nieuws && Date.now() - Date.parse(nieuws.bijgewerkt) < 864e5;
  const dagTekst = lang(dag, { day: 'numeric', month: 'long' });
  return `${items.length ? `<ul class="nieuws">${items.map(i => `<li><p class="bron"><strong>${esc(i.bron)}</strong>, ${esc(i.regio)}, ${wanneer(i.datum)}</p><h3>${link(esc(i.titel), i.url)}</h3>${i.tekst ? `<p class="uitleg kort">${esc(i.tekst)}</p>` : ''}</li>`).join('')}</ul>` : '<p class="leeg">Er is nu geen nieuws dat je nog niet zag. Kijk straks nog eens.</p>'}
  ${vers ? `<p class="extra"><strong>Liever luisteren?</strong> ${link(`${esc(p.bron)}, ${p.min} min`, spotify(p))}</p>` : ''}
  ${w ? `<div class="weetje"><h4>Weetje: ${dagTekst} ${esc(w.jaar)}</h4><p>${esc(w.tekst)}</p><small>Bron: ${link(esc(w.bron), w.url)}, in het Engels</small></div>` : ''}
  ${nieuws ? `<p class="vers">Laatst bijgewerkt ${wanneer(nieuws.bijgewerkt)}</p>` : ''}`;
}
function leerKaart(k, i) {
  if (!i) return '<p class="leeg">Voor deze kaart is er vandaag niets nieuws. Geen strafwerk.</p>';
  const extra = [i.opinie && 'Opinie', i.vs && 'Amerikaanse context'].filter(Boolean).map(x => `<span class="label">${x}</span>`).join('');
  const film = k === 'kijk' && /^[\w-]{11}$/.test(i.video ?? '');
  return `<div class="item">${film ? `<button class="film" data-a="speel" data-v="${i.video}" aria-label="Speel af: ${esc(i.titel)}"><img src="https://i.ytimg.com/vi/${i.video}/hqdefault.jpg" alt="" loading="lazy"><i></i></button>` : ''}
  <p class="bron"><strong>${esc(i.bron)}</strong>, ${TAAL[i.taal] ?? ''}, ${esc(i.min)} min ${extra}</p><h3>${film ? esc(i.titel) : link(esc(i.titel), adres(i))}</h3>${i.tekst ? `<p class="uitleg">${esc(i.tekst)}</p>` : ''}
  <p class="open">${k === 'lees' ? link('Lees het artikel', i.url) : k === 'luister' ? link('Luister in Spotify', spotify(i)) : link('Open in YouTube', i.url)}</p></div>`;
}
const isBewaard = items => items.length > 0 && items.every(i => staat.bewaard.some(b => b.id === i.id));
function kaartHtml(kaart, plak) {
  const k = kaart.id, klaar = isKlaar(k), { items, over } = huidig(k), nr = KAARTEN.indexOf(kaart);
  // hooguit de twee recentste stickers tegelijk op het scherm
  const st = klaar && mijn().klaar.slice(-2).includes(k) ? sticker(STICKERS[(naarDatum(dag).getDate() * 4 + nr) % STICKERS.length], plak ? 'plak' : '') : '';
  const bw = isBewaard(items);
  return `<section class="kaart ${kaart.zand ? 'zand' : ''} ${klaar ? 'klaar' : ''}" id="k-${k}" aria-label="${kaart.naam}">${st}
  <header>${icoon(kaart.ic)}<h2>${kaart.naam}</h2>${k === 'vandaag' ? '<span>5 min</span>' : ''}</header>${k === 'vandaag' ? vandaagKaart(items) : leerKaart(k, items[0])}
  <div class="knoppen"><button class="knop vol" data-a="gedaan" data-k="${k}" ${items.length ? '' : 'disabled'}>Gedaan</button><button class="knop" data-a="bewaar" data-k="${k}" aria-pressed="${bw}" ${items.length ? '' : 'disabled'}>${bw ? 'Bewaard' : 'Bewaren'}</button><button class="knop" data-a="anders" data-k="${k}" ${over > 0 ? '' : 'disabled'}>Iets anders</button></div>
  <div class="af"><p>Huiswerk gemaakt, hot girl.</p><button data-a="terug" data-k="${k}">Toch niet</button></div></section>`;
}
function merkGezien(k) { if (isKlaar(k)) return; for (const i of huidig(k).items) staat.gezien[i.id] ??= dag; }
function tekenKaart(k, plak) { merkGezien(k); $('#k-' + k).outerHTML = kaartHtml(KAARTEN.find(x => x.id === k), plak); }

function tekenKop() {
  const t = PER_DAG[naarDatum(dag).getDay()], gedaan = d => (staat.dagen[d]?.klaar.length ?? 0) > 0;
  $('#datum').textContent = lang(dag); $('#thema').textContent = THEMA[t][0]; $('#dagicoon').innerHTML = icoon(THEMA[t][1]);
  const week = Array.from({ length: 7 }, (_, n) => plus(dag, n - 6));
  $('#week').innerHTML = week.map(d => `<li class="${d === dag ? 'nu' : ''} ${d !== dag && !gedaan(d) ? 'mis' : ''}">${icoon(THEMA[PER_DAG[naarDatum(d).getDay()]][1])}${gedaan(d) ? hartje : ''}<span>${lang(d, { weekday: 'short' }).slice(0, 2)}</span></li>`).join('');
  const n = week.filter(gedaan).length, gisteren = plus(dag, -1);
  $('#reeks').textContent = staat.start === dag && !n ? 'Je eerste dag. Eén kaart is al genoeg.' : gisteren >= staat.start && !gedaan(gisteren) && !gedaan(dag) ? 'Geen strafwerk. Vandaag is er gewoon nieuw huiswerk.' : `${n} van de voorbije 7 dagen huiswerk gemaakt.`;
  $('#slot').classList.toggle('toon', mijn().klaar.length === KAARTEN.length);
  $('#advies').hidden = t !== 'geld';
}
function tekenAlles() {
  tekenKop();
  const op = menus && menuDag !== dag; $('#bericht').hidden = !(op || !menus);
  $('#bericht').textContent = !menus ? 'Het menu laden lukt niet. Controleer je verbinding en open de app opnieuw.' : menuDag ? `Het menu van vandaag is nog onderweg. Dit is dat van ${lang(menuDag)}.` : 'Het eerste menu is nog onderweg. Kom straks even terug.';
  KAARTEN.forEach(k => merkGezien(k.id));
  $('#kaarten').innerHTML = KAARTEN.map(k => kaartHtml(k)).join(''); $('#n').value = mijn().notitie; bewaar();
}

/* ---------- knoppen op de kaarten ---------- */
$('#kaarten').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const { a, k } = b.dataset, m = mijn();
  if (a === 'speel') { b.outerHTML = `<div class="film"><iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.v}?autoplay=1&playsinline=1&rel=0" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`; return; }
  if (a === 'gedaan' && !isKlaar(k)) { m.items[k] = huidig(k).items; m.klaar.push(k); const vorige = m.klaar.at(-3); tekenKaart(k, true); if (vorige) tekenKaart(vorige); tekenKop(); }
  if (a === 'terug') { m.klaar = m.klaar.filter(x => x !== k); delete m.items[k]; tekenKaart(k); m.klaar.slice(-2).forEach(x => tekenKaart(x)); tekenKop(); }
  if (a === 'anders') { m.wissel[k] = (m.wissel[k] ?? 0) + 1; tekenKaart(k); }
  if (a === 'bewaar') {
    const items = huidig(k).items, al = isBewaard(items);
    staat.bewaard = staat.bewaard.filter(x => !items.some(i => i.id === x.id)); if (!al) { staat.bewaard.unshift(...items.map(i => ({ ...i, kaart: k, op: dag }))); meld('Bewaard in je schriftje'); }
    b.setAttribute('aria-pressed', String(!al)); b.textContent = al ? 'Bewaren' : 'Bewaard';
  }
  bewaar();
});
$('#n').addEventListener('input', e => { mijn().notitie = e.target.value.slice(0, 5000); bewaar(); });

/* ---------- mijn schriftje ---------- */
function tekenSchrift() {
  $('#bewaard').innerHTML = staat.bewaard.length ? staat.bewaard.map(i => `<li><p class="bron"><strong>${esc(i.bron)}</strong>${i.min ? `, ${esc(i.min)} min` : ''}</p><h3>${link(esc(i.titel), adres(i))}</h3><button data-weg="${esc(i.id)}">Verwijderen</button></li>`).join('') : '<li class="leeg">Nog niets bewaard. Tik op een kaart op Bewaren.</li>';
  const rij = []; for (let d = mijn().klaar.length || mijn().notitie ? dag : plus(dag, -1), n = 0; d >= staat.start && n < 120; d = plus(d, -1), n++) rij.push(d);
  $('#dagen').innerHTML = rij.length ? rij.map(d => {
    const m = staat.dagen[d], klaar = m?.klaar ?? [], t = PER_DAG[naarDatum(d).getDay()];
    return `<li>${icoon(THEMA[t][1])}<div><h3>${lang(d)}</h3><p class="bron">${THEMA[t][0]}</p>${klaar.length ? `<ul class="gemaakt">${klaar.map(k => `<li>${k === 'vandaag' ? 'Het nieuws gelezen' : m.items[k]?.[0] ? link(esc(m.items[k][0].titel), adres(m.items[k][0])) : KAARTEN.find(x => x.id === k)?.naam ?? ''}</li>`).join('')}</ul>` : '<p>Geen strafwerk. Morgen nieuw huiswerk.</p>'}${m?.notitie ? `<blockquote>${esc(m.notitie)}</blockquote>` : ''}</div></li>`;
  }).join('') : '<li class="leeg">Hier komen je voorbije dagen en je notities.</li>';
}
$('#bewaard').addEventListener('click', e => { const id = e.target.closest('[data-weg]')?.dataset.weg; if (!id) return; staat.bewaard = staat.bewaard.filter(i => i.id !== id); bewaar(); tekenSchrift(); });

/* ---------- back-up ---------- */
$('#export').onclick = async () => {
  const f = new File([JSON.stringify(staat, null, 1)], `homework-backup-${dag}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') meld('Exporteren lukt niet'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); meld('Back-up gemaakt');
};
$('#import').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const n = JSON.parse(await f.text()), D = /^\d{4}-\d\d-\d\d$/; if (n?.v !== 1 || typeof n.dagen !== 'object' || !Array.isArray(n.bewaard)) throw 0;
    // samenvoegen: er gaat nooit iets verloren dat al op dit toestel staat
    for (const [d, x] of Object.entries(n.dagen)) {
      if (!D.test(d) || !Array.isArray(x?.klaar)) continue; const m = mijn(d);
      for (const k of x.klaar) if (KAARTEN.some(q => q.id === k) && !m.klaar.includes(k)) { m.klaar.push(k); if (Array.isArray(x.items?.[k])) m.items[k] = x.items[k]; }
      const t = String(x.notitie ?? ''); if (t && !m.notitie.includes(t)) m.notitie = m.notitie && !t.includes(m.notitie) ? m.notitie + '\n' + t : t;
    }
    for (const i of n.bewaard) if (i?.id && !staat.bewaard.some(b => b.id === i.id)) staat.bewaard.push(i);
    for (const [id, d] of Object.entries(n.gezien ?? {})) if (D.test(d)) staat.gezien[id] ??= d; if (D.test(n.start) && n.start < staat.start) staat.start = n.start;
    bewaar(); tekenAlles(); tekenSchrift(); meld('Je back-up is teruggezet');
  } catch { meld('Dit is geen back-up van deze app'); }
};

/* ---------- navigatie en start ---------- */
let klok; function meld(t) { const m = $('#melding'); m.textContent = t; m.classList.add('toon'); clearTimeout(klok); klok = setTimeout(() => m.classList.remove('toon'), 2400); }
function toon(s) { $('#scherm-vandaag').hidden = s !== 'vandaag'; $('#scherm-schrift').hidden = s === 'vandaag'; for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.s === s); if (s !== 'vandaag') tekenSchrift(); scrollTo(0, 0); }
document.querySelector('nav').onclick = e => { const s = e.target.closest('button')?.dataset.s; if (s) toon(s); };
const haal = async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); return r.json(); };
let geladen = 0;
async function start() {
  dag = vandaagIs(); const [m, n, i] = await Promise.allSettled([haal('data/menus.json'), haal('data/nieuws.json'), haal('instellingen.json')]);
  if (m.value) menus = m.value; if (n.value) nieuws = n.value; if (i.value?.naam) { $('#naam').textContent = i.value.naam; document.title = i.value.naam; }
  menuDag = menus ? (menus.dagen[dag] ? dag : Object.keys(menus.dagen).filter(d => d < dag).sort().at(-1) ?? null) : null;
  // geheugen licht houden: nieuws van vorige week hoeft niet meer onthouden te worden
  for (const [id, d] of Object.entries(staat.gezien)) if (d < plus(dag, id[0] === 'n' ? -7 : -500)) delete staat.gezien[id];
  geladen = Date.now(); tekenAlles();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (vandaagIs() !== dag) { toon('vandaag'); start(); } else if (Date.now() - geladen > 36e5 && !document.querySelector('iframe')) start(); });
navigator.storage?.persist?.(); navigator.serviceWorker?.register('sw.js').catch(() => { });
start();
