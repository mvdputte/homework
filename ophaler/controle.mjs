// Controleert de klaargezette menu's: volledig, geen dubbels, juiste duur, geen dode links, niets betalends.
// Gebruik: node ophaler/controle.mjs
import fs from 'node:fs';
const lees = f => JSON.parse(fs.readFileSync(new URL('../site/data/' + f, import.meta.url))), menus = lees('menus.json').dagen, nieuws = lees('nieuws.json');
const vandaag = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date()), dagen = Object.keys(menus).filter(d => d >= vandaag).sort(), fout = [], DUUR = { lees: [5, 15], luister: [15, 40], kijk: [5, 20] }, ids = new Map(), links = [];
if (dagen.length < 7) fout.push(`maar ${dagen.length} dagen klaar`);
for (const d of dagen) for (const [k, [a, b]] of Object.entries(DUUR)) {
  const l = menus[d][k] ?? []; if (l.length < 3) fout.push(`${d} ${k}: ${l.length} items`);
  for (const i of l) { if (ids.has(i.id) || ids.has(i.titel + i.bron)) fout.push(`dubbel: ${i.titel}`); ids.set(i.id); ids.set(i.titel + i.bron); if (i.min < a || i.min > b) fout.push(`duur ${i.min}: ${i.titel}`); if (k !== 'luister') links.push([k, i]); }
}
const n = nieuws.artikels; if (n.length < 3 || !n.some(i => i.regio === 'België') || !n.some(i => i.regio === 'Wereld')) fout.push('nieuws onvolledig'); n.forEach(i => links.push(['nieuws', i]));
let onzeker = 0; const rij = [...links];
await Promise.all(Array.from({ length: 6 }, async () => { while (rij.length) { const [k, i] = rij.shift(); try { const r = await fetch(k === 'kijk' ? 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(i.url) : i.url, { headers: { 'user-agent': 'HomeworkFeedReader/1.0 (persoonlijke feedlezer)' }, signal: AbortSignal.timeout(20000) }); const h = await r.text(); if (r.status === 429 || r.status >= 500) onzeker++; else if (!r.ok) fout.push(`link ${r.status}: ${i.url}`); else if (/isAccessibleForFree\\?"\s*:\s*\\?"?false/i.test(h)) fout.push(`betalend: ${i.url}`); } catch { onzeker++; } } }));
console.log(`${dagen.length} dagen, ${links.length} links nagekeken, ${onzeker} niet te controleren`); console.log(fout.length ? 'PROBLEMEN:\n' + fout.join('\n') : 'Alles in orde'); process.exit(fout.length ? 1 : 0);
