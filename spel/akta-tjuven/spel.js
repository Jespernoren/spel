// =============================================================
//  Akta dig för tjuven, den är farlig – en idé av Charlie
//  Charlie springer runt på Världens bästa nöjespark: åker berg- och
//  dalbana, äter i kioskerna och tittar på fiskarna. Tjuven jagar
//  henne. På berg- och dalbanan är hon säker, för dit kan tjuven inte
//  hoppa på, men när hon hoppar av står han i kön. Tar han henne
//  börjar hela spelet om. När hon varit överallt får hon sjunga på
//  scenen för hela nöjesparken. Besökarna går omkring och kan göra
//  samma saker som Charlie: åka, äta och titta på fiskarna.
//  Styrning: klicka/håll med musen eller fingret dit hon ska springa,
//  eller piltangenter/WASD. Mellanslag = den gula knappen.
// =============================================================
import { THREE, skapaSpel, startaLoop, knappar, begransa } from '../../delat/motor.js';
import { skapaFigur } from '../../delat/figurer.js';

// ================= JUSTERBARA VÄRDEN =================
const SPEL_ID = 'akta-tjuven';
const CHARLIE_FART = 6.6;     // meter per sekund
const TJUV_JAGAR = 5.5;       // tjuvens fart när han jagar (Charlie är lite snabbare)
const TJUV_LETAR = 3.0;       // tjuvens fart när han letar
const TJUV_SER = 13;          // så långt ser tjuven (meter)
const TJUV_ORKAR = 7;         // sekunder han orkar jaga innan han måste vila
const TJUV_VILAR = 4.5;       // sekunder han vilar
const TJUV_TAR = 1.0;         // så nära måste han komma för att ta Charlie
const TJUV_I_KON = 3.5;       // sekunder han står kvar i kön när Charlie hoppat av
const NASTET_VAKTAS = 11;     // går man närmare tjuvnästet än så kommer vakten ut
const LATTARE_PER_GANG = 0.3; // tjuvarna blir så här mycket långsammare varje gång man blivit tagen
const LATTARE_MAX = 0.9;
const ANTAL_BESOKARE = 44;    // gubbar som går runt i parken

// ================= SCEN =================
const $ = (id) => document.getElementById(id);
const { scen, kamera, renderer, sol } = skapaSpel({ bakgrund: 0xbfe8fb, dimma: [70, 230] });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const himmelLjus = scen.children.find((b) => b.isHemisphereLight);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const lada = (b, h, d, farg, x, y, z) => mesh(new THREE.BoxGeometry(b, h, d), farg.isMaterial ? farg : mat(farg), x, y, z);
const ror3 = (r, h, farg, x, y, z, r2 = r) => mesh(new THREE.CylinderGeometry(r, r2, h, 14), farg.isMaterial ? farg : mat(farg), x, y, z);
let slumpFro = 4711;
const slumpa = (a = 0, b = 1) => { slumpFro = (slumpFro * 16807) % 2147483647; return a + (b - a) * slumpFro / 2147483647; }; // samma park varje gång
const park = new THREE.Group(); scen.add(park);
const snurror = []; // allt som rör sig av sig självt: f(dt, t)

function dukTextur(w, h, rita) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); rita(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.ritaOm = () => { rita(g); t.needsUpdate = true; }; return t;
}
const randTextur = (a, b, antal, liggande) => dukTextur(128, 128, (g) => {
  for (let i = 0; i < antal; i++) { g.fillStyle = i % 2 ? b : a; const d = 128 / antal; liggande ? g.fillRect(0, i * d, 128, d + 1) : g.fillRect(i * d, 0, d + 1, 128); }
});
const skyltar = [];
function skylt(rader, b, h, bak = '#ffc928', farg = '#33204a', storlek = 0.72) { // skylt med text på framsidan
  const t = dukTextur(1024, Math.round(1024 * h / b), (g) => {
    const H = g.canvas.height; g.fillStyle = bak; g.fillRect(0, 0, 1024, H); g.fillStyle = farg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const px = H / rader.length * storlek; g.font = `700 ${px}px Fredoka, "Segoe UI", system-ui, sans-serif`;
    rader.forEach((r, i) => g.fillText(r, 512, H * (i + 0.54) / rader.length, 970));
  });
  skyltar.push(t); const k = mat(bak), f = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  return mesh(new THREE.BoxGeometry(b, h, 0.25), [k, k, k, k, f, k]);
}
document.fonts?.load('700 40px Fredoka', 'VärldensMÅL').then(() => skyltar.forEach((t) => t.ritaOm())).catch(() => {});

// ================= FIGURER =================
function skapaVagn(farg, kant) {
  const g = new THREE.Group(), m = mat(farg, { roughness: 0.35 }), k = mat(kant, { roughness: 0.4 });
  g.add(mesh(new THREE.BoxGeometry(1.3, 0.16, 2.1), k, 0, 0.28, 0));
  for (const x of [-0.62, 0.62]) { g.add(mesh(new THREE.BoxGeometry(0.1, 0.5, 2), m, x, 0.58, 0), mesh(new THREE.BoxGeometry(0.16, 0.08, 2.1), k, x, 0.86, 0)); }
  g.add(mesh(new THREE.BoxGeometry(1.3, 0.95, 0.14), m, 0, 0.8, -0.98));
  const nos = mesh(new THREE.SphereGeometry(0.66, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 0.3, 0.95); nos.scale.set(1, 0.95, 0.85); g.add(nos);
  for (const x of [-0.36, 0.36]) g.add(mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff3b0' }), x, 0.55, 1.43));
  for (const x of [-0.6, 0.6]) for (const z of [-0.7, 0.7]) { const h = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14), mat('#33204a'), x, 0.14, z); h.rotation.z = Math.PI / 2; g.add(h); }
  return g;
}
// Charlie: brunt hår, rosa klänning och ett gulligt ansikte
const charlie = skapaFigur(THREE, { har: '#6b4023', langtHar: true, kropp: '#ff7ab5', kjol: '#ff7ab5', armar: '#ff7ab5', skor: '#ffffff' });
{
  const g = charlie.g, harM = mat('#6b4023'), svart = mat('#2a1a18', { roughness: 0.2 }), vit = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const x of [-1, 1]) {
    const oga = mesh(new THREE.SphereGeometry(0.047, 14, 10), svart, x * 0.077, 1.45, 0.17); oga.scale.set(0.9, 1.2, 0.6); g.add(oga);
    g.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), vit, x * 0.077 + 0.014, 1.472, 0.2));
    const kind = mesh(new THREE.SphereGeometry(0.045, 12, 8), mat('#ff8fa8'), x * 0.128, 1.383, 0.148); kind.scale.z = 0.4; g.add(kind);
    const tofs = mesh(new THREE.SphereGeometry(0.1, 12, 10), harM, x * 0.25, 1.38, -0.03); tofs.scale.set(0.8, 1.7, 0.8); tofs.rotation.z = x * 0.25; g.add(tofs);
    const rosett = mesh(new THREE.ConeGeometry(0.06, 0.1, 10), mat('#ff3d8f'), x * 0.215 + x * 0.045, 1.57, 0); rosett.rotation.z = x * Math.PI / 2; g.add(rosett);
    const rosett2 = rosett.clone(); rosett2.position.x = x * 0.215 - x * 0.045; rosett2.rotation.z = -x * Math.PI / 2; g.add(rosett2);
  }
  g.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), mat('#eab58c'), 0, 1.41, 0.2));
  const lugg = mesh(new THREE.SphereGeometry(0.21, 16, 6, 0.35, Math.PI - 0.7, 0.35, 0.75), harM, 0, 1.45, 0.012); lugg.scale.setScalar(1.04); g.add(lugg);
}
// Tjuvarna: vanliga tjuvar som snor saker, svart- och vitrandig tröja
const randig = new THREE.MeshStandardMaterial({ map: randTextur('#ffffff', '#151515', 8, true), roughness: 0.85 });
function skapaSack(skala = 1) {
  const g = new THREE.Group(), m = mat('#b98a52'), s = mesh(new THREE.SphereGeometry(0.42, 14, 10), m, 0, 0.42, 0);
  const knut = mesh(new THREE.ConeGeometry(0.2, 0.34, 10), m, 0, 0.98, 0), snore = mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 12), mat('#e8364f'), 0, 0.88, 0);
  knut.rotation.x = Math.PI; snore.rotation.x = Math.PI / 2; g.add(s, knut, snore); g.scale.setScalar(skala); return g;
}
const stjarnMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
function skapaTjuv(skala, hem) {
  const f = skapaFigur(THREE, { skala, har: '#1d1d1d', kort: true, kropp: randig, armar: randig, ben: '#26262e', skor: '#151515', hud: '#e8b88f', mossa: '#1f1f24' }), g = f.g;
  const svart = mat('#101010', { side: THREE.DoubleSide }), vit = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  g.add(mesh(new THREE.CylinderGeometry(0.207, 0.207, 0.09, 18, 1, true), svart, 0, 1.455, 0));
  for (const x of [-0.075, 0.075]) { const o = mesh(new THREE.SphereGeometry(0.042, 12, 8), vit, x, 1.457, 0.185); o.scale.z = 0.5; g.add(o, mesh(new THREE.SphereGeometry(0.019, 8, 6), svart, x, 1.455, 0.208)); }
  const sack = skapaSack(0.62); sack.position.set(0.12, 0.85, -0.36); g.add(sack);
  const puh = new THREE.Group(); for (let i = 0; i < 4; i++) puh.add(mesh(new THREE.OctahedronGeometry(0.08), stjarnMat, Math.cos(i * 1.571) * 0.36, 0, Math.sin(i * 1.571) * 0.36)); puh.position.y = 1.95; puh.visible = false; g.add(puh);
  const utrop = new THREE.Group(); utrop.add(mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.42, 8), mat('#e8364f'), 0, 0.33, 0), mesh(new THREE.SphereGeometry(0.075, 8, 6), mat('#e8364f'), 0, 0, 0)); utrop.position.y = 2; utrop.visible = false; g.add(utrop);
  scen.add(g); return { f, g, puh, utrop, hem, p: V(), v: 0, lage: 'hemma', tid: 0, mal: V() };
}

// Besökarna ritas alla på en gång (InstancedMesh), så att det går snabbt även på en telefon
const HUDAR = ['#f7d7bb', '#f2c9a0', '#d9a679', '#a8714a', '#7a4b2e'], HAR = ['#6b4023', '#2b1c14', '#e9c46a', '#b5521f', '#8c8c94', '#1a1a1a'], TYG = ['#e8364f', '#2f7fe0', '#35b779', '#ffc928', '#8a5cd6', '#ff8f3f', '#ffffff', '#1f9e9e'];
const besokare = [];
const delar = {};
{
  const del = (namn, geo, dx, dy, dz) => { geo.translate(dx, dy, dz); const m = new THREE.InstancedMesh(geo, mat('#ffffff'), ANTAL_BESOKARE); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scen.add(m); delar[namn] = m; };
  del('kropp', new THREE.CylinderGeometry(0.18, 0.23, 0.58, 10), 0, 0.98, 0); del('kjol', new THREE.ConeGeometry(0.4, 0.6, 12), 0, 0.74, 0);
  del('huvud', new THREE.SphereGeometry(0.21, 14, 10), 0, 1.45, 0); del('har', new THREE.SphereGeometry(0.228, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 1.47, -0.03);
  del('langhar', new THREE.BoxGeometry(0.36, 0.42, 0.12), 0, 1.3, -0.15); del('ogon', new THREE.BoxGeometry(0.17, 0.05, 0.03), 0, 1.46, 0.2);
  for (const n of ['benV', 'benH']) del(n, new THREE.CylinderGeometry(0.08, 0.075, 0.76, 7), 0, -0.36, 0);
  for (const n of ['armV', 'armH']) del(n, new THREE.CylinderGeometry(0.06, 0.055, 0.54, 7), 0, -0.25, 0);
  del('mat', new THREE.SphereGeometry(0.13, 8, 6), 0, 1.24, 0.36);
  delar.ogon.material.color.set('#2a1a18');
  const c = new THREE.Color(), val = (l) => l[Math.floor(slumpa(0, l.length))];
  for (let i = 0; i < ANTAL_BESOKARE; i++) {
    const hud = val(HUDAR), troja = val(TYG), kjol = slumpa() < 0.35, barn = slumpa() < 0.4;
    const satt = (n, f) => delar[n].setColorAt(i, c.set(f)); satt('kropp', troja); satt('kjol', troja); satt('huvud', hud); satt('armV', hud); satt('armH', hud); const har = val(HAR); satt('har', har); satt('langhar', har); const byxa = kjol ? hud : val(['#2d3a66', '#4a4a55', '#7a5230', '#33204a']); satt('mat', '#c4502b'); satt('benV', byxa); satt('benH', byxa);
    besokare.push({ i, p: V(), v: slumpa(0, 6), mal: null, fart: slumpa(1, 1.9), fas: slumpa(0, 6), vila: 0, kjol, langt: slumpa() < 0.5, skala: barn ? slumpa(0.66, 0.82) : slumpa(0.98, 1.14), plats: null, gor: null, gorTid: 0, sate: -1 });
  }
}
const mBas = new THREE.Matrix4(), mDel = new THREE.Matrix4(), mNoll = new THREE.Matrix4().makeScale(0, 0, 0), eul = new THREE.Euler(), kva = new THREE.Quaternion(), ett = V(1, 1, 1), plats = V();
function ritaBesokare(b, gang, glad, t) {
  const i = b.i, sitter = b.sate >= 0, ater = b.gorTid > 0 && (b.gor === 'korv' || b.gor === 'glass'); if (sitter) glad = tag.fart > 9;
  const sv = Math.sin(b.fas) * 0.65 * gang, hopp = glad ? Math.abs(Math.sin(t * 5 + i)) * 0.16 : Math.abs(Math.sin(b.fas)) * 0.03 * gang;
  mBas.compose(plats.set(b.p.x, hopp, b.p.z), kva.setFromEuler(eul.set(0, b.v, 0)), V(b.skala, b.skala, b.skala));
  if (sitter) { const v = tagVagnar[b.sate >> 1]; v.updateMatrix(); mBas.compose(plats.set(b.sate % 2 ? 0.3 : -0.3, -0.1, -0.25), kva.identity(), V(0.85, 0.85, 0.85)).premultiply(v.matrix); }
  delar.mat.setMatrixAt(i, ater ? mBas : mNoll);
  for (const n of ['kropp', 'huvud', 'har', 'ogon']) delar[n].setMatrixAt(i, mBas);
  delar.kjol.setMatrixAt(i, b.kjol && !sitter ? mBas : mNoll); delar.langhar.setMatrixAt(i, b.langt ? mBas : mNoll);
  const lem = (n, x, y, rx, rz) => delar[n].setMatrixAt(i, mDel.compose(plats.set(x, y, 0), kva.setFromEuler(eul.set(rx, 0, rz)), ett).premultiply(mBas));
  lem('benV', -0.11, 0.76, sitter ? -1.45 : sv, 0); lem('benH', 0.11, 0.76, sitter ? -1.45 : -sv, 0);
  const upp = glad ? 2.6 + Math.sin(t * 8 + i) * 0.3 : 0.14; lem('armV', -0.24, 1.2, glad ? 0 : -sv, -upp); ater ? lem('armH', 0.24, 1.2, -2 + Math.sin(t * 13 + i) * 0.12, -0.35) : lem('armH', 0.24, 1.2, glad ? 0 : sv, upp);
}

// ================= PARKEN =================
// Runda hinder man inte kan gå igenom: [x, z, radie]
const hinder = [];
const GRANS = { x: 46, norr: -35.5, soder: 30 };
const GRIND_Z = 32;
function pariserhjul() {
  const g = new THREE.Group(), hjul = new THREE.Group(), vit = mat('#fff6e3'), farger = ['#e8364f', '#ffc928', '#2f7fe0', '#ff7ab5', '#35b779'];
  for (const z of [-0.9, 0.9]) hjul.add(mesh(new THREE.TorusGeometry(11, 0.2, 6, 48), vit, 0, 0, z));
  const korgar = [];
  for (let i = 0; i < 10; i++) {
    const v = i / 10 * Math.PI * 2, e = mesh(new THREE.BoxGeometry(0.16, 22, 0.16), vit); e.rotation.z = v; if (i < 5) hjul.add(e);
    const k = new THREE.Group(); k.position.set(Math.cos(v) * 11, Math.sin(v) * 11, 0);
    k.add(mesh(new THREE.CylinderGeometry(0.95, 0.7, 1.1, 12), mat(farger[i % 5]), 0, -1.4, 0), mesh(new THREE.ConeGeometry(1.15, 0.7, 12), mat(farger[(i + 2) % 5]), 0, 0.1, 0));
    hjul.add(k); korgar.push(k);
  }
  hjul.position.y = 14; g.add(hjul);
  for (const z of [-1.6, 1.6]) for (const x of [-1, 1]) { const b = mesh(new THREE.CylinderGeometry(0.25, 0.32, 15, 8), mat('#e8364f'), x * 2.7, 7, z); b.rotation.z = x * 0.36; g.add(b); }
  snurror.push((dt) => { hjul.rotation.z += dt * 0.12; for (const k of korgar) k.rotation.z = -hjul.rotation.z; });
  return g;
}
const taltText = {};
function talt(farg, r = 4, h = 3) {
  const t = taltText[farg] ||= randTextur(farg, '#fff6e3', 16);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, h, 24, 1, true), m, 0, h / 2, 0), mesh(new THREE.ConeGeometry(r * 1.1, r * 0.8, 24, 1, true), m, 0, h + r * 0.4, 0), mesh(new THREE.SphereGeometry(0.3, 10, 8), mat('#ffc928'), 0, h + r * 0.8, 0));
  return g;
}
function karusell() {
  const g = new THREE.Group(), snurr = new THREE.Group(), farger = ['#e8364f', '#2f7fe0', '#ff7ab5', '#35b779'];
  g.add(mesh(new THREE.CylinderGeometry(5.4, 5.6, 0.5, 28), mat('#fff6e3'), 0, 0.25, 0)); g.add(snurr);
  snurr.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 16), mat('#ffc928'), 0, 2.8, 0));
  const tak = talt('#e8364f', 5.2, 0.5); tak.position.y = 5; snurr.add(tak);
  for (let i = 0; i < 8; i++) {
    const v = i / 8 * Math.PI * 2, h = new THREE.Group(), m = mat(farger[i % 4]); h.position.set(Math.cos(v) * 3.8, 0, Math.sin(v) * 3.8); h.rotation.y = -v;
    h.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.8, 6), mat('#ffc928'), 0, 2.8, 0));
    const hast = new THREE.Group(); const kropp = mesh(new THREE.SphereGeometry(0.5, 12, 8), m); kropp.scale.set(0.7, 0.75, 1.4);
    const hals = mesh(new THREE.CylinderGeometry(0.17, 0.26, 0.8, 8), m, 0, 0.5, 0.55); hals.rotation.x = 0.4; const nos = mesh(new THREE.SphereGeometry(0.24, 10, 8), m, 0, 0.9, 0.85); nos.scale.z = 1.6;
    hast.add(kropp, hals, nos); for (const x of [-0.2, 0.2]) for (const z of [-0.4, 0.4]) hast.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6), m, x, -0.55, z));
    h.add(hast); snurr.add(h); snurror.push((dt, t) => { hast.position.y = 2 + Math.sin(t * 2 + i * 1.6) * 0.4; });
  }
  snurror.push((dt) => { snurr.rotation.y += dt * 0.5; });
  return g;
}

const GRONT = mat('#7cc65a', { roughness: 1 }), STIG = mat('#f3dcae', { roughness: 1 });
{
  const mark = new THREE.Mesh(new THREE.CircleGeometry(600, 40), GRONT); mark.rotation.x = -Math.PI / 2; mark.receiveShadow = true; park.add(mark);
  // Stigar: rundor och raka gångar mellan alla ställen
  const platta = (geo, x, z, y = 0.02) => { const m = new THREE.Mesh(geo, STIG); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; park.add(m); };
  const stig = (x1, z1, x2, z2, b = 5, y = 0.02) => { const l = Math.hypot(x2 - x1, z2 - z1), m = new THREE.Mesh(new THREE.PlaneGeometry(b, l), STIG); m.rotation.set(-Math.PI / 2, 0, Math.atan2(x2 - x1, z2 - z1)); m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.receiveShadow = true; park.add(m); platta(new THREE.CircleGeometry(b / 2, 20), x2, z2, y + 0.004); };
  platta(new THREE.CircleGeometry(12, 40), 0, 2, 0.03);
  stig(0, 48, 0, 8, 7, 0.024); stig(0, 2, 32, 8, 5, 0.034); stig(0, 2, -30, 4, 5, 0.038); stig(-8, -2, -22, -34, 5, 0.042); stig(-30, 4, -26, 23, 5, 0.046); stig(-26, 23, 0, 25, 5, 0.05); stig(32, 8, 24, 25, 5, 0.054); stig(24, 25, 0, 25, 5, 0.058); stig(-22, -34, 20, -31, 5, 0.062); stig(20, -31, 32, 8, 5, 0.066);
}

// Ingången
{
  const g = new THREE.Group(); g.position.z = GRIND_Z; park.add(g);
  for (const x of [-5.2, 5.2]) { g.add(ror3(0.9, 6.4, '#e8364f', x, 3.2, 0), ror3(1.05, 0.4, '#fff6e3', x, 6.4, 0), mesh(new THREE.ConeGeometry(1.15, 1.9, 16), mat('#2f7fe0'), x, 7.55, 0), mesh(new THREE.SphereGeometry(0.28, 10, 8), stjarnMat, x, 8.6, 0)); hinder.push([x, GRIND_Z, 1.1]); }
  const s = skylt(['Världens bästa', 'nöjespark'], 9.6, 3); s.position.set(0, 6.4, 0.2); g.add(s);
  for (let i = 0; i < 13; i++) { const l = mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ff7ab5' : '#ffffff' }), -4.8 + i * 0.8, 8.05, 0.25); g.add(l); snurror.push((dt, t) => l.scale.setScalar(Math.sin(t * 4 + i * Math.PI) > 0 ? 1.35 : 0.8)); }
  const stolpe = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 1.5, 0.12), mat('#fff6e3'), 150), o = new THREE.Object3D(); let n = 0;
  for (let x = 6.6; x < 49; x += 0.62) for (const t of [-1, 1]) { o.position.set(x * t, 0.75, GRIND_Z); o.updateMatrix(); stolpe.setMatrixAt(n++, o.matrix); }
  stolpe.count = n; stolpe.castShadow = true; stolpe.frustumCulled = false; park.add(stolpe);
  for (const t of [-1, 1]) park.add(lada(43, 0.14, 0.18, '#e8364f', t * 27.5, 1.1, GRIND_Z + 0.02));
}

// Kioskerna
function kiosk(x, z, farg, text, topp) {
  const g = new THREE.Group(); g.position.set(x, 0, z); park.add(g); hinder.push([x, z, 2.7]);
  g.add(lada(4.6, 1.3, 2.8, farg, 0, 0.65, 0), lada(5, 0.16, 3.2, '#fff6e3', 0, 1.38, 0), lada(4.6, 1.8, 0.15, '#fff6e3', 0, 2.3, -1.3));
  for (const a of [-2.2, 2.2]) for (const b of [-1.3, 1.3]) g.add(ror3(0.09, 1.9, '#fff6e3', a, 2.3, b));
  const tak = mesh(new THREE.BoxGeometry(5.4, 0.2, 3.9), new THREE.MeshStandardMaterial({ map: randTextur(farg, '#fff6e3', 12), roughness: 0.9 }), 0, 3.35, 0.2); tak.rotation.x = 0.16; g.add(tak);
  const s = skylt([text], 3.6, 0.95, '#fff6e3'); s.position.set(0, 4.15, 0.6); g.add(s); topp.position.set(0, 4.9, 0.4); g.add(topp);
  const kock = skapaFigur(THREE, { har: '#2b1c14', kort: true, kropp: '#ffffff', armar: '#ffffff', ben: '#4a4a55', mossa: '#ffffff' }); kock.g.position.set(0, 0.35, -0.5); g.add(kock.g); snurror.push((dt, t) => { if (Math.sin(t * 0.5) > 0) kock.vinka(t); });
}
const korvM = mat('#c4502b', { roughness: 0.4 }), brodM = mat('#e8b566');
function korv() { const g = new THREE.Group(), b = mesh(new THREE.CapsuleGeometry(0.15, 0.5, 4, 10), brodM), k = mesh(new THREE.CapsuleGeometry(0.09, 0.68, 4, 10), korvM, 0, 0.1, 0); b.rotation.z = k.rotation.z = Math.PI / 2; g.add(b, k); return g; }
function glass() { const g = new THREE.Group(), s = mesh(new THREE.ConeGeometry(0.13, 0.42, 12), brodM); s.rotation.x = Math.PI; g.add(s, mesh(new THREE.SphereGeometry(0.15, 12, 10), mat('#ff9cc6'), 0, 0.27, 0), mesh(new THREE.SphereGeometry(0.12, 12, 10), mat('#fff6e3'), 0, 0.46, 0)); return g; }
{ const k = korv(); k.scale.setScalar(2.6); kiosk(32, 4, '#e8364f', 'Korv', k); const g = glass(); g.scale.setScalar(2.4); g.position.y = 0; const h = new THREE.Group(); g.position.y = 0.3; h.add(g); kiosk(-26, 18, '#2f9fd0', 'Glass', h); }

// Fiskarna: ett stort akvarium
{
  const g = new THREE.Group(); g.position.set(-35, 0, -2); park.add(g); for (const x of [-38.5, -35, -31.5]) hinder.push([x, -2, 2.9]);
  g.add(lada(12, 0.9, 4.6, '#2d5f9e', 0, 0.45, 0), lada(12, 0.4, 4.6, '#2d5f9e', 0, 5.2, 0), lada(12, 4.2, 0.2, '#0e6f9c', 0, 3, -2.1));
  for (const a of [-5.85, 5.85]) for (const b of [-2.15, 2.15]) g.add(lada(0.3, 4.2, 0.3, '#2d5f9e', a, 3, b));
  const vatten = new THREE.Mesh(new THREE.BoxGeometry(11.4, 4.1, 4.1), new THREE.MeshStandardMaterial({ color: '#3fc3ea', transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false })); vatten.position.y = 3; g.add(vatten);
  g.add(lada(11.4, 0.25, 4.1, '#f0d79a', 0, 1.02, 0));
  for (let i = 0; i < 14; i++) { const v = mesh(new THREE.ConeGeometry(0.16, slumpa(0.8, 2.2), 6), mat(['#35b779', '#ff7ab5', '#ff8f3f'][i % 3]), slumpa(-5.2, 5.2), 1.8, slumpa(-1.6, 1)); g.add(v); snurror.push((dt, t) => { v.rotation.z = Math.sin(t * 1.4 + i) * 0.12; }); }
  const s = skylt(['Fiskar'], 5, 1.2, '#fff6e3'); s.position.set(0, 6.1, 1.8); g.add(s);
  const ff = ['#ff8f3f', '#ffc928', '#e8364f', '#8a5cd6', '#ff7ab5', '#ffffff'];
  for (let i = 0; i < 16; i++) {
    const f = new THREE.Group(), m = mat(ff[i % 6], { roughness: 0.35 }), sk = slumpa(0.5, 1.15), kropp = mesh(new THREE.SphereGeometry(0.4, 14, 10), m); kropp.scale.set(1.35, 0.85, 0.42);
    const stj = mesh(new THREE.ConeGeometry(0.32, 0.45, 4), m, -0.68, 0, 0); stj.rotation.z = -Math.PI / 2; stj.scale.z = 0.3; const fena = mesh(new THREE.ConeGeometry(0.2, 0.32, 4), m, 0, 0.42, 0); fena.scale.z = 0.3; f.add(kropp, stj, fena);
    for (const z of [-0.14, 0.14]) f.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), mat('#ffffff'), 0.36, 0.08, z), mesh(new THREE.SphereGeometry(0.042, 8, 6), mat('#111111'), 0.41, 0.08, z * 1.25));
    f.scale.setScalar(sk); const y = slumpa(1.7, 4.4), z = slumpa(-1.3, 1.4), fart = slumpa(0.25, 0.6), fas = slumpa(0, 6); g.add(f);
    snurror.push((dt, t) => { const v = t * fart + fas; f.position.set(Math.sin(v) * 4.7, y + Math.sin(t * 1.3 + fas) * 0.2, z); f.rotation.y = Math.cos(v) > 0 ? 0 : Math.PI; stj.rotation.y = Math.sin(t * 9 + fas) * 0.4; });
  }
}

// Tjuvnästet
const NASTE = V(34, 0, -27);
{
  const g = new THREE.Group(); g.position.copy(NASTE); g.rotation.y = -0.25; park.add(g); hinder.push([34, -28, 4.2]);
  const tra = mat('#5b4a3f'), mork = mat('#2c2530');
  g.add(lada(7, 3.6, 5, tra, 0, 1.8, -1), lada(1.7, 2.6, 0.2, mork, 0, 1.3, 1.55)); for (let i = -3; i <= 3; i++) { const p = lada(0.92, 3.6 + (i % 2) * 0.2, 0.14, i % 2 ? '#6b5647' : '#4e3f37', i, 1.8, 1.48); if (i) g.add(p); }
  for (const t of [-1, 1]) { const tak = lada(4.6, 0.25, 6, mork, t * 1.95, 4.4, -1); tak.rotation.z = -t * 0.42; g.add(tak); }
  for (const x of [-2.2, 2.2]) { const f = lada(1, 0.8, 0.1, new THREE.MeshBasicMaterial({ color: '#ffd23f' }), x, 2.3, 1.62), b = lada(1.4, 0.16, 0.1, tra, x, 2.3, 1.7); b.rotation.z = 0.5; g.add(f, b); }
  const s = skylt(['Tjuvnästet'], 4.6, 1, '#2c2530', '#ffffff'); s.position.set(0, 3.75, 2.1); s.rotation.z = -0.05; g.add(s);
  [[-3.4, 2.6], [3.2, 2.8], [3.9, 1.8], [-4.1, 1.7]].forEach(([x, z], i) => { const k = skapaSack(1 + i * 0.12); k.position.set(x, 0, z); g.add(k); });
}

// Scenen, med ridå som öppnas när Charlie har varit överallt
const SCEN = V(0, 0, -9), scenG = new THREE.Group(), ridaer = [], lampor = [];
{
  const g = scenG; g.position.copy(SCEN); park.add(g); for (const x of [-4.5, 0, 4.5]) hinder.push([x, -10, 3.7]);
  g.add(lada(14, 1.2, 7, '#8a5cd6', 0, 0.6, -1), lada(14.2, 0.16, 7.2, '#f0c98a', 0, 1.25, -1), lada(14, 6.4, 0.3, '#3b2468', 0, 4.4, -4.3));
  for (const x of [-7, 7]) g.add(ror3(0.35, 7, '#ffc928', x, 3.5, 2.2), ror3(0.35, 7, '#ffc928', x, 3.5, -4));
  g.add(lada(15, 0.7, 0.7, '#ffc928', 0, 7.1, 2.2)); const s = skylt(['Scenen'], 5, 1.2, '#e8364f', '#ffffff'); s.position.set(0, 7.5, 2.65); g.add(s);
  const sammet = new THREE.MeshStandardMaterial({ map: randTextur('#e8364f', '#c22640', 14), roughness: 0.8, side: THREE.DoubleSide });
  for (const t of [-1, 1]) { const geo = new THREE.BoxGeometry(6.9, 5.5, 0.25); geo.translate(-t * 3.45, 0, 0); const r = mesh(geo, sammet, t * 6.9, 4.05, 1.9); g.add(r); ridaer.push(r); }
  ['#ff7ab5', '#ffc928', '#5ec8f0', '#8fdc7a', '#ff8f3f'].forEach((f, i) => { const m = new THREE.MeshBasicMaterial({ color: f }), l = mesh(new THREE.SphereGeometry(0.3, 12, 8), m, -5 + i * 2.5, 6.55, 2.4); g.add(l); const k = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); k.geometry.translate(0, -3, 0); k.position.set(-5 + i * 2.5, 6.6, 0); k.visible = false; g.add(k); lampor.push(k); });
  g.add(ror3(0.035, 1.2, '#33204a', 0, 1.9, 0.95), mesh(new THREE.SphereGeometry(0.1, 10, 8), mat('#33204a'), 0, 2.55, 0.95), ror3(0.3, 0.06, '#33204a', 0, 1.36, 0.95));
}

// Pariserhjul, karusell och tält som man springer runt
{
  const ut = (o, x, z, r) => { o.position.set(x, 0, z); park.add(o); if (r) hinder.push([x, z, r]); return o; };
  const h = ut(pariserhjul(), -39, -29); h.scale.setScalar(0.72); h.rotation.y = 0.35; hinder.push([-39, -29, 4.6]);
  ut(karusell(), 17, 16, 6);
  ut(talt('#8a5cd6', 3.2), 41, 19, 3.4); ut(talt('#35b779', 3.2), -41, 22, 3.4); ut(talt('#ff7ab5', 3), 9, -27, 3.2); ut(talt('#2f7fe0', 2.8), -13, 14, 3);
  // Träd, utanför stigar och ställen
  const tr = [], fria = [[0, 40, 9], [0, 28, 6], [32, 8, 6], [-26, 23, 6], [-35, 4, 7], [-22, -34, 9], [0, 2, 13], [34, -21, 7]];
  for (let i = 0; i < 900 && tr.length < 150; i++) {
    const inne = i < 420, x = inne ? slumpa(-45, 45) : slumpa(-150, 150), z = inne ? slumpa(-33, 28) : slumpa(-150, 115);
    if (!inne && Math.abs(x) < 64 && z > -57 && z < 70) continue; if (inne && tr.length > 26) continue;
    if ([...hinder, ...fria].some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 2.6) || tr.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5)) continue;
    tr.push([x, z]); if (inne) hinder.push([x, z, 0.5]);
  }
  const stam = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 6), mat('#7a5230'), tr.length), krona = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.25, 1), mat('#ffffff', { flatShading: true }), tr.length), o = new THREE.Object3D(), c = new THREE.Color();
  tr.forEach(([x, z], i) => { const k = (Math.abs(x) < 50 && Math.abs(z) < 40 ? 0.85 : 1.8) + slumpa(0, 0.5); o.rotation.y = slumpa(0, 6); o.scale.setScalar(k); o.position.set(x, 0.8 * k, z); o.updateMatrix(); stam.setMatrixAt(i, o.matrix); o.position.y = 2.4 * k; o.updateMatrix(); krona.setMatrixAt(i, o.matrix); krona.setColorAt(i, c.setHSL(slumpa(0.27, 0.38), 0.5, slumpa(0.36, 0.46))); });
  stam.frustumCulled = krona.frustumCulled = false; stam.castShadow = krona.castShadow = true; park.add(stam, krona);
  // Blommor
  const bl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 6, 5), mat('#ffffff'), 260); bl.frustumCulled = false; for (let i = 0; i < 260; i++) { const gx = slumpa(-45, 45), gz = slumpa(-34, 29); const paStig = Math.hypot(gx, gz - 2) < 12.5 || Math.abs(gx) < 4 && gz > 0; o.scale.setScalar(paStig ? 0 : slumpa(0.6, 1)); o.position.set(gx, 0.08, gz); o.updateMatrix(); bl.setMatrixAt(i, o.matrix); bl.setColorAt(i, c.set(['#ff7ab5', '#ffffff', '#ffc928', '#8a5cd6'][i % 4])); } park.add(bl);
}

// ================= BERG- OCH DALBANAN (runt hela parken) =================
const STEG = 0.5; // meter mellan punkterna
const spar = (() => {
  const LOOP = 7.5;
  // [x, höjd, z]. Banan börjar och slutar vid loopen, som läggs till efteråt.
  const kurva = new THREE.CatmullRomCurve3([[14, 3, -45], [4, 3, -45], [-7, 5, -45], [-17, 2, -45], [-28, 2, -45], [-41, 2, -45], [-53, 3, -41], [-59, 6, -28], [-60, 13, -6], [-60, 20, 18], [-59, 23, 38], [-53, 23, 55], [-37, 21, 63], [-21, 8, 65], [-5, 4, 65], [11, 11, 65], [27, 5, 65], [42, 10, 62], [55, 13, 51], [60, 7, 34], [60, 4, 18], [60, 12, 2], [60, 15, -14], [58, 16, -31], [51, 13, -45], [38, 6, -50], [27, 3, -50], [14, 3, -50]].map((p) => V(...p)), false, 'centripetal');
  const L = kurva.getLength(), n = Math.round(L / STEG), punkter = [], yaw = [], pitch = []; let y0 = null; kurva.arcLengthDivisions = 1600; kurva.updateArcLengths();
  for (let i = 0; i < n; i++) { const t = kurva.getTangentAt(i / n); punkter.push(kurva.getPointAt(i / n)); let y = Math.atan2(t.x, t.z); if (y0 !== null) while (Math.abs(y - y0) > Math.PI) y += y > y0 ? -Math.PI * 2 : Math.PI * 2; y0 = y; yaw.push(y); pitch.push(Math.asin(t.y)); }
  const m = Math.round(Math.PI * 2 * LOOP / STEG), slutY = y0;
  for (let i = 0; i < m; i++) { const t = i / m, v = t * Math.PI * 2; punkter.push(V(14 - Math.sin(v) * LOOP, 3 + (1 - Math.cos(v)) * LOOP, -50 + 5 * t * t * (3 - 2 * t))); yaw.push(slutY); pitch.push(v); }
  const N = punkter.length, langd = N * STEG, varv = Math.PI * 2, skillnad = Math.round((yaw[N - 1] - yaw[0]) / varv) * varv;
  const at = (l, i, hel) => l[((i % N) + N) % N] + Math.floor(i / N) * hel;
  const rull = yaw.map((_, i) => (i > n - 14 || i < 14 ? 0 : begransa((at(yaw, i + 12, skillnad) - at(yaw, i - 12, skillnad)) / 12 * 10, -0.55, 0.55)));
  function ram(s, ut = {}) { // läge och riktningar på spåret s meter från början
    const f = (((s % langd) + langd) % langd) / STEG, i = Math.min(N - 1, Math.floor(f)), t = f - i, y = yaw[i] + (at(yaw, i + 1, skillnad) - yaw[i]) * t, l = pitch[i] + (at(pitch, i + 1, varv) - pitch[i]) * t, r = rull[i] + (rull[(i + 1) % N] - rull[i]) * t;
    ut.p = (ut.p || V()).lerpVectors(punkter[i], punkter[(i + 1) % N], t);
    ut.fram = (ut.fram || V()).set(Math.sin(y) * Math.cos(l), Math.sin(l), Math.cos(y) * Math.cos(l));
    const upp = V(-Math.sin(y) * Math.sin(l), Math.cos(l), -Math.cos(y) * Math.sin(l)), sida = V(Math.cos(y), 0, -Math.sin(y));
    ut.upp = (ut.upp || V()).copy(upp).multiplyScalar(Math.cos(r)).addScaledVector(sida, Math.sin(r));
    ut.sida = (ut.sida || V()).crossVectors(ut.upp, ut.fram); ut.loop = i >= n; ut.lut = Math.sin(l); return ut;
  }
  let station = 0, topp = 0; punkter.forEach((p, i) => { if (i < n) { if (p.distanceTo(V(-29, 2, -45)) < punkter[station].distanceTo(V(-29, 2, -45))) station = i; if (p.y > punkter[topp].y) topp = i; } });
  return { ram, langd, station: station * STEG, topp: topp * STEG };
})();
// Ett rör som följer spåret
function ror(spar, x, y, radie, m, kanter = 6) {
  const pos = [], nor = [], index = [], r = {}, n = Math.floor(spar.langd);
  for (let i = 0; i <= n; i++) {
    spar.ram(i, r);
    for (let k = 0; k <= kanter; k++) {
      const v = k / kanter * Math.PI * 2, c = Math.cos(v), s = Math.sin(v);
      const nn = V().addScaledVector(r.sida, c).addScaledVector(r.upp, s);
      const q = r.p.clone().addScaledVector(r.sida, x).addScaledVector(r.upp, y).addScaledVector(nn, radie);
      pos.push(q.x, q.y, q.z); nor.push(nn.x, nn.y, nn.z);
      if (i < n && k < kanter) { const a = i * (kanter + 1) + k, b = a + kanter + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; return o;
}

{
  const rod = mat('#e8364f', { roughness: 0.4 }), stal = mat('#fff6e3', { roughness: 0.4 }), r = {}, n = Math.floor(spar.langd / 1.6), m4 = new THREE.Matrix4(), st = [], o = new THREE.Object3D();
  park.add(ror(spar, -0.55, 0, 0.1, stal), ror(spar, 0.55, 0, 0.1, stal), ror(spar, 0, -0.42, 0.22, rod, 8));
  const slip = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.1, 0.22), rod, n);
  for (let i = 0; i < n; i++) { spar.ram(i * 1.6, r); slip.setMatrixAt(i, m4.makeBasis(r.sida, r.upp, r.fram).setPosition(r.p.clone().addScaledVector(r.upp, -0.12))); if (i % 5 === 0 && !r.loop) st.push(r.p.clone().addScaledVector(r.upp, -0.5)); }
  const pel = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.22, 1, 8), stal, st.length); st.forEach((p, i) => { o.position.set(p.x, p.y / 2, p.z); o.scale.set(1, p.y, 1); o.updateMatrix(); pel.setMatrixAt(i, o.matrix); });
  slip.castShadow = pel.castShadow = true; slip.frustumCulled = pel.frustumCulled = false; park.add(slip, pel);
  for (const y of [0, 1]) { const a = ror3(0.22, 19, stal, 14 + (y ? 8.6 : -8.6), 9, -47.5); a.rotation.z = y ? 0.1 : -0.1; park.add(a); } park.add(lada(16.6, 0.4, 0.4, stal, 14, 18.3, -47.5));
  // Stationen med kö
  const g = new THREE.Group(); g.position.set(-28, 0, -42.4); park.add(g);
  g.add(lada(20, 1.7, 3.4, '#2f7fe0', 0, 0.85, 0), lada(20.2, 0.16, 3.6, '#fff6e3', 0, 1.75, 0)); for (let i = 0; i < 4; i++) g.add(lada(4, 0.42 * (4 - i), 0.5, '#fff6e3', 6, 0.21 * (4 - i), 1.9 + i * 0.5));
  for (const x of [-9.4, 9.4]) g.add(ror3(0.16, 5.6, '#fff6e3', x, 2.8, 1.3), ror3(0.16, 5.6, '#fff6e3', x, 2.8, -4.6));
  const tak = mesh(new THREE.BoxGeometry(21, 0.25, 7), new THREE.MeshStandardMaterial({ map: randTextur('#e8364f', '#fff6e3', 20), roughness: 0.9 }), 0, 5.7, -1.7); tak.rotation.x = 0.12; g.add(tak);
  const s = skylt(['Berg- och dalbana'], 11, 1.5, '#ffc928'); s.position.set(0, 6.1, 2.1); g.add(s);
  for (const z of [3.2, 5]) g.add(lada(8.6, 0.1, 0.1, '#e8364f', -4.7, 0.95, z)); for (let i = 0; i < 5; i++) for (const z of [3.2, 5]) g.add(ror3(0.07, 1, '#fff6e3', -9 + i * 2.15, 0.5, z));
}
const vagn = skapaVagn('#ff5fa5', '#ffd23f'); scen.add(vagn);
// Tåget: Charlies rosa vagn sist och två vagnar med besökare framför. Det åker runt av sig självt hela tiden.
const tagVagnar = [skapaVagn('#2f7fe0', '#ffd23f'), skapaVagn('#35b779', '#ffd23f')]; scen.add(...tagVagnar);
const VAGN_AVSTAND = 3.1, tag = { s: 0, fart: 0, vantar: 4 }, ko = [];

// ================= STÄLLENA MAN SKA TILL =================
const S = (d) => `<svg viewBox="0 0 40 40" fill="none" stroke="#33204a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TJUVIKON = '<svg viewBox="0 0 40 40"><circle cx="20" cy="21" r="16" fill="#e8b88f"/><path d="M4 17a16 16 0 0 1 32 0z" fill="#222"/><rect x="4" y="18" width="32" height="9" rx="3" fill="#111"/><circle cx="14" cy="22" r="3" fill="#fff"/><circle cx="26" cy="22" r="3" fill="#fff"/><path d="M14 32q6-4 12 0" fill="none" stroke="#5a2020" stroke-width="2"/></svg>';
const STALLEN = [
  { id: 'bana', p: V(-22, 0, -34), r: 4, knapp: 'Åka', ikon: S('<path d="M3 34C9 34 9 9 16 9s6 20 11 20 5-9 10-9"/><path d="M9 34V24M16 34V13M23 34v-8M31 34v-7"/><rect x="12" y="2" width="9" height="6" rx="2" fill="#ff5fa5"/>') },
  { id: 'korv', p: V(32, 0, 8.4), r: 3, knapp: 'Äta korv', tid: 2.2, ikon: S('<rect x="6" y="15" width="28" height="14" rx="7" fill="#e8b566"/><rect x="3" y="12" width="34" height="9" rx="4.5" fill="#c4502b"/><path d="M9 17q3-4 6 0t6 0 6 0 5-1" stroke="#ffc928"/>') },
  { id: 'fisk', p: V(-35, 0, 3.4), r: 4.2, knapp: 'Titta på fiskar', tid: 3, ikon: S('<path d="M30 20C24 8 10 10 5 20c5 10 19 12 25 0z" fill="#ff8f3f"/><path d="M29 20l8-7v14z" fill="#ff8f3f"/><circle cx="12" cy="18" r="1.6" fill="#33204a"/>') },
  { id: 'glass', p: V(-26, 0, 22.4), r: 3, knapp: 'Äta glass', tid: 2.2, ikon: S('<path d="M12 20l8 17 8-17z" fill="#e8b566"/><circle cx="20" cy="13" r="9.5" fill="#ff9cc6"/>') },
];
const SCENSTALLE = { id: 'scen', p: V(0, 0, -3), r: 5, knapp: 'Sjunga', ikon: S('<circle cx="25" cy="13" r="8" fill="#ffc928"/><path d="M19 19L6 34M17 9l12 12"/>') };
for (const st of [...STALLEN, SCENSTALLE]) { // lysande ring på marken
  st.ring = new THREE.Mesh(new THREE.RingGeometry(st.r * 0.62, st.r * 0.72, 40), new THREE.MeshBasicMaterial({ color: '#ff3d8f', transparent: true, opacity: 0.9, side: THREE.DoubleSide })); st.ring.rotation.x = -Math.PI / 2; st.ring.position.copy(st.p).y = 0.12; scen.add(st.ring);
  st.pil = mesh(new THREE.ConeGeometry(0.55, 1.1, 4), mat('#ff3d8f', { emissive: '#a01050', emissiveIntensity: 0.5 })); st.pil.rotation.x = Math.PI; st.pil.position.copy(st.p); scen.add(st.pil);
}

// Konfetti
const konf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160); konf.frustumCulled = false; konf.visible = false; scen.add(konf);
const konfBitar = Array.from({ length: 160 }, (_, i) => { konf.setColorAt(i, new THREE.Color(['#e8364f', '#ffc928', '#2f7fe0', '#ff7ab5', '#35b779'][i % 5])); return { p: V(), v: V(), r: Math.random() * 6 }; });
function kastaKonfetti(p) { konf.visible = true; for (const k of konfBitar) { k.p.copy(p).add(V((Math.random() - 0.5) * 5, 1 + Math.random() * 4, (Math.random() - 0.5) * 5)); k.v.set((Math.random() - 0.5) * 5, 3 + Math.random() * 6, (Math.random() - 0.5) * 5); } }
const konfO = new THREE.Object3D();
function flyttaKonfetti(dt) { if (!konf.visible) return; konfBitar.forEach((k, i) => { k.v.y = Math.max(-2.2, k.v.y - 7 * dt); k.p.addScaledVector(k.v, dt); k.r += dt * 6; konfO.position.copy(k.p); konfO.rotation.set(k.r, k.r * 0.7, 0); konfO.updateMatrix(); konf.setMatrixAt(i, konfO.matrix); }); konf.instanceMatrix.needsUpdate = true; }

// ================= LJUD =================
let ljudPa = true; try { ljudPa = localStorage.getItem(SPEL_ID + ':ljud') !== 'av'; } catch { /* utan sparning går det bra ändå */ }
let ac = null, ut = null, vind = null, musikNasta = 0, musikI = 0;
function vackLjud() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); ut = ac.createGain(); ut.gain.value = ljudPa ? 0.5 : 0; ut.connect(ac.destination);
  const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6;
  const g = ac.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(ut); src.start(); vind = { g, f };
}
function ton(f, nar = 0, langd = 0.15, typ = 'triangle', styrka = 0.2, till = f) {
  if (!ac || !ljudPa) return; const t = ac.currentTime + nar, o = ac.createOscillator(), g = ac.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(till, t + langd);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(styrka, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + langd); o.connect(g).connect(ut); o.start(t); o.stop(t + langd + 0.03);
}
const ljud = {
  klar: () => [659, 784, 1047].forEach((f, i) => ton(f, i * 0.1, 0.22, 'triangle', 0.22)), tugga: () => ton(210, 0, 0.09, 'square', 0.1, 120), klack: () => ton(170, 0, 0.05, 'square', 0.09, 110),
  tjuv: () => [330, 311, 294, 277].forEach((f, i) => ton(f, i * 0.12, 0.16, 'square', 0.09)), tagen: () => [392, 370, 349, 262].forEach((f, i) => ton(f, i * 0.24, 0.32, 'triangle', 0.22)),
  jubel: () => { for (let i = 0; i < 14; i++) ton(500 + Math.random() * 700, Math.random() * 0.9, 0.3, 'triangle', 0.05, 900 + Math.random() * 500); },
  wii: () => ton(620, 0, 0.7, 'triangle', 0.16, 1250),
};
// Liten tivolivals i parken. Går fortare när tjuven jagar.
const VALS = [[523, 659, 784], [784, 659, 523], [587, 698, 880], [880, 698, 587], [494, 587, 784], [784, 587, 494], [523, 784, 1047], [784, 659, 523]], BAS = [131, 131, 147, 147, 98, 98, 131, 131];
function musik(jagad) {
  if (!ac || !ljudPa || !['spelar', 'gor', 'aker'].includes(lage)) { musikNasta = 0; return; }
  if (musikNasta < ac.currentTime) musikNasta = ac.currentTime + 0.05;
  while (musikNasta < ac.currentTime + 0.2) { const takt = Math.floor(musikI / 3) % 8, slag = musikI % 3, nar = musikNasta - ac.currentTime; if (!slag) ton(BAS[takt], nar, 0.2, 'triangle', 0.12); ton(VALS[takt][slag], nar, 0.15, 'triangle', 0.05); musikNasta += jagad ? 0.14 : 0.21; musikI++; }
}
// Charlies sång: [halvtoner från C, slag]. Refrängen sjungs två gånger, andra gången med en extra stämma.
const SLAG = 0.46; // sekunder per slag
const SANG = [[7, 1], [7, .5], [9, .5], [7, 1], [4, 1], [5, 1], [5, .5], [7, .5], [5, 1], [2, 1], [4, 1], [4, .5], [5, .5], [7, 1], [12, 1], [11, 1.5], [9, .5], [7, 2],
  [12, 1], [12, .5], [11, .5], [9, 1], [5, 1], [11, 1], [11, .5], [9, .5], [7, 1], [4, 1], [5, 1], [9, .5], [7, .5], [5, 1], [2, 1], [4, .5], [2, .5], [0, 3]];
const ACKORD = [0, 5, 0, 7, 5, 0, 7, 0]; // ett ackord per takt (fyra slag)
const SANG_SLAG = 32, SANG_TID = SANG_SLAG * 2 * SLAG + 1.5;
let sangNoder = [], sangNoter = [];
function rostTon(f, t, l, styrka) { // sjunger "aaa" med två formanter och vibrato
  const o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.06); vib.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(l, 0.4)); vib.connect(vg).connect(o.frequency);
  for (const [hz, q, v] of [[950, 5, 1], [1500, 7, 0.6], [2900, 9, 0.3]]) { const b = ac.createBiquadFilter(), bg = ac.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; bg.gain.value = v; o.connect(b).connect(bg).connect(g); }
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(styrka, t + 0.05); g.gain.setValueAtTime(styrka, t + l * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + l); g.connect(ut); for (const x of [o, vib]) { x.start(t); x.stop(t + l + 0.05); sangNoder.push(x); }
}
function spelaSang() {
  sangNoter = []; let sl = 0; for (let v = 0; v < 2; v++) for (const [h, l] of SANG) { sangNoter.push([sl * SLAG, l * SLAG]); sl += l; }
  if (!ac) return; const t0 = ac.currentTime + 0.1, hz = (h, okt = 0) => 261.63 * 2 ** (h / 12 + okt); sangNoder = [];
  const kort = (f, t, l, typ, st, till = f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(till, t + l); g.gain.setValueAtTime(st, t); g.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(g).connect(ut); o.start(t); o.stop(t + l + 0.02); sangNoder.push(o); };
  sl = 0; for (let v = 0; v < 2; v++) for (const [h, l] of SANG) { const t = t0 + sl * SLAG; rostTon(hz(h, 0.0) * 1.5, t, l * SLAG * 0.96, 0.42); if (v) rostTon(hz(h - (h % 12 === 5 || h % 12 === 0 ? 3 : 4)) * 1.5, t, l * SLAG * 0.96, 0.17); sl += l; }
  for (let i = 0; i < SANG_SLAG * 2; i++) { const t = t0 + i * SLAG, a = ACKORD[Math.floor(i / 4) % 8], g = 1.5; kort(150, t, 0.16, 'sine', 0.5, 45); kort(hz(a, -2) * g, t, SLAG * 0.8, 'triangle', 0.3); for (const n of [0, 4, 7]) kort(hz(a + n, -1) * g, t + SLAG / 2, 0.17, 'square', 0.035); if (i % 2) for (let k = 0; k < 3; k++) kort(900 + k * 740, t, 0.09, 'square', 0.03, 300); }
}
function tystaSang() { for (const n of sangNoder) try { n.stop(); } catch { /* redan slut */ } sangNoder = []; }
function sag(text) { if (!ljudPa || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'sv-SE'; const r = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith('sv')); if (r) u.voice = r; u.pitch = 1.15; speechSynthesis.speak(u); } catch { /* rösten är bara ett extra stöd */ } }
function ritaLjudknapp() { $('ljudknapp').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#33204a" stroke-width="2.4" stroke-linecap="round"><path d="M3 9v6h4l5 4V5L7 9z" fill="#33204a"/>${ljudPa ? '<path d="M16 9q2 3 0 6M19 6q4 6 0 12"/>' : '<path d="M16 9l5 6M21 9l-5 6"/>'}</svg>`; }
$('ljudknapp').onclick = () => { ljudPa = !ljudPa; vackLjud(); if (ut) ut.gain.value = ljudPa ? 0.5 : 0; if (!ljudPa) window.speechSynthesis?.cancel(); ritaLjudknapp(); $('ljudknapp').blur(); try { localStorage.setItem(SPEL_ID + ':ljud', ljudPa ? 'pa' : 'av'); } catch { /* ok */ } };
ritaLjudknapp();

// ================= SPELET =================
// lage: meny → spelar ⇄ gor (äter/tittar) / aker (berg- och dalbanan) → klar (alla ställen) → sjunger → vunnit.  Tagen → meny.
let lage = 'meny', lageTid = 0, tid = 0, forluster = 0, klara = new Set(), nu = null, malPunkt = null, haller = false, stillaTid = 0, ropTid = 0, sakenIHanden = null, handerUpp = 0, tuggTid = 0, sagKoText = false, natt = 0, kopparIgen = 0;
const cp = V(0, 0, 40); let cv = 0, cFart = 0;
const tjuvar = [skapaTjuv(1.16, V(30, 0, -20)), skapaTjuv(1.05, V(38, 0, -20)), skapaTjuv(1.28, V(34, 0, -21))]; // letaren, hjälparen och vakten vid nästet
const visaRuta = (id) => { for (const r of ['meny', 'slut']) $(r).classList.toggle('dold', r !== id); };
function byt(nytt) { lage = nytt; lageTid = 0; $('mal').classList.toggle('dold', !['spelar', 'gor', 'klar'].includes(nytt)); }
function ropa(text, sek = 1.8, tala = true) { $('ropa').textContent = text; $('ropa').classList.remove('dold'); ropTid = sek; if (tala) sag(text); }
function tona(gor) { $('tona').classList.add('pa'); efterTona = { tid: 0.3, gor }; }
let efterTona = null; // körs när skärmen hunnit bli mörk
function ritaMal() { $('mal').innerHTML = [...STALLEN, SCENSTALLE].map((s) => `<div class="malikon${klara.has(s.id) ? ' klar' : ''}"${s === SCENSTALLE && klara.size < STALLEN.length ? ' style="opacity:.45"' : ''}>${s.ikon}</div>`).join(''); }
const slumpPlats = () => { for (;;) { const p = V(-44 + Math.random() * 88, 0, -33 + Math.random() * 60); if (hinder.every((h) => Math.hypot(h[0] - p.x, h[1] - p.z) > h[2] + 0.8)) return p; } };

const koPlats = (i) => V(-30.6 - i * 1.25, 0, -38.3);
function valjMal(b) { // vad ska besökaren göra nu? Samma saker som Charlie kan göra, eller bara gå omkring
  b.gor = null; const v = Math.random();
  if (v < 0.22 && ko.length < 6) { b.gor = 'bana'; ko.push(b); return; }
  const st = v < 0.4 ? STALLEN[1] : v < 0.56 ? STALLEN[3] : v < 0.74 ? STALLEN[2] : null; if (!st) { b.mal = slumpPlats(); return; }
  b.gor = st.id; const bred = st.id === 'fisk' ? 4.6 : 2.6; b.mal = st.p.clone().add(V((Math.random() * 2 - 1) * bred, 0, (st.id === 'fisk' ? -1.6 : -0.8) + Math.random() * 1.6));
  if (st.id !== 'fisk') { delar.mat.setColorAt(b.i, new THREE.Color(st.id === 'korv' ? '#c4502b' : '#ff9cc6')); delar.mat.instanceColor.needsUpdate = true; }
}
function bytPassagerare() { // de som åkt hoppar av, de som står först i kön hoppar på
  for (const b of besokare) if (b.sate >= 0) { b.sate = -1; b.p.set(-22 + Math.random() * 4, 0, -35); b.v = 0; b.gor = null; b.mal = slumpPlats(); }
  for (let i = 0; i < 4 && ko.length; i++) if (ko[0].p.distanceTo(koPlats(0)) < 9) ko.shift().sate = i; else break;
}
function stegTag(dt) {
  const medCharlie = lage === 'aker', slut = spar.station + spar.langd;
  if (tag.vantar > 0) { if ((tag.vantar -= dt) <= 0) bytPassagerare(); return; }
  const r = spar.ram(tag.s), dit = slut - tag.s, lift = tag.s < spar.topp - 3 - VAGN_AVSTAND; let mal = lift ? 9 : Math.sqrt(Math.max(49, 15 * (23 - r.p.y) + 40)); mal = Math.min(mal, Math.max(1.2, dit * 0.75));
  tag.fart += (mal - tag.fart) * Math.min(1, dt * (mal < tag.fart && dit < 40 ? 5 : 1.8)); const f = tag.s; tag.s += tag.fart * dt; if (medCharlie && lift && Math.floor(f / 1.5) !== Math.floor(tag.s / 1.5)) ljud.klack();
  if (dit < 0.6) { tag.s = spar.station; tag.fart = 0; tag.vantar = 5; if (medCharlie) hoppaAv(); }
}

function nollstall() {
  klara = new Set(); cp.set(0, 0, 40); cv = Math.PI; malPunkt = null; haller = false; nu = null; natt = 0; kopparIgen = 0; sagKoText = false; tystaSang(); konf.visible = false; taBortSak();
  tjuvar.forEach((t, i) => { t.p.copy(t.hem); t.lage = i ? 'hemma' : 'letar'; t.tid = i ? 0 : 0; t.v = 0; t.mal.set(0, 0, 0); });
  besokare.forEach((b, i) => { b.p.copy(slumpPlats()); b.mal = slumpPlats(); b.plats = null; b.gor = null; b.gorTid = 0; b.sate = -1; b.vila = 0; });
  ko.length = 0; Object.assign(tag, { s: spar.station, fart: 0, vantar: 3 }); besokare.slice(0, 8).forEach((b, i) => { b.gor = 'bana'; if (i < 4) b.sate = i; else { ko.push(b); b.p.copy(koPlats(i - 4)); b.v = Math.PI / 2; } });
  ritaMal(); ljussatt(); for (const l of lampor) l.visible = false; charlie.g.visible = true; vagn.visible = true; kameraLage(0, true);
}
function borja() { vackLjud(); visaRuta(null); byt('spelar'); sag('Akta tjuven! Spring in i nöjesparken!'); }
function tillMeny() { nollstall(); byt('meny'); visaRuta('meny'); }
$('aka').onclick = borja;
$('slutIgen').onclick = () => { visaRuta(null); borjaSjunga(); };

function taBortSak() { if (sakenIHanden) { charlie.g.remove(sakenIHanden); sakenIHanden = null; } }
function klarMed(id) {
  klara.add(id); ritaMal(); ljud.klar(); const kvar = STALLEN.length - klara.size;
  if (!kvar) { byt('klar'); for (const t of tjuvar) { t.lage = 'snopen'; t.tid = 0; } ropa('Du klarade det! Kom till scenen!', 3.5, false); sag('Tjuven tog dig inte! Kom till scenen, så får du sjunga för hela nöjesparken!'); samlaPublik(); return; }
  byt('spelar');
  if (klara.size === 2) { tjuvar[1].lage = 'letar'; ropa('Nu kommer en tjuv till!', 2.2); ljud.tjuv(); }
}
function samlaPublik() { ko.length = 0;  besokare.forEach((b, i) => { b.sate = -1; b.gorTid = 0; const rad = Math.floor(i / 11), k = i % 11; b.plats = V((k - 5) * 1.5 + (rad % 2) * 0.7, 0, 3.6 + rad * 1.7); if (Math.abs(b.plats.x) < 1.4 && lage !== 'sjunger') b.plats.x += b.plats.x < 0 ? -0.9 : 0.9; }); }
function gorSak() { // den gula knappen
  if (lage === 'aker') { handerUpp = 1.6; ljud.wii(); return; }
  if (!nu || (lage !== 'spelar' && lage !== 'klar')) return; vackLjud(); malPunkt = null; haller = false;
  if (nu.id === 'scen') return borjaSjunga();
  if (nu.id === 'bana') { byt('vantar'); tona(() => { byt('aker'); Object.assign(tag, { s: spar.station, fart: 0, vantar: 0 }); bytPassagerare(); ropa('Här är du säker!', 2); kameraLage(0, true); const t = tjuvar[0]; t.lage = 'ko'; }); return; }
  byt('gor'); tuggTid = 0; taBortSak(); if (nu.id !== 'fisk') { sakenIHanden = nu.id === 'korv' ? korv() : glass(); sakenIHanden.position.set(0.06, 1.0, 0.4); charlie.g.add(sakenIHanden); }
}
function hoppaAv() {
  byt('vantar'); tona(() => {
    cp.set(-17.5, 0, -35); cv = 0; const t = tjuvar[0]; t.p.set(-29.2, 0, -38.3); t.v = Math.PI / 2; t.lage = 'ko'; t.tid = TJUV_I_KON;
    klarMed('bana'); if (lage === 'spelar' && klara.size !== 2) { ropa('Tjuven står i kön! Spring!', 2.4); ljud.tjuv(); } kameraLage(0, true);
  });
}
function borjaSjunga() { vackLjud(); byt('sjunger'); samlaPublik(); besokare.forEach((b) => b.p.copy(b.plats)); $('ropa').classList.add('dold'); window.speechSynthesis?.cancel(); cp.set(0, 1.33, -8.7); cv = 0; for (const l of lampor) l.visible = true; spelaSang(); }

// ---- Styrning ----
const stral = new THREE.Raycaster(), golv = new THREE.Plane(V(0, 1, 0), 0), pek = new THREE.Vector2();
function peka(e) { pek.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); stral.setFromCamera(pek, kamera); const p = V(); if (!stral.ray.intersectPlane(golv, p) || p.distanceTo(cp) > 40) p.copy(stral.ray.direction).setY(0).normalize().multiplyScalar(20).add(cp); malPunkt = p; } // pekar man på himlen springer hon åt det hållet
let pekX = 0, pekY = 0;
addEventListener('pointerdown', (e) => { if (e.button > 0 || e.target.closest('button,.ruta,a')) return; vackLjud(); haller = true; pekX = e.clientX; pekY = e.clientY; if (lage === 'spelar' || lage === 'klar') peka(e); });
addEventListener('pointermove', (e) => { pekX = e.clientX; pekY = e.clientY; });
for (const h of ['pointerup', 'pointercancel', 'blur']) addEventListener(h, () => { haller = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
$('tryck').onclick = () => { $('tryck').blur(); gorSak(); };
addEventListener('keydown', (e) => { if (e.repeat || !['Space', 'Enter'].includes(e.code)) return; if (['spelar', 'klar', 'aker'].includes(lage)) { e.preventDefault(); gorSak(); } });

function knuffaUt(p, r = 0.45) { // stoppa vid hinder och parkens kanter
  for (const [x, z, hr] of hinder) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = hr + r; if (d < m) { const k = m / (d || 1); p.x = x + (dx || 0.01) * k; p.z = z + dz * k; } }
  if (p.z > GRANS.soder) { p.x = begransa(p.x, -3.6, 3.6); p.z = Math.min(p.z, 44); } p.x = begransa(p.x, -GRANS.x, GRANS.x); p.z = Math.max(p.z, GRANS.norr);
}
const vrid = (fran, till, k) => { let d = till - fran; d = Math.atan2(Math.sin(d), Math.cos(d)); return fran + d * k; };
function gaMot(o, mal, fart, dt) { // tjuvar och besökare: går mot målet och runt hinder
  const dx = mal.x - o.p.x, dz = mal.z - o.p.z, d = Math.hypot(dx, dz) || 1; if (d < 0.15) return 0; let rx = dx / d, rz = dz / d;
  for (const [x, z, hr] of hinder) { // sväng av i tid om ett hinder står i vägen
    const hx = x - o.p.x, hz = z - o.p.z, fram = hx * rx + hz * rz, tvars = hx * rz - hz * rx, m = hr + 0.8; if (fram > 0 && fram < Math.min(d, hr + 3) && Math.abs(tvars) < m) { const t = (tvars > 0 ? -1 : 1) * (1 - Math.abs(tvars) / m) * 1.5; rx += rz * t; rz -= (dx / d) * t; const l = Math.hypot(rx, rz); rx /= l; rz /= l; }
  }
  o.p.x += rx * fart * dt; o.p.z += rz * fart * dt; o.v = vrid(o.v, Math.atan2(rx, rz), Math.min(1, dt * 8)); return d;
}

const gang = { p: cp, v: 0 }; // Charlie när hon springer dit man klickat
const inne = () => cp.z < GRIND_Z - 1;
function stegTjuv(t, nr, dt) {
  const avst = Math.hypot(t.p.x - cp.x, t.p.z - cp.z), latt = Math.min(LATTARE_MAX, forluster * LATTARE_PER_GANG); t.tid -= dt; t.fart = 0;
  const kanJaga = (lage === 'spelar' || lage === 'gor') && inne();
  const jaga = () => { t.lage = 'jagar'; t.tid = TJUV_ORKAR; if (kopparIgen <= 0) { ljud.tjuv(); if (ropTid <= 0) ropa('Akta tjuven!', 1.1); kopparIgen = 6; } };
  if (t.lage === 'letar') {
    if (kanJaga && avst < TJUV_SER) jaga();
    else { if (t.p.distanceTo(t.mal) < 2 || t.tid < -7) { t.tid = 0; t.mal = kanJaga && Math.random() < 0.65 ? cp.clone().add(V((Math.random() - 0.5) * 16, 0, (Math.random() - 0.5) * 16)) : slumpPlats(); } t.fart = TJUV_LETAR; gaMot(t, t.mal, t.fart, dt); }
  } else if (t.lage === 'jagar') {
    if (!kanJaga) t.lage = nr === 2 ? 'hem' : 'letar'; else { t.fart = TJUV_JAGAR - latt; gaMot(t, cp, t.fart, dt); if (avst < TJUV_TAR) return true; if (t.tid <= 0 || (nr === 2 && t.p.distanceTo(t.hem) > 19)) { t.lage = 'vilar'; t.tid = TJUV_VILAR; } }
  } else if (t.lage === 'vilar') { if (t.tid <= 0) { t.lage = nr === 2 ? 'hem' : 'letar'; t.tid = 0; t.mal = slumpPlats(); } }
  else if (t.lage === 'ko') { if (lage === 'spelar' && t.tid <= 0) jaga(); }
  else if (t.lage === 'hemma') { t.v = Math.sin(tid * 0.6 + nr) * 0.7; if (nr === 2 && kanJaga && Math.hypot(cp.x - NASTE.x, cp.z - NASTE.z) < NASTET_VAKTAS) jaga(); }
  else if (t.lage === 'hem') { t.fart = TJUV_LETAR; if (gaMot(t, t.hem, t.fart, dt) < 0.6) t.lage = 'hemma'; if (kanJaga && Math.hypot(cp.x - NASTE.x, cp.z - NASTE.z) < NASTET_VAKTAS) jaga(); }
  if (t.lage !== 'ko') knuffaUt(t.p); return false;
}

function steg(dt) { // ett steg i spelet, utan att rita något (går att köra i test)
  tid += dt; lageTid += dt; kopparIgen -= dt; handerUpp -= dt; cFart = 0;
  if (ropTid > 0 && (ropTid -= dt) <= 0) $('ropa').classList.add('dold');
  if (efterTona && (efterTona.tid -= dt) <= 0) { const { gor } = efterTona; efterTona = null; gor(); $('tona').classList.remove('pa'); }
  if (lage === 'spelar' || lage === 'klar') {
    let dx = (knappar.hoger ? 1 : 0) - (knappar.vanster ? 1 : 0), dz = (knappar.ner ? 1 : 0) - (knappar.upp ? 1 : 0);
    if (pekStyr) dx = dz = 0; if (dx || dz) malPunkt = null; else if (haller) peka({ clientX: pekX, clientY: pekY });
    if (!dx && !dz && malPunkt) { dx = malPunkt.x - cp.x; dz = malPunkt.z - cp.z; if (Math.hypot(dx, dz) < 0.35) { dx = dz = 0; if (!haller) malPunkt = null; } }
    const l = Math.hypot(dx, dz);
    if (l) { const fx = cp.x, fz = cp.z; cFart = CHARLIE_FART; if (malPunkt) { gang.v = cv; gaMot(gang, malPunkt, cFart, dt); cv = gang.v; } else { cp.x += dx / l * cFart * dt; cp.z += dz / l * cFart * dt; cv = vrid(cv, Math.atan2(dx, dz), Math.min(1, dt * 12)); } knuffaUt(cp); if (Math.hypot(cp.x - fx, cp.z - fz) < cFart * dt * 0.2) { stillaTid += dt; if (stillaTid > 0.4 && !haller) malPunkt = null; } else stillaTid = 0; }
    const val = lage === 'klar' ? [SCENSTALLE] : STALLEN.filter((s) => !klara.has(s.id)); nu = val.find((s) => Math.hypot(s.p.x - cp.x, s.p.z - cp.z) < s.r) || null;
  } else if (lage === 'gor') {
    cv = vrid(cv, nu.id === 'fisk' ? Math.PI : 0.35, Math.min(1, dt * 8)); if ((tuggTid -= dt) <= 0 && nu.id !== 'fisk') { tuggTid = 0.42; ljud.tugga(); if (sakenIHanden) sakenIHanden.scale.multiplyScalar(0.88); }
    if (lageTid > nu.tid) { taBortSak(); klarMed(nu.id); }
  } else if (lage === 'sjunger') {
    if (lageTid > 1 && !konf.visible) kastaKonfetti(V(0, 6, -4)); if (konf.visible && Math.floor(lageTid / 5) !== Math.floor((lageTid - dt) / 5)) kastaKonfetti(V(0, 6, -4));
    if (lageTid > SANG_TID) { byt('vunnit'); ljud.jubel(); forluster = 0; $('slutRubrik').textContent = 'Du vann!'; $('slutText').textContent = 'Hela nöjesparken jublar för dig!'; $('slutKnapp').textContent = 'Spela igen'; $('slutKnapp').onclick = tillMeny; $('slutIgen').classList.remove('dold'); visaRuta('slut'); sag('Bravo! Du vann!'); }
  } else if (lage === 'tagen' && lageTid > 2.2 && $('slut').classList.contains('dold')) { $('slutRubrik').textContent = 'Tjuven tog dig!'; $('slutText').textContent = 'Nu börjar hela spelet om.'; $('slutKnapp').textContent = 'Börja om'; $('slutKnapp').onclick = tillMeny; $('slutIgen').classList.add('dold'); visaRuta('slut'); }
  if (['spelar', 'gor', 'aker', 'klar'].includes(lage)) for (const [i, t] of tjuvar.entries()) if (stegTjuv(t, i, dt)) { forluster++; taBortSak(); malPunkt = null; byt('tagen'); for (const x of tjuvar) x.fart = 0; ljud.tagen(); ropa('Tjuven tog dig!', 2.2); break; }
  stegTag(dt);
  for (const b of besokare) {
    b.gar = 0; if (b.sate >= 0) continue; const iKo = b.plats ? -1 : ko.indexOf(b), mal = b.plats || (iKo >= 0 ? koPlats(iKo) : b.mal);
    if (b.vila > 0 && !b.plats) { b.vila -= dt; continue; }
    const fart = b.plats ? 3.4 : b.fart, d = Math.hypot(mal.x - b.p.x, mal.z - b.p.z);
    if (d < 0.5) { if (b.plats) b.v = vrid(b.v, Math.PI, Math.min(1, dt * 6)); else if (iKo >= 0) b.v = vrid(b.v, Math.PI / 2, Math.min(1, dt * 6));
      else if (b.gor) { if (b.gorTid <= 0) b.gorTid = 4 + Math.random() * 4; b.gorTid -= dt; b.v = vrid(b.v, b.gor === 'fisk' ? Math.PI : Math.sin(b.i) * 0.8, Math.min(1, dt * 6)); if (b.gorTid <= 0) valjMal(b); }
      else { valjMal(b); b.vila = Math.random() * 3; } }
    else { gaMot(b, mal, fart, dt); b.gar = 1; b.fas += dt * fart * 3.4; if (iKo < 0) { knuffaUt(b.p, 0.35); if (b.gor && !b.plats && d < 3 && (b.trott = (b.trott || 0) + dt) > 4) { b.trott = 0; valjMal(b); } } }
    if (!b.plats) { const dx = b.p.x - cp.x, dz = b.p.z - cp.z, q = Math.hypot(dx, dz); if (q < 0.9 && q > 0) { b.p.x += dx / q * dt * 5; b.p.z += dz / q * dt * 5; } } // kliver åt sidan för Charlie
  }
}
let pekStyr = false; // motor.js gör om tryck på skärmen till piltangenter. Det ska inte styra här.
addEventListener('touchstart', () => { pekStyr = true; }, { passive: true }); addEventListener('keydown', () => { pekStyr = false; });

// ================= KAMERA OCH LJUS =================
const kP = V(), kM = V(), kU = V(0, 1, 0), r1 = {}, r2 = {}, r3 = {}, m4 = new THREE.Matrix4();
function kameraLage(dt, hoppaDit = false) {
  const st = innerWidth < innerHeight, p = V(), m = V(), u = V(0, 1, 0); let mj = 6;
  if (lage === 'aker') { spar.ram(tag.s, r1); spar.ram(tag.s - 6, r2); spar.ram(tag.s + 5, r3); p.copy(r2.p).addScaledVector(r2.upp, 3.7).addScaledVector(r2.sida, st ? 0.6 : 1.6); m.copy(r3.p).addScaledVector(r3.upp, 1); u.copy(r1.upp); mj = 11; }
  else if (lage === 'sjunger' || lage === 'vunnit') { const v = Math.sin(lageTid * 0.3) * 3, nara = lage === 'sjunger' && Math.floor(lageTid / 7) % 2; p.set(v, nara ? 3.6 : 7, nara ? -2 : st ? 17 : 20); m.set(0, nara ? 2.4 : 3.2, -9); mj = 2.5; }
  else if (lage === 'meny') { p.set(Math.sin(tid * 0.3) * 1.2 + (st ? 0 : 0.5), 2.6, st ? 53 : 49); m.set(0, st ? 4 : 4.1, 34); mj = 3; }
  else if (lage === 'tagen') { p.copy(cp).add(V(2.2, 3.4, 5.4)); m.copy(cp).add(V(0, 1, 0)); mj = 3; }
  else if (lage === 'gor') { p.copy(cp).add(nu?.id === 'fisk' ? V(1, 3.6, st ? 11 : 8) : V(1.6, 2.1, 5)); m.copy(cp).add(V(0, nu?.id === 'fisk' ? 2.4 : 1.5, -1)); mj = 3.5; }
  else { const h = begransa((cp.z - 26) / 8, 0, 1); p.copy(cp).add(V(0, (st ? 13 : 10.5) - h * 5, (st ? 11.5 : 11) + h)); m.copy(cp).add(V(0, 0.8 + h * 2, st ? -1.5 : -2.2)); mj = 5; }
  const k = hoppaDit ? 1 : 1 - Math.exp(-mj * dt); kP.lerp(p, k); kM.lerp(m, k); kU.lerp(u, k).normalize(); kamera.position.copy(kP); kamera.up.copy(kU); kamera.lookAt(kM);
  const fov = lage === 'aker' ? (st ? 76 : 62) + begransa(tag.fart - 9, 0, 10) : st ? 62 : 52, w = innerWidth, h = innerHeight; kamera.fov += (fov - kamera.fov) * (hoppaDit ? 1 : Math.min(1, dt * 3));
  const ruta = !$('meny').classList.contains('dold') || !$('slut').classList.contains('dold'); // flytta motivet så att rutan inte täcker det
  if (ruta) kamera.setViewOffset(w, h, st ? 0 : -w * 0.17, st ? h * 0.15 : 0, w, h); else if (kamera.view?.enabled) kamera.clearViewOffset(); kamera.updateProjectionMatrix();
}
const DAG = new THREE.Color('#bfe8fb'), KVALL = new THREE.Color('#3b2a6e');
function ljussatt() { scen.background.copy(DAG).lerp(KVALL, natt); scen.fog.color.copy(scen.background); himmelLjus.intensity = 1.5 - natt * 0.3; sol.intensity = 2.1 - natt * 1.35; }

// Pilar i skärmkanten mot ställen och tjuvar som inte syns
const kanter = [...STALLEN, SCENSTALLE, ...tjuvar].map((o) => { const e = document.createElement('div'); e.className = 'kant dold' + (o.ikon ? '' : ' tjuv'); e.innerHTML = `<i></i><div class="malikon">${o.ikon || TJUVIKON}</div>`; $('kanter').append(e); return { o, e, pil: e.firstChild }; });
function visaKanter() {
  const w = innerWidth, h = innerHeight, q = V();
  for (const { o, e, pil } of kanter) {
    const stalle = !!o.ikon, vis = (lage === 'spelar' || lage === 'klar') && (stalle ? (o === SCENSTALLE ? lage === 'klar' : lage === 'spelar' && inne() && !klara.has(o.id)) : lage === 'spelar' && inne() && ['jagar', 'letar', 'ko'].includes(o.lage) && o.p.distanceTo(cp) < 30);
    if (vis) q.copy(o.p).setY(1).project(kamera); const syns = vis && Math.abs(q.x) < 0.94 && Math.abs(q.y) < 0.9 && q.z < 1; e.classList.toggle('dold', !vis || syns); if (!vis || syns) continue;
    const dx = (o.p.x - cp.x), dy = (o.p.z - cp.z) * 0.85, a = Math.atan2(dy, dx), mx = w / 2 - 38, topp = 100, bott = h - 118, cy = (topp + bott) / 2, my = (bott - topp) / 2, s = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6));
    e.style.transform = `translate(${w / 2 + Math.cos(a) * s}px,${cy + Math.sin(a) * s}px)`; pil.style.transform = `rotate(${a}rad) translateX(33px)`;
  }
}

// ================= VARJE BILDRUTA =================
function uppdatera(dt) {
  steg(dt); for (const f of snurror) f(dt, tid);
  const kvall = lage === 'sjunger' || lage === 'vunnit' ? 1 : 0; if (natt !== kvall) { natt += begransa(kvall - natt, -dt, dt * 0.8); ljussatt(); }
  // Charlie
  const g = charlie.g, d = charlie.del, aker = lage === 'aker'; charlie.bas = 0;
  if (aker) {
    if (g.parent !== vagn) { vagn.add(g); g.rotation.set(0, 0, 0); g.position.set(0, -0.12, -0.25); d.kjol.scale.set(0.95, 0.6, 1.05); d.kjol.position.set(0, 0.84, 0.06); }
    d.benV.rotation.x = d.benH.rotation.x = -1.45; const upp = handerUpp > 0, m = upp ? 2.75 + Math.sin(tid * 11) * 0.12 : 0.15; for (const [a, t] of [[d.armV, -1], [d.armH, 1]]) a.rotation.set(upp ? 0 : -1.1, 0, THREE.MathUtils.lerp(a.rotation.z, t * m, 0.2));
  } else {
    if (g.parent !== scen) { scen.add(g); d.kjol.scale.set(1, 1, 1); d.kjol.position.set(0, 0.72, 0); }
    g.position.copy(cp); g.rotation.y = cv;
    if (cFart) { charlie.ga(dt, cFart * 0.72); } else {
      for (const k of ['benV', 'benH', 'armV', 'armH']) d[k].rotation.x *= 0.8; d.armV.rotation.z = -0.12; d.armH.rotation.z = 0.12;
      if (lage === 'gor' && nu?.id !== 'fisk') { d.armH.rotation.set(-1.45 + Math.sin(tid * 15) * 0.1, 0, -0.4); d.armV.rotation.set(-1.45, 0, 0.5); } else if (lage === 'gor') charlie.dansa(tid * 0.6, 0, 0.05); else if (lage === 'meny') { charlie.vinka(tid); g.rotation.y = 0; }
      else if (lage === 'sjunger') { const nu2 = sangNoter.find(([a, l]) => lageTid - 0.1 >= a && lageTid - 0.1 < a + l * 0.85); g.position.y += Math.abs(Math.sin(lageTid * Math.PI / SLAG)) * 0.07; g.rotation.y = Math.sin(lageTid * 1.6) * 0.3; d.armH.rotation.set(-2.2, 0, -0.35); d.armV.rotation.set(0, 0, -1.7 + Math.sin(lageTid * 3) * 0.7); mun.scale.set(1, nu2 ? 1.5 : 0.35, 1); }
      else if (lage === 'vunnit') { charlie.dansa(tid); g.position.y += cp.y; }
    }
  }
  mun.visible = lage === 'sjunger';
  [vagn, ...tagVagnar].forEach((v, i) => { spar.ram(tag.s + i * VAGN_AVSTAND, r1); v.position.copy(r1.p).addScaledVector(r1.upp, 0.02); v.quaternion.setFromRotationMatrix(m4.makeBasis(r1.sida, r1.upp, r1.fram)); });
  // Tjuvarna
  if (kvall) tjuvar.forEach((t, i) => { t.p.set(-9.5 - i * 1.2, 0, 1 + i); t.v = 2.2; });
  for (const t of tjuvar) {
    t.g.position.copy(t.p); t.g.rotation.y = t.v; t.f.bas = 0; if (t.fart) t.f.ga(dt, t.fart * 0.8); else for (const k of ['benV', 'benH']) t.f.del[k].rotation.x *= 0.8;
    if (t.lage === 'jagar') { t.f.del.armV.rotation.x = -1.45 + Math.sin(tid * 12) * 0.25; t.f.del.armH.rotation.x = -1.45 - Math.sin(tid * 12) * 0.25; } else if (t.lage === 'ko') t.f.vinka(tid); else if (!t.fart) for (const k of ['armV', 'armH']) t.f.del[k].rotation.set(0, 0, k === 'armV' ? -0.12 : 0.12);
    t.g.rotation.x = t.lage === 'vilar' ? 0.35 + Math.sin(tid * 7) * 0.05 : 0; t.puh.visible = t.lage === 'vilar'; t.puh.rotation.y += dt * 5; t.utrop.visible = t.lage === 'jagar'; if (lage === 'tagen') t.g.rotation.y = Math.atan2(cp.x - t.p.x, cp.z - t.p.z);
  }
  for (const b of besokare) ritaBesokare(b, b.gar || 0, kvall, tid); for (const n in delar) delar[n].instanceMatrix.needsUpdate = true;
  // Ringar, ridå och konfetti
  for (const s of [...STALLEN, SCENSTALLE]) { const v = s === SCENSTALLE ? lage === 'klar' : (lage === 'spelar' || lage === 'meny') && !klara.has(s.id); s.ring.visible = s.pil.visible = v; if (v) { s.ring.scale.setScalar(1 + Math.sin(tid * 4) * 0.06); s.pil.position.y = 2.6 + Math.sin(tid * 4) * 0.25; s.pil.rotation.y += dt * 2; } }
  const oppen = ['klar', 'sjunger', 'vunnit'].includes(lage) ? 0.13 : 1; for (const r of ridaer) r.scale.x += (oppen - r.scale.x) * Math.min(1, dt * 2.5); lampor.forEach((l, i) => { l.rotation.z = Math.sin(tid * 1.6 + i) * 0.4; });
  flyttaKonfetti(dt); kameraLage(dt); visaKanter();
  const c = aker ? vagn.position : cp; sol.position.set(c.x + 12, c.y + 30, c.z + 14); sol.target.position.copy(c);
  if (vind) { const v = aker ? begransa((tag.fart - 7) / 12, 0, 1) : 0; vind.g.gain.setTargetAtTime(v * 0.22, ac.currentTime, 0.15); vind.f.frequency.setTargetAtTime(350 + v * 900, ac.currentTime, 0.15); }
  musik(tjuvar.some((t) => t.lage === 'jagar'));
  const text = aker ? 'Händerna upp!' : (lage === 'spelar' || lage === 'klar') && nu ? nu.knapp : ''; if ($('tryck').textContent !== text) $('tryck').textContent = text; $('tryck').classList.toggle('dold', !text);
}
// Charlies mun när hon sjunger
const mun = mesh(new THREE.SphereGeometry(0.045, 12, 8), mat('#8c1f2f'), 0, 1.355, 0.19); mun.visible = false; charlie.g.add(mun);

tillMeny();
startaLoop(uppdatera, { scen, kamera, renderer, ritaInte: () => !!window.__aktaTjuven?.paus });

// Testkrok (paus = rita inte)
window.__aktaTjuven = { paus: false, steg, uppdatera, gorSak, borja, tillMeny, klarMed, cp, tjuvar, STALLEN, SCENSTALLE, spar, hinder, ga: (x, z) => { malPunkt = V(x, 0, z); }, renderer, rita: () => { uppdatera(0.016); renderer.render(scen, kamera); },
  get lage() { return { lage, lageTid, tid, klara: [...klara], nu: nu?.id, x: cp.x, z: cp.z, tag: { ...tag }, ko: ko.length, gor: besokare.map((b) => b.gorTid > 0 ? b.gor : b.sate >= 0 ? 'åker' : '').filter(Boolean).join(), forluster, besok: besokare.length }; } };
