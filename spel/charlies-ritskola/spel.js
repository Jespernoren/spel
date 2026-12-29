// =============================================================
//  CHARLIES RITSKOLA ✏️ – rita på riktigt papper, steg för steg som en legoinstruktion
//  Skärmen visar vad som ska ritas härnäst. Man ritar på sitt papper och trycker Fortsätt.
//  På vägen väljer man delar och mönster själv. Skuggningen kommer sist.
//  Klara bilder ger stjärnor, nya titlar, nya världar och ramar till den egna väggen.
//  Bilderna finns i bilder.js.
// =============================================================
import { BILDER, bygg, antalSteg, somD } from './bilder.js';
import { inloggad, sparaRekord } from '../../delat/familj.js';

// ---------- Lätt att leka med ----------
const SPEL_ID = 'charlies-ritskola';
const FARG_NU = '#ff2f8e';        // det nya man ska rita
const FARG_FORUT = '#2b2a3d';     // det man redan ritat
const RITFART = 230;              // hur snabbt linjerna ritas upp (enheter per sekund)
const FAR_HOPPA = 1;              // så många bilder i en värld får vara oritade när nästa värld öppnas
const VARLDAR = [                 // ordningen på ritvägen. ram = belöningen när hela världen är klar
  { namn: 'Pennskogen ✏️', farg: '#fdeec9', bilder: ['fisk', 'regnbage', 'muffin', 'krona'], ram: ['rosa', 'rosa ram'] },
  { namn: 'Blomsterängen 🌸', farg: '#e2f5d6', bilder: ['katt', 'fjaril', 'kanin', 'flicka'], ram: ['regnbage', 'regnbågsram'] },
  { namn: 'Stjärnscenen ⭐', farg: '#ffdfe9', bilder: ['hund', 'portratt', 'ballerina'], ram: ['scen', 'scenram'] },
  { namn: 'Regnbågshavet 🌊', farg: '#d3f0fa', bilder: ['skoldpadda', 'delfin', 'sjojungfru'], ram: ['hav', 'havsram'] },
  { namn: 'Förtrollade skogen 🧚', farg: '#e7defb', bilder: ['uggla', 'enhorning', 'alva'], ram: ['skog', 'skogsram'] },
  { namn: 'Sagoslottet 🏰', farg: '#ffe6b8', bilder: ['slott', 'drake', 'prinsessa'], ram: ['guld', 'guldram'] },
];
const TITLAR = [[0, 'Nybörjare'], [8, 'Klottrare'], [40, 'Skissare'], [80, 'Tecknare'], [125, 'Illustratör'], [170, 'Konstnär'], [215, 'Ritmästare']]; // [stjärnor, titel]

// ---------- Hjälpare ----------
const $ = (id) => document.getElementById(id);
const las = (n, std) => { try { const v = localStorage.getItem(n); return v === null ? std : JSON.parse(v); } catch { return std; } };
const jag = inloggad()?.id || 'charlie';
const NYCKEL = `${SPEL_ID}:${jag}`;
// klara: { bildid: ram }, pagar: { bildid: steg }, val: { bildid: { stegnummer: valt nummer } }, tavlor: samma sak för den senast klara versionen
const spar = { stjarnor: 0, klara: {}, pagar: {}, val: {}, tavlor: {}, ...las(NYCKEL, {}) };
const spara = () => { try { localStorage.setItem(NYCKEL, JSON.stringify(spar)); } catch {} };
const ALLT_OPPET = new URLSearchParams(location.search).has('allt');   // ?allt öppnar alla bilder (för att testa)
const bildMed = (id) => BILDER.find((b) => b.id === id);
const forval = (b) => Object.fromEntries(Array.from({ length: antalSteg(b) }, (_, i) => [i, 0]));   // första valet överallt, för förhandsbilden
const byggda = new Map();   // sparar färdigbyggda bilder så att de går snabbt att visa igen
function minBild(id, till = Infinity) {   // till = 0 ger bilden utan mönster och skuggor (räcker för små bilder)
  const val = spar.tavlor[id] || forval(bildMed(id)), nyckel = id + till + JSON.stringify(val);
  if (!byggda.has(nyckel)) byggda.set(nyckel, bygg(bildMed(id), val, till));
  return byggda.get(nyckel);
}
const lugnt = matchMedia('(prefers-reduced-motion: reduce)').matches;

let svRost = null;
const hittaRost = () => { try { svRost = speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('sv')) || null; } catch {} };
if ('speechSynthesis' in window) { hittaRost(); speechSynthesis.onvoiceschanged = hittaRost; }
const tyst = () => { try { speechSynthesis.cancel(); } catch {} };
function saga(text) {
  tyst();
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'sv-SE'; u.rate = 0.95; if (svRost) u.voice = svRost; speechSynthesis.speak(u); } catch {}
}
let ac;
function ton(f, langd = 0.14, start = 0) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + start;
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + langd);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + langd);
  } catch {}
}

// ---------- Vad är öppet? ----------
const antalKlara = (v) => v.bilder.filter((id) => id in spar.klara).length;
const varldKlar = (v) => antalKlara(v) === v.bilder.length;
const varldOppen = (i) => ALLT_OPPET || i === 0 || (antalKlara(VARLDAR[i - 1]) >= VARLDAR[i - 1].bilder.length - FAR_HOPPA && varldOppen(i - 1));
const titelNr = (s) => TITLAR.findLastIndex(([krav]) => s >= krav);
const nastaBild = () => VARLDAR.flatMap((v, i) => (varldOppen(i) ? v.bilder : [])).find((id) => !(id in spar.klara));
const ramar = () => [['tra', 'träram'], ...VARLDAR.filter(varldKlar).map((v) => v.ram)];

// =============================================================
//  BILDER SOM SVG
// =============================================================
let klippNr = 0;
const strecka = (l, farg, tjock, klass = '') => `<path class="${klass}" d="${somD(l)}" fill="${l.fylld ? farg : 'none'}" stroke="${farg}" stroke-width="${l.tunn ? tjock * 0.45 : tjock}" stroke-linecap="round" stroke-linejoin="round"/>`;
function bildSvg(b, farg = true) {
  const ytor = !farg ? '' : b.farg.map(([form, f, klipp]) => {
    if (!klipp) return `<path d="${somD(form)}Z" fill="${f}"/>`;
    const id = `klipp${++klippNr}`;
    return `<clipPath id="${id}"><path d="${somD(klipp)}Z"/></clipPath><path d="${somD(form)}Z" fill="${f}" clip-path="url(#${id})"/>`;
  }).join('');
  return `<svg viewBox="-8 -8 316 316" role="img" aria-label="${b.namn}">${ytor}${b.steg.flatMap((s) => s.linjer).map((l) => strecka(l, farg ? '#2b2a3d' : '#8d8798', farg ? 3 : 4)).join('')}</svg>`;
}

// =============================================================
//  VYER (telefonens bakåtknapp går till ritvägen, inte ut ur appen)
// =============================================================
const VYER = ['vagen', 'fore', 'rita', 'klar', 'vagg'];
let vy = 'vagen', vaken = null;
function visa(ny) {
  if (vy === 'vagen' && ny !== 'vagen') history.pushState({ vy: 'inne' }, '');
  if (vy === 'rita' && ny !== 'rita') { vaken?.release().catch(() => {}); vaken = null; }
  vy = ny;
  VYER.forEach((v) => { $(v).hidden = v !== ny; });
  const husknapp = document.querySelector('a[title="Till spelhallen"]');
  if (husknapp) husknapp.style.display = ny === 'vagen' ? 'flex' : 'none';
}
function visaVagen() { tyst(); visa('vagen'); ritaVagen(); }
function hem() { if (history.state?.vy === 'inne') history.back(); else visaVagen(); }
addEventListener('popstate', visaVagen);
document.querySelectorAll('[data-hem]').forEach((k) => { k.onclick = hem; });

// =============================================================
//  RITVÄGEN
// =============================================================
const NOD_HOJD = 168, NOD_X = [36, 168, 100, 14];   // var bilderna ligger längs den slingrande vägen
function ritaVagen() {
  const t = titelNr(spar.stjarnor), nu = TITLAR[t][0], mal = TITLAR[t + 1]?.[0];
  $('titel').textContent = TITLAR[t][1];
  $('matare').style.width = `${mal ? (spar.stjarnor - nu) / (mal - nu) * 100 : 100}%`;
  $('stjarnor').textContent = mal ? `⭐ ${spar.stjarnor} av ${mal}` : `⭐ ${spar.stjarnor}`;
  const nasta = nastaBild();
  $('varldar').innerHTML = VARLDAR.map((v, i) => {
    const oppen = varldOppen(i), p = v.bilder.map((_, j) => [NOD_X[j] + 63, j * NOD_HOJD + 58]);
    const vag = p.slice(1).map(([x, y], j) => `M${p[j][0]} ${p[j][1]}C${p[j][0]} ${p[j][1] + 100} ${x} ${y - 100} ${x} ${y}`).join('');
    const kvar = i ? VARLDAR[i - 1].bilder.length - FAR_HOPPA - antalKlara(VARLDAR[i - 1]) : 0;
    const text = !oppen ? (varldOppen(i - 1) ? `Rita ${kvar} ${kvar === 1 ? 'bild' : 'bilder'} till för att öppna` : 'Öppnas längre fram')
      : varldKlar(v) ? `Alla klara! Du har vunnit en ${v.ram[1]}` : `${antalKlara(v)} av ${v.bilder.length} klara. Rita alla och vinn en ${v.ram[1]}`;
    return `<section class="varld" style="background:${v.farg}"><h2>${v.namn}</h2><p>${text}</p><div class="vag" style="height:${p.length * NOD_HOJD}px">
      <svg viewBox="0 0 330 ${p.length * NOD_HOJD}" aria-hidden="true"><path d="${vag}" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-dasharray="1 22"/></svg>
      ${v.bilder.map((id, j) => {
        const b = bildMed(id), klar = id in spar.klara;
        return `<button class="nod ${klar ? 'klar' : ''} ${oppen ? '' : 'last'} ${id === nasta ? 'nasta' : ''}" data-id="${id}" ${oppen ? '' : 'disabled'} style="left:${NOD_X[j]}px;top:${j * NOD_HOJD}px">
          <span class="ring">${oppen ? `${bildSvg(minBild(id, 0), klar)}<b>${klar ? '✓' : `⭐${antalSteg(b)}`}</b>` : '🔒'}</span>${b.namn}</button>`;
      }).join('')}</div></section>`;
  }).join('');
  document.querySelectorAll('.nod').forEach((n) => { n.onclick = () => valj(n.dataset.id); });
  document.querySelector('.nod.nasta')?.scrollIntoView({ block: 'center' });
}

// =============================================================
//  STEG FÖR STEG
// =============================================================
let bild = null, steg = 0, zoom = false, valen = {};   // bild = grundbilden byggd med valen
const byggOm = (till = steg) => { bild = bygg(bildMed(bild.id), valen, till); };
function valj(id) {
  bild = minBild(id);   // hela bilden, som hon ritade den senast
  const sparat = spar.pagar[id] || 0;
  $('foreNamn').textContent = bild.namn; $('foreBild').innerHTML = bildSvg(bild);
  $('foreText').textContent = `${bild.antal} steg. Ta fram papper, penna och sudd.`;
  $('starta').textContent = sparat ? `Fortsätt på steg ${sparat + 1}` : 'Börja rita!';
  $('borjaOm').hidden = !sparat;
  visa('fore');
  saga(`${bild.namn}. ${$('foreText').textContent}`);
}
async function borja(fran) {
  valen = fran ? { ...spar.val[bild.id] } : {};
  steg = fran; zoom = false;
  visa('rita'); ritaSteg();
  try { vaken = await navigator.wakeLock?.request('screen'); if (vy !== 'rita') { vaken?.release(); vaken = null; } } catch {} // skärmen slocknar inte medan man ritar
}
$('starta').onclick = () => borja(spar.pagar[bild.id] || 0);
$('borjaOm').onclick = () => borja(0);
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) tyst(); else if (vy === 'rita') try { vaken = await navigator.wakeLock?.request('screen'); } catch {}
});

function ritaSteg(las = true) {
  byggOm();
  const s = bild.steg[steg], sista = steg === bild.antal - 1;
  $('ark').innerHTML = bild.steg.slice(0, steg).flatMap((x) => x.linjer).map((l) => strecka(l, FARG_FORUT, 2.6)).join('')
    + s.linjer.map((l) => strecka(l, FARG_NU, 3.6, 'nu')).join('');
  $('ark').setAttribute('aria-label', s.text);
  $('stegNr').textContent = `Steg ${steg + 1} av ${bild.antal}`;
  $('stegText').textContent = s.text;
  $('framsteg').innerHTML = Array.from({ length: bild.antal }, (_, i) => `<i class="${i < steg ? 'klar' : i === steg ? 'nu' : ''}"></i>`).join('');
  $('bakat').disabled = steg === 0;
  $('framat').textContent = sista ? 'Klar! 🎉' : 'Fortsätt';
  $('framat').disabled = !!s.val && s.valt === undefined;
  ritaVal(s);
  zooma();
  ritaUpp($('ark').querySelectorAll('.nu'));
  if (las) saga(s.text); else tyst();
}
// Välj själv: knappar med små bilder. Det valda visas direkt på arket och ritas sedan på pappret.
function ritaVal(s) {
  $('val').hidden = !s.val;
  if (!s.val) return;
  $('val').innerHTML = s.val.map((v, i) => {
    const l = v.ikon || v.linjer, p = l.flatMap((x) => x.pts), x = p.map((q) => q[0]), y = p.map((q) => q[1]);
    const [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)], b = Math.max(x1 - x0, y1 - y0) * 1.16;
    return `<button aria-pressed="${s.valt === i}" class="${s.valt === i ? 'pa' : ''}"><svg viewBox="${(x0 + x1 - b) / 2} ${(y0 + y1 - b) / 2} ${b} ${b}" aria-hidden="true">${l.map((d) => strecka(d, '#2b2a3d', b / 24)).join('')}</svg>${v.namn}</button>`;
  }).join('');
  [...$('val').children].forEach((k, i) => { k.onclick = () => {
    valen[steg] = i; spar.val[bild.id] = { ...valen }; spara();
    ton(560 + i * 90); ritaSteg(false);
  }; });
}
// förstoringsglaset: visar det nya på nära håll (bra för ögon och andra små saker)
function zooma() {
  $('zooma').classList.toggle('pa', zoom);
  if (!zoom) return $('ark').setAttribute('viewBox', '-8 -8 316 316');
  const p = bild.steg[steg].linjer.flatMap((l) => l.pts);
  if (!p.length) return $('ark').setAttribute('viewBox', '-8 -8 316 316');
  const x = p.map((q) => q[0]), y = p.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)], b = Math.max(80, Math.max(x1 - x0, y1 - y0) + 30);
  $('ark').setAttribute('viewBox', `${(x0 + x1 - b) / 2} ${(y0 + y1 - b) / 2} ${b} ${b}`);
}
$('zooma').onclick = () => { zoom = !zoom; zooma(); };
// linjerna ritas upp en i taget, så att man ser hur pennan ska gå
function ritaUpp(linjer) {
  if (lugnt) return;
  let start = 150;
  const fart = Math.min(1, 14 / linjer.length);   // många små saker (mönster, skuggor) går fortare
  linjer.forEach((p) => {
    const lang = p.getTotalLength(), tid = Math.max(140, lang / RITFART * 1000) * fart;
    p.style.strokeDasharray = `${lang + 1} ${lang + 20}`;
    p.animate([{ strokeDashoffset: lang + 10 }, { strokeDashoffset: 0 }], { duration: tid, delay: start, fill: 'backwards' }).onfinish = () => { p.style.strokeDasharray = ''; };
    p.animate([{ opacity: 0 }, { opacity: 0 }], { duration: start });
    start += tid;
  });
}
function ga(n) {
  if (vy !== 'rita' || steg + n < 0 || (n > 0 && $('framat').disabled)) return;
  if (steg + n >= bild.antal) return fardig();
  steg += n; zoom = false;
  spar.pagar[bild.id] = steg; spara();
  if (n > 0) ton(420 + steg * 38);
  ritaSteg();
}
$('framat').onclick = () => ga(1); $('bakat').onclick = () => ga(-1);
$('ljud').onclick = () => ritaSteg();
addEventListener('keydown', (e) => {
  if (vy === 'vagen') return;
  if (e.key === 'ArrowRight') ga(1); else if (e.key === 'ArrowLeft') ga(-1); else if (e.key === 'Escape') hem();
});

// =============================================================
//  KLAR – stjärnor och belöningar
// =============================================================
function fardig() {
  const v = VARLDAR.find((x) => x.bilder.includes(bild.id)), foreTitel = titelNr(spar.stjarnor), foreOppna = VARLDAR.map((_, i) => varldOppen(i)), foreKlar = varldKlar(v), forsta = !(bild.id in spar.klara);
  spar.stjarnor += bild.antal;
  if (forsta) spar.klara[bild.id] = 'tra';
  spar.tavlor[bild.id] = { ...valen };
  delete spar.pagar[bild.id]; delete spar.val[bild.id];
  spara();
  sparaRekord(SPEL_ID, jag, spar.stjarnor);        // rekord = alla stjärnor
  const vinster = [];
  if (forsta) vinster.push('🖼️ En ny tavla på din vägg');
  if (titelNr(spar.stjarnor) > foreTitel) vinster.push(`🏅 Ny titel: ${TITLAR[titelNr(spar.stjarnor)][1]}`);
  VARLDAR.forEach((x, i) => { if (!foreOppna[i] && varldOppen(i)) vinster.push(`🗝️ Ny värld öppen: ${x.namn}`); });
  if (!foreKlar && varldKlar(v)) vinster.push(`🎁 Hela världen klar! Du vann en ${v.ram[1]}`);
  $('klarRubrik').textContent = 'Du klarade det!';
  $('klarBild').innerHTML = bildSvg(bild);
  $('klarPlus').textContent = `+${bild.antal} ⭐`;
  $('klarVinster').innerHTML = vinster.map((x) => `<div class="vinst">${x}</div>`).join('');
  visa('klar');
  [523, 659, 784, 1047].forEach((f, i) => ton(f, 0.3, i * 0.12));
  if (!lugnt) konfetti();
  saga(`Du klarade det! ${bild.antal} stjärnor. ${vinster.join('. ').replace(/[^\p{L}\p{N}\s.,:!]/gu, '')}`);
}
function konfetti() {
  for (let i = 0; i < 40; i++) {
    const k = document.createElement('i'); k.className = 'konfetti';
    k.style.cssText = `left:${Math.random() * 100}vw;background:${['#ff5fa5', '#ffc21a', '#6fb7ff', '#7ed67e', '#b58cff'][i % 5]};--dx:${Math.random() * 120 - 60}px;animation-delay:${Math.random()}s`;
    document.body.append(k); setTimeout(() => k.remove(), 4200);
  }
}
$('klarVidare').onclick = hem;

// =============================================================
//  MIN VÄGG – alla klara bilder i ram. Tryck på en tavla för att byta ram.
// =============================================================
function ritaVagg() {
  const mina = VARLDAR.flatMap((v) => v.bilder).filter((id) => id in spar.klara), r = ramar();
  $('vaggTips').textContent = !mina.length ? 'Här hamnar bilderna du har ritat klart.'
    : r.length > 1 ? 'Tryck på en tavla för att byta ram.' : 'Rita alla bilder i en värld så vinner du en ny ram.';
  $('tavlor').innerHTML = mina.map((id) => `<button data-id="${id}"><div class="tavla ram-${spar.klara[id]}"><svg viewBox="-8 -8 316 316"></svg></div>${bildMed(id).namn}</button>`).join('');
  [...$('tavlor').children].forEach((k) => {
    const id = k.dataset.id, tavla = k.querySelector('.tavla');
    k.onclick = () => {
      const namn = r.map(([n]) => n);
      spar.klara[id] = namn[(namn.indexOf(spar.klara[id]) + 1) % namn.length]; spara();
      tavla.className = `tavla ram-${spar.klara[id]}`; ton(660);
    };
    setTimeout(() => { if (k.isConnected) tavla.innerHTML = bildSvg(minBild(id)); }, 0);   // en tavla i taget, så att väggen öppnas direkt
  });
}
$('vaggKnapp').onclick = () => { visa('vagg'); ritaVagg(); };

// ---------- Start ----------
if (history.state?.vy === 'inne') history.replaceState(null, '');
ritaVagen();
const hemskript = document.createElement('script'); hemskript.src = '../../delat/hem.js'; document.body.append(hemskript);
window.__charliesritskola = { BILDER, bygg, antalSteg, VARLDAR, TITLAR, spar, get steg() { return steg; }, get vy() { return vy; } };
