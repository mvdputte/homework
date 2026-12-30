// De ophaler: leest alle bronnen uit sources.json en schrijft de menu's voor de app.
// Gebruik:  node ophaler/ophalen.mjs
// Opties:   --tijd=50           zoveel seconden zoeken naar duur en leestijd
//           --uit="NOS,BBC World"  doe alsof deze nieuwsbronnen kapot zijn (test)
//           --simuleer=28       test zonder internet of er genoeg voorraad is
//           --droog             niets wegschrijven
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const MAP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || true]; }));
const lees = (f, leeg) => { try { return JSON.parse(fs.readFileSync(path.join(MAP, f), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return leeg; throw new Error(`${f} is niet leesbaar: ${e.message}`); } };
const schrijf = (f, o, mooi) => { if (opt.droog) return; const p = path.join(MAP, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, mooi ? 1 : 0)); };

const bronnen = lees('sources.json');
const voorraad = lees('voorraad/voorraad.json', { items: {}, afgekeurd: {}, gebruikt: {}, historie: [] });
const menus = lees('site/data/menus.json', { dagen: {} });
const DAGEN_VOORAF = 7;
const THEMAS = ['romantiseren', 'marketing', 'mindset', 'cultuur', 'maatschappij', 'geld', 'literatuur']; // zondag eerst
const VERWANT = { marketing: ['geld', 'mindset'], mindset: ['romantiseren', 'cultuur'], cultuur: ['literatuur', 'maatschappij'], maatschappij: ['cultuur', 'marketing'], geld: ['marketing', 'maatschappij'], literatuur: ['cultuur', 'romantiseren'], romantiseren: ['mindset', 'literatuur'] };
const KAART = { artikel: 'lees', podcast: 'luister', youtube: 'kijk' };
const DUUR = { lees: [5, 15], luister: [15, 40], kijk: [5, 20] };

/* ---------- hulpjes ---------- */
const datumBE = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plus = (datum, n) => { const d = new Date(datum + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const verschil = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const thema = datum => THEMAS[new Date(datum + 'T12:00:00Z').getUTCDay()];
const hash = s => crypto.createHash('sha1').update(s).digest('hex');
const kans = s => parseInt(hash(s).slice(0, 8), 16) / 0xffffffff;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', euml: 'ë', egrave: 'è', iuml: 'ï', ouml: 'ö', uuml: 'ü' };
const ontcijfer = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
const kaal = s => ontcijfer(ontcijfer(s).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/[\u200b\u00ad\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const kort = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
const slaap = ms => new Promise(r => setTimeout(r, ms));

/* ---------- internet: rustig, hooguit 2 vragen tegelijk per site ---------- */
const UA_FEED = 'HomeworkFeedReader/1.0 (persoonlijke feedlezer)', UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const actief = new Map();
async function haal(url, { pogingen = 1, tijd = 25000 } = {}) {
  let host = new URL(url).hostname; if (host.endsWith('substack.com')) host = 'substack';
  const max = host.includes('youtube') ? 2 : host === 'substack' ? 1 : 2;
  while ((actief.get(host) ?? 0) >= max) await slaap(60);
  actief.set(host, (actief.get(host) ?? 0) + 1);
  try {
    for (let i = 0; ; i++) {
      let status = 0;
      try {
        const r = await fetch(url, { headers: { 'user-agent': host.includes('youtube') ? UA : UA_FEED, 'accept-language': 'en,nl;q=0.8', cookie: host.includes('youtube') ? 'SOCS=CAI' : '' }, redirect: 'follow', signal: AbortSignal.timeout(tijd) });
        status = r.status; const tekst = await r.text();
        if (r.ok) return { status, tekst, url: r.url };
      } catch { /* time-out of geen verbinding */ }
      if (i >= pogingen) return { status, tekst: '', url };
      await slaap(1200 * (i + 1));
    }
  } finally { if (host === 'substack') await slaap(250); actief.set(host, actief.get(host) - 1); }
}
async function parallel(lijst, n, fn) { const rij = [...lijst]; await Promise.all(Array.from({ length: n }, async () => { while (rij.length) await fn(rij.shift()); })); }

/* ---------- feeds lezen ---------- */
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i')); return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim() : ''; };
const seconden = s => /^[\d:]+$/.test(s) ? s.split(':').reduce((a, b) => a * 60 + +b, 0) : 0;
function leesFeed(xml) {
  return (xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? []).map(x => {
    const links = [...x.matchAll(/<link\b([^>]*)>/gi)].map(m => m[1]);
    const alt = links.find(l => /rel="alternate"/.test(l)) ?? links.find(l => /href=/.test(l) && !/rel="(self|enclosure)"/.test(l));
    const url = ontcijfer(tag(x, 'link') || alt?.match(/href="([^"]+)"/)?.[1] || '');
    const vol = tag(x, 'content:encoded') || tag(x, 'content');
    const d = Date.parse(kaal(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'dc:date') || tag(x, 'updated')));
    return {
      titel: kaal(tag(x, 'title')), url, gids: kaal(tag(x, 'guid') || tag(x, 'id')), datum: Number.isFinite(d) ? new Date(d).toISOString() : '',
      tekst: kaal(tag(x, 'description') || tag(x, 'summary') || tag(x, 'media:description') || tag(x, 'itunes:summary') || vol).slice(0, 700),
      woorden: vol ? kaal(vol).split(' ').length : 0,
      preview: />\s*Read more\s*<\/a>\s*<\/p>\s*$/i.test(ontcijfer(vol)),
      sec: seconden(tag(x, 'itunes:duration')), soort: tag(x, 'itunes:episodeType').toLowerCase(),
      labels: [...x.matchAll(/<(?:category|vrtns:nstag)[^>]*>([\s\S]*?)<\//gi)].map(m => kaal(m[1].replace(/<!\[CDATA\[|\]\]>/g, '')))
    };
  }).filter(i => i.titel);
}
const netjes = u => { try { const x = new URL(u); if (!/^https?:$/.test(x.protocol)) return ''; x.protocol = 'https:'; for (const k of [...x.searchParams.keys()]) if (/^(utm_|at_|maca|traffic_source|ref$|source$)/.test(k)) x.searchParams.delete(k); return x.href; } catch { return ''; } };

/* ---------- filters ---------- */
const NIET = /\b(trailer|teaser|sneak peek|giveaway|open thread|sponsored|gesponsord|advertorial|transcript|announcement|coming soon|re-?run|best of|q&a|ama|this week|deze week|week curriculum|lit hub (daily|weekly)|na de bel|voor de bel|holiday special|live show|livestream|webinar|bonus|actuawebinar|most (popular|read)|meest gelezen)\b/i;
const VERVOLG = /\b(part|pt\.?|deel)\s*(2|3|4|two|three|ii|iii|twee|drie)\b/i;
const SEIZOEN = /\b(christmas|xmas|kerst\w*|holidays?|thanksgiving|halloween|black friday|santa|sinterklaas|new year\w*|nieuwjaar\w*|goede voornemens|year in review|jaaroverzicht)\b/i;
const KOOPTIP = /\b(stock picks?|stocks? to buy|buy now|kooptips?|koersdoel|koopwaardig\w*|topaandelen|beste aandelen|aandelen om|crypto|bitcoin|wall street:)\b/i;
const VSREGELS = /\b(401\(?k\)?|403\(?b\)?|roth|iras?|medicare|medicaid|social security|irs|529|hsa|tax(es)?|student loans?|fico|retire(ment)?|pension)\b/i;
function geschikt(it, dag) {
  const [a, b] = DUUR[it.kaart]; if (!(it.min >= a && it.min <= b)) return false;
  const oud = it.datum ? verschil(dag, it.datum.slice(0, 10)) : 999, bron = bronBij.get(it.bronId);
  if (!bron || (bron.maxDagen && oud > bron.maxDagen)) return false;
  if (SEIZOEN.test(it.titel) && !(/new year|nieuwjaar|voornemens|review|overzicht/i.test(it.titel) ? dag.slice(5) >= '12-26' || dag.slice(5) <= '01-12' : dag.slice(5) >= '12-01' && dag.slice(5) <= '12-26')) return false;
  const jaar = it.titel.match(/\b(20[12]\d)\b/)?.[1]; if (jaar && +jaar < +dag.slice(0, 4) && oud > 30) return false;
  return true;
}
const past = (titel, tekst, t) => bronnen.trefwoorden[t].some(w => new RegExp(`(^|[^a-z])${w}${w.length <= 4 ? '(s|ed|ing|ists?)?([^a-z]|$)' : ''}`, 'i').test(titel));

/* ---------- bronnen voor lees, luister, kijk ---------- */
const bronId = b => `${KAART[b.type]}:${b.naam}`;
const leer = bronnen.leerbronnen.filter(b => b.aan && KAART[b.type]);
const bronBij = new Map(leer.map(b => [bronId(b), b]));
const verslag = { fouten: [], nieuw: 0 };

// extraThemas in sources.json: alleen als de titel een trefwoord van dat thema bevat
const metExtra = (b, r) => [...b.themas, ...(b.extraThemas ?? []).filter(t => past(r.titel, r.tekst, t))];
function bewaar(b, r, min, wachtrij) {
  const kaart = KAART[b.type]; if (r.preview || NIET.test(r.titel) || VERVOLG.test(r.titel) || r.soort === 'trailer' || r.soort === 'bonus') return;
  const url = netjes(r.url); if (!url && kaart !== 'luister') return;
  const id = kaart[0] + hash(kaart === 'luister' ? b.naam + (r.gids || r.titel) : url.replace(/[?#].*/, m => kaart === 'kijk' ? m : '')).slice(0, 14);
  if (voorraad.items[id] || voorraad.afgekeurd[id] || voorraad.gebruikt[id]) return;
  if (b.themas.includes('geld') && (KOOPTIP.test(r.titel) || (b.vs && VSREGELS.test(r.titel)))) return;
  if (b.maxDagen && r.datum && Date.now() - Date.parse(r.datum) > b.maxDagen * 864e5) return;
  const themas = b.trefwoordenNodig ? b.themas.filter(t => past(r.titel, r.tekst, t)) : metExtra(b, r); if (!themas.length) return;
  const it = { id, kaart, bronId: bronId(b), bron: b.naam, taal: b.taal, themas, titel: r.titel, url, tekst: kort(r.tekst.replace(/https?:\/\/\S+/g, '').trim(), 260), datum: r.datum, min };
  if (b.vs) it.vs = true; if (b.opinie) it.opinie = true;
  if (min) opslaan(it); else wachtrij.push(it);
}
function opslaan(it) { const [a, b] = DUUR[it.kaart]; if (it.min >= a && it.min <= b) { voorraad.items[it.id] = it; verslag.nieuw++; } else voorraad.afgekeurd[it.id] = datumBE(); }

// Een overzichtspagina van YouTube toont tot 100 video's met hun duur: één vraag in plaats van honderd.
async function leesOverzicht(url) {
  const h = (await haal(url, { pogingen: 1 })).tekst, uit = [], tekst = s => { try { return JSON.parse('"' + s + '"'); } catch { return s; } };
  for (const s of h.split('"lockupViewModel":').slice(1)) { const id = s.match(/"contentId":"([\w-]{11})"/)?.[1], titel = s.match(/"title":\{"content":"((?:[^"\\]|\\.)*)"/)?.[1], duur = s.match(/"text":"((?:\d+:)?\d+:\d\d)"/)?.[1]; if (id && titel && duur) uit.push({ id, titel: tekst(titel), sec: seconden(duur) }); }
  for (const s of h.split('"playlistVideoRenderer":').slice(1)) { const id = s.match(/"videoId":"([\w-]{11})"/)?.[1], titel = s.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1], sec = +s.match(/"lengthSeconds":"(\d+)"/)?.[1]; if (id && titel && sec) uit.push({ id, titel: tekst(titel), sec }); }
  return uit;
}
const videoUrl = id => 'https://www.youtube.com/watch?v=' + id;
async function leesVideos(b, feed) {
  const duur = new Map(), gelezen = voorraad.overzichten ??= {}, nu = datumBE();
  const kent = r => { const id = videoId(r.url), k = 'k' + hash(videoUrl(id)).slice(0, 14); return voorraad.items[k] || voorraad.afgekeurd[k] || voorraad.gebruikt[k]; };
  const kanaal = b.url.match(/channel_id=(UC[\w-]{22})/)?.[1], extra = [];
  if (kanaal && feed.some(r => !kent(r)) && gelezen[kanaal] !== nu) { const l = await leesOverzicht(`https://www.youtube.com/channel/${kanaal}/videos`); if (l.length) gelezen[kanaal] = nu; else verslag.fouten.push(bronId(b) + ' (duur niet leesbaar)'); l.forEach(x => { duur.set(x.id, x.sec); extra.push([x, b.themas]); }); }
  for (const [id, themas] of Object.entries(b.lijsten ?? {})) if (!gelezen[id] || verschil(nu, gelezen[id]) >= 30) { const l = await leesOverzicht('https://www.youtube.com/playlist?list=' + id); if (l.length) gelezen[id] = nu; l.forEach(x => { duur.set(x.id, x.sec); extra.push([x, themas.split(' '), true]); }); }
  // eerst de lijsten (thema staat vast), dan de feed met beschrijving, dan de rest van het overzicht
  const uitleg = new Map(feed.map(r => [videoId(r.url), r]));
  for (const [x, themas, vast] of extra.sort((p, q) => !!q[2] - !!p[2] || uitleg.has(q[0].id) - uitleg.has(p[0].id))) { const r = uitleg.get(x.id) ?? { titel: x.titel, tekst: '', datum: '', gids: '' }; bewaar({ ...b, themas, trefwoordenNodig: b.trefwoordenNodig && !vast }, { ...r, url: videoUrl(x.id) }, Math.max(1, Math.round(x.sec / 60)), []); }
  verslag.wacht = (verslag.wacht ?? 0) + feed.filter(r => !kent(r)).length;
}
const videoId = u => u.match(/[?&]v=([\w-]{11})/)?.[1];
async function leesBron(b, wachtrij) {
  let urls = [b.url];
  if (b.type === 'youtube') { const c = b.url.match(/channel_id=UC([\w-]{22})/)?.[1]; if (c) urls = ['UULF', 'UULP'].map(x => `https://www.youtube.com/feeds/videos.xml?playlist_id=${x}${c}`); }
  let rij = [];
  if (b.archief && !((voorraad.overzichten ??= {})[b.url] && verschil(datumBE(), voorraad.overzichten[b.url]) < 60)) { urls.push(...[2, 3, 4, 5].map(n => b.url + '?paged=' + n)); voorraad.overzichten[b.url] = datumBE(); }
  let laatsteStatus = 0; for (const u of urls) { const x = await haal(u, { pogingen: 2, tijd: 40000 }); laatsteStatus = x.status; rij.push(...leesFeed(x.tekst)); }
  if (!rij.length && b.type === 'youtube') rij = leesFeed((await haal(b.url, { pogingen: 2 })).tekst);
  if (!rij.length) { verslag.fouten.push(`${bronId(b)} [${laatsteStatus}]`); return; }
  if (b.type === 'youtube') { await leesVideos(b, rij.filter(r => !/\/shorts\//.test(r.url) && !/#shorts?\b/i.test(r.titel) && videoId(r.url))); return; }
  if (b.type === 'podcast') {
    // nieuwste afleveringen plus een vaste greep uit het archief
    const ok = rij.map(r => ({ r, min: Math.round(r.sec / 60) })).filter(x => x.min >= 15 && x.min <= 40);
    for (const x of new Set([...ok.slice(0, 10), ...ok.slice(10).sort((p, q) => kans(p.r.titel) - kans(q.r.titel)).slice(0, 25)])) bewaar(b, x.r, x.min);
  } else for (const r of rij) {
    bewaar(b, r, r.woorden >= 900 ? Math.round(r.woorden / 200) : 0, wachtrij);
  }
}
const betaald = h => /isAccessibleForFree\\?"\s*:\s*\\?"?false/i.test(h);
function telWoorden(h) {
  h = h.replace(/<(script|style|nav|header|footer|aside|form|figure)\b[\s\S]*?<\/\1>/gi, ' ');
  const art = (h.match(/<article\b[\s\S]*?<\/article>/gi) ?? []).sort((a, b) => b.length - a.length)[0];
  const tel = s => (s.match(/<(p|li|blockquote)\b[^>]*>[\s\S]*?<\/\1>/gi) ?? []).map(kaal).join(' ').split(/\s+/).filter(Boolean).length;
  const n = art ? tel(art) : 0; return n > 250 ? n : tel(h);
}
async function meet(it) { // leestijd van een artikel
  const r = await haal(it.url); if (!r.tekst) { if (r.status === 404 || r.status === 410) voorraad.afgekeurd[it.id] = datumBE(); return false; }
  { if (betaald(r.tekst)) { voorraad.afgekeurd[it.id] = datumBE(); return true; } it.min = Math.round(telWoorden(r.tekst) / 200); }
  opslaan(it); return true;
}
async function vulVoorraad() {
  for (const [id, it] of Object.entries(voorraad.items)) if (!bronBij.has(it.bronId) || NIET.test(it.titel)) delete voorraad.items[id]; else if (bronBij.get(it.bronId).extraThemas) it.themas = metExtra(bronBij.get(it.bronId), it);
  const wacht = []; await parallel(leer, 24, b => leesBron(b, wacht));
  // eerlijk verdelen: om de beurt één item per bron, tot de tijd op is
  const per = Map.groupBy(wacht, i => i.bronId), rij = []; for (let i = 0; i < 40; i++) for (const l of per.values()) if (l[i]) rij.push(l[i]);
  const stop = Date.now() + (+opt.tijd || 200) * 1000, mis = {}, tel = {};
  await parallel(rij, 14, async it => { if (Date.now() > stop || (mis[it.bronId] ?? 0) >= 4) return; tel[it.bronId] = 1; if (!await meet(it)) mis[it.bronId] = (mis[it.bronId] ?? 0) + 1; });
  for (const [b, n] of Object.entries(mis)) if (n >= 4) verslag.fouten.push(b + ' (leestijd niet leesbaar)');
  verslag.wacht = (verslag.wacht ?? 0) + rij.length;
  // per bron hooguit 45 items bewaren (120 voor video)
  for (const l of Map.groupBy(Object.values(voorraad.items).filter(i => !voorraad.gebruikt[i.id]), i => i.bronId).values()) l.sort((a, b) => b.datum.localeCompare(a.datum)).slice(l[0].kaart === 'kijk' ? 120 : 45).forEach(i => delete voorraad.items[i.id]);
}

/* ---------- controle vlak voor een item in een menu komt ---------- */
async function leeft(it) {
  if (opt.simuleer) return true;
  if (it.kaart === 'luister') return true; // opent via Spotify zoeken
  if (it.kaart === 'kijk') { const r = await haal(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(it.url)}`, { pogingen: 1 }); return r.status === 200 ? true : r.status >= 400 && r.status < 500 && r.status !== 429 ? false : null; }
  const r = await haal(it.url, { pogingen: 1 }); if (r.status === 200) return !betaald(r.tekst); return r.status === 404 || r.status === 410 ? false : [403, 429].includes(r.status) && it.min ? true : null;
}

/* ---------- menu's samenstellen ---------- */
async function kies(dag, kaart, bezet) {
  const t = thema(dag), H = voorraad.historie.filter(h => h.kaart === kaart && h.dag < dag);
  const laatste = H.filter(h => h.thema === t).slice(-2), favBeurt = laatste.length ? !laatste.at(-1).fav : kans(kaart + t) < 0.5;
  const teVaak = laatste.length === 2 && laatste[0].bronId === laatste[1].bronId ? laatste[0].bronId : null;
  const punten = it => { const recent = H.filter(h => h.bronId === it.bronId).map(h => verschil(dag, h.dag)); const oud = it.datum ? verschil(dag, it.datum.slice(0, 10)) : 999; return recent.reduce((s, d) => s - (d < 9 ? 8 : d < 29 ? 4 : 0), 0) + (oud < 21 ? 2 : oud < 90 ? 1 : 0) + (it.tekst ? 1.5 : 0) + kans(dag + it.id) * 3; };
  const alles = Object.values(voorraad.items).filter(i => i.kaart === kaart && !voorraad.gebruikt[i.id] && geschikt(i, dag)).map(i => [i, punten(i)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const eigen = alles.filter(i => i.themas.includes(t)), fav = i => !!bronBij.get(i.bronId).favoriet, gekozen = [];
  const pak = async (lijst, max, streng) => { for (const i of lijst) { if (gekozen.length >= max) return; if (gekozen.includes(i) || i.weg) continue; if (streng && (bezet.has(i.bron) || gekozen.some(g => g.bronId === i.bronId))) continue; if (!gekozen.length && i.bronId === teVaak) continue; const ok = await leeft(i); if (ok === false) { delete voorraad.items[i.id]; voorraad.afgekeurd[i.id] = datumBE(); } if (!ok) { i.weg = true; continue; } gekozen.push(i); } };
  await pak(eigen.filter(i => fav(i) === favBeurt), 1, true); await pak(eigen, 1, true); await pak(eigen, 1, false);
  await pak(eigen.filter(i => gekozen[0] && fav(i) !== fav(gekozen[0])), 2, true); await pak(eigen, 3, true); await pak(eigen, 3, false);
  if (gekozen.length < 3) { // nooit leeg: reserves van minstens 4 weken terug, dan een verwant thema
    const terug = Object.values(voorraad.items).filter(i => i.kaart === kaart && i.themas.includes(t) && voorraad.gebruikt[i.id]?.reserve && verschil(dag, voorraad.gebruikt[i.id].dag) >= 28 && geschikt(i, dag));
    await pak(terug, 3, false); await pak(alles.filter(i => i.themas.some(x => VERWANT[t].includes(x))), 3, false);
  }
  alles.forEach(i => delete i.weg);
  if (!gekozen.length) return [];
  gekozen.forEach((g, n) => voorraad.gebruikt[g.id] = { dag, reserve: n > 0 }); bezet.add(gekozen[0].bron);
  voorraad.historie.push({ dag, kaart, thema: t, bronId: gekozen[0].bronId, fav: fav(gekozen[0]) });
  return gekozen;
}
const voorApp = ({ id, bron, taal, titel, url, tekst, min, vs, opinie, kaart }) => ({ id, bron, taal, titel, tekst, min, ...(kaart === 'luister' ? {} : { url }), ...(kaart === 'kijk' ? { video: videoId(url) } : {}), ...(vs ? { vs } : {}), ...(opinie ? { opinie } : {}) });

const NAAR = /\b(kill\w*|war|wars|battle|attack\w*|crash\w*|died|dies|dead|death\w*|bomb\w*|murder\w*|earthquake|massacre|execut\w*|terror\w*|suicide|shot|shooting|sank|sinking|casualt\w*|invasion|invaded|troops|army|forces|raid|hostage|genocide|disaster|explosion|fire|flood\w*|tsunami|imprison\w*|garbage|assassin\w*|captur\w*|regiment\w*|rape\w*|rebel\w*|coup|holocaust|nazi)\b/i;
const FIJN = /\b(first|woman|women|art|artist|paint\w*|music\w*|opera|ballet|film|novel|book|publish\w*|museum|discover\w*|invent\w*|premier\w*|queen|theatre|theater|fashion|observe)\b/gi;
async function weetje(dag) {
  const [, m, d] = dag.split('-'), r = await haal(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${m}/${d}`, { pogingen: 2 }); if (!r.tekst) return null;
  const ok = JSON.parse(r.tekst).selected.filter(w => w.pages?.length && !NAAR.test(w.text)).sort((a, b) => (b.text.match(FIJN)?.length ?? 0) - (a.text.match(FIJN)?.length ?? 0))[0]; if (!ok) return null;
  return { jaar: ok.year, tekst: ok.text.replace(/\s*\((pictured|depicted|[^)]* pictured)\)/gi, ''), bron: 'Wikipedia', url: ok.pages[0].content_urls.desktop.page };
}
async function maakMenus(vandaag, aantal) {
  for (let n = 0; n < aantal; n++) {
    const dag = plus(vandaag, n), menu = menus.dagen[dag] ??= { thema: thema(dag) }, bezet = new Set(['lees', 'luister', 'kijk'].filter(k => menu[k]?.length).map(k => menu[k][0].bron));
    for (const kaart of ['kijk', 'lees', 'luister']) {
      // links van de komende dagen opnieuw nakijken
      if (menu[kaart]?.length && n < 3 && !opt.simuleer) { const over = []; for (const i of menu[kaart]) if (await leeft({ ...i, kaart }) !== false) over.push(i); menu[kaart] = over; }
      if ((menu[kaart]?.length ?? 0) >= 1 && (n === 0 || menu[kaart].length >= 3)) continue;
      const over = menu[kaart] ?? [], nieuw = await kies(dag, kaart, bezet); menu[kaart] = [...over, ...nieuw.map(voorApp)].slice(0, 3);
    }
    if (!menu.weetje && !opt.simuleer) menu.weetje = await weetje(dag);
  }
}

/* ---------- nieuws ---------- */
const SPORT = /\b(sport\w*|voetbal\w*|football|soccer|cricket|tennis|formula|formule 1|wielren\w*|cyclocross|veldrijden|darts|rugby|olympi\w*|premier league|champions league|transfer\w*|tournament|goals?|coach|nba|nfl|ski\w*|bbl|motogp)\b/i;
const LIVE = /\b(live|liveblog|live updates|as it happened|in pictures|in beeld|video:|watch:|quiz|podcast|newsletter|nieuwsbrief|horoscoop|weerbericht|het weer|advertor\w*|partner content|deal of the day)\b/i;
const BELGISCH = /\b(belgi\w*|vlaams\w*|vlaanderen|vlaming\w*|wallon\w*|waals\w*|brussel\w*|antwerp\w*|gent|gentse|leuven\w*|mechel\w*|brugge|brugs\w*|hasselt\w*|genk|oostende|kortrijk\w*|aalst\w*|luik\w*|namen|charleroi|henegouwen|limburg\w*|kempen|de wever|vooruit|n-va|cd&v|open vld|groen|pvda|vlaams belang|nmbs|de lijn|stib|mivb|fod|riziv|vdab|zaventem|ieper\w*|roeselare|turnhout|dendermonde|sint-niklaas|vilvoorde|halle)\b/i;
const NAAMSTOP = new Set('The A An In On At Of For With And But How Why What Who When Where Is Are Was Can Will Has Have New After Before From To As By This That It His Her Their More First Last Year Two Three De Het Een Van Voor Met En Maar Hoe Waarom Wat Wie Als Bij Op Uit Naar Ook Nog Geen Niet Meer Nieuwe Dit Die Dat Er Zijn Was Eerste Man Vrouw Women World Europe European Zo Al Na Door Over Minister Premier President'.split(' '));
const onderwerp = i => new Set([...(i.titel + '. ' + i.tekst.slice(0, 160)).matchAll(/(?<![\p{L}])\p{Lu}[\p{L}’'-]{2,}/gu)].map(m => m[0]).filter(w => !NAAMSTOP.has(w)).map(w => w.toLowerCase().replace(/[’'-].*$/, '').slice(0, 5)));
const woorden = s => new Set(s.toLowerCase().match(/\p{L}{6,}/gu) ?? []);
function zelfde(a, b) { let n = 0; const A = onderwerp(a), B = onderwerp(b), ta = onderwerp({ titel: a.titel, tekst: '' }), tb = onderwerp({ titel: b.titel, tekst: '' }); for (const w of A) if (B.has(w)) n++; for (const w of ta) if (tb.has(w)) return true; let k = 0; const wb = woorden(b.titel); for (const w of woorden(a.titel)) if (wb.has(w)) k++; return n >= 2 || k >= 2; }
async function maakNieuws() {
  const uit = new Set(String(opt.uit ?? '').split(',').map(s => s.trim())), B = bronnen.nieuws.filter(b => b.aan && b.type === 'nieuws'), kandidaten = [];
  await Promise.all(B.map(async b => {
    const rij = uit.has(b.naam) ? [] : leesFeed((await haal(b.url, { pogingen: 1, tijd: 15000 })).tekst); if (!rij.length) { verslag.fouten.push('nieuws:' + b.naam); return; }
    rij.forEach((r, nr) => {
      const url = netjes(r.url), uur = (Date.now() - Date.parse(r.datum)) / 36e5; if (!url || !(uur < 48) || uur < -1) return;
      if (LIVE.test(r.titel) || /\/(live|liveblog|sports?|video|podcasts?|gallery)\//.test(url) || SPORT.test(r.titel + ' ' + r.labels.join(' ')) || /\/liveblog\//.test(r.gids)) return;
      if (b.naam === 'VRT NWS' && !r.tekst) return; // liveblogs van VRT hebben geen beschrijving
      const regio = b.regio === 'België' && b.naam === 'VRT NWS' && !BELGISCH.test(r.titel + ' ' + r.tekst.slice(0, 300)) ? 'Wereld' : b.regio;
      kandidaten.push({ id: 'n' + hash(url).slice(0, 14), bron: b.naam, taal: b.taal, regio, titel: r.titel, tekst: kort(r.tekst, 180), url, datum: r.datum, uur, nr, reserve: !!b.enkelReserve, vers: uur < 24 });
    });
  }));
  // verse stukken eerst, dan de volgorde die de redactie zelf koos
  kandidaten.sort((a, b) => a.reserve - b.reserve || b.vers - a.vers || a.nr - b.nr);
  const gekozen = [], kapot = new Set();
  const pak = async (test, maxPerBron) => { for (const k of kandidaten) { if (gekozen.includes(k) || kapot.has(k) || !test(k) || gekozen.filter(g => g.bron === k.bron).length >= maxPerBron || gekozen.some(g => zelfde(g, k))) continue; const r = await haal(k.url, { pogingen: 1, tijd: 12000 }); if (r.status !== 200 || betaald(r.tekst)) { kapot.add(k); continue; } gekozen.push(k); return true; } return false; };
  const BE = k => k.regio === 'België', W = k => k.regio === 'Wereld';
  await pak(k => BE(k), 1); await pak(W, 1); await pak(k => !BE(k), 1);
  // vijf reserves: ook een tweede Belgisch stuk
  await pak(BE, 2) || await pak(BE, 9);
  for (let max = 1; gekozen.length < 8 && max <= 8; max++) while (gekozen.length < 8 && await pak(() => true, max));
  if (gekozen.length < 3) { console.log('Te weinig nieuws, het vorige nieuws blijft staan'); return null; }
  let podcast = null;
  for (const b of bronnen.nieuws.filter(b => b.aan && b.type === 'nieuwspodcast')) { const r = leesFeed((await haal(b.url, { pogingen: 1 })).tekst)[0]; if (r && Date.now() - Date.parse(r.datum) < 26 * 36e5 && r.sec && r.sec <= 1200 && (!podcast || r.sec < podcast.sec)) podcast = { bron: b.naam, titel: r.titel, min: Math.round(r.sec / 60), sec: r.sec }; }
  if (podcast) delete podcast.sec;
  return { bijgewerkt: new Date().toISOString(), artikels: gekozen.map(({ uur, nr, reserve, ...g }) => g), podcast };
}

/* ---------- de naam uit instellingen.json overnemen ---------- */
function pasNaamToe() {
  const i = lees('site/instellingen.json', null); if (!i?.naam || opt.droog) return; const veilig = s => String(s).replace(/[<>"&]/g, '');
  const m = lees('site/manifest.webmanifest', {}); m.name = i.naam; m.short_name = i.korteNaam; schrijf('site/manifest.webmanifest', m, true);
  const p = path.join(MAP, 'site/index.html'), h = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, h.replace(/<title>[^<]*/, () => '<title>' + veilig(i.naam)).replace(/(apple-mobile-web-app-title" content=")[^"]*/, (_, a) => a + veilig(i.korteNaam)).replace(/(id="naam">)[^<]*/, (_, a) => a + veilig(i.naam)));
}

/* ---------- start ---------- */
const vandaag = opt.vandaag || datumBE();
if (opt.simuleer) {
  const n = +opt.simuleer; await maakMenus(vandaag, n); let gat = 0;
  for (let i = 0; i < n; i++) { const d = plus(vandaag, i); for (const k of ['lees', 'luister', 'kijk']) if ((menus.dagen[d][k]?.length ?? 0) < 3) { gat++; console.log('te weinig:', d, thema(d), k, menus.dagen[d][k]?.length ?? 0); } }
  const ids = Object.values(menus.dagen).flatMap(m => ['lees', 'luister', 'kijk'].map(k => m[k]?.[0]?.id)).filter(Boolean); console.log(`${n} dagen gesimuleerd, ${gat} kaarten met te weinig items, dubbels: ${ids.length - new Set(ids).size}`); process.exit(0);
}
pasNaamToe();
const nieuws = await maakNieuws(); if (nieuws) schrijf('site/data/nieuws.json', nieuws, true);
if (nieuws && opt.droog) for (const a of nieuws.artikels) console.log(` ${a.regio} | ${a.bron} | ${a.titel}`);
if (!opt.enkelnieuws) {
  await vulVoorraad(); await maakMenus(vandaag, DAGEN_VOORAF);
  for (const d of Object.keys(menus.dagen)) if (verschil(vandaag, d) > 7) delete menus.dagen[d];
  menus.bijgewerkt = new Date().toISOString(); menus.dagen = Object.fromEntries(Object.entries(menus.dagen).sort());
  for (const [id, d] of Object.entries(voorraad.afgekeurd)) if (verschil(vandaag, d) > 400) delete voorraad.afgekeurd[id];
  voorraad.historie = voorraad.historie.filter(h => verschil(vandaag, h.dag) < 120);
  // gebruikte items: alleen reserves houden we bij om ooit terug te halen
  for (const [id, g] of Object.entries(voorraad.gebruikt)) if (!g.reserve) delete voorraad.items[id];
  schrijf('voorraad/voorraad.json', voorraad, true); schrijf('site/data/menus.json', menus, true);
}
const vrij = Object.values(voorraad.items).filter(i => !voorraad.gebruikt[i.id] && geschikt(i, vandaag));
if (!opt.enkelnieuws) for (const t of THEMAS) console.log(t.padEnd(13), ['lees', 'luister', 'kijk'].map(k => { const l = vrij.filter(i => i.kaart === k && i.themas.includes(t)); return `${k} ${l.length} (${new Set(l.map(i => i.bronId)).size} bronnen)${l.length < 15 ? ' WEINIG' : ''}`; }).join(' | '));
console.log(`nieuw in voorraad: ${verslag.nieuw}, nog te meten: ${verslag.wacht ?? 0}, nieuws: ${nieuws?.artikels.length ?? 'vorige versie'}`);
if (verslag.fouten.length) console.log('Niet gelukt: ' + verslag.fouten.join(', '));
process.exit(0);
