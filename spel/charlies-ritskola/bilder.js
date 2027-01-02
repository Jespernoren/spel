// =============================================================
//  BILDERNA i Charlies ritskola – alla ritade i siffror på ett papper 300 × 300
//
//  Varje bild: { id, namn, ikon, niva (1–3), steg: [{ text, linjer }], farg: [[form, färg]] }
//    steg  – det man ritar, i ordning. text läses upp högt.
//    farg  – ytorna i den färdiga färgbilden (ritas under linjerna, första längst bak).
//            En tredje form klipper ytan, t.ex. ränder på en klänning
//
//    Ett steg kan ha  val: [sak, sak, ...]  i stället för linjer: då väljer man själv vad som ritas.
//    monster: { ytor, undvik, skala, lista }  ger ett steg där man väljer mönster på ytorna.
//    skugga:  { ytor, undvik }                ger skuggstrecken sist (samma ytor som mönstret om den utelämnas).
//
//  Ny bild? Kopiera ett block längst ner och ändra. Hjälparna:
//    K(punkter)        mjuk linje genom punkterna      KS(punkter)  samma men sluten
//    L(punkter)        raka streck                     LS(punkter)  samma men sluten
//    E(x, y, rx, ry)   cirkel/oval                     prick(x,y,r) ifylld prick
//    par(form)         formen + dess spegelbild (mitten är x = 150)
//    utan(l, form...)  tar bort det som göms bakom formerna (så att inget behöver suddas på papper)
//    inom(l, form)     behåller bara det som är inuti formen (t.ex. ränder)
// =============================================================
const DELAR = 12; // punkter mellan två stödpunkter – högre = mjukare

function kurva(p, sluten) {
  const n = p.length, ut = [], ande = (a, b, c) => a.map((v, k) => 2.5 * v - 2 * b[k] + 0.5 * c[k]); // rund fortsättning utanför linjens ändar
  const h = (i) => (sluten ? p[(i + n) % n] : i < 0 ? (n > 2 ? ande(p[0], p[1], p[2]) : p[0]) : i >= n ? (n > 2 ? ande(p[n - 1], p[n - 2], p[n - 3]) : p[n - 1]) : p[i]);
  for (let i = 0; i < (sluten ? n : n - 1); i++) {
    const [a, b, c, d] = [h(i - 1), h(i), h(i + 1), h(i + 2)];
    for (let j = 0; j < DELAR; j++) {
      const t = j / DELAR, t2 = t * t, t3 = t2 * t;
      ut.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  ut.push(sluten ? ut[0] : p[n - 1]);
  return ut;
}
const linje = (pts, extra) => ({ pts, ...extra });
export const K = (p) => linje(kurva(p, false));
export const KS = (p) => linje(kurva(p, true));
export const L = (p) => linje(p);
export const LS = (p) => linje([...p, p[0]]);
export const E = (x, y, rx, ry = rx, fran = -Math.PI / 2, varv = 1) => linje(Array.from({ length: 49 }, (_, i) => {
  const v = fran + (i / 48) * Math.PI * 2 * varv; return [x + Math.cos(v) * rx, y + Math.sin(v) * ry];
}));
const prick = (x, y, rx, ry = rx) => ({ ...E(x, y, rx, ry), fylld: true });
const spegla = (l) => ({ ...l, pts: l.pts.map(([x, y]) => [300 - x, y]) });
const par = (...ls) => ls.flatMap((l) => [l, spegla(l)]);
const lador = new WeakMap();   // formens ytterkanter, så att de flesta punkter kan svaras på direkt
function lada(pts) {
  let l = lador.get(pts);
  if (!l) { l = [Infinity, -Infinity, Infinity, -Infinity]; for (const [x, y] of pts) { if (x < l[0]) l[0] = x; if (x > l[1]) l[1] = x; if (y < l[2]) l[2] = y; if (y > l[3]) l[3] = y; } lador.set(pts, l); }
  return l;
}
function inuti([x, y], pts) {
  const l = lada(pts); if (x < l[0] || x > l[1] || y < l[2] || y > l[3]) return false;
  let i = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const [xa, ya] = pts[a], [xb, yb] = pts[b];
    if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) i = !i;
  }
  return i;
}
function klipp(l, behall) {
  const tat = []; // tätare punkter så att snittet blir exakt
  l.pts.forEach((p, i) => {
    if (i) { const q = l.pts[i - 1], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.2); for (let j = 1; j < n; j++) tat.push([q[0] + (p[0] - q[0]) * j / n, q[1] + (p[1] - q[1]) * j / n]); }
    tat.push(p);
  });
  const bitar = []; let bit = null;
  for (const p of tat) { if (behall(p)) { if (!bit) bitar.push(bit = []); bit.push(p); } else bit = null; }
  // en sluten form som klipps: sy ihop slutet med början
  const f = tat[0], s = tat[tat.length - 1];
  if (bitar.length > 1 && Math.hypot(f[0] - s[0], f[1] - s[1]) < 0.01 && behall(f)) { const sista = bitar.pop(); bitar[0] = [...sista, ...bitar[0].slice(1)]; }
  return bitar.filter((b) => b.length > 4).map((pts) => linje(pts));
}
const lista = (l) => (Array.isArray(l) ? l : [l]);
const utan = (l, ...former) => lista(l).flatMap((x) => klipp(x, (p) => !former.some((f) => inuti(p, f.pts))));
const inom = (l, form) => lista(l).flatMap((x) => klipp(x, (p) => inuti(p, form.pts)));

const ROSA = '#ffb3d1', GUL = '#ffe066', BLA = '#8fd3ff', GRON = '#9be08a', LILA = '#cdb0ff', ORANGE = '#ffb870', ROD = '#ff8080', VIT = '#ffffff', BRUN = '#c99768', LJUS = '#ffe9cf', GRA = '#cfd3dd';
const hjarta = (x, y, r) => linje(Array.from({ length: 41 }, (_, i) => { const t = i / 40 * Math.PI * 2; return [x + r * Math.sin(t) ** 3, y - r * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; }));
const blomma = (x, y, r) => [E(x, y, r * 0.42), ...Array.from({ length: 5 }, (_, i) => { const v = -Math.PI / 2 + i * Math.PI * 0.4; return E(x + Math.cos(v) * r * 0.86, y + Math.sin(v) * r * 0.86, r * 0.45, r * 0.45, v); })];
// Saker man kan välja mellan. former = det de täcker (linjer som ritas senare går bakom)
const ting = (namn, linjer, form, farg) => ({ namn, linjer: lista(linjer), former: lista(form), farg });
const T = {
  hjarta: (x, y, r) => { const f = hjarta(x, y, r); return ting('Hjärta', f, f, [[f, '#ff5f9e']]); },
  stjarna: (x, y, r) => { const f = LS(stjarna(x, y, r)); return ting('Stjärna', f, f, [[f, GUL]]); },
  blomma: (x, y, r) => { const b = blomma(x, y, r * 0.78); return ting('Blomma', b, E(x, y, r * 0.6), [...b.slice(1).map((k) => [k, '#d9a8ff']), [b[0], GUL]]); },
  rosett: (x, y, r) => {
    const v = KS([[x - r * 0.15, y], [x - r * 0.8, y - r * 0.6], [x - r * 1.15, y - r * 0.4], [x - r * 1.15, y + r * 0.4], [x - r * 0.8, y + r * 0.6]]), h = { ...v, pts: v.pts.map(([a, b]) => [2 * x - a, b]) }, k = E(x, y, r * 0.27);
    return ting('Rosett', [k, ...utan([v, h], k)], [v, h, k], [[v, LILA], [h, LILA], [k, ROSA]]);
  },
};
const treVal = (x, y, r, sorter = ['hjarta', 'stjarna', 'blomma']) => sorter.map((n) => T[n](x, y, r));
const flera = (a) => ({ namn: a[0].namn, linjer: a.flatMap((t) => t.linjer), former: a.flatMap((t) => t.former), farg: a.flatMap((t) => t.farg) });
const REGN = [ROD, ORANGE, GUL, GRON, BLA, LILA];
const skapa = [];
const bild = (id, namn, ikon, niva, gor) => skapa.push({ id, namn, ikon, niva, ...gor() });

// ---------- ★ LÄTTA ----------
bild('fisk', 'Fisken', '🐠', 1, () => {
  const kropp = KS([[48, 152], [85, 110], [140, 94], [190, 118], [218, 150], [190, 184], [140, 206], [85, 192]]);
  const stjart = KS([[210, 150], [240, 118], [272, 104], [262, 150], [272, 198], [240, 182]]);
  const stj2 = KS([[210, 150], [236, 112], [262, 96], [284, 116], [276, 146], [284, 180], [264, 204], [236, 188]]), stj3 = KS([[210, 150], [240, 126], [270, 84], [290, 92], [278, 128], [262, 150], [278, 172], [290, 208], [270, 216], [240, 174]]);
  const topp = K([[112, 112], [130, 68], [172, 66], [186, 128]]), under = K([[125, 190], [140, 232], [168, 226], [168, 190]]);
  const gal = K([[108, 106], [124, 130], [124, 170], [108, 197]]);
  return {
    steg: [
      { text: 'Rita en stor oval. Det är fiskens kropp.', linjer: [kropp] },
      { text: 'Välj en stjärt och rita den längst bak.', val: [['Spetsig', stjart], ['Rund', stj2], ['Lång', stj3]].map(([n, f]) => ({ ...ting(n, utan(f, kropp), f, [[f, ROSA]]), bak: true })) },
      { text: 'Rita en fena på ryggen och en under magen.', linjer: utan([topp, under], kropp) },
      { text: 'Rita ett runt öga och en glad mun.', linjer: [E(84, 138, 11), prick(82, 139, 5), K([[58, 164], [70, 172], [84, 169]])] },
      { text: 'Rita en böj för kinden.', linjer: inom(gal, kropp) },
      { text: 'Rita några bubblor.', linjer: [E(38, 112, 8), E(28, 82, 6), E(44, 58, 9)] },
    ],
    monster: { ytor: [kropp], undvik: [linje([...gal.pts, [40, 220], [40, 80]])], lista: ['fjall', 'prickar', 'hjartan', 'rander'] }, skugga: { ytor: [kropp], undvik: [] },
    farg: [[topp, ROSA], [under, ROSA], [kropp, ORANGE], [E(84, 138, 11), VIT], [E(38, 112, 8), BLA], [E(28, 82, 6), BLA], [E(44, 58, 9), BLA]],
  };
});

bild('regnbage', 'Regnbågen', '🌈', 1, () => {
  const v = KS([[30, 238], [18, 216], [36, 198], [52, 178], [80, 176], [96, 192], [118, 200], [122, 224], [106, 238], [68, 242]]), h = spegla(v);
  const bage = (r) => linje(E(150, 200, r, r, Math.PI, 0.5).pts);
  const r = [126, 111, 96, 81, 66, 51, 38];
  return {
    steg: [
      { text: 'Rita ett fluffigt moln till vänster.', linjer: [v] },
      { text: 'Rita ett likadant moln till höger.', linjer: [h] },
      { text: 'Rita en stor båge från moln till moln.', linjer: utan(bage(r[0]), v, h) },
      { text: 'Rita tre bågar till, innanför den första.', linjer: utan([1, 2, 3].map((i) => bage(r[i])), v, h) },
      { text: 'Rita tre bågar till. Nu har du sex ränder!', linjer: utan([4, 5, 6].map((i) => bage(r[i])), v, h) },
      { text: 'Ge molnen glada ansikten.', linjer: par(prick(56, 208, 3.5), prick(84, 208, 3.5), K([[62, 217], [70, 223], [78, 217]])) },
      { text: 'Välj vad som finns under regnbågen.', val: treVal(150, 206, 19) },
    ],
    skugga: { ytor: [v, h] },
    farg: [...REGN.map((f, i) => [linje([...bage(r[i]).pts, ...bage(r[i + 1]).pts.slice().reverse()]), f]), [v, '#e8f5ff'], [h, '#e8f5ff']],
  };
});

bild('muffin', 'Muffinen', '🧁', 1, () => {
  const form = LS([[86, 178], [214, 178], [196, 268], [104, 268]]);
  const g1 = KS([[78, 178], [66, 162], [78, 144], [150, 136], [222, 144], [234, 162], [222, 178], [150, 184]]);
  const g2 = KS([[96, 146], [88, 128], [102, 112], [150, 106], [198, 112], [212, 128], [204, 146], [150, 150]]);
  const g3 = KS([[118, 114], [112, 98], [128, 82], [150, 74], [172, 82], [188, 98], [182, 114], [150, 118]]);
  const bar = E(150, 60, 17);
  const stro = [[92, 160, 100, 166], [128, 158, 136, 153], [170, 160, 178, 166], [206, 158, 212, 151], [116, 130, 124, 125], [152, 128, 160, 133], [184, 128, 190, 121], [136, 98, 143, 103], [164, 96, 170, 102]];
  return {
    steg: [
      { text: 'Rita en form som är smalare där nere.', linjer: utan(form, g1) },
      { text: 'Rita en lång, tjock rulle grädde ovanpå.', linjer: [g1] },
      { text: 'Rita en mindre rulle ovanpå den.', linjer: utan(g2, g1) },
      { text: 'Rita en liten rulle högst upp.', linjer: utan(g3, g2) },
      { text: 'Välj vad som ska sitta högst upp.', val: [
        ting('Körsbär', [...utan(bar, g3), K([[152, 43], [158, 28], [174, 20]])], bar, [[bar, ROD]]),
        ...['hjarta', 'stjarna', 'blomma'].map((n) => { const t = T[n](150, 52, 22); return { ...t, linjer: utan(t.linjer, g3) }; })].map((t) => ({ ...t, bak: true })) },
      { text: 'Rita en massa strössel.', linjer: stro.map(([a, b, c, d]) => L([[a, b], [c, d]])) },
      { text: 'Rita ett glatt ansikte på formen.', linjer: [prick(141, 212, 4), prick(159, 212, 4), K([[143, 222], [150, 228], [157, 222]])] },
    ],
    monster: { ytor: [form], undvik: [g1], skala: 0.85, lista: ['rander', 'prickar', 'hjartan', 'stjarnor'] }, skugga: { ytor: [form, g1], undvik: [] },
    farg: [[form, BLA], [g3, ROSA], [g2, '#ffc9de'], [g1, ROSA]],
  };
});

bild('katt', 'Katten', '🐱', 1, () => {
  const huvud = E(150, 108, 60, 49), ora = K([[96, 100], [92, 66], [96, 34], [118, 48], [140, 66]]), inne = K([[104, 72], [103, 50], [122, 62]]);
  const kropp = KS([[150, 138], [186, 162], [206, 212], [200, 262], [150, 270], [100, 262], [94, 212], [114, 162]]);
  const tass = E(126, 266, 21, 13);
  const svans = KS([[192, 240], [232, 248], [250, 218], [242, 184], [256, 168], [270, 182], [272, 226], [244, 268], [196, 266]]);
  return {
    steg: [
      { text: 'Rita ett runt huvud. Lite bredare än en cirkel.', linjer: [huvud] },
      { text: 'Rita två spetsiga öron, med små trianglar i.', linjer: [...par(...utan(ora, huvud)), ...par(...utan(inne, huvud))] },
      { text: 'Rita två ögon, en liten nos och en mun.', linjer: [...par(prick(126, 104, 6, 8)), LS([[144, 118], [156, 118], [150, 125]]), ...par(K([[150, 125], [146, 134], [135, 131]]))] },
      { text: 'Rita morrhår. Tre på varje sida.', linjer: par(L([[108, 114], [76, 106]]), L([[107, 121], [74, 122]]), L([[109, 128], [78, 138]])) },
      { text: 'Rita kroppen. Den ser ut som ett päron.', linjer: utan(kropp, huvud, tass, spegla(tass)) },
      { text: 'Rita två tassar med små streck.', linjer: [...par(tass, L([[120, 268], [120, 277]]), L([[131, 268], [131, 277]])), K([[150, 212], [149, 232], [150, 256]])] },
      { text: 'Välj ett smycke till kattens bröst.', val: treVal(150, 184, 15, ['rosett', 'hjarta', 'blomma']) },
      { text: 'Rita en lång svans och ränder i pannan.', linjer: [...utan(svans, kropp, spegla(tass)), L([[150, 64], [150, 80]]), ...par(L([[136, 66], [138, 79]]))] },
    ],
    monster: { ytor: [kropp], undvik: [huvud, ...par(tass)] }, skugga: { ytor: [kropp, huvud], undvik: par(tass) },
    farg: [[svans, ORANGE], [kropp, ORANGE], ...par(ora).map((o) => [o, ORANGE]), ...par(inne).map((o) => [o, ROSA]), [huvud, ORANGE], ...par(tass).map((t) => [t, LJUS]), [LS([[144, 118], [156, 118], [150, 125]]), ROSA]],
  };
});

bild('skoldpadda', 'Sköldpaddan', '🐢', 1, () => {
  const skal = KS([[58, 194], [62, 150], [94, 110], [140, 96], [186, 110], [216, 150], [220, 194], [180, 204], [140, 206], [98, 204]]);
  const huvud = KS([[204, 172], [222, 142], [246, 124], [272, 136], [276, 162], [256, 178], [236, 184], [222, 200]]);
  const ben = (x) => KS([[x - 18, 190], [x + 18, 190], [x + 20, 232], [x + 8, 240], [x - 12, 240], [x - 20, 232]]);
  const svans = K([[62, 180], [42, 190], [30, 206], [50, 206], [66, 200]]);
  const mitt = LS([[118, 130], [160, 130], [176, 156], [160, 182], [118, 182], [102, 156]]);
  return {
    steg: [
      { text: 'Rita skalet. Det ser ut som en kulle.', linjer: [skal] },
      { text: 'Rita huvudet. Det sticker fram till höger.', linjer: utan(huvud, skal) },
      { text: 'Rita två tjocka ben och en liten svans.', linjer: utan([ben(94), ben(184), svans], skal) },
      { text: 'Rita ett öga och en glad mun.', linjer: [prick(252, 146, 5), K([[248, 163], [260, 167], [271, 159]])] },
      { text: 'Rita en sexkant mitt på skalet.', linjer: [mitt] },
      { text: 'Dra streck från sexkantens hörn ut till kanten.', linjer: inom([L([[118, 130], [102, 90]]), L([[160, 130], [176, 90]]), L([[176, 156], [230, 158]]), L([[160, 182], [170, 215]]), L([[118, 182], [108, 215]]), L([[102, 156], [48, 158]])], skal) },
      { text: 'Välj vad som ska finnas i sexkanten.', val: treVal(139, 156, 17) },
      { text: 'Rita små tår på fötterna.', linjer: [84, 95, 106, 174, 185, 196].map((x) => K([[x - 5, 239], [x, 232], [x + 5, 239]])) },
    ],
    monster: { ytor: [skal], undvik: [mitt], skala: 0.75 }, skugga: { ytor: [skal, huvud], undvik: [mitt] },
    farg: [[svans, '#c8efb0'], [ben(94), '#c8efb0'], [ben(184), '#c8efb0'], [huvud, '#c8efb0'], [skal, '#63c07a'], [mitt, GUL]],
  };
});

// ---------- ★★ LAGOM ----------
bild('kanin', 'Kaninen', '🐰', 2, () => {
  const huvud = E(150, 132, 52, 45), ora = KS([[124, 108], [106, 70], [104, 30], [118, 14], [134, 32], [142, 68], [142, 104]]), inne = K([[123, 82], [114, 56], [118, 32], [128, 54], [130, 80]]);
  const arm = K([[118, 186], [114, 208], [126, 220], [138, 212], [138, 196]]);
  const kropp = KS([[150, 160], [184, 176], [200, 216], [196, 254], [150, 268], [104, 254], [100, 216], [116, 176]]);
  const fot = KS([[84, 266], [94, 250], [122, 250], [140, 264], [132, 278], [96, 280]]);
  const morot = KS([[136, 196], [150, 190], [164, 196], [160, 222], [150, 244], [140, 222]]);
  return {
    steg: [
      { text: 'Rita ett runt huvud.', linjer: [huvud] },
      { text: 'Rita två långa öron, med en böj inuti.', linjer: [...utan(par(ora), huvud), ...par(inne)] },
      { text: 'Rita ögon, nos och mun.', linjer: [...par(prick(128, 128, 6, 8)), KS([[143, 141], [157, 141], [150, 149]]), ...par(K([[150, 149], [146, 158], [135, 155]]))] },
      { text: 'Rita två framtänder och morrhår.', linjer: [L([[144, 159], [144, 168], [156, 168], [156, 159]]), L([[150, 158], [150, 168]]), ...par(L([[112, 142], [82, 136]]), L([[112, 150], [82, 154]]))] },
      { text: 'Välj vad kaninen håller i. Rita det mitt under huvudet.', val: [ting('Morot', [morot, L([[142, 206], [150, 207]]), L([[151, 218], [158, 217]])], morot, [[morot, ORANGE]]), T.hjarta(150, 211, 18), T.blomma(150, 211, 18)] },
      { text: 'Rita två armar som håller i den.', linjer: par(arm) },
      { text: 'Rita kroppen och två stora fötter.', linjer: [...utan(kropp, huvud, fot, spegla(fot)), ...par(fot)] },
    ],
    monster: { ytor: par(fot), skala: 0.7, lista: ['prickar', 'rander', 'hjartan', 'stjarnor'] }, skugga: { ytor: [kropp, huvud], undvik: par(fot) },
    farg: [[kropp, '#e6dcd2'], ...par(ora).map((o) => [o, '#e6dcd2']), ...par(inne).map((o) => [o, ROSA]), [huvud, '#e6dcd2'], ...par(fot).map((f) => [f, '#f5efe9']), [KS([[143, 141], [157, 141], [150, 149]]), ROSA], [LS([[144, 159], [144, 168], [156, 168], [156, 159]]), VIT]],
  };
});

bild('hund', 'Hunden', '🐶', 2, () => {
  const huvud = KS([[150, 56], [188, 68], [204, 106], [190, 142], [150, 156], [110, 142], [96, 106], [112, 68]]);
  const ora = KS([[116, 64], [92, 62], [72, 88], [66, 126], [78, 148], [96, 136], [106, 104]]);
  const nos = KS([[150, 98], [174, 108], [178, 128], [162, 142], [150, 138], [138, 142], [122, 128], [126, 108]]);
  const kropp = KS([[150, 140], [184, 160], [204, 208], [204, 254], [150, 270], [96, 254], [96, 208], [116, 160]]);
  const tass = KS([[112, 270], [112, 256], [128, 250], [144, 256], [146, 272], [128, 278]]);
  const svans = KS([[196, 236], [222, 224], [238, 196], [252, 188], [256, 206], [240, 238], [204, 256]]);
  const flack = KS([[164, 78], [184, 76], [192, 96], [180, 106], [164, 98]]);
  const band = inom([K([[112, 152], [150, 170], [188, 152]]), K([[106, 164], [150, 183], [194, 164]])], kropp).flatMap((l) => utan(l, huvud, ora, spegla(ora)));
  const bricka = E(150, 192, 9);
  const boll = E(42, 254, 21), ben = KS([[30, 250], [22, 240], [12, 248], [16, 256], [12, 264], [22, 272], [30, 262], [58, 262], [66, 272], [76, 264], [72, 256], [76, 248], [66, 240], [58, 250]]);
  return {
    steg: [
      { text: 'Rita huvudet. Lämna plats för öronen på sidorna.', linjer: utan(huvud, ora, spegla(ora)) },
      { text: 'Rita två hängande öron.', linjer: par(ora) },
      { text: 'Rita en nos som ett moln, med en svart nostipp.', linjer: [nos, prick(150, 108, 10, 7), L([[150, 115], [150, 137]])] },
      { text: 'Rita två ögon och en fläck runt det ena.', linjer: [...par(prick(127, 92, 5, 7)), flack] },
      { text: 'Rita kroppen, med ett halsband.', linjer: [...utan(kropp, huvud, ora, spegla(ora), tass, spegla(tass)), ...band, bricka] },
      { text: 'Rita två tassar och benen upp från dem.', linjer: [...par(tass), ...par(L([[123, 266], [123, 276]]), L([[134, 266], [134, 276]])), ...par(K([[116, 252], [118, 230], [116, 212]]))] },
      { text: 'Välj hundens leksak. Rita den på marken.', val: [ting('Boll', [boll, ...inom([K([[20, 246], [42, 252], [64, 246]]), K([[20, 262], [42, 256], [64, 262]])], boll)], boll, [[boll, ROD]]), ting('Ben', ben, ben, [[ben, '#fff3dc']]), T.hjarta(42, 254, 20)] },
      { text: 'Rita en svans som viftar.', linjer: [...utan(svans, kropp), K([[262, 180], [272, 190], [272, 204]]), K([[230, 176], [238, 170], [248, 172]])] },
    ],
    monster: { ytor: par(ora), skala: 0.8 }, skugga: { ytor: [kropp, huvud, ...par(ora)], undvik: par(tass) },
    farg: [[svans, BRUN], [kropp, LJUS], [huvud, LJUS], [flack, BRUN], ...par(ora).map((o) => [o, BRUN]), [nos, VIT], ...par(tass).map((t) => [t, VIT]), [bricka, GUL]],
  };
});

bild('uggla', 'Ugglan', '🦉', 2, () => {
  const kropp = KS([[150, 62], [184, 60], [210, 42], [212, 84], [218, 150], [198, 214], [150, 234], [102, 214], [82, 150], [88, 84], [90, 42], [116, 60]]);
  const vinge = KS([[86, 128], [66, 156], [64, 196], [84, 218], [104, 196], [106, 156]]);
  const oga = E(122, 100, 27), nabb = KS([[150, 108], [160, 118], [150, 138], [140, 118]]);
  const gren = KS([[20, 242], [80, 240], [150, 244], [220, 238], [282, 240], [282, 254], [220, 254], [150, 260], [80, 256], [20, 258]]);
  const ta = (x) => KS([[x - 5, 230], [x + 5, 230], [x + 6, 248], [x, 252], [x - 6, 248]]);
  const tar = [116, 128, 172, 184].map(ta), u = (x, y) => K([[x - 9, y], [x, y + 9], [x + 9, y]]);
  const magar = [[136, 158], [164, 158], [122, 176], [150, 176], [178, 176], [136, 194], [164, 194]].map(([x, y]) => u(x, y));
  const mane = KS([[266, 24], [240, 34], [230, 58], [242, 80], [268, 86], [254, 70], [252, 42]]);
  const blad = KS([[244, 238], [246, 216], [264, 206], [264, 226]]);
  return {
    steg: [
      { text: 'Rita två stora runda ögon bredvid varandra.', linjer: par(oga) },
      { text: 'Rita prickar i ögonen och en näbb emellan.', linjer: [...par(prick(126, 102, 12)), ...utan(nabb, oga, spegla(oga))] },
      { text: 'Rita kroppen runt om, med två spetsar som öron.', linjer: utan(kropp, vinge, spegla(vinge)) },
      { text: 'Rita en vinge på varje sida.', linjer: par(vinge) },
      { text: 'Rita fjädrar på magen, som små u.', linjer: magar },
      { text: 'Rita tår och en gren att sitta på.', linjer: [...utan(tar, kropp), ...utan(gren, ...tar)] },
      { text: 'Rita ett blad på grenen.', linjer: [...utan(blad, gren), K([[246, 236], [254, 222], [262, 210]])] },
      { text: 'Välj vad som lyser på himlen.', val: [ting('Måne', mane, mane, [[mane, GUL]]), T.stjarna(254, 54, 25), T.hjarta(254, 54, 24)] },
    ],
    monster: { ytor: par(vinge), skala: 0.75, lista: ['fjall', 'prickar', 'hjartan', 'rander'] }, skugga: { ytor: [kropp, ...par(vinge)], undvik: [] },
    farg: [[blad, GRON], [gren, BRUN], [kropp, LILA], ...par(vinge).map((v) => [v, '#a98be8']), ...par(oga).map((o) => [o, VIT]), [nabb, ORANGE], ...tar.map((t) => [t, ORANGE])],
  };
});

bild('fjaril', 'Fjärilen', '🦋', 2, () => {
  const kropp = KS([[150, 100], [159, 125], [159, 170], [150, 212], [141, 170], [141, 125]]), huvud = E(150, 90, 14);
  const upp = KS([[146, 136], [116, 84], [72, 50], [36, 60], [32, 104], [60, 142], [110, 154]]);
  const ner = KS([[146, 150], [104, 154], [66, 176], [58, 216], [84, 246], [116, 228], [138, 190]]);
  const m1 = KS([[112, 122], [88, 90], [60, 82], [56, 106], [80, 128]]);
  return {
    steg: [
      { text: 'Rita en smal kropp med ett runt huvud.', linjer: [huvud, ...utan(kropp, huvud)] },
      { text: 'Rita två stora vingar upptill.', linjer: utan(par(upp), kropp, huvud) },
      { text: 'Rita två mindre vingar nertill.', linjer: utan(par(ner), kropp).flatMap((l) => utan(l, upp, spegla(upp))) },
      { text: 'Rita två spröt med prickar, och ett glatt ansikte.', linjer: [...par(K([[143, 78], [132, 56], [114, 44]]), prick(112, 43, 4), prick(145, 88, 2.2)), K([[145, 94], [150, 98], [155, 94]])] },
      { text: 'Välj en stor form till de stora vingarna.', val: [ting('Droppe', par(m1), par(m1), par(m1).map((v) => [v, ROSA])), ...['hjarta', 'stjarna'].map((n) => flera([T[n](80, 104, 25), T[n](220, 104, 25)]))] },
      { text: 'Rita cirklar i de små vingarna, och ränder på kroppen.', linjer: [...par(E(92, 192, 15), E(88, 224, 8), E(43, 104, 5)), ...inom([130, 146, 162, 178].map((y) => K([[138, y], [150, y + 4], [162, y]])), kropp)] },
    ],
    monster: { ytor: par(upp), undvik: [kropp, huvud], skala: 0.7 }, skugga: { ytor: par(upp, ner), undvik: [kropp, huvud] },
    farg: [...par(ner).map((v) => [v, LILA]), ...par(upp).map((v) => [v, BLA]), ...par(E(92, 192, 15), E(88, 224, 8)).map((v) => [v, GUL]), ...par(E(43, 104, 5)).map((v) => [v, VIT]), [kropp, ORANGE], [huvud, LJUS]],
  };
});

bild('delfin', 'Delfinen', '🐬', 2, () => {
  const kropp = KS([[34, 150], [58, 138], [78, 118], [116, 88], [166, 82], [210, 106], [240, 150], [250, 194], [238, 198], [214, 172], [176, 158], [130, 164], [92, 168], [64, 160], [42, 160]]);
  const rygg = K([[140, 92], [164, 52], [192, 40], [188, 66], [198, 104]]);
  const fena = KS([[118, 146], [142, 148], [150, 176], [140, 206], [126, 186], [112, 162]]);
  const stj = KS([[244, 188], [262, 194], [284, 216], [282, 226], [256, 218], [246, 212], [232, 224], [208, 236], [206, 226], [222, 204]]);
  const mage = K([[62, 158], [98, 142], [150, 138], [200, 150], [234, 186]]);
  const boll = E(60, 62, 22);
  const vag = (y, x0) => K([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [x0 + i * 30, y + (i % 2 ? -9 : 5)]));
  const v1 = vag(258, 30), v2 = vag(278, 30);
  return {
    steg: [
      { text: 'Rita kroppen som en böjd banan, med spetsig nos.', linjer: utan(kropp, stj, fena) },
      { text: 'Rita en fena på ryggen.', linjer: utan(rygg, kropp) },
      { text: 'Rita stjärten. Den ser ut som ett hjärta upp och ner.', linjer: [stj] },
      { text: 'Rita en fena på magen.', linjer: [fena] },
      { text: 'Rita ett öga och en glad mun.', linjer: [prick(92, 126, 5, 6), K([[40, 154], [62, 151], [80, 142]]), K([[84, 116], [91, 112], [98, 115]])] },
      { text: 'Rita en lång böj längs magen.', linjer: inom(utan(K([[86, 158], [112, 143], [150, 138], [200, 150], [234, 186]]), fena), kropp) },
      { text: 'Välj vad delfinen hoppar efter.', val: [ting('Boll', [boll, ...inom([K([[36, 62], [60, 72], [84, 62]]), K([[60, 40], [54, 62], [60, 86]])], boll)], boll, [[boll, ROD]]), T.stjarna(60, 62, 25), T.hjarta(60, 62, 24)] },
      { text: 'Rita vågor under delfinen, och vattendroppar.', linjer: [v1, v2, ...[[40, 206], [72, 214], [268, 150], [276, 176]].map(([x, y]) => KS([[x, y - 9], [x + 6, y + 3], [x, y + 8], [x - 6, y + 3]]))] },
    ],
    monster: { ytor: [kropp], undvik: [fena, stj, linje([...mage.pts, [250, 230], [40, 230]])], skala: 0.8 }, skugga: { ytor: [kropp, stj, fena], undvik: [] },
    farg: [[linje([...v1.pts, [270, 295], [30, 295]]), '#bfe9ff'], [rygg, '#6fb7e8'], [kropp, '#8cc9f2'], [linje([...mage.pts, [214, 172], [176, 158], [130, 164], [92, 168]]), '#eef8ff'], [stj, '#6fb7e8'], [fena, '#6fb7e8'], ...[[40, 206], [72, 214], [268, 150], [276, 176]].map(([x, y]) => [KS([[x, y - 9], [x + 6, y + 3], [x, y + 8], [x - 6, y + 3]]), BLA])],
  };
});

// ---------- ★★★ KLURIGA ----------
bild('slott', 'Slottet', '🏰', 3, () => {
  const mur = LS([[100, 160], [200, 160], [200, 270], [100, 270]]), torn = LS([[52, 126], [100, 126], [100, 270], [52, 270]]), mitt = LS([[122, 88], [178, 88], [178, 164], [122, 164]]);
  const tak = LS([[42, 126], [76, 64], [110, 126]]), mtak = LS([[110, 88], [150, 28], [190, 88]]);
  const tinnar = L([[100, 160], [100, 148], [114, 148], [114, 160], [128, 160], [128, 148], [143, 148], [143, 160], [157, 160], [157, 148], [172, 148], [172, 160], [186, 160], [186, 148], [200, 148], [200, 160]]);
  const port = linje([[128, 270], [128, 222], ...E(150, 222, 22, 24, Math.PI, 0.5).pts, [172, 270]]);
  const fonster = (x, y) => linje([...E(x, y, 9, 11, Math.PI, 0.5).pts, [x + 9, y + 18], [x - 9, y + 18], [x - 9, y]]);
  const TOPPAR = [[76, 64], [224, 64], [150, 28]];
  return {
    steg: [
      { text: 'Rita ett högt torn på varje sida.', linjer: par(torn) },
      { text: 'Rita muren mellan tornen, med fyrkantiga taggar.', linjer: [tinnar, L([[100, 270], [200, 270]])] },
      { text: 'Rita ett torn i mitten, bakom muren.', linjer: [L([[122, 148], [122, 88], [178, 88], [178, 148]])] },
      { text: 'Rita spetsiga tak på alla tre tornen.', linjer: [...par(tak), mtak] },
      { text: 'Rita en stor port med rund topp.', linjer: [port, L([[150, 199], [150, 270]]), prick(144, 240, 2.5), prick(156, 240, 2.5)] },
      { text: 'Rita ett fönster i varje torn.', linjer: [...par(fonster(76, 156), L([[76, 145], [76, 174]])), fonster(150, 112), L([[150, 101], [150, 130]])] },
      { text: 'Välj flaggor till taken.', val: [['Spetsig', (x, y) => LS([[x, y - 22], [x + 20, y - 15], [x, y - 8]])], ['Fyrkantig', (x, y) => LS([[x, y - 22], [x + 20, y - 22], [x + 20, y - 8], [x, y - 8]])], ['Svansad', (x, y) => LS([[x, y - 22], [x + 24, y - 22], [x + 16, y - 15], [x + 24, y - 8], [x, y - 8]])]]
        .map(([n, f]) => ting(n, TOPPAR.flatMap(([x, y]) => [L([[x, y], [x, y - 22]]), f(x, y)]), TOPPAR.map(([x, y]) => f(x, y)), TOPPAR.map(([x, y], i) => [f(x, y), [ROD, BLA, GUL][i]]))) },
      { text: 'Rita några stenar i muren, och gräs på marken.', linjer: [L([[108, 186], [122, 186]]), L([[178, 192], [192, 192]]), L([[106, 214], [118, 214]]), L([[180, 226], [194, 226]]), L([[60, 206], [74, 206]]), L([[78, 236], [92, 236]]), L([[226, 210], [240, 210]]), L([[208, 240], [222, 240]]), L([[20, 270], [52, 270]]), L([[248, 270], [280, 270]]), ...par(L([[28, 270], [32, 258], [36, 270], [41, 260], [44, 270]]))] },
    ],
    monster: { ytor: [...par(tak), mtak], skala: 0.7, lista: ['fjall', 'prickar', 'hjartan', 'rander'] }, skugga: { ytor: [...par(torn, tak), mtak], undvik: [] },
    farg: [[mitt, '#ffd9ea'], [mur, '#ffe3f0'], ...par(torn).map((t) => [t, '#ffd0e4']), [linje(tinnar.pts), '#ffe3f0'], ...par(tak).map((t) => [t, LILA]), [mtak, LILA], [port, BRUN], ...par(fonster(76, 156)).map((f) => [f, GUL]), [fonster(150, 112), GUL]],
  };
});

bild('flicka', 'Regnbågsflickan', '👧', 3, () => {
  const ansikte = KS([[150, 40], [180, 54], [186, 86], [172, 112], [150, 120], [128, 112], [114, 86], [120, 54]]);
  const har = KS([[150, 24], [190, 34], [208, 72], [212, 116], [224, 148], [196, 152], [182, 126], [150, 130], [118, 126], [104, 152], [76, 148], [88, 116], [92, 72], [110, 34]]);
  const lugg = K([[116, 76], [130, 68], [142, 48], [160, 66], [184, 78]]);
  const kl = KS([[134, 132], [150, 136], [166, 132], [176, 160], [196, 202], [212, 232], [150, 242], [88, 232], [104, 202], [124, 160]]);
  const arm = KS([[128, 138], [108, 160], [82, 172], [72, 182], [82, 192], [98, 184], [122, 168]]);
  const ben = KS([[126, 232], [142, 234], [141, 266], [128, 266]]), sko = KS([[142, 262], [143, 276], [120, 279], [108, 274], [114, 264], [126, 262]]);
  const ball = E(254, 82, 22, 27);
  const rander = [158, 178, 198, 217].map((y) => K([[70, y], [150, y + 9], [230, y]]));
  const zon = (a, b) => linje([...K([[70, a], [150, a + 9], [230, a]]).pts, ...K([[70, b], [150, b + 9], [230, b]]).pts.reverse()]);
  return {
    steg: [
      { text: 'Rita ett runt ansikte.', linjer: utan(ansikte, linje([[100, 20], [200, 20], [200, 56], [100, 56]])) },
      { text: 'Rita luggen i två böjar.', linjer: [lugg] },
      { text: 'Rita långt hår runt om.', linjer: utan(har, kl, arm, spegla(arm)).flatMap((l) => utan(l, ansikte)) },
      { text: 'Rita ögon med fransar, en näsa och en mun.', linjer: [...par(prick(136, 88, 4.5, 6), L([[131, 83], [126, 80]])), K([[148, 96], [151, 98], [153, 95]]), K([[140, 104], [150, 110], [160, 104]])] },
      { text: 'Rita en klänning som blir bredare nedåt.', linjer: utan(kl, ansikte, arm, spegla(arm)) },
      { text: 'Rita två armar ut åt sidorna.', linjer: par(arm) },
      { text: 'Välj vad hon håller i handen.', val: [ting('Ballong', [ball, K([[230, 178], [246, 152], [252, 110]])], ball, [[ball, ROD]]), ...['blomma', 'stjarna'].map((n) => { const t = T[n](250, 116, 20); return { ...t, linjer: [...t.linjer, K([[230, 178], [240, 160], [248, 134]])] }; })] },
      { text: 'Rita två ben med skor.', linjer: [...utan(par(ben), kl).flatMap((l) => utan(l, sko, spegla(sko))), ...par(sko)] },
      { text: 'Rita ränder på klänningen, till alla regnbågens färger.', linjer: utan(rander.flatMap((r) => inom(r, kl)), arm, spegla(arm)) },
    ],
    skugga: { ytor: [kl, har], undvik: [ansikte, ...par(arm)] },
    farg: [[har, '#ffe08a'], [ansikte, '#ffe3cd'], [linje([...lugg.pts, [192, 50], [150, 30], [108, 50]]), '#ffe08a'], ...par(ben).map((b) => [b, '#ffe3cd']), ...par(sko).map((b) => [b, LILA]), ...[[118, 158], [158, 178], [178, 198], [198, 217], [217, 250]].map(([a, b], i) => [zon(a, b), REGN[i], kl]), ...par(arm).map((b) => [b, '#ffe3cd'])],
  };
});

bild('enhorning', 'Enhörningen', '🦄', 3, () => {
  const huvud = KS([[150, 70], [188, 82], [200, 116], [190, 146], [174, 166], [150, 172], [126, 166], [110, 146], [100, 116], [112, 82]]);
  const nos = K([[116, 144], [132, 136], [150, 134], [168, 136], [184, 144]]);
  const horn = LS([[138, 74], [150, 14], [162, 74]]), ora = KS([[116, 86], [104, 66], [102, 42], [120, 52], [134, 74]]);
  const lugg = KS([[150, 66], [166, 76], [168, 94], [158, 108], [146, 96], [134, 100], [130, 84], [138, 70]]);
  const man = KS([[180, 72], [206, 72], [224, 94], [222, 118], [238, 138], [232, 164], [240, 184], [222, 204], [200, 194], [194, 170], [196, 140], [204, 112]]);
  const kropp = KS([[128, 160], [172, 160], [190, 186], [192, 226], [180, 244], [120, 244], [108, 226], [110, 186]]);
  const ben = LS([[116, 226], [142, 226], [142, 276], [116, 276]]), hov = LS([[116, 264], [142, 264], [142, 276], [116, 276]]);
  const svans = KS([[112, 206], [84, 192], [58, 202], [48, 232], [58, 262], [80, 268], [74, 244], [92, 228], [110, 228]]);
  return {
    steg: [
      { text: 'Rita huvudet. Smalare upptill och nertill.', linjer: utan(huvud, lugg) },
      { text: 'Rita en lugg som ett litet moln i pannan.', linjer: [lugg] },
      { text: 'Rita ett spetsigt horn med ränder.', linjer: [...utan(horn, lugg, huvud), ...inom([L([[130, 62], [170, 52]]), L([[130, 48], [170, 38]]), L([[130, 35], [170, 26]])], horn)] },
      { text: 'Rita två öron.', linjer: utan(par(ora), huvud, horn, lugg) },
      { text: 'Rita stängda ögon med fransar, och en mjuk nos.', linjer: [...par(K([[116, 116], [126, 124], [137, 117]]), L([[118, 119], [112, 124]]), L([[126, 124], [124, 131]]), prick(141, 148, 2.6)), nos, K([[142, 158], [150, 163], [158, 158]])] },
      { text: 'Rita en lång, vågig man på ena sidan.', linjer: [...utan(man, huvud, ora, spegla(ora)), K([[212, 86], [210, 112], [220, 138], [212, 162], [220, 188]])] },
      { text: 'Rita kroppen och två ben med hovar.', linjer: [...utan(kropp, huvud, man, ben, spegla(ben)), ...par(L([[116, 236], [116, 276], [142, 276], [142, 232]]), L([[116, 264], [142, 264]])), L([[142, 243], [158, 243]])] },
      { text: 'Rita en vågig svans.', linjer: [...utan(svans, kropp, ben), K([[102, 214], [74, 212], [60, 234], [66, 256]])] },
      { text: 'Välj vad som svävar bredvid enhörningen.', val: treVal(48, 118, 24, ['stjarna', 'hjarta', 'blomma']) },
    ],
    monster: { ytor: [kropp], undvik: [huvud, man, ...par(ben)], skala: 0.75 }, skugga: { ytor: [kropp, man, svans], undvik: [huvud, ...par(ben)] },
    farg: [[svans, LILA], [man, ROSA], [kropp, VIT], ...par(ben).map((b) => [b, VIT]), ...par(hov).map((b) => [b, LILA]), ...par(ora).map((o) => [o, '#ffe0ec']), [horn, GUL], [huvud, VIT], [linje([...nos.pts, ...huvud.pts.filter(([, y]) => y > 144).sort((a, b) => b[0] - a[0])]), '#ffe0ec'], [lugg, BLA]],
  };
});

bild('drake', 'Draken', '🐲', 3, () => {
  const huvud = KS([[150, 60], [186, 70], [202, 98], [196, 128], [172, 144], [150, 147], [128, 144], [104, 128], [98, 98], [114, 70]]);
  const horn = KS([[118, 72], [104, 50], [100, 26], [118, 38], [134, 64]]);
  const kropp = KS([[150, 134], [180, 154], [196, 200], [190, 250], [150, 264], [110, 250], [104, 200], [120, 154]]);
  const mage = KS([[150, 150], [170, 172], [176, 212], [166, 250], [150, 254], [134, 250], [124, 212], [130, 172]]);
  const vinge = linje([...K([[112, 176], [88, 128], [40, 104]]).pts, ...K([[40, 104], [42, 136], [30, 166]]).pts, ...K([[30, 166], [52, 162], [66, 180]]).pts, ...K([[66, 180], [84, 176], [100, 196]]).pts, [112, 176]]);
  const fot = KS([[92, 268], [94, 250], [114, 242], [134, 252], [138, 270], [114, 278]]);
  const svans = KS([[186, 226], [218, 240], [240, 222], [238, 196], [254, 196], [264, 226], [244, 262], [204, 266], [184, 254]]);
  const spets = LS([[226, 200], [248, 164], [270, 200], [248, 192]]);
  const kam = [LS([[139, 63], [150, 40], [161, 63]])];
  const arm = KS([[116, 176], [104, 196], [108, 214], [122, 214], [128, 196]]);
  return {
    steg: [
      { text: 'Rita ett stort, brett huvud.', linjer: [huvud] },
      { text: 'Rita två horn, och en tagg mitt emellan.', linjer: utan([...par(horn), ...kam], huvud) },
      { text: 'Rita stora ögon, näsborrar och en mun med två tänder.', linjer: [...par(E(126, 96, 13, 15), prick(129, 98, 6, 8), prick(143, 119, 2.5)), K([[118, 126], [150, 136], [182, 126]]), ...par(L([[130, 131], [134, 140], [138, 134]]))] },
      { text: 'Rita kroppen, med en oval mage.', linjer: [...utan(kropp, huvud, arm, spegla(arm), fot, spegla(fot)), ...utan(mage, huvud, arm, spegla(arm), fot, spegla(fot))] },
      { text: 'Rita två små armar och två stora fötter.', linjer: [...par(arm, fot), ...par(L([[106, 266], [106, 275]]), L([[120, 267], [120, 277]]))] },
      { text: 'Välj en spets till svansen. Rita den till höger.', val: [ting('Pil', spets, spets, [[spets, ORANGE]]), T.hjarta(248, 180, 24), T.stjarna(248, 180, 26)] },
      { text: 'Rita två vingar med uddar nertill.', linjer: utan(par(vinge), kropp, huvud, arm, spegla(arm)) },
      { text: 'Rita en lång svans fram till spetsen.', linjer: utan(svans, kropp, spegla(fot)) },
      { text: 'Rita ränder på magen.', linjer: utan([172, 190, 208, 226].flatMap((y) => inom(K([[118, y], [150, y + 6], [182, y]]), mage)), arm, spegla(arm), fot, spegla(fot)) },
    ],
    monster: { ytor: par(vinge), undvik: [kropp, huvud], skala: 0.75 }, skugga: { ytor: [kropp, huvud, svans], undvik: [mage, ...par(arm, fot)] },
    farg: [...par(vinge).map((v) => [v, LILA]), [svans, GRON], ...par(horn).map((h) => [h, GUL]), [kam[0], ORANGE], [kropp, GRON], [mage, '#fff0b3'], [huvud, GRON], ...par(E(126, 96, 13, 15)).map((o) => [o, VIT]), ...par(arm).map((o) => [o, GRON]), ...par(fot).map((o) => [o, GRON])],
  };
});

// ---------- FIGURER: samma huvud, olika hår. Skapas stort (mitt i 150,128) och krymps med h() ----------
const stor = (l, s, cx, cy) => ({ ...l, pts: l.pts.map(([x, y]) => [cx + (x - 150) * s, cy + (y - 128) * s]) });
const ANSIKTE = KS([[150, 69], [192, 83], [206, 122], [195, 162], [170, 184], [150, 190], [130, 184], [105, 162], [94, 122], [108, 83]]);
const PANNA = par(K([[150, 74], [134, 90], [112, 104], [98, 126]]));             // mittbena
const DRAG = [...par(prick(125, 138, 8, 11), K([[110, 137], [116, 126], [128, 123], [138, 130]]), L([[110, 135], [102, 130]]), L([[115, 128], [108, 121]]), K([[114, 113], [124, 108], [135, 111]])), K([[146, 156], [150, 159], [154, 156]]), K([[134, 167], [150, 178], [166, 167]])];
const KINDER = par(E(110, 160, 8, 5));
const KRONA = linje([[108, 64], [100, 24], [126, 42], [150, 6], [174, 42], [200, 24], [192, 64], ...K([[192, 64], [150, 52], [108, 64]]).pts]);
const HY = '#ffe3cd';
// tak = det av ansiktet som håret täcker (pannan ovanför luggen)
const TAK = linje([...K([[98, 126], [112, 104], [134, 90], [150, 74]]).pts, ...K([[150, 74], [166, 90], [188, 104], [202, 126]]).pts, [230, 126], [230, 40], [70, 40], [70, 126]]);

bild('krona', 'Kronan', '👑', 1, () => {
  const krona = linje([[56, 226], [40, 104], [92, 150], [150, 62], [208, 150], [260, 104], [244, 226]]);
  const band = KS([[52, 226], [100, 236], [150, 239], [200, 236], [248, 226], [252, 240], [246, 256], [200, 266], [150, 269], [100, 266], [54, 256], [48, 240]]);
  const topp = [[40, 92, 12], [150, 49, 14], [260, 92, 12]].map(([x, y, r]) => E(x, y, r));
  const sten = [[84, 250, 9, 8], [118, 254, 8, 8], [182, 254, 8, 8], [216, 250, 9, 8]].map((a) => E(...a)), m = E(150, 254, 12, 9);
  const dropp = KS([[88, 178], [98, 198], [88, 212], [78, 198]]);
  return {
    steg: [
      { text: 'Rita ett långt, böjt band längst ner.', linjer: [band] },
      { text: 'Rita tre höga spetsar. Den i mitten är högst.', linjer: utan(krona, band) },
      { text: 'Rita en pärla på varje spets.', linjer: utan(topp, krona) },
      { text: 'Välj en stor ädelsten till mitten.', val: treVal(150, 178, 31) },
      { text: 'Rita en droppe på varje sida om stenen.', linjer: par(dropp) },
      { text: 'Rita ädelstenar på bandet.', linjer: [m, ...sten] },
      { text: 'Rita glitter runt kronan.', linjer: [LS(stjarna(88, 58, 11)), LS(stjarna(212, 58, 11)), ...par(L([[20, 150], [20, 166]]), L([[12, 158], [28, 158]]))] },
    ],
    monster: { ytor: [krona], undvik: [band], skala: 0.8 }, skugga: { ytor: [linje([...krona.pts, [240, 240], [150, 250], [60, 240]]), band], undvik: [] },
    farg: [[linje([...krona.pts, [240, 240], [150, 250], [60, 240]]), GUL], [band, '#ffd23f'], ...topp.map((t) => [t, ROSA]), ...par(dropp).map((d) => [d, BLA]), [m, ROD], ...sten.map((x, i) => [x, [BLA, GRON, GRON, BLA][i]]), [LS(stjarna(88, 58, 11)), GUL], [LS(stjarna(212, 58, 11)), GUL]],
  };
});

bild('portratt', 'Prinsessan Rosa', '👸', 2, () => {
  const halva = K([[150, 74], [166, 90], [188, 104], [204, 132], [202, 164], [206, 194], [224, 212], [246, 204], [250, 180], [238, 158], [236, 104], [204, 60], [150, 46]]);
  const har = par(halva), slinga = par(K([[214, 116], [220, 150], [218, 176], [230, 194]]), K([[166, 62], [194, 76], [212, 104]]));
  const hals = linje([[134, 184], [134, 206], ...K([[134, 206], [118, 214], [98, 222]]).pts, [106, 262], [194, 262], [202, 222], ...K([[202, 222], [182, 214], [166, 206]]).pts, [166, 184]]);
  const arm = KS([[200, 222], [226, 218], [248, 236], [248, 264], [226, 280], [200, 268]]);
  const liv = linje([...K([[100, 244], [124, 230], [150, 246], [176, 230], [200, 244]]).pts, [202, 268], [196, 294], [104, 294], [98, 268]]);
  return {
    steg: [
      { text: 'Rita ansiktet, som ett ägg med spetsen ner. Lämna öppet högst upp.', linjer: utan(ANSIKTE, TAK) },
      { text: 'Rita håret i pannan, med en bena i mitten.', linjer: [...PANNA] },
      { text: 'Rita en krona med tre spetsar.', linjer: [KRONA, ...par(E(100, 18, 5))] },
      { text: 'Rita stora ögon med fransar och ögonbryn.', linjer: DRAG.slice(0, 10) },
      { text: 'Rita näsan, munnen och två rosiga kinder.', linjer: [...DRAG.slice(10), ...KINDER] },
      { text: 'Rita långt hår med en lock längst ner på varje sida.', linjer: utan(har, KRONA, linje([...TAK.pts.slice(0, 50), [202, 135], [98, 135]])).flatMap((l) => utan(l, ANSIKTE)) },
      { text: 'Rita slingor i håret.', linjer: utan(slinga, KRONA) },
      { text: 'Rita hals och axlar.', linjer: utan([K([[134, 186], [134, 206], [118, 214], [98, 222]]), K([[166, 186], [166, 206], [182, 214], [202, 222]])], ANSIKTE, ...har) },
      { text: 'Rita två puffärmar.', linjer: utan(par(arm), ...har) },
      { text: 'Rita klänningens överdel, formad som ett hjärta upptill.', linjer: utan([K([[100, 244], [124, 230], [150, 246], [176, 230], [200, 244]]), ...par(L([[200, 270], [196, 294]]))], arm, spegla(arm)) },
      { text: 'Rita ett halsband.', linjer: par(K([[134, 204], [142, 214], [150, 217]])) },
      { text: 'Välj en berlock till halsbandet.', val: treVal(150, 227, 9.5) },
      { text: 'Rita juveler i kronan och veck på ärmarna.', linjer: [hjarta(150, 38, 9), ...par(E(124, 53, 4)), ...par(K([[222, 232], [228, 248], [224, 266]]), K([[236, 236], [240, 250], [236, 262]]))] },
    ],
    monster: { ytor: [liv], undvik: par(arm), skala: 0.8 }, skugga: { ytor: [...har, liv, ...par(arm)], undvik: [ANSIKTE, KRONA] },
    farg: [...par(arm).map((a) => [a, ROSA]), [hals, HY], [liv, '#ff8fc0'], [ANSIKTE, HY], ...har.map((x) => [linje(x.pts), '#d9975a']), [linje([...PANNA[0].pts.slice().reverse(), ...PANNA[1].pts, [204, 90], [150, 46], [96, 90]]), '#d9975a'], [KRONA, GUL], ...par(E(100, 18, 5)).map((x) => [x, ROSA]), [hjarta(150, 38, 9), '#ff7ab0'], ...par(E(124, 53, 4)).map((x) => [x, BLA]), ...KINDER.map((k) => [k, ROSA])],
  };
});

bild('ballerina', 'Ballerinan', '🩰', 3, () => {
  const h = (l) => stor(l, 0.44, 150, 84), ans = h(ANSIKTE), har = h(KS([[150, 48], [196, 60], [218, 100], [212, 140], [198, 150], [150, 80], [102, 150], [88, 140], [82, 100], [104, 60]])), knut = h(E(150, 28, 28, 24)), band = h(KS([[126, 48], [150, 42], [174, 48], [172, 57], [150, 52], [128, 57]]));
  const arm = KS([[134, 116], [104, 104], [80, 76], [66, 42], [72, 34], [82, 40], [94, 68], [114, 92], [136, 106]]);
  const liv = linje([...K([[133, 122], [142, 116], [150, 123], [158, 116], [167, 122]]).pts, [163, 158], [137, 158], [133, 122]]);
  const uddar = (x0, x1, y, n, d, b) => { const p = []; for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, c = x0 + (x1 - x0) * (i + 1) / n, by = (x) => y + b * (1 - ((x - 150) / ((x1 - x0) / 2)) ** 2); for (let j = 0; j <= 10; j++) { const t = j / 10, x = a + (c - a) * t; p.push([x, by(x) + Math.sin(t * Math.PI) * d]); } } return linje(p); };
  const k1b = uddar(66, 234, 178, 8, 9, 14), k1 = linje([...K([[137, 158], [104, 160], [66, 178]]).pts, ...k1b.pts, ...K([[234, 178], [196, 160], [163, 158]]).pts]);
  const k2b = uddar(54, 246, 188, 9, 9, 18), k2 = linje([[66, 178], [54, 188], ...k2b.pts, [246, 188], [234, 178]]);
  const ben1 = linje([...K([[139, 206], [141, 236], [146, 266]]).pts, [149, 290], [153, 290], ...K([[156, 266], [157, 236], [157, 206]]).pts]);
  const ben2 = KS([[166, 204], [188, 216], [212, 232], [204, 243], [178, 246], [158, 252], [152, 246], [170, 237], [186, 232], [170, 220], [160, 208]]);
  const skoA = inom([L([[140, 258], [160, 258]])], ben1);
  return {
    steg: [
      { text: 'Rita ett litet ansikte högt upp på pappret.', linjer: utan(ans, har) },
      { text: 'Rita håret, slätt bakåt.', linjer: utan(har, linje([])) },
      { text: 'Rita en hårknut med ett band runt.', linjer: [band, ...utan(knut, har, band)] },
      { text: 'Rita ögon med fransar, näsa och mun.', linjer: DRAG.map(h) },
      { text: 'Rita hals och klänningens överdel.', linjer: [...utan(par(L([[144, 108], [144, 117]])), ans), liv] },
      { text: 'Rita två armar som sträcker sig upp.', linjer: utan(par(arm), ans, har, liv) },
      { text: 'Rita kjolen. Den står rakt ut, med uddar.', linjer: utan([linje(k1.pts)], liv) },
      { text: 'Rita ett lager tyll till, under det första.', linjer: utan([linje(k2.pts)], k1) },
      { text: 'Rita benet hon står på, med foten rakt ner på tå.', linjer: utan([linje(ben1.pts)], k2, k1, ben2) },
      { text: 'Rita det andra benet, böjt åt sidan, med foten mot knät.', linjer: utan(ben2, k2, k1) },
      { text: 'Rita balettskor med band som korsas.', linjer: [...skoA, ...inom([L([[138, 246], [160, 256]]), L([[160, 244], [138, 254]]), L([[172, 230], [178, 250]])], ben1).filter((_, i) => i < 2), ...inom([L([[176, 228], [180, 252]])], ben2)] },
      { text: 'Välj en dekoration till klänningen.', val: treVal(150, 141, 10, ['blomma', 'hjarta', 'rosett']) },
      { text: 'Rita stjärnor som glittrar runt henne.', linjer: [LS(stjarna(34, 120, 12)), LS(stjarna(266, 120, 12)), LS(stjarna(48, 240, 9)), LS(stjarna(252, 256, 9))] },
    ],
    monster: { ytor: [k1], undvik: [liv], skala: 0.75 }, skugga: { ytor: [k1, k2, liv, har], undvik: [ans] },
    farg: [[ben1, HY], [ben2, HY], [linje([[143, 258], [160, 258], [153, 291], [149, 291]]), ROSA], [KS([[178, 246], [158, 252], [152, 246], [170, 237], [178, 234]]), ROSA], [k2, '#ffd3e6'], [k1, ROSA], ...par(arm).map((a) => [a, HY]), [LS([[144, 106], [156, 106], [160, 120], [140, 120]]), HY], [liv, '#ff7ab0'], [knut, '#a8683c'], [ans, HY], [har, '#a8683c'], [band, '#ff7ab0'], ...[[34, 120, 12], [266, 120, 12], [48, 240, 9], [252, 256, 9]].map((a) => [LS(stjarna(...a)), GUL])],
  };
});

bild('sjojungfru', 'Sjöjungfrun', '🧜‍♀️', 3, () => {
  const h = (l) => stor(l, 0.5, 150, 74), ans = h(ANSIKTE);
  const halva = K([[150, 45], [158, 54], [169, 62], [178, 78], [180, 98], [174, 122], [184, 144], [178, 166], [194, 176], [208, 160], [202, 136], [208, 112], [196, 86], [192, 58], [174, 38], [150, 32]]);
  const har = par(halva), slinga = par(K([[186, 74], [192, 100], [188, 126], [194, 152]]));
  const snacka = KS([[149, 127], [146, 140], [136, 143], [128, 138], [127, 126], [138, 121]]);
  const kropp = linje([[143, 104], [143, 113], ...K([[143, 113], [128, 118], [130, 142], [134, 160]]).pts, [166, 160], ...K([[166, 160], [170, 142], [172, 118], [157, 113]]).pts, [157, 104]]);
  const arm = KS([[128, 117], [112, 130], [96, 150], [80, 156], [74, 164], [84, 170], [102, 164], [118, 148], [130, 134]]);
  const stj = linje([...K([[133, 156], [124, 182], [132, 218], [160, 250], [198, 266], [236, 254]]).pts, ...K([[242, 240], [212, 242], [190, 222], [178, 188], [167, 156]]).pts]);
  const fena = KS([[234, 252], [226, 226], [232, 196], [246, 204], [256, 222], [276, 222], [292, 238], [278, 256], [252, 264]]);
  const linning = KS([[131, 158], [140, 164], [150, 160], [160, 164], [169, 158], [170, 168], [160, 175], [150, 170], [140, 175], [129, 168]]);
  const bubb = [[38, 84, 9], [54, 58, 6], [32, 48, 5], [258, 92, 8], [272, 64, 6]].map((a) => E(...a));
  const tang = K([[40, 288], [30, 262], [46, 240], [34, 216], [46, 196]]), tang2 = K([[58, 288], [66, 268], [56, 250], [66, 232]]);
  const st = LS(stjarna(92, 274, 15));
  return {
    steg: [
      { text: 'Rita ett ansikte högt upp på pappret.', linjer: utan(ans, h(TAK)) },
      { text: 'Rita håret i pannan, med en bena i mitten.', linjer: PANNA.map(h) },
      { text: 'Välj ett smycke till håret. Rita det snett ovanför pannan.', val: treVal(172, 46, 12, ['stjarna', 'blomma', 'hjarta']) },
      { text: 'Rita långt, vågigt hår ner på båda sidor.', linjer: utan(utan(har, ans), h(linje([[90, 60], [210, 60], [202, 130], [98, 130]]))).concat(par(K([[150, 32], [174, 38], [192, 58]]))) },
      { text: 'Rita ögon med fransar, näsa och mun.', linjer: DRAG.map(h) },
      { text: 'Rita två snäckor.', linjer: par(snacka, L([[138, 122], [134, 140]]), L([[138, 122], [141, 141]])) },
      { text: 'Rita hals, axlar och midja.', linjer: utan(par(K([[143, 104], [143, 113], [128, 118], [130, 142], [134, 160]])), ans, ...har, snacka, spegla(snacka), arm, spegla(arm)) },
      { text: 'Rita två armar ut åt sidorna.', linjer: utan(par(arm), ...har) },
      { text: 'Rita en lång stjärt som böjer sig åt höger.', linjer: [linning, ...utan([linje(stj.pts)], linning, fena)] },
      { text: 'Rita stjärtfenan som två stora blad.', linjer: [fena] },
      { text: 'Rita slingor i håret och streck i fenan.', linjer: [...slinga, K([[240, 246], [240, 226], [238, 210]]), K([[246, 248], [262, 240], [280, 238]])] },
      { text: 'Rita bubblor, sjögräs och en sjöstjärna på botten.', linjer: [...bubb, tang, tang2, st, K([[20, 290], [90, 292], [160, 288], [230, 292], [284, 288]])] },
    ],
    monster: { ytor: [stj], undvik: [linning, fena], skala: 0.8, lista: ['fjall', 'hjartan', 'stjarnor', 'rander'] }, skugga: { ytor: [stj, fena, ...har], undvik: [ans, linning, ...par(arm)] },
    farg: [...bubb.map((b) => [b, '#cdeeff']), [fena, '#7fdcc8'], [stj, '#5fcfb8'], [kropp, HY], ...par(snacka).map((x) => [x, LILA]), [ans, HY], ...par(arm).map((a) => [a, HY]), ...har.map((x) => [x, '#ff8a6b']), [h(linje([...PANNA[0].pts.slice().reverse(), ...PANNA[1].pts, [204, 90], [150, 44], [96, 90]])), '#ff8a6b'], [linning, GUL], [st, ORANGE]],
  };
});

bild('alva', 'Älvan', '🧚', 3, () => {
  const h = (l) => stor(l, 0.48, 150, 82), ans = h(ANSIKTE);
  const har = h(linje([...K([[98, 134], [86, 110], [100, 64], [150, 46], [200, 64], [214, 110], [202, 134]]).pts, ...K([[202, 134], [190, 104], [164, 92], [140, 74], [122, 100], [98, 134]]).pts]));
  const tofs = h(KS([[214, 76], [238, 58], [268, 70], [280, 108], [270, 150], [282, 178], [256, 176], [240, 148], [240, 110], [222, 92]])), ora = h(KS([[204, 124], [224, 112], [240, 104], [232, 130], [216, 146], [202, 146]]));
  const rosA = blomma(178, 47, 8.5), rosB = blomma(122, 47, 8.5), knopp = rosA.concat(rosB);
  const v1 = KS([[164, 128], [190, 96], [232, 60], [270, 58], [280, 92], [262, 128], [222, 148], [176, 146]]), v2 = KS([[172, 148], [214, 152], [246, 172], [252, 204], [228, 214], [198, 192], [174, 164]]);
  const liv = linje([[134, 116], ...K([[134, 116], [142, 121], [150, 117], [158, 121], [166, 116]]).pts, [162, 150], [138, 150], [134, 116]]);
  const blad = (x0, y0, x1, y1, b) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), n = [-dy / l * b, dx / l * b], q = (t, f) => [x0 + dx * t + n[0] * f, y0 + dy * t + n[1] * f]; return linje([...K([q(0, 0.35), q(0.45, 1), q(0.8, 0.7), q(1, 0)]).pts, ...K([q(1, 0), q(0.8, -0.7), q(0.45, -1), q(0, -0.35)]).pts, q(0, 0.35)]); };
  const mitt = blad(150, 148, 150, 218, 15), sid = blad(158, 148, 184, 210, 15), yt = blad(162, 147, 210, 190, 13);
  const kjol = [mitt, sid, spegla(sid), yt, spegla(yt)];
  const armV = KS([[134, 118], [116, 130], [102, 148], [92, 158], [98, 165], [110, 160], [124, 144], [135, 134]]), armH = KS([[166, 118], [186, 122], [204, 108], [216, 94], [224, 99], [214, 118], [194, 137], [166, 134]]);
  const stav = L([[208, 122], [240, 40]]);
  const ben = KS([[139, 200], [138, 236], [140, 262], [132, 272], [130, 282], [142, 282], [150, 270], [149, 236], [149, 200]]);
  const sko = KS([[138, 264], [149, 266], [148, 280], [134, 287], [120, 283], [132, 274]]);
  const gomt = [...kjol, liv];
  return {
    steg: [
      { text: 'Rita ett ansikte högt upp på pappret.', linjer: utan(ans, har, ora, spegla(ora)) },
      { text: 'Rita en sidbena och hår över huvudet.', linjer: utan(har, ...knopp) },
      { text: 'Rita två spetsiga älvöron.', linjer: utan(par(ora), har) },
      { text: 'Rita ögon med fransar, näsa och mun.', linjer: DRAG.map(h) },
      { text: 'Rita två blommor i håret.', linjer: knopp },
      { text: 'Rita två tofsar under blommorna.', linjer: utan(par(tofs), har, ora, spegla(ora), ...knopp) },
      { text: 'Rita hals och klänningens överdel.', linjer: [...utan(par(L([[144, 108], [144, 118]])), ans, liv), liv] },
      { text: 'Rita en kjol av fem blomblad. Börja med det i mitten.', linjer: [mitt, ...utan(par(sid), mitt, liv), ...utan(par(yt), mitt, sid, spegla(sid), liv)] },
      { text: 'Rita en arm som hänger och en arm som sträcker sig upp.', linjer: utan([armV, armH], liv, ans, ...kjol) },
      { text: 'Rita två ben med små spetsiga skor.', linjer: [...utan(par(ben), ...kjol, sko, spegla(sko)), ...par(sko)] },
      { text: 'Välj en topp till trollstaven. Rita den högt upp till höger.', val: treVal(244, 28, 17, ['stjarna', 'hjarta', 'blomma']) },
      { text: 'Rita själva staven, ner till handen.', linjer: utan(stav, armH) },
      { text: 'Rita två stora vingar bakom ryggen.', linjer: utan(par(v1), ...gomt, armV, armH, ans, tofs, spegla(tofs), ora, spegla(ora), har) },
      { text: 'Rita två mindre vingar nedanför.', linjer: utan(par(v2), ...gomt, armV, armH, v1, spegla(v1)) },
      { text: 'Rita streck i bladen, och glitter runt staven.', linjer: [L([[150, 158], [150, 200]]), ...par(L([[163, 160], [177, 194]]), L([[172, 157], [198, 179]])), L([[268, 18], [276, 12]]), L([[272, 34], [282, 38]]), L([[222, 14], [214, 8]]), L([[244, 4], [244, 7]]), ...par(prick(270, 236, 2.5), prick(256, 254, 2), prick(278, 262, 3))] },
    ],
    monster: { ytor: par(v1), undvik: [...gomt, armV, armH, ans, ora, spegla(ora), har, ...par(tofs, v2)], skala: 0.75 }, skugga: { ytor: [...kjol.slice(0, 3), ...par(v2)], undvik: [liv, armV] },
    farg: [...par(v2).map((v) => [v, '#d8f3ff']), ...par(v1).map((v) => [v, '#e6dcff']), ...par(tofs).map((t) => [t, '#ffb06b']), ...par(ben).map((b) => [b, HY]), ...par(sko).map((b) => [b, '#5fb86a']), [LS([[144, 106], [156, 106], [160, 120], [140, 120]]), HY], [armV, HY], [armH, HY], ...par(yt).map((b) => [b, '#ff9cc8']), ...par(sid).map((b) => [b, ROSA]), [mitt, '#ffd0e4'], [liv, '#7ccf7f'], ...par(ora).map((o) => [o, HY]), [ans, HY], [har, '#ffb06b'], ...[rosA, rosB].flatMap((r) => [...r.slice(1).map((x) => [x, LILA]), [r[0], GUL]])],
  };
});

bild('prinsessa', 'Prinsessan på balen', '💃', 3, () => {
  const h = (l) => stor(l, 0.46, 150, 72), ans = h(ANSIKTE), krona = h(KRONA);
  const halva = h(K([[150, 74], [166, 90], [188, 104], [204, 132], [202, 164], [206, 194], [224, 212], [246, 204], [250, 180], [238, 158], [236, 104], [204, 60], [150, 46]])), har = par(halva);
  const liv = linje([...K([[131, 114], [141, 108], [150, 116], [159, 108], [169, 114]]).pts, [164, 148], ...K([[164, 148], [150, 154], [136, 148]]).pts, [131, 114]]);
  const puff = KS([[130, 108], [116, 106], [106, 116], [108, 128], [122, 132], [132, 124]]);
  const arm = KS([[110, 129], [98, 146], [90, 162], [82, 170], [88, 178], [100, 172], [110, 156], [121, 132]]);
  const kant = K([[136, 148], [104, 170], [70, 214], [44, 270]]);
  const fall = [44, 74, 104, 134, 166, 196, 226, 256].flatMap((x, i, a) => { if (i === 7) return []; const c = a[i + 1], y = (q) => 270 + 14 * (1 - ((q - 150) / 106) ** 2); return Array.from({ length: 11 }, (_, j) => { const q = x + (c - x) * j / 10; return [q, y(q) + Math.sin(j / 10 * Math.PI) * 8]; }); });
  const kjol = linje([...kant.pts, ...fall, ...spegla(kant).pts.slice().reverse()]);
  const over = linje([...K([[137, 149], [110, 176], [84, 212], [70, 238]]).pts, ...K([[70, 238], [92, 246], [104, 230]]).pts, ...K([[104, 230], [124, 232], [128, 212]]).pts, ...K([[128, 212], [142, 206], [150, 192]]).pts, ...K([[150, 192], [158, 206], [172, 212]]).pts, ...K([[172, 212], [176, 232], [196, 230]]).pts, ...K([[196, 230], [208, 246], [230, 238]]).pts, ...K([[230, 238], [216, 212], [190, 176], [163, 149]]).pts]);
  const PLATSER = [[150, 190], [127, 212], [173, 212], [103, 232], [197, 232]], ros = PLATSER.map(([x, y]) => E(x, y, 8));
  const rosett = KS([[150, 152], [136, 143], [128, 148], [128, 160], [136, 163]]);
  const knut = E(150, 153, 5);
  const veck = par(K([[110, 236], [100, 256], [96, 278]]), K([[134, 218], [128, 248], [128, 280]]));
  return {
    steg: [
      { text: 'Rita ett litet ansikte högt upp på pappret.', linjer: utan(ans, h(TAK)) },
      { text: 'Rita håret i pannan, med en bena i mitten.', linjer: PANNA.map(h) },
      { text: 'Rita en krona med tre spetsar.', linjer: [krona] },
      { text: 'Rita långt hår med en lock längst ner på varje sida.', linjer: utan(har, krona, ans, h(linje([[96, 80], [204, 80], [202, 132], [98, 132]]))) },
      { text: 'Rita ögon med fransar, näsa och mun.', linjer: DRAG.map(h) },
      { text: 'Rita hals och klänningens överdel.', linjer: [...utan(par(L([[143, 98], [143, 109]])), ans, liv), liv] },
      { text: 'Rita två puffärmar.', linjer: utan(par(puff), liv, ...har) },
      { text: 'Rita två armar ut åt sidorna.', linjer: utan(par(arm), puff, spegla(puff), ...har) },
      { text: 'Rita en rosett i midjan.', linjer: [knut, ...utan(par(rosett), knut)] },
      { text: 'Rita överkjolen. Den hänger i mjuka bågar.', linjer: utan([linje(over.pts)], rosett, spegla(rosett), knut, liv, arm, spegla(arm), ...ros) },
      { text: 'Rita den stora kjolen, med uddar längst ner.', linjer: utan([linje(kjol.pts)], over, liv, rosett, spegla(rosett), arm, spegla(arm), knut) },
      { text: 'Välj en dekoration till mellanrummen mellan bågarna.', val: ['hjarta', 'stjarna', 'blomma'].map((n) => flera(PLATSER.map(([x, y]) => T[n](x, y, 8)))) },
      { text: 'Rita långa veck i kjolen.', linjer: utan(veck, over, ...ros) },
      { text: 'Rita ett halsband, och stjärnor runt prinsessan.', linjer: [K([[143, 103], [150, 108], [157, 103]]), LS(stjarna(48, 70, 13)), LS(stjarna(252, 70, 13)), LS(stjarna(30, 140, 9)), LS(stjarna(270, 140, 9)), LS(stjarna(62, 118, 7)), LS(stjarna(238, 118, 7))] },
    ],
    monster: { ytor: [kjol], undvik: [liv, knut, ...par(rosett, arm)], skala: 0.85 }, skugga: { ytor: [kjol, over, ...har], undvik: [ans, liv, ...par(arm)] },
    farg: [[kjol, '#ffc3dc'], [over, '#ff8fc0'], ...par(arm).map((a) => [a, HY]), [LS([[143, 96], [157, 96], [166, 112], [150, 118], [134, 112]]), HY], ...par(puff).map((a) => [a, '#ffc3dc']), [liv, '#ff8fc0'], [ans, HY], ...har.map((x) => [x, '#ffd873']), [h(linje([...PANNA[0].pts.slice().reverse(), ...PANNA[1].pts, [204, 90], [150, 46], [96, 90]])), '#ffd873'], [krona, GUL], ...par(rosett).map((r) => [r, LILA]), [knut, LILA], ...[[48, 70, 13], [252, 70, 13], [30, 140, 9], [270, 140, 9], [62, 118, 7], [238, 118, 7]].map((a) => [LS(stjarna(...a)), GUL])],
  };
});

function stjarna(x, y, r) { return Array.from({ length: 10 }, (_, i) => { const v = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(v) * q, y + Math.sin(v) * q]; }); }
// =============================================================
//  MÖNSTER OCH SKUGGNING – räknas fram så att de aldrig krockar med det man redan ritat
// =============================================================
const MONSTER_AVSTAND = 27, SKUGG_BREDD = 13, SKUGG_TATHET = 5.5;   // större avstånd = färre saker att rita
const strack = (l, d = 1.5) => l.pts.flatMap((p, i) => {            // tätare punkter
  if (!i) return [p];
  const q = l.pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / d));
  return Array.from({ length: n }, (_, j) => [q[0] + (p[0] - q[0]) * (j + 1) / n, q[1] + (p[1] - q[1]) * (j + 1) / n]);
});
// karta över allt som redan är ritat, med lite luft runt om
function upptaget(linjer, luft) {
  const B = 340, k = new Uint8Array(B * B), mitt = new Uint8Array(B * B), ring = [];
  for (let a = -luft; a <= luft; a++) for (let b = -luft; b <= luft; b++) if (a * a + b * b <= luft * luft) ring.push(b * B + a);
  for (const l of linjer) for (const [x, y] of strack(l)) {
    const r = (Math.round(y) + 20) * B + Math.round(x) + 20;
    if (!mitt[r]) { mitt[r] = 1; for (const o of ring) k[r + o] = 1; }
  }
  return ([x, y]) => k[(Math.round(y) + 20) * B + Math.round(x) + 20] === 1;
}
const MONSTER = {
  prickar: ['Prickar', (x, y, q) => E(x, y, 4.6 * q)],
  hjartan: ['Hjärtan', (x, y, q) => hjarta(x, y, 7 * q)],
  stjarnor: ['Stjärnor', (x, y, q) => LS(stjarna(x, y, 8 * q))],
  rander: ['Ränder'], fjall: ['Fjäll'],
};
function monster(sort, ytor, undvik, skala, ritat) {
  const full = upptaget(ritat, 3), ut = [], q = Math.max(0.72, skala);
  for (const yta of ytor) {
    const x = yta.pts.map((p) => p[0]), y = yta.pts.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)], mx = (x0 + x1) / 2;
    const inne = (p) => inuti(p, yta.pts) && !undvik.some((f) => inuti(p, f.pts)) && !full(p);
    if (sort === 'rander') { for (let b = y0 + 14 * skala; b < y1 + 12; b += 17 * skala) ut.push(...klipp(K([[x0 - 2, b], [mx, b + 5], [x1 + 2, b]]), inne)); continue; }
    if (sort === 'fjall') {
      const s = 19 * skala;
      for (let b = y0, rad = 0; b < y1; b += s * 0.8, rad++) for (let a = x0 - s; a < x1 + s; a += s) {
        const m = a + (rad % 2 ? s / 2 : 0), u = K([[m - s * 0.44, b], [m - s * 0.26, b + s * 0.36], [m, b + s * 0.48], [m + s * 0.26, b + s * 0.36], [m + s * 0.44, b]]);
        if (strack(u).every(inne)) ut.push(u);
      }
      continue;
    }
    const d = MONSTER_AVSTAND * skala;
    for (let b = y0 + d * 0.4, rad = 0; b < y1; b += d * 0.72, rad++) for (let k = -12; k <= 12; k++) {
      const f = MONSTER[sort][1](mx + (k + (rad % 2 ? 0.5 : 0)) * d, b, q);
      if (strack(f).every(inne)) ut.push({ ...f, yta: true });
    }
  }
  return ut;
}
// sneda streck längs kanten längst från ljuset (nere till höger)
function skugga(ytor, undvik, ritat) {
  const full = upptaget(ritat, 2), ut = [];
  for (const yta of ytor) { const [x0, x1, y0, y1] = lada(yta.pts); for (let c = Math.ceil((x0 + y0) / SKUGG_TATHET) * SKUGG_TATHET; c < x1 + y1; c += SKUGG_TATHET) ut.push(...klipp(L([[Math.min(x1, c - y0), Math.max(y0, c - x1)], [Math.max(x0, c - y1), Math.min(y1, c - x0)]]), (p) =>
    inuti(p, yta.pts) && !inuti([p[0] + SKUGG_BREDD, p[1] + SKUGG_BREDD * 0.7], yta.pts) && !undvik.some((f) => inuti(p, f.pts)) && !full(p)).filter((l) => l.pts.length > 5)); }
  return ut.map((l) => ({ ...linje([l.pts[0], l.pts[l.pts.length - 1]]), tunn: true }));
}

// Bygger bilden med det man valt. val: { stegnummer: valt nummer }. Ett val utan svar har inga linjer än.
// till = sista steget som behövs just nu (mönster och skuggning tar längst tid och räknas bara ut när de ska visas)
let senast = {};   // de senast uträknade mönstren, så att det går direkt att byta mellan dem
export function bygg(b, val = {}, till = Infinity) {
  const steg = [], fram = [], bak = [], former = [];
  const lagg = (s) => {
    const nr = steg.length;
    if (!s.val) { steg.push({ text: s.text, linjer: s.linjer.flatMap((x) => (x.fylld || !strack(x).some((p) => former.some((f) => inuti(p, f.pts))) ? [x] : utan(x, ...former))) }); return; }
    const v = s.val[val[nr]];
    steg.push({ text: s.text, val: s.val, valt: v ? val[nr] : undefined, linjer: v ? v.linjer : [] });
    if (v) { former.push(...v.former); (v.bak ? bak : fram).push(...v.farg); }
  };
  b.steg.forEach(lagg);
  const m = b.monster, s = b.skugga || m, nyckel = b.id + b.steg.map((_, i) => val[i]).join();
  if (senast.nyckel !== nyckel) senast = { nyckel };
  const ritat = steg.flatMap((x) => x.linjer);
  if (m && till >= steg.length) {
    senast.monster ||= (m.lista || ['prickar', 'hjartan', 'stjarnor', 'rander']).map((sort) => {
      const l = monster(sort, m.ytor, [...(m.undvik || []), ...former], m.skala || 1, ritat);
      return { namn: MONSTER[sort][0], linjer: l, former: [], farg: l.filter((x) => x.yta).map((x) => [x, '#ffffffd0']), ikon: monster(sort, [LS([[0, 0], [70, 0], [70, 70], [0, 70]])], [], 0.9, []) };
    });
    lagg({ text: 'Välj ett mönster och rita det. Du kan hitta på ett eget också!', val: senast.monster });
  }
  if (s && till >= antalSteg(b) - 1) {
    senast.skugga ||= skugga(s.ytor, [...(s.undvik || []), ...former], ritat);
    steg.push({ text: 'Skugga sist. Rita lätta, sneda streck längs kanterna.', linjer: senast.skugga });
  }
  return { ...b, steg, antal: antalSteg(b), farg: [...bak, ...b.farg, ...fram] };
}
export const antalSteg = (b) => b.steg.length + (b.monster ? 1 : 0) + (b.skugga || b.monster ? 1 : 0);

export const BILDER = skapa;
export const somD = (l) => 'M' + l.pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
