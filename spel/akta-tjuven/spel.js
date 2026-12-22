// =============================================================
//  Akta dig för tjuven, den är farlig – en idé av Charlie
//  Charlie springer runt på Världens bästa nöjespark: åker berg- och
//  dalbana, rutschar i vattenlandet, äter i kioskerna och tittar på
//  fiskarna. I vattenlandet åker tjuven bakom henne! Tjuven jagar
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
const TJUV_JAGAR = 5.9;       // tjuvens fart när han jagar (Charlie är lite snabbare)
const TJUV_SNABBARE = 0.03;   // så mycket snabbare blir tjuvarna för varje ställe Charlie klarat
const TJUV_LETAR = 3.5;       // tjuvens fart när han letar
const TJUV_SER = 13;          // så långt ser tjuven (meter)
const TJUV_ORKAR = 5;         // sekunder han orkar jaga innan han måste vila
const HJALPARE_SER = 10;       // de extra tjuvarna ser lite sämre ...
const HJALPARE_ORKAR = 4;     // ... och orkar inte jaga lika länge
const TJUV_VILAR = 3.5;     // sekunder han vilar
const TJUV_TAR = 1.0;         // så nära måste han komma för att ta Charlie
const TJUV_LURAR = 10;        // så nära (meter) smyger tjuven när Charlie äter
const TJUV_I_KON = 3;         // sekunder han står kvar i kön när Charlie hoppat av
const NASTET_VAKTAS = 11;     // går man närmare tjuvnästet än så kommer vakten ut
const LATTARE_PER_GANG = 0.15; // tjuvarna blir så här mycket långsammare varje gång man blivit tagen
const LATTARE_MAX = 0.45;
const FLER_TJUVAR_EFTER = [3, 6]; // när så här många ställen är klara kommer en tjuv till
const RUTSCH_FART = 6.3;      // Charlies fart i rutschbanan om man inte trycker
const RUTSCH_TRYCK = 5;       // så mycket fortare kan hon åka om man trycker snabbt
const RUTSCH_TJUV = 8.5;      // tjuvens fart i rutschbanan
const RUTSCH_FORSPRANG = 14;  // så långt efter (meter) börjar tjuven
const TUR_TID = 14;           // sekunder i karusellen och pariserhjulet
const BETT_TID = 1;          // sekunder per tugga
const ANTAL_BESOKARE = 70;    // gubbar som går runt i parken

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
const bR = {};
function ritaBesokare(b, gang, glad, t) {
  const i = b.i, sitter = b.sate >= 0 || !!b.rutsch || !!b.stol, ater = b.gorTid > 0 && (b.gor === 'korv' || b.gor === 'glass'); if (sitter) glad = b.stol ? false : b.rutsch || b.bana.fart > 9;
  const sv = Math.sin(b.fas) * 0.65 * gang, hopp = glad ? Math.abs(Math.sin(t * 5 + i)) * 0.16 : Math.abs(Math.sin(b.fas)) * 0.03 * gang;
  mBas.compose(plats.set(b.p.x, b.p.y + hopp, b.p.z), kva.setFromEuler(eul.set(0, b.v, 0)), V(b.skala, b.skala, b.skala));
  if (b.rutsch) { b.rutsch.spar.ram(b.rutschS, bR); mBas.compose(plats.set(0, -0.72, 0), kva.identity(), V(b.skala, b.skala, b.skala)).premultiply(mDel.makeBasis(bR.sida, bR.upp, bR.fram).setPosition(bR.p)); }
  else if (b.stol) { b.stol.updateWorldMatrix(true, false); const hj = b.st.id === 'hjul'; mBas.compose(plats.set(0, hj ? -1.75 : -0.42, 0), kva.identity(), V(hj ? 1.2 : 0.85, hj ? 1.2 : 0.85, hj ? 1.2 : 0.85)).premultiply(b.stol.matrixWorld); }
  else if (sitter) { const v = b.bana.vagnar[1 + (b.sate >> 1)]; v.updateMatrix(); mBas.compose(plats.set(b.sate % 2 ? 0.3 : -0.3, -0.1, -0.25), kva.identity(), V(0.85, 0.85, 0.85)).premultiply(v.matrix); }
  delar.mat.setMatrixAt(i, ater ? mBas : mNoll);
  for (const n of ['kropp', 'huvud', 'har', 'ogon']) delar[n].setMatrixAt(i, mBas);
  delar.kjol.setMatrixAt(i, b.kjol && !sitter ? mBas : mNoll); delar.langhar.setMatrixAt(i, b.langt ? mBas : mNoll);
  const lem = (n, x, y, rx, rz) => delar[n].setMatrixAt(i, mDel.compose(plats.set(x, y, 0), kva.setFromEuler(eul.set(rx, 0, rz)), ett).premultiply(mBas));
  lem('benV', -0.11, 0.76, sitter ? -1.45 : sv, 0); lem('benH', 0.11, 0.76, sitter ? -1.45 : -sv, 0);
  const upp = glad ? 2.6 + Math.sin(t * 8 + i) * 0.3 : 0.14; lem('armV', -0.24, 1.2, glad ? 0 : -sv, -upp); ater ? lem('armH', 0.24, 1.2, -2 + Math.sin(t * 13 + i) * 0.12, -0.35) : lem('armH', 0.24, 1.2, glad ? 0 : sv, upp);
}

// ================= PARKEN =================
// Hinder man inte kan gå igenom. Runda: [x, z, radie]. Fyrkantiga: [minX, maxX, minZ, maxZ]
const hinder = [], lador = [];
// Man får gå överallt inom häcken: [minX, maxX, minZ, maxZ]
const VARLD = [-131, 131, -106, 92];
// Områdena där besökarna och tjuvarna går omkring: nöjesparken, berg- och dalbanelandet och vattenlandet
const OMRADEN = [[-46, 46, -35.5, 30], [-126, -64, -29.5, 30], [64, 126, -26, 30]];
// Trappor i vattenlandet: man går uppåt på skärmen
const TRAPPOR = [{ x: 78, fot: -3, topp: -19, h: 10 }, { x: 112, fot: 1, topp: -19, h: 13 }];
const trappHojd = (t, z) => t.h * begransa((t.fot - z) / (t.fot - t.topp), 0, 1);
const GRIND_Z = 32;
function pariserhjul() {
  const g = new THREE.Group(), hjul = new THREE.Group(), vit = mat('#fff6e3'), farger = ['#e8364f', '#ffc928', '#2f7fe0', '#ff7ab5', '#35b779'];
  for (const z of [-0.9, 0.9]) hjul.add(mesh(new THREE.TorusGeometry(11, 0.2, 6, 48), vit, 0, 0, z));
  const korgar = [];
  for (let i = 0; i < 10; i++) {
    const v = i / 10 * Math.PI * 2, e = mesh(new THREE.BoxGeometry(0.16, 22, 0.16), vit); e.rotation.z = v; if (i < 5) hjul.add(e);
    const k = new THREE.Group(); k.position.set(Math.cos(v) * 11, Math.sin(v) * 11, 0);
    k.add(mesh(new THREE.CylinderGeometry(0.95, 0.7, 1.1, 12), mat(farger[i % 5]), 0, -1.4, 0), mesh(new THREE.ConeGeometry(1.15, 0.7, 12), mat(farger[(i + 2) % 5]), 0, 1.35, 0)); for (const x of [-0.8, 0.8]) k.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 6), vit, x, 0.05, 0));
    hjul.add(k); korgar.push(k);
  }
  hjul.position.y = 14; g.add(hjul); g.userData = { platser: korgar, fart: 1 };
  for (const z of [-1.6, 1.6]) for (const x of [-1, 1]) { const b = mesh(new THREE.CylinderGeometry(0.25, 0.32, 15, 8), mat('#e8364f'), x * 2.7, 7, z); b.rotation.z = x * 0.36; g.add(b); }
  snurror.push((dt) => { hjul.rotation.z += dt * 0.12 * g.userData.fart; for (const k of korgar) k.rotation.z = -hjul.rotation.z; });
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
  const g = new THREE.Group(), snurr = new THREE.Group(), platser = [], farger = ['#e8364f', '#2f7fe0', '#ff7ab5', '#35b779'];
  g.add(mesh(new THREE.CylinderGeometry(5.4, 5.6, 0.5, 28), mat('#fff6e3'), 0, 0.25, 0)); g.add(snurr);
  snurr.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 16), mat('#ffc928'), 0, 2.8, 0));
  const tak = talt('#e8364f', 5.2, 0.5); tak.position.y = 5; snurr.add(tak);
  for (let i = 0; i < 8; i++) {
    const v = i / 8 * Math.PI * 2, h = new THREE.Group(), m = mat(farger[i % 4]); h.position.set(Math.cos(v) * 3.8, 0, Math.sin(v) * 3.8); h.rotation.y = -v;
    h.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.8, 6), mat('#ffc928'), 0, 2.8, 0));
    const hast = new THREE.Group(); const kropp = mesh(new THREE.SphereGeometry(0.5, 12, 8), m); kropp.scale.set(0.7, 0.75, 1.4);
    const hals = mesh(new THREE.CylinderGeometry(0.17, 0.26, 0.8, 8), m, 0, 0.5, 0.55); hals.rotation.x = 0.4; const nos = mesh(new THREE.SphereGeometry(0.24, 10, 8), m, 0, 0.9, 0.85); nos.scale.z = 1.6;
    hast.add(kropp, hals, nos); for (const x of [-0.2, 0.2]) for (const z of [-0.4, 0.4]) hast.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6), m, x, -0.55, z));
    h.add(hast); platser.push(hast); snurr.add(h); snurror.push((dt, t) => { hast.position.y = 2 + Math.sin(t * 2 + i * 1.6) * 0.4; });
  }
  g.userData = { platser, fart: 1 }; snurror.push((dt) => { snurr.rotation.y += dt * 0.5 * g.userData.fart; });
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
  stig(-30, 8, -72, 8, 6, 0.07); stig(30, 0, 70, 0, 6, 0.074); stig(-72, 8, -105, -4, 6, 0.078); stig(-105, -4, -105, -27, 6, 0.082); stig(-72, 8, -74, -27, 6, 0.086); stig(-105, -4, -112, 18, 5, 0.09); stig(-112, 18, -76, 20, 5, 0.094); stig(-76, 20, -72, 8, 5, 0.098);
  const kakel = dukTextur(128, 128, (g) => { g.fillStyle = '#d8f1f2'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#c3e6ea'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }); kakel.wrapS = kakel.wrapT = THREE.RepeatWrapping; kakel.repeat.set(16, 15);
  const v = new THREE.Mesh(new THREE.PlaneGeometry(64, 60), new THREE.MeshStandardMaterial({ map: kakel, roughness: 0.8 })); v.rotation.x = -Math.PI / 2; v.position.set(96, 0.1, 1); v.receiveShadow = true; park.add(v);
}

// Ingången
{
  const g = new THREE.Group(); g.position.z = GRIND_Z; park.add(g);
  for (const x of [-5.2, 5.2]) { g.add(ror3(0.9, 6.4, '#e8364f', x, 3.2, 0), ror3(1.05, 0.4, '#fff6e3', x, 6.4, 0), mesh(new THREE.ConeGeometry(1.15, 1.9, 16), mat('#2f7fe0'), x, 7.55, 0), mesh(new THREE.SphereGeometry(0.28, 10, 8), stjarnMat, x, 8.6, 0)); hinder.push([x, GRIND_Z, 1.1]); }
  const s = skylt(['Världens bästa', 'nöjespark'], 9.6, 3); s.position.set(0, 6.4, 0.2); g.add(s);
  for (let i = 0; i < 13; i++) { const l = mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ff7ab5' : '#ffffff' }), -4.8 + i * 0.8, 8.05, 0.25); g.add(l); snurror.push((dt, t) => l.scale.setScalar(Math.sin(t * 4 + i * Math.PI) > 0 ? 1.35 : 0.8)); }
  const stolpe = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 1.5, 0.12), mat('#fff6e3'), 420), o = new THREE.Object3D(); let n = 0;
  for (let x = 6.6; x < 131; x += 0.62) for (const t of [-1, 1]) { o.position.set(x * t, 0.75, GRIND_Z); o.updateMatrix(); stolpe.setMatrixAt(n++, o.matrix); }
  stolpe.count = n; stolpe.castShadow = true; stolpe.frustumCulled = false; park.add(stolpe);
  for (const t of [-1, 1]) park.add(lada(125, 0.14, 0.18, '#e8364f', t * 68.6, 1.1, GRIND_Z + 0.02));
  lador.push([-131, -5.2, GRIND_Z - 0.15, GRIND_Z + 0.15], [5.2, 131, GRIND_Z - 0.15, GRIND_Z + 0.15]);
  // Häcken runt alltihop
  const [x1, x2, z1, z2] = VARLD, hack = mat('#3f9a4d', { roughness: 1 }); for (const z of [z1 - 1.2, z2 + 1.2]) park.add(lada(x2 - x1 + 4.8, 1.9, 1.8, hack, 0, 0.95, z)); for (const x of [x1 - 1.2, x2 + 1.2]) park.add(lada(1.8, 1.9, z2 - z1 + 4.8, hack, x, 0.95, (z1 + z2) / 2));
}

// Röda mattan, dekorationer och parkeringen

function bil(farg) {
  const g = new THREE.Group(), m = mat(farg, { roughness: 0.3 }), glas = new THREE.MeshStandardMaterial({ color: '#9fdcf2', transparent: true, opacity: 0.45, roughness: 0.1 });
  g.add(lada(1.9, 0.62, 4.3, m, 0, 0.66, 0), lada(1.7, 0.16, 1.2, m, 0, 1.03, 1.45), lada(1.7, 0.2, 0.8, m, 0, 1.03, -1.75), lada(1.95, 0.16, 4.4, '#fff6e3', 0, 0.42, 0));
  const ruta = lada(1.6, 0.62, 0.08, glas, 0, 1.36, 0.82); ruta.rotation.x = -0.35; ruta.castShadow = false; g.add(ruta);
  for (const x of [-0.62, 0.62]) { g.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3b0' }), x, 0.76, 2.13), lada(0.3, 0.14, 0.06, '#e8364f', x, 0.8, -2.16)); }
  for (const z of [0.25, -0.95]) g.add(lada(1.5, 0.7, 0.18, '#fff6e3', 0, 1.15, z - 0.35));
  for (const x of [-0.95, 0.95]) for (const z of [-1.35, 1.35]) { const h = ror3(0.4, 0.26, '#26262e', x, 0.4, z), k = ror3(0.2, 0.28, '#e6e6ee', x, 0.4, z); h.rotation.z = k.rotation.z = Math.PI / 2; g.add(h, k); }
  return g;
}
{
  const plan = (b, d, farg, x, z, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, d), farg.isMaterial ? farg : mat(farg, { roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; park.add(m); };
  plan(400, 7, '#666a76', 0, 62, 0.05); for (let x = -120; x < 120; x += 6) plan(2.6, 0.25, '#ffffff', x, 62, 0.07);
  plan(44, 11, '#7b7f8c', 0, 53.5, 0.06); for (let x = -20; x <= 20; x += 4) if (Math.abs(x) > 3) plan(0.18, 6, '#ffffff', x, 51.5, 0.08);
  plan(5.4, 23, '#ffc928', 0, 37.5, 0.13); plan(4.8, 23, '#d81e3a', 0, 37.5, 0.15); // röda mattan
  const guld = mat('#ffc928', { roughness: 0.25, metalness: 0.4 }), rep = mat('#a3132c');
  for (const t of [-1, 1]) for (let z = 35; z <= 47; z += 3) {
    park.add(ror3(0.07, 1.1, guld, t * 3.9, 0.55, z), ror3(0.26, 0.08, guld, t * 3.9, 0.04, z), mesh(new THREE.SphereGeometry(0.13, 10, 8), guld, t * 3.9, 1.15, z));
    if (z < 47) park.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(t * 3.9, 1.05, z), V(t * 3.9, 0.35, z + 1.5), V(t * 3.9, 1.05, z + 3)), 10, 0.055, 6), rep));
  }
  const bf = ['#e8364f', '#ffc928', '#2f7fe0', '#ff7ab5', '#8a5cd6', '#35b779'];
  const ball = new THREE.SphereGeometry(0.42, 12, 10);
  for (const t of [-1, 1]) { // ballongbåge, buskar, blombäddar och flaggor på var sida om skylten
    for (let i = 0; i < 17; i++) { const v = i / 16 * Math.PI, b = mesh(ball, mat(bf[i % 6], { roughness: 0.3 }), t * 9.4 + Math.cos(v) * 2.3, 0.4 + Math.sin(v) * 4.6, 33.4); b.scale.setScalar(0.85 + (i % 3) * 0.12); park.add(b); }
    park.add(ror3(1.9, 0.5, '#fff6e3', t * 9.4, 0.25, 36)); for (let i = 0; i < 16; i++) park.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), mat(bf[i % 6]), t * 9.4 + Math.cos(i * 2.4) * Math.sqrt(i) * 0.42, 0.66, 36 + Math.sin(i * 2.4) * Math.sqrt(i) * 0.42));
    for (const z of [35.5, 40, 44.5]) { park.add(ror3(0.45, 0.7, '#e8364f', t * 5.7, 0.35, z, 0.32), mesh(new THREE.IcosahedronGeometry(0.75, 1), mat('#3f9a4d', { flatShading: true }), t * 5.7, 1.3, z), mesh(new THREE.IcosahedronGeometry(0.48, 1), mat('#4fae5b', { flatShading: true }), t * 5.7, 2.2, z)); }
    for (let i = 0; i < 3; i++) { const x = t * (14 + i * 4.5), f = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.2, 8, 1), mat(bf[i + (t > 0 ? 3 : 0)], { side: THREE.DoubleSide })); f.geometry.translate(1, 0, 0); f.position.set(x, 6.6, 34); park.add(ror3(0.09, 7.4, '#fff6e3', x, 3.7, 34), mesh(new THREE.SphereGeometry(0.18, 8, 6), guld, x, 7.5, 34), f); const p = f.geometry.attributes.position, x0 = p.array.slice(); snurror.push((dt, t2) => { for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(t2 * 5 - x0[k * 3] * 2.4 + i) * 0.22 * x0[k * 3]); p.needsUpdate = true; }); }
  }
  for (const t of [-1, 1]) { lador.push([Math.min(t * 3.8, t * 6.3), Math.max(t * 3.8, t * 6.3), 34.9, 47.1]); hinder.push([t * 9.4, 36, 2]); for (const x of [7.1, 11.7]) hinder.push([t * x, 33.4, 0.4]); }
  const pf = skylt(['P'], 1.5, 1.5, '#2f7fe0', '#ffffff', 0.95); pf.position.set(-19.5, 3.2, 47.4); park.add(pf, ror3(0.08, 2.6, '#8c8c9c', -19.5, 1.3, 47.4));
  [[-18, '#2f7fe0'], [-14, '#ffc928'], [-6, '#35b779'], [14, '#8a5cd6'], [18, '#e8364f']].forEach(([x, f]) => { const b = bil(f); b.position.set(x, 0, 51); b.rotation.y = Math.PI; park.add(b); b.add(lada(1.6, 0.7, 1.9, f, 0, 1.4, -0.4), lada(1.64, 0.5, 1.5, '#9fdcf2', 0, 1.42, -0.4)); hinder.push([x, 50, 1.5], [x, 52, 1.5]); });
}
// Charlies bil, med någon som kör
const charliesBil = bil('#ff5fa5'); scen.add(charliesBil);
{ const f = skapaFigur(THREE, { skala: 1.12, har: '#6b4023', kort: true, kropp: '#2f7fe0', armar: '#2f7fe0', ben: '#2d3a66', glasogon: true }); f.g.position.set(-0.42, -0.02, 0.3); f.del.benV.rotation.x = f.del.benH.rotation.x = -1.45; f.del.armV.rotation.x = f.del.armH.rotation.x = -1.2; charliesBil.add(f.g); }
const bilVag = new THREE.CatmullRomCurve3([V(-3, 0, 61), V(1, 0, 61), V(5, 0, 60.4), V(7.7, 0, 57.5), V(8, 0, 54), V(8, 0, 51.4)]);
hinder.push([8, 50.4, 1.5], [8, 52.4, 1.5]);
function stallBil(u) { const p = bilVag.getPointAt(u), t = bilVag.getTangentAt(u); charliesBil.position.copy(p).y = 0.05; charliesBil.rotation.y = Math.atan2(t.x, t.z); }

// Kioskerna
function kiosk(x, z, farg, text, topp) {
  const g = new THREE.Group(); g.position.set(x, 0, z); park.add(g); hinder.push([x, z, 2.7]);
  g.add(lada(4.6, 1.3, 2.8, farg, 0, 0.65, 0), lada(5, 0.16, 3.2, '#fff6e3', 0, 1.38, 0), lada(4.6, 1.8, 0.15, '#fff6e3', 0, 2.3, -1.3));
  for (const a of [-2.2, 2.2]) for (const b of [-1.3, 1.3]) g.add(ror3(0.09, 1.9, '#fff6e3', a, 2.3, b));
  const tak = mesh(new THREE.BoxGeometry(5.4, 0.2, 3.9), new THREE.MeshStandardMaterial({ map: randTextur(farg, '#fff6e3', 12), roughness: 0.9 }), 0, 3.35, 0.2); tak.rotation.x = 0.16; g.add(tak);
  const s = skylt([text], 3.6, 0.95, '#fff6e3'); s.position.set(0, 4.15, 0.6); g.add(s); topp.position.set(0, 4.9, 0.4); g.add(topp);
  const kock = skapaFigur(THREE, { har: '#2b1c14', kort: true, kropp: '#ffffff', armar: '#ffffff', ben: '#4a4a55', mossa: '#ffffff' }); kock.g.position.set(0, 0.35, -0.5); g.add(kock.g); snurror.push((dt, t) => { if (Math.sin(t * 0.5) > 0) kock.vinka(t); });
}
// Mat som man kan bita av: varje tugga är ett klot som skärs bort ur korven eller glassen
const BETT = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0));
function atbar(farg, inuti) {
  const m = new THREE.MeshStandardMaterial({ color: farg, roughness: 0.6, side: THREE.DoubleSide }), c = parseInt(inuti.slice(1), 16);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBett = { value: BETT }; sh.uniforms.uInuti = { value: V((c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat; uniform vec4 uBett[8]; uniform vec3 uInuti;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfor (int i = 0; i < 8; i++) if (uBett[i].w > 0.0 && distance(vMat, uBett[i].xyz) < uBett[i].w + sin(vMat.z * 90.0) * 0.008) discard;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (!gl_FrontFacing) gl_FragColor = vec4(uInuti, 1.0);');
  }; return m;
}
function gorAtbar(modell, insidor) { // bakar ihop delarna så att alla räknar i matens egna mått
  const g = new THREE.Group(); modell.updateMatrixWorld(true);
  modell.children.forEach((d, i) => { const n = new THREE.Mesh(d.geometry.clone().applyMatrix4(d.matrix), atbar('#' + d.material.color.getHexString(), insidor[i])); n.castShadow = true; g.add(n); }); return g;
}
const korvM = mat('#c4502b', { roughness: 0.4 }), brodM = mat('#e8b566');
function korv() { const g = new THREE.Group(), b = mesh(new THREE.CapsuleGeometry(0.15, 0.5, 4, 10), brodM), k = mesh(new THREE.CapsuleGeometry(0.09, 0.68, 4, 10), korvM, 0, 0.1, 0); b.rotation.z = k.rotation.z = Math.PI / 2; g.add(b, k); return g; }
function glass() { const g = new THREE.Group(), s = mesh(new THREE.ConeGeometry(0.13, 0.42, 12), brodM); s.rotation.x = Math.PI; g.add(s, mesh(new THREE.SphereGeometry(0.15, 12, 10), mat('#ff9cc6'), 0, 0.27, 0), mesh(new THREE.SphereGeometry(0.12, 12, 10), mat('#fff6e3'), 0, 0.46, 0)); return g; }
{ const k = korv(); k.scale.setScalar(2.6); kiosk(32, 4, '#e8364f', 'Korv', k); const g = glass(); g.scale.setScalar(2.4); g.position.y = 0; const h = new THREE.Group(); g.position.y = 0.3; h.add(g); kiosk(-26, 18, '#2f9fd0', 'Glass', h); }

const MAT_STORLEK = 0.85;
const MAT = { // axel: vilket håll av maten som ska mot munnen, bett: var tuggorna sitter
  korv: { g: gorAtbar(korv(), ['#fff0cf', '#e59a78']), axel: V(1, 0, 0), bett: [0.43, 0.27, 0.11, -0.05, -0.21], r: 0.21, dit: V(-0.55, 0.42, -0.72).normalize(), smula: '#e8b566' },
  glass: { g: gorAtbar(glass(), ['#f7d79b', '#ffc4dd', '#ffffff']), axel: V(0, 1, 0), bett: [0.57, 0.43, 0.28, 0.12, -0.04], r: 0.2, dit: V(-0.12, 0.86, -0.5).normalize(), smula: '#ff9cc6' },
};
for (const m of Object.values(MAT)) { m.g.scale.setScalar(MAT_STORLEK); m.g.quaternion.setFromUnitVectors(m.axel, m.dit); }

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

// Pariserhjul, karusell och tält
const TURER = {}; // platserna man kan sitta på i karusellen och pariserhjulet
{
  const ut = (o, x, z, r) => { o.position.set(x, 0, z); park.add(o); if (r) hinder.push([x, z, r]); return o; };
  const h = ut(pariserhjul(), -39, -29); h.scale.setScalar(0.72); h.rotation.y = 0.35; hinder.push([-39, -29, 4.6]); TURER.hjul = h.userData;
  TURER.karusell = ut(karusell(), 17, 16, 6).userData;
  ut(talt('#8a5cd6', 3.2), 41, 19, 3.4); ut(talt('#35b779', 3.2), -41, 22, 3.4); ut(talt('#ff7ab5', 3), 9, -27, 3.2); ut(talt('#2f7fe0', 2.8), -13, 14, 3);
  // Träd, utanför stigar och ställen
  ut(talt('#ffc928', 3), -120, 22, 3.2); ut(talt('#e8364f', 3), -90, 12, 3.2); ut(talt('#2f7fe0', 3), -90, -12, 3.2);
  const tr = [], fria = [[0, 40, 9], [0, 28, 6], [32, 8, 6], [-26, 23, 6], [-35, 4, 7], [-22, -34, 9], [0, 2, 13], [34, -21, 7], [-42, 8, 5], [-46, 8, 4], [44, 0, 6], [-105, -27, 9], [-74, -27, 9], [-66, 8, 6], [-72, 8, 5], [-105, -4, 5], [8.4, 16, 4], [-33, -21, 4], [-29, -21, 3]];
  const satt = (antal, forsok, x1, x2, z1, z2, inne) => { for (let i = 0, n = 0; i < forsok && n < antal; i++) {
    const x = slumpa(x1, x2), z = slumpa(z1, z2); if (!inne && Math.abs(x) < 134 && z > -108 && z < 96) continue;
    if ([...hinder, ...fria].some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 2.6) || tr.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5)) continue;
    tr.push([x, z]); n++; if (inne) hinder.push([x, z, 0.5]);
  } };
  satt(26, 420, -45, 45, -33, 28, true); satt(20, 300, -124, -66, -24, 28, true); satt(130, 900, -215, 215, -190, 170, false);
  const stam = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 6), mat('#7a5230'), tr.length), krona = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.25, 1), mat('#ffffff', { flatShading: true }), tr.length), o = new THREE.Object3D(), c = new THREE.Color();
  tr.forEach(([x, z], i) => { const k = (Math.abs(x) < 130 && Math.abs(z) < 40 ? 0.85 : 1.8) + slumpa(0, 0.5); o.rotation.y = slumpa(0, 6); o.scale.setScalar(k); o.position.set(x, 0.8 * k, z); o.updateMatrix(); stam.setMatrixAt(i, o.matrix); o.position.y = 2.4 * k; o.updateMatrix(); krona.setMatrixAt(i, o.matrix); krona.setColorAt(i, c.setHSL(slumpa(0.27, 0.38), 0.5, slumpa(0.36, 0.46))); });
  stam.frustumCulled = krona.frustumCulled = false; stam.castShadow = krona.castShadow = true; park.add(stam, krona);
  // Blommor
  const bl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 6, 5), mat('#ffffff'), 260); bl.frustumCulled = false; for (let i = 0; i < 260; i++) { const gx = i < 170 ? slumpa(-45, 45) : slumpa(-125, -65), gz = slumpa(-34, 29); const paStig = Math.hypot(gx, gz - 2) < 12.5 || Math.abs(gx) < 4 && gz > 0; o.scale.setScalar(paStig ? 0 : slumpa(0.6, 1)); o.position.set(gx, 0.08, gz); o.updateMatrix(); bl.setMatrixAt(i, o.matrix); bl.setColorAt(i, c.set(['#ff7ab5', '#ffffff', '#ffc928', '#8a5cd6'][i % 4])); } park.add(bl);
}

// ================= SPÅR: berg- och dalbanor och rutschbanor =================
const STEG = 0.5, LOOP = 7.5; // meter mellan punkterna, och loopens radie
// punkter: [x, höjd, z]. typ 'loop': banan börjar och slutar vid en loop. 'rund': vanlig runda. 'oppen': rutschbana.
function gorSpar(lista, typ, station) {
  const kurva = new THREE.CatmullRomCurve3(lista.map((p) => V(...p)), typ === 'rund', 'centripetal'); kurva.arcLengthDivisions = 1600; kurva.updateArcLengths();
  const n = Math.round(kurva.getLength() / STEG), punkter = [], yaw = [], pitch = []; let y0 = null;
  for (let i = 0; i < n; i++) { const t = kurva.getTangentAt(i / n); punkter.push(kurva.getPointAt(i / n)); let y = Math.atan2(t.x, t.z); if (y0 !== null) while (Math.abs(y - y0) > Math.PI) y += y > y0 ? -Math.PI * 2 : Math.PI * 2; y0 = y; yaw.push(y); pitch.push(Math.asin(t.y)); }
  if (typ === 'loop') {
    const m = Math.round(Math.PI * 2 * LOOP / STEG), slut = V(...lista[lista.length - 1]), at = V(...lista[0]).sub(slut), f = V(Math.sin(y0), 0, Math.cos(y0));
    for (let i = 0; i < m; i++) { const t = i / m, v = t * Math.PI * 2; punkter.push(slut.clone().addScaledVector(f, Math.sin(v) * LOOP).addScaledVector(at, t * t * (3 - 2 * t)).add(V(0, (1 - Math.cos(v)) * LOOP, 0))); yaw.push(y0); pitch.push(v); }
  }
  const N = punkter.length, langd = N * STEG, varv = Math.PI * 2, oppen = typ === 'oppen', lyft = typ === 'loop' ? varv : 0, skillnad = Math.round((yaw[N - 1] - yaw[0]) / varv) * varv;
  const at = (l, i, hel) => oppen ? l[begransa(i, 0, N - 1)] : l[((i % N) + N) % N] + Math.floor(i / N) * hel;
  const rull = yaw.map((_, i) => (typ === 'loop' && (i > n - 14 || i < 14) ? 0 : begransa((at(yaw, i + 12, skillnad) - at(yaw, i - 12, skillnad)) / 12 * 10, -0.55, 0.55)));
  function ram(s, ut = {}) { // läge och riktningar på spåret s meter från början
    const f = oppen ? begransa(s, 0, langd - STEG * 1.01) / STEG : (((s % langd) + langd) % langd) / STEG, i = Math.min(N - 1, Math.floor(f)), t = f - i, y = yaw[i] + (at(yaw, i + 1, skillnad) - yaw[i]) * t, l = pitch[i] + (at(pitch, i + 1, lyft) - pitch[i]) * t, r = rull[i] + (at(rull, i + 1, 0) - rull[i]) * t;
    ut.p = (ut.p || V()).lerpVectors(punkter[i], punkter[(i + 1) % N], t);
    ut.fram = (ut.fram || V()).set(Math.sin(y) * Math.cos(l), Math.sin(l), Math.cos(y) * Math.cos(l));
    const upp = V(-Math.sin(y) * Math.sin(l), Math.cos(l), -Math.cos(y) * Math.sin(l)), sida = V(Math.cos(y), 0, -Math.sin(y));
    ut.upp = (ut.upp || V()).copy(upp).multiplyScalar(Math.cos(r)).addScaledVector(sida, Math.sin(r));
    ut.sida = (ut.sida || V()).crossVectors(ut.upp, ut.fram); ut.loop = i >= n; ut.lut = Math.sin(l); return ut;
  }
  let st = 0, topp = 0; punkter.forEach((p, i) => { if (i < n) { if (station && p.distanceTo(station) < punkter[st].distanceTo(station)) st = i; if (p.y > punkter[topp].y) topp = i; } });
  if (topp < st) topp += N;
  return { ram, langd, station: st * STEG, topp: topp * STEG, toppY: punkter[topp % N].y, loopar: typ === 'loop' ? [V(...lista[0]).add(V(...lista[lista.length - 1])).multiplyScalar(0.5), y0] : null };
}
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

const stal = mat('#fff6e3', { roughness: 0.4 });
function byggBana({ namn, farg, vagnar, punkter, typ, stX, stZ }) { // stX, stZ: mitten av stationen på spåret
  const spar = gorSpar(punkter, typ, V(stX - 1, 2, stZ)), rod = mat(farg, { roughness: 0.4 }), r = {}, n = Math.floor(spar.langd / 1.6), m4 = new THREE.Matrix4(), st = [], o = new THREE.Object3D();
  park.add(ror(spar, -0.55, 0, 0.1, stal), ror(spar, 0.55, 0, 0.1, stal), ror(spar, 0, -0.42, 0.22, rod, 8));
  const slip = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.1, 0.22), rod, n);
  for (let i = 0; i < n; i++) { spar.ram(i * 1.6, r); slip.setMatrixAt(i, m4.makeBasis(r.sida, r.upp, r.fram).setPosition(r.p.clone().addScaledVector(r.upp, -0.12))); if (i % 5 === 0 && !r.loop && !(Math.abs(r.p.z - (r.p.x < 0 ? 8 : 0)) < 6 && Math.abs(r.p.x) < 64) && Math.abs(r.p.z - 62) > 4) st.push(r.p.clone().addScaledVector(r.upp, -0.5)); }
  const pel = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.22, 1, 8), stal, st.length); st.forEach((p, i) => { o.position.set(p.x, p.y / 2, p.z); o.scale.set(1, p.y, 1); o.updateMatrix(); pel.setMatrixAt(i, o.matrix); });
  slip.castShadow = pel.castShadow = true; slip.frustumCulled = pel.frustumCulled = false; park.add(slip, pel);
  if (spar.loopar) { const g = new THREE.Group(); g.position.copy(spar.loopar[0]).y = 0; g.rotation.y = spar.loopar[1]; for (const t of [-1, 1]) { const a = ror3(0.22, 19, stal, 0, 9, t * 8.6); a.rotation.x = -t * 0.1; g.add(a); } g.add(lada(0.4, 0.4, 16.6, stal, 0, 18.3, 0)); park.add(g); }
  // Stationen med kö
  const g = new THREE.Group(); g.position.set(stX, 0, stZ + 2.6); park.add(g);
  g.add(lada(20, 1.7, 3.4, '#2f7fe0', 0, 0.85, 0), lada(20.2, 0.16, 3.6, '#fff6e3', 0, 1.75, 0)); for (let i = 0; i < 4; i++) g.add(lada(4, 0.42 * (4 - i), 0.5, '#fff6e3', 6, 0.21 * (4 - i), 1.9 + i * 0.5));
  for (const x of [-9.4, 9.4]) g.add(ror3(0.16, 5.6, '#fff6e3', x, 2.8, 1.3), ror3(0.16, 5.6, '#fff6e3', x, 2.8, -4.6));
  const tak = mesh(new THREE.BoxGeometry(21, 0.25, 7), new THREE.MeshStandardMaterial({ map: randTextur(farg, '#fff6e3', 20), roughness: 0.9 }), 0, 5.7, -1.7); tak.rotation.x = 0.12; g.add(tak);
  const s = skylt([namn], 11, 1.5, '#ffc928'); s.position.set(0, 6.1, 2.1); g.add(s);
  for (const z of [3.2, 5]) g.add(lada(8.6, 0.1, 0.1, farg, -4.7, 0.95, z)); for (let i = 0; i < 5; i++) for (const z of [3.2, 5]) g.add(ror3(0.07, 1, '#fff6e3', -9 + i * 2.15, 0.5, z));
  lador.push([stX - 10.2, stX + 10.2, stZ - 1.5, stZ + 4.5], [stX + 3.9, stX + 8.1, stZ + 4, stZ + 6.4], [stX - 9.2, stX - 0.2, stZ + 4, stZ + 7.8]);
  // Tåget: Charlies rosa vagn sist och två vagnar med besökare framför. Det åker runt av sig självt hela tiden.
  const v = [skapaVagn('#ff5fa5', '#ffd23f'), ...vagnar.map((f) => skapaVagn(f, '#ffd23f'))]; scen.add(...v);
  return { spar, vagnar: v, s: spar.station, fart: 0, vantar: 4, ko: [], koPlats: (i) => V(stX - 2.6 - i * 1.25, 0, stZ + 6.7), av: V(stX + 10.5, 0, stZ + 10), ring: V(stX + 6, 0, stZ + 11) };
}
const VAGN_AVSTAND = 3.1;
const BANOR = [
  byggBana({ namn: 'Berg- och dalbana', farg: '#e8364f', vagnar: ['#2f7fe0', '#35b779'], typ: 'loop', stX: -28, stZ: -45, punkter: [ // runt hela parken
    [14, 3, -45], [4, 3, -45], [-7, 5, -45], [-17, 2, -45], [-28, 2, -45], [-41, 2, -45], [-53, 3, -41], [-59, 6, -28], [-60, 14, -6], [-60, 20, 18], [-60, 22, 40], [-58, 23, 62], [-53, 23, 77], [-37, 21, 85], [-21, 8, 87], [-5, 4, 87], [11, 11, 87], [27, 5, 87], [42, 10, 84], [55, 14, 73], [60, 9, 56], [60, 5, 38], [60, 8, 20], [60, 13, 4], [60, 14, -12], [58, 16, -31], [51, 13, -45], [38, 6, -50], [27, 3, -50], [14, 3, -50]] }),
  byggBana({ namn: 'Blixten', farg: '#2f7fe0', vagnar: ['#8a5cd6', '#ff8f3f'], typ: 'loop', stX: -111, stZ: -39, punkter: [
    [-96, 3, -66], [-96, 3, -58], [-97, 5, -49], [-100, 3, -42], [-106, 2, -39], [-111, 2, -39], [-117, 2, -39], [-123, 3, -42], [-125, 6, -51], [-125, 15, -66], [-125, 23, -84], [-121, 25, -95], [-113, 24, -99], [-105, 20, -95], [-102, 11, -86], [-101, 4, -77], [-101, 3, -71], [-101, 3, -66]] }),
  byggBana({ namn: 'Draken', farg: '#35b779', vagnar: ['#e8364f', '#ffc928'], typ: 'rund', stX: -80, stZ: -39, punkter: [
    [-74, 2, -39], [-80, 2, -39], [-86, 2, -39], [-90, 3, -43], [-91, 8, -52], [-91, 14, -64], [-89, 17, -74], [-83, 17, -79], [-74, 15, -79], [-69, 9, -73], [-71, 5, -66], [-78, 6, -63], [-83, 8, -59], [-80, 6, -53], [-73, 4, -52], [-69, 5, -47], [-70, 3, -41]] }),
];

// ================= VATTENLANDET =================
const POOL = V(95, 0, -20);
const vattenM = new THREE.MeshStandardMaterial({ color: '#35bde8', roughness: 0.12, emissive: '#0a5c86', emissiveIntensity: 0.25 });
function ranna(spar, farg) { // en halvöppen rutschbana med vatten i
  const bygg = (vinklar, rad, upp, m) => {
    const pos = [], ind = [], r = {}, n = Math.floor(spar.langd), k = vinklar.length;
    for (let i = 0; i <= n; i++) { spar.ram(i, r); vinklar.forEach((v, j) => { const q = r.p.clone().addScaledVector(r.sida, Math.cos(v) * rad).addScaledVector(r.upp, upp + Math.sin(v) * rad); pos.push(q.x, q.y, q.z); if (i < n && j < k - 1) { const a = i * k + j; ind.push(a, a + 1, a + k, a + k, a + 1, a + k + 1); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; park.add(o);
  };
  bygg(Array.from({ length: 13 }, (_, i) => Math.PI * (0.95 + i / 12 * 1.1)), 1.15, 0.95, mat(farg, { side: THREE.DoubleSide, roughness: 0.35 })); bygg([Math.PI * 1.27, Math.PI * 1.5, Math.PI * 1.73], 1.08, 0.95, vattenM);
  const r = {}; for (let s = 5; s < spar.langd - 6; s += 9) { spar.ram(s, r); if (r.p.y > 1.2) park.add(ror3(0.16, r.p.y - 0.2, stal, r.p.x, (r.p.y - 0.2) / 2, r.p.z)); }
}
const spegla = (l) => l.map(([x, y, z]) => [190 - x, y, z]);
const VANSTER = [[78, 10, -22], [78, 9.7, -28], [75, 9.2, -34], [71, 8.8, -41], [73, 8.1, -49], [81, 7.3, -52], [87, 6.6, -46], [84, 5.8, -39], [78, 5.1, -42], [80, 4.2, -50], [87, 3.4, -56], [92, 2.4, -48], [92, 1.4, -38], [92, 0.7, -27]];
const RUTSCHOR = [
  { spar: gorSpar(VANSTER, 'oppen'), farg: '#ff7ab5', namn: 'Rosa rutschen' },
  { spar: gorSpar(spegla(VANSTER).map(([x, y, z]) => [x, y > 9.9 ? 13 : y > 9.4 ? 12.6 : y * 1.28, z]), 'oppen'), farg: '#ffc928', namn: 'Gula rutschen' },
];
RUTSCHOR.forEach((ru, i) => {
  const rr = {}; for (let s = 0; s < ru.spar.langd; s += 1.5) { ru.spar.ram(s, rr); if (rr.p.y < 2.2) hinder.push([rr.p.x, rr.p.z, 1.1]); } // där rutschbanan är låg går man runt
  const t = ru.trappa = TRAPPOR[i], steg = t.h * 3, l = t.fot - t.topp, vit = mat('#fff6e3'), o = new THREE.Object3D(); ranna(ru.spar, ru.farg);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.3, l / steg + 0.06), mat(ru.farg), steg); for (let k = 0; k < steg; k++) { o.position.set(t.x, t.h * (k + 1) / steg - 0.17, t.fot - l * (k + 0.5) / steg); o.updateMatrix(); im.setMatrixAt(k, o.matrix); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; park.add(im);
  const v = Math.atan2(t.h, l), L = Math.hypot(t.h, l); for (const x of [-1.7, 1.7]) { for (const y of [0.95, -0.35]) { const b = lada(0.14, y > 0 ? 0.14 : 0.5, L, y > 0 ? '#2f7fe0' : vit, t.x + x, t.h / 2 + y, (t.fot + t.topp) / 2); b.rotation.x = v; park.add(b); } for (let k = 0; k <= 6; k++) park.add(ror3(0.06, 1, '#2f7fe0', t.x + x, t.h * k / 6 + 0.45, t.fot - l * k / 6)); }
  park.add(lada(4, 0.3, 4, vit, t.x, t.h - 0.15, t.topp - 2)); for (const x of [-1.8, 1.8]) { park.add(lada(0.12, 0.12, 4, '#2f7fe0', t.x + x, t.h + 1, t.topp - 2)); for (const z of [-0.2, -3.8]) park.add(ror3(0.17, t.h + 3.6, vit, t.x + x, (t.h + 3.6) / 2, t.topp + z)); }
  const tak = mesh(new THREE.ConeGeometry(3.6, 2, 4), mat(ru.farg), t.x, t.h + 4.5, t.topp - 2); tak.rotation.y = Math.PI / 4; park.add(tak);
  const s = skylt([ru.namn], 5, 1, '#fff6e3'); s.position.set(t.x, t.h + 3.4, t.topp + 0.15); park.add(s);
});
{
  // Poolen där man plumsar ner
  park.add(lada(22, 0.5, 14, '#fff6e3', POOL.x, 0.2, POOL.z)); const y = mesh(new THREE.BoxGeometry(20.6, 0.1, 12.6), vattenM, POOL.x, 0.46, POOL.z); y.castShadow = false; park.add(y); snurror.push((dt, t) => { y.position.y = 0.46 + Math.sin(t * 1.6) * 0.03; });
  lador.push([POOL.x - 11, POOL.x + 11, POOL.z - 7, POOL.z + 7]);
  for (let i = 0; i < 5; i++) { const b = mesh(new THREE.TorusGeometry(0.6, 0.22, 10, 22), mat(['#e8364f', '#ffc928', '#35b779', '#8a5cd6', '#ff8f3f'][i], { roughness: 0.35 }), POOL.x - 8.5 + i * 4.2, 0.62, POOL.z + (i % 2 ? 3.6 : -3.6 * (i === 2 ? -1 : 1))); b.rotation.x = Math.PI / 2; park.add(b); snurror.push((dt, t) => { b.position.y = 0.62 + Math.sin(t * 1.9 + i) * 0.06; }); }
  // Barnpool med fontän
  park.add(ror3(5.6, 0.5, '#fff6e3', 95, 0.2, 15), ror3(5, 0.06, vattenM, 95, 0.46, 15), ror3(0.5, 1.8, '#ff7ab5', 95, 1, 15), mesh(new THREE.SphereGeometry(1.5, 20, 8, 0, 6.3, 0, 1.3), mat('#ff7ab5'), 95, 1.6, 15)); hinder.push([95, 15, 5.7]);
  const dr = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: '#d9f6ff' }), 60), o = new THREE.Object3D(); dr.frustumCulled = false; park.add(dr);
  snurror.push((dt, t) => { for (let i = 0; i < 60; i++) { const u = (t * 0.8 + i * 0.618) % 1, a = i * 2.4; o.position.set(95 + Math.cos(a) * u * 3.6, 3.1 + u * 2.4 - u * u * 5, 15 + Math.sin(a) * u * 3.6); o.updateMatrix(); dr.setMatrixAt(i, o.matrix); } dr.instanceMatrix.needsUpdate = true; });
  // Palmer, solstolar och parasoll
  for (const [x, z] of [[68, 12], [70, -16], [122, 10], [122, -14], [84, 24], [107, 24], [88, 5], [103, 6], [68, 26], [123, 27]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = x; park.add(g); hinder.push([x, z, 0.5]); for (let i = 0; i < 6; i++) g.add(ror3(0.2 - i * 0.012, 0.85, i % 2 ? '#a9764a' : '#8f6038', i * i * 0.025, 0.4 + i * 0.8, 0));
    for (let i = 0; i < 7; i++) { const b = mesh(new THREE.ConeGeometry(0.42, 2.7, 4), mat('#35a35a', { flatShading: true })); b.scale.z = 0.25; b.geometry.translate(0, 1.35, 0); b.rotation.set(0, i * 0.898, -1.85 - (i % 2) * 0.2, 'YXZ'); b.position.set(0.63, 4.9, 0); g.add(b); }
  }
  [[71, 20, '#e8364f'], [76, 14, '#2f7fe0'], [114, 16, '#ff7ab5'], [119, 21, '#35b779'], [78, 26, '#ffc928'], [113, 26, '#8a5cd6']].forEach(([x, z, f]) => { park.add(ror3(0.07, 2.9, '#fff6e3', x, 1.45, z)); const p = talt(f, 1.7, 0.1); p.position.set(x, 2.5, z); park.add(p); for (const a of [-1.2, 1.2]) { const l = lada(0.8, 0.12, 1.5, f, x + a, 0.4, z + 0.2), b = lada(0.8, 0.12, 1, f, x + a, 0.72, z - 0.85); b.rotation.x = 0.8; park.add(l, b, lada(0.7, 0.35, 1.2, '#fff6e3', x + a, 0.17, z)); } hinder.push([x, z, 1.7]); });
  const s = skylt(['Vattenland'], 7, 1.6, '#2f9fd0', '#ffffff'); s.position.set(63, 4.6, -4.6); park.add(s, ror3(0.2, 5.4, stal, 59.8, 2.7, -4.7), ror3(0.2, 5.4, stal, 66.2, 2.7, -4.7));
  const s2 = skylt(['Fler berg- och dalbanor'], 9, 1.4, '#ffc928'); s2.position.set(-61, 4.6, 3.2); park.add(s2, ror3(0.2, 5.4, stal, -65.2, 2.7, 3.1), ror3(0.2, 5.4, stal, -56.8, 2.7, 3.1));
}

// ================= STÄLLENA MAN SKA TILL =================
const S = (d) => `<svg viewBox="0 0 40 40" fill="none" stroke="#33204a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TJUVIKON = '<svg viewBox="0 0 40 40"><circle cx="20" cy="21" r="16" fill="#e8b88f"/><path d="M4 17a16 16 0 0 1 32 0z" fill="#222"/><rect x="4" y="18" width="32" height="9" rx="3" fill="#111"/><circle cx="14" cy="22" r="3" fill="#fff"/><circle cx="26" cy="22" r="3" fill="#fff"/><path d="M14 32q6-4 12 0" fill="none" stroke="#5a2020" stroke-width="2"/></svg>';
const BANIKON = (f) => S(`<path d="M9 35V24M17 35V14M25 35v-8M33 35V24" stroke-width="2.5"/><path d="M2 33C9 33 9 10 17 10s6 17 11 17 5-7 10-7" stroke="${f}" stroke-width="7"/>`);
const RUTSCHIKON = (f) => S(`<path d="M5 5v31M12 5v31M5 12h7M5 20h7M5 28h7"/><path d="M12 6c12 0 6 13 14 15s6 9 6 9" stroke="${f}" stroke-width="7"/><path d="M22 35q4-4 7 0t8 0" stroke="#2f9fd0" stroke-width="3.5"/>`);
const toppen = (t) => { const p = V(t.x, t.h, t.topp - 2); p.trappa = t; return p; };
const STALLEN = [
  { id: 'bana1', p: BANOR[0].ring, r: 4, knapp: 'Åka', bana: BANOR[0], ikon: BANIKON('#e8364f') },
  { id: 'bana2', p: BANOR[1].ring, r: 4, knapp: 'Åka', bana: BANOR[1], ikon: BANIKON('#2f7fe0') },
  { id: 'bana3', p: BANOR[2].ring, r: 4, knapp: 'Åka', bana: BANOR[2], ikon: BANIKON('#35b779') },
  { id: 'rutsch1', p: toppen(TRAPPOR[0]), r: 1.7, knapp: 'Åka', rutsch: RUTSCHOR[0], ikon: RUTSCHIKON('#ff7ab5') },
  { id: 'rutsch2', p: toppen(TRAPPOR[1]), r: 1.7, knapp: 'Åka', rutsch: RUTSCHOR[1], ikon: RUTSCHIKON('#ffc928') },
  { id: 'karusell', p: V(8.4, 0, 16), r: 3, knapp: 'Åka', tur: TURER.karusell, av: V(8.4, 0, 21), tjuvP: V(9.5, 0, 9.5), ikon: S('<path d="M20 14v22M7 36h26"/><path d="M4 15L20 4l16 11z" fill="#e8364f"/><path d="M10 16v9M30 16v9"/><circle cx="10" cy="27" r="4" fill="#ff7ab5"/><circle cx="30" cy="27" r="4" fill="#2f7fe0"/>') },
  { id: 'hjul', p: V(-33, 0, -21), r: 3, knapp: 'Åka', tur: TURER.hjul, av: V(-28, 0, -20), tjuvP: V(-39.5, 0, -20), ikon: S('<path d="M20 18L11 37M20 18l9 19"/><circle cx="20" cy="18" r="13"/><path d="M20 5v26M7 18h26"/><circle cx="20" cy="5" r="4" fill="#e8364f"/><circle cx="33" cy="18" r="4" fill="#ffc928"/><circle cx="20" cy="31" r="4" fill="#2f7fe0"/><circle cx="7" cy="18" r="4" fill="#35b779"/>') },
  { id: 'korv', p: V(32, 0, 8.4), r: 3, knapp: 'Äta korv', tid: BETT_TID * 5 + 0.9, ikon: S('<rect x="6" y="15" width="28" height="14" rx="7" fill="#e8b566"/><rect x="3" y="12" width="34" height="9" rx="4.5" fill="#c4502b"/><path d="M9 17q3-4 6 0t6 0 6 0 5-1" stroke="#ffc928"/>') },
  { id: 'glass', p: V(-26, 0, 22.4), r: 3, knapp: 'Äta glass', tid: BETT_TID * 5 + 0.9, ikon: S('<path d="M12 20l8 17 8-17z" fill="#e8b566"/><circle cx="20" cy="13" r="9.5" fill="#ff9cc6"/>') },
  { id: 'fisk', p: V(-35, 0, 3.4), r: 4.2, knapp: 'Titta på fiskar', tid: 3, ikon: S('<path d="M30 20C24 8 10 10 5 20c5 10 19 12 25 0z" fill="#ff8f3f"/><path d="M29 20l8-7v14z" fill="#ff8f3f"/><circle cx="12" cy="18" r="1.6" fill="#33204a"/>') },
];
const STALLE = Object.fromEntries(STALLEN.map((s) => [s.id, s]));
const SCENSTALLE = { id: 'scen', p: V(0, 0, -3), r: 5, knapp: 'Sjunga', ikon: S('<circle cx="25" cy="13" r="8" fill="#ffc928"/><path d="M19 19L6 34M17 9l12 12"/>') };
for (const st of [...STALLEN, SCENSTALLE]) { // lysande ring på marken
  st.ring = new THREE.Mesh(new THREE.RingGeometry(st.r * 0.62, st.r * 0.72, 40), new THREE.MeshBasicMaterial({ color: '#ff3d8f', transparent: true, opacity: 0.9, side: THREE.DoubleSide })); st.ring.rotation.x = -Math.PI / 2; st.ring.position.copy(st.p).y += 0.12; scen.add(st.ring);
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
  plask: () => { for (let i = 0; i < 9; i++) ton(900 - i * 60 + Math.random() * 200, i * 0.035, 0.16, 'sine', 0.09, 260); ton(120, 0, 0.3, 'triangle', 0.3, 50); }, bett: () => { ton(320, 0, 0.05, 'square', 0.13, 150); ton(190, 0.06, 0.07, 'sawtooth', 0.1, 90); }, paddla: () => ton(420, 0, 0.09, 'sine', 0.14, 700), tuta: () => { ton(392, 0, 0.16, 'square', 0.09); ton(392, 0.22, 0.28, 'square', 0.09); },
  wii: () => ton(620, 0, 0.7, 'triangle', 0.16, 1250),
};
// Liten tivolivals i parken. Går fortare när tjuven jagar.
const VALS = [[523, 659, 784], [784, 659, 523], [587, 698, 880], [880, 698, 587], [494, 587, 784], [784, 587, 494], [523, 784, 1047], [784, 659, 523]], BAS = [131, 131, 147, 147, 98, 98, 131, 131];
function musik(jagad) {
  if (!ac || !ljudPa || !['spelar', 'gor', 'aker', 'tur', 'rutsch', 'bil'].includes(lage)) { musikNasta = 0; return; }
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
// lage: meny → bil (kör in på parkeringen) → spelar ⇄ gor (äter/tittar) / aker (berg- och dalbanan) / rutsch (vattenlandet) → klar (alla ställen) → sjunger → vunnit.  Tagen → meny.
let lage = 'meny', lageTid = 0, tid = 0, forluster = 0, klara = new Set(), nu = null, malPunkt = null, haller = false, stillaTid = 0, ropTid = 0, sakenIHanden = null, handerUpp = 0, tuggTid = 0, sagKoText = false, natt = 0, kopparIgen = 0;
const cp = V(0, 0, 40); let cv = 0, cFart = 0;
const tjuvar = [skapaTjuv(1.16, V(30, 0, -20)), skapaTjuv(1.05, V(38, 0, -20)), skapaTjuv(1.12, V(30.5, 0, -18)), skapaTjuv(1.28, V(34, 0, -21))]; // letaren, två hjälpare och vakten vid nästet
const VAKT = tjuvar.length - 1;
let aktiv = BANOR[0], rut = null, auto = null, slappt = false, smultit = 0, tur = null, minStol = null, urBilen = 0; // urBilen: Charlie springer själv från bilen till röda mattan. tur: karusellen eller pariserhjulet Charlie åker
const visaRuta = (id) => { for (const r of ['meny', 'slut']) $(r).classList.toggle('dold', r !== id); };
function byt(nytt) { lage = nytt; lageTid = 0; $('mal').classList.toggle('dold', !['spelar', 'gor', 'klar'].includes(nytt)); }
function ropa(text, sek = 1.8, tala = true) { $('ropa').textContent = text; $('ropa').classList.remove('dold'); ropTid = sek; if (tala) sag(text); }
function tona(gor) { $('tona').classList.add('pa'); efterTona = { tid: 0.3, gor }; }
let efterTona = null; // körs när skärmen hunnit bli mörk
function ritaMal() { $('mal').innerHTML = [...STALLEN, SCENSTALLE].map((s) => `<div class="malikon${klara.has(s.id) ? ' klar' : ''}"${s === SCENSTALLE && klara.size < STALLEN.length ? ' style="opacity:.45"' : ''}>${s.ikon}</div>`).join(''); }
const slumpPlats = () => { for (;;) { const v = Math.random(), [x1, x2, z1, z2] = OMRADEN[v < 0.5 ? 0 : v < 0.76 ? 1 : 2], p = V(x1 + 2 + Math.random() * (x2 - x1 - 4), 0, z1 + 2 + Math.random() * (z2 - z1 - 4)); if (fri(p.x, p.z)) return p; } };

function valjMal(b) { // vad ska besökaren göra nu? Samma saker som Charlie kan göra, eller bara gå omkring
  b.gor = null; b.trott = 0; const v = Math.random(), nara = Math.abs(b.p.x) < 55 ? 0 : b.p.x < 0 ? 1 : 2, bana = nara === 0 ? BANOR[0] : BANOR[1 + Math.floor(Math.random() * 2)];
  if (v < (nara === 1 ? 0.6 : 0.2) && nara < 2 && bana.ko.length < 6) { b.gor = 'bana'; b.bana = bana; bana.ko.push(b); return; }
  if (nara === 0 && v > 0.74 && v < 0.9) { b.gor = 'tur'; b.st = STALLE[v < 0.82 ? 'karusell' : 'hjul']; b.mal = b.st.p; return; }
  if (nara === 2 && v < 0.55) { const s = STALLE[Math.random() < 0.5 ? 'rutsch1' : 'rutsch2']; b.gor = 'rutsch'; b.mal = s.p; return; }
  const st = nara ? null : v < 0.4 ? STALLE.korv : v < 0.56 ? STALLE.glass : v < 0.74 ? STALLE.fisk : null; if (!st) { b.mal = slumpPlats(); return; }
  b.gor = st.id; const bred = st.id === 'fisk' ? 4.6 : 2.6; b.mal = st.p.clone().add(V((Math.random() * 2 - 1) * bred, 0, (st.id === 'fisk' ? -1.6 : -0.8) + Math.random() * 1.6));
  if (st.id !== 'fisk') { delar.mat.setColorAt(b.i, new THREE.Color(st.id === 'korv' ? '#c4502b' : '#ff9cc6')); delar.mat.instanceColor.needsUpdate = true; }
}
// En ledig häst, eller korgen längst ner i pariserhjulet
const stolP = V();
function ledigStol(st) { const upptagen = (s) => s === minStol || besokare.some((b) => b.stol === s), hojd = (s) => s.getWorldPosition(stolP).y; if (st.id === 'karusell') return st.tur.platser.find((s) => !upptagen(s)); const s = [...st.tur.platser].sort((a, b) => hojd(a) - hojd(b))[0]; return upptagen(s) ? null : s; }
function bytPassagerare(ba) { // de som åkt hoppar av, de som står först i kön hoppar på
  for (const b of besokare) if (b.sate >= 0 && b.bana === ba) { b.sate = -1; b.p.copy(ba.av).add(V(Math.random() * 4 - 4.5, 0, 0)); b.v = 0; b.gor = null; b.mal = slumpPlats(); }
  for (let i = 0; i < 4 && ba.ko.length; i++) if (ba.ko[0].p.distanceTo(ba.koPlats(0)) < 9) ba.ko.shift().sate = i; else break;
}
function stegTag(ba, dt) {
  const { spar } = ba, medCharlie = lage === 'aker' && ba === aktiv, slut = spar.station + spar.langd;
  if (ba.vantar > 0) { if ((ba.vantar -= dt) <= 0) bytPassagerare(ba); return; }
  const r = spar.ram(ba.s), dit = slut - ba.s, lift = ba.s < spar.topp - 3 - VAGN_AVSTAND; let mal = lift ? 9 : Math.sqrt(Math.max(49, 15 * (spar.toppY - r.p.y) + 40)); mal = Math.min(mal, Math.max(1.2, dit * 0.75));
  ba.fart += (mal - ba.fart) * Math.min(1, dt * (mal < ba.fart && dit < 40 ? 5 : 1.8)); const f = ba.s; ba.s += ba.fart * dt; if (medCharlie && lift && Math.floor(f / 1.5) !== Math.floor(ba.s / 1.5)) ljud.klack();
  if (dit < 0.6) { ba.s = spar.station; ba.fart = 0; ba.vantar = 5; if (medCharlie) hoppaAv(); }
}

function nollstall() {
  klara = new Set(); cp.set(5.8, 0, 50); cp.trappa = null; cv = Math.PI; rut = null; auto = null; tur = minStol = null; cp.vag = null; gang.vag = null; for (const k in TURER) TURER[k].fart = 1; efterTona = null; $('tona').classList.remove('pa'); stallBil(0); malPunkt = null; haller = false; nu = null; natt = 0; kopparIgen = 0; sagKoText = false; tystaSang(); konf.visible = false; taBortSak();
  tjuvar.forEach((t, i) => { t.p.copy(t.hem); t.p.trappa = null; t.g.rotation.set(0, 0, 0); t.lage = i ? 'hemma' : 'letar'; t.tid = i ? 0 : 0; t.v = 0; t.mal.set(0, 0, 0); });
  besokare.forEach((b, i) => { b.p.copy(slumpPlats()); b.p.trappa = null; b.rutsch = null; b.stol = null; b.vag = null; b.bana = null; b.mal = slumpPlats(); b.plats = null; b.gor = null; b.gorTid = 0; b.sate = -1; b.vila = 0; });
  BANOR.forEach((ba, n) => { ba.ko.length = 0; Object.assign(ba, { s: ba.spar.station, fart: 0, vantar: 3 + n * 4 }); besokare.slice(n * 7, n * 7 + 7).forEach((b, i) => { b.gor = 'bana'; b.bana = ba; if (i < 4) b.sate = i; else { ba.ko.push(b); b.p.copy(ba.koPlats(i - 4)); b.v = Math.PI / 2; } }); });
  ritaMal(); ljussatt(); for (const l of lampor) l.visible = false; kameraLage(0, true);
}
function borja() { vackLjud(); visaRuta(null); byt('bil'); ljud.tuta(); }
function tillMeny() { nollstall(); byt('meny'); visaRuta('meny'); }
$('aka').onclick = borja;
$('slutIgen').onclick = () => { visaRuta(null); borjaSjunga(); };

function taBortSak() { if (sakenIHanden) { charlie.g.remove(sakenIHanden.g); sakenIHanden = null; } for (const b of BETT) b.set(0, 0, 0, 0); smultit = 0; }
function klarMed(id) {
  const nytt = !klara.has(id); klara.add(id); ritaMal(); ljud.klar(); const kvar = STALLEN.length - klara.size;
  if (!kvar) { byt('klar'); for (const t of tjuvar) { t.lage = 'snopen'; t.tid = 0; } ropa('Du klarade det! Kom till scenen!', 3.5, false); sag('Tjuven tog dig inte! Kom till scenen, så får du sjunga för hela nöjesparken!'); samlaPublik(); return; }
  byt('spelar');
  const n = nytt ? FLER_TJUVAR_EFTER.indexOf(klara.size) : -1; if (n >= 0) { tjuvar[n + 1].lage = 'letar'; ropa('Nu kommer en tjuv till!', 2.2); ljud.tjuv(); return true; }
}
function samlaPublik() { for (const ba of BANOR) ba.ko.length = 0; besokare.forEach((b, i) => { b.sate = -1; b.rutsch = null; b.stol = null; if (b.p.trappa || b.p.y) { b.p.trappa = null; b.p.set(95, 0, -11); } b.gorTid = 0; const rad = Math.floor(i / 14), k = i % 14; b.plats = V((k - 6.5) * 1.5 + (rad % 2) * 0.7, 0, 3.6 + rad * 1.7); if (Math.abs(b.plats.x) < 1.4 && lage !== 'sjunger') b.plats.x += b.plats.x < 0 ? -0.9 : 0.9; }); }
function gorSak() { // den gula knappen, eller när Charlie kliver in i en ring
  if (lage === 'aker' || lage === 'tur') { handerUpp = 1.6; ljud.wii(); return; }
  if (lage === 'rutsch') { rut.kraft = Math.min(1, rut.kraft + 0.5); ljud.paddla(); return; }
  if (!nu || (lage !== 'spelar' && lage !== 'klar')) return; vackLjud(); malPunkt = null; auto = nu; slappt = false;
  if (nu.id === 'scen') { haller = false; return borjaSjunga(); }
  if (nu.bana) { haller = false; aktiv = nu.bana; byt('vantar'); tona(() => { byt('aker'); Object.assign(aktiv, { s: aktiv.spar.station, fart: 0, vantar: 0 }); bytPassagerare(aktiv); ropa('Här är du säker!', 2); kameraLage(0, true); tjuvar[0].lage = 'ko'; tjuvar[0].tid = 99; }); return; }
  if (nu.tur) { haller = false; tur = nu; byt('vantar'); tona(() => { minStol = null; minStol = ledigStol(tur) || tur.tur.platser[0]; for (const b of besokare) if (b.stol === minStol) { b.stol = null; b.p.copy(tur.av); valjMal(b); } byt('tur'); tur.tur.fart = tur.id === 'hjul' ? Math.PI * 2 / TUR_TID / 0.12 : 1.8; ropa('Här är du säker!', 2); kameraLage(0, true); tjuvar[0].lage = 'ko'; tjuvar[0].tid = 99; }); return; }
  if (nu.rutsch) { // tjuven springer upp för trappan och åker efter
    haller = false; const ru = nu.rutsch, t = tjuvar[0]; rut = { ru, s: 1, fart: 3, kraft: 0.6, ts: 1 - RUTSCH_FORSPRANG }; for (const b of besokare) if (b.rutsch === ru) { b.rutsch = null; b.p.set(95, 0, -11); valjMal(b); }
    byt('rutsch'); t.lage = 'rutsch'; ljud.tjuv(); ropa('Tjuven åker efter! Tryck snabbt!', 2.6); kameraLage(0, true); return;
  }
  byt('gor'); taBortSak(); const m = MAT[nu.id]; if (m) { sakenIHanden = m; charlie.g.add(m.g); m.g.visible = true; }
}
function hoppaAv() { // tjuven väntar i kön när man kliver av
  byt('vantar'); tona(() => {
    const st = tur || STALLEN.find((s) => s.bana === aktiv), t = tjuvar[0]; cp.copy(tur ? tur.av : aktiv.av); cv = 0; if (tur) { tur.tur.fart = 1; t.p.copy(tur.tjuvP); } else t.p.copy(aktiv.koPlats(0)).x += 1.4;
    tur = minStol = null; t.p.trappa = null; t.vag = null; t.v = Math.PI / 2; t.lage = 'ko'; t.tid = TJUV_I_KON;
    if (!klarMed(st.id) && lage === 'spelar') { ropa('Tjuven står i kön! Spring!', 2.4); ljud.tjuv(); } kameraLage(0, true);
  });
}
function plumsa() { // framme i poolen
  const st = STALLEN.find((s) => s.rutsch === rut.ru), t = tjuvar[0]; ljud.plask(); stank(V(95, 0.8, -17), '#bdeeff', 34, 6); cp.set(95, 0, -11.6); cp.trappa = null; cv = 0; rut = null;
  t.p.set(95, 0, -14); t.p.trappa = null; t.v = 0; t.g.rotation.set(0, 0, 0); t.lage = 'ko'; t.tid = TJUV_I_KON; if (!klarMed(st.id) && lage === 'spelar') ropa('Tjuven är bakom dig! Spring!', 2.2);
}
// Stänk och smulor
const STANK = Array.from({ length: 50 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshBasicMaterial()); m.visible = false; scen.add(m); return { m, v: V(), liv: 0 }; }); let stankI = 0;
function stank(p, farg, antal, kraft, storlek = 0.16) { for (let i = 0; i < antal; i++) { const d = STANK[stankI++ % STANK.length]; d.m.visible = true; d.m.material.color.set(farg); d.m.position.copy(p); d.m.scale.setScalar(storlek * (0.5 + Math.random())); d.v.set((Math.random() - 0.5) * kraft, Math.random() * kraft, (Math.random() - 0.5) * kraft); d.liv = 1.2; } }
function flyttaStank(dt) { for (const d of STANK) if (d.liv > 0) { d.liv -= dt; d.v.y -= 9 * dt; d.m.position.addScaledVector(d.v, dt); if (d.liv <= 0 || d.m.position.y < 0) { d.liv = 0; d.m.visible = false; } } }
function borjaSjunga() { vackLjud(); byt('sjunger'); samlaPublik(); besokare.forEach((b) => b.p.copy(b.plats)); $('ropa').classList.add('dold'); window.speechSynthesis?.cancel(); cp.set(0, 1.33, -8.7); cv = 0; for (const l of lampor) l.visible = true; spelaSang(); }

// ---- Styrning ----
const stral = new THREE.Raycaster(), golv = new THREE.Plane(V(0, 1, 0), 0), pek = new THREE.Vector2();
function peka(e) { pek.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); stral.setFromCamera(pek, kamera); if (lage === 'spelar') for (const o = stral.ray.origin, d = stral.ray.direction, q = V(), n = { i: 0 }; n.i < 260; n.i++) { // pekar man på en trappa, ett torn eller en station går hon dit
    q.copy(o).addScaledVector(d, n.i * 0.3); if (q.y < -0.3) break;
    for (const t of TRAPPOR) if (Math.abs(q.x - t.x) < 2.4 && q.z < t.fot && q.z > t.topp - 4.4 && q.y < trappHojd(t, q.z) + (q.z < t.topp ? 4.5 : 0.3)) { malPunkt = V(begransa(q.x, t.x - 1.2, t.x + 1.2), 0, q.z < t.topp + 2 ? t.topp - 2 : q.z); malPunkt.trappa = t; return; }
    for (const { ring } of BANOR) if (Math.abs(q.x - ring.x + 6) < 10 && q.z < ring.z - 6 && q.z > ring.z - 14 && q.y < 6.5) { malPunkt = ring.clone(); return; }
  }
  golv.constant = -cp.y; const p = V(); if (!stral.ray.intersectPlane(golv, p) || p.distanceTo(cp) > 40) p.copy(stral.ray.direction).setY(0).normalize().multiplyScalar(20).add(cp); malPunkt = p; } // pekar man på himlen springer hon åt det hållet
let pekX = 0, pekY = 0;
addEventListener('pointerdown', (e) => { if (e.button > 0 || e.target.closest('button,.ruta,a')) return; vackLjud(); haller = true; pekX = e.clientX; pekY = e.clientY; if (lage === 'spelar' || lage === 'klar') peka(e); else if (['rutsch', 'aker', 'tur'].includes(lage)) gorSak(); });
addEventListener('pointermove', (e) => { pekX = e.clientX; pekY = e.clientY; });
for (const h of ['pointerup', 'pointercancel', 'blur']) addEventListener(h, () => { haller = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
$('tryck').onclick = () => { $('tryck').blur(); gorSak(); };
addEventListener('keydown', (e) => { if (e.repeat || !(['Space', 'Enter'].includes(e.code) || (lage === 'rutsch' && e.code.startsWith('Arrow')))) return; if (['spelar', 'klar', 'aker', 'tur', 'rutsch'].includes(lage)) { e.preventDefault(); gorSak(); } });

function knuffaUt(p, r = 0.45) { // stoppa vid hinder, trappräcken och häcken
  for (const t of TRAPPOR) { // i en trappa går man bara upp och ner
    if (p.trappa !== t) { const dx = p.x - t.x, a = t.topp - 4.4; if (Math.abs(dx) > 2.3 || p.z > t.fot || p.z < a) continue; if (p.z > t.fot - 1) p.trappa = t; else { if (p.z - a < 2.3 - Math.abs(dx)) p.z = a; else p.x = t.x + (dx < 0 ? -2.3 : 2.3); continue; } }
    p.x = begransa(p.x, t.x - 1.25, t.x + 1.25); p.z = Math.max(p.z, t.topp - 3.6); p.y = trappHojd(t, p.z); if (p.z > t.fot + 0.1) { p.trappa = null; p.y = 0; } return;
  }
  for (const [x1, x2, z1, z2] of lador) { // ut genom närmaste sida
    const a = p.x - x1 + r, b = x2 + r - p.x, c = p.z - z1 + r, d = z2 + r - p.z, m = Math.min(a, b, c, d); if (m <= 0) continue; if (m === a) p.x -= a; else if (m === b) p.x += b; else if (m === c) p.z -= c; else p.z += d;
  }
  for (const [x, z, hr] of hinder) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = hr + r; if (d < m) { const k = m / (d || 1); p.x = x + (dx || 0.01) * k; p.z = z + dz * k; } }
  p.x = begransa(p.x, VARLD[0], VARLD[1]); p.z = begransa(p.z, VARLD[2], VARLD[3]);
}

// ---- Hitta vägen ---- Världen delas in i rutor på en meter. Är det fritt går man rakt fram, annars letas en väg runt hindren (A*).
const RX = VARLD[1] - VARLD[0] + 1, RZ = VARLD[3] - VARLD[2] + 1; let rutor = null, ringar = null, undvik = 0, letat = 0; // ringar: vilket ställe en ruta hör till. Charlie går runt andra ringar än den hon ska till.
const ruta = (x, z) => begransa(Math.round(z - VARLD[2]), 0, RZ - 1) * RX + begransa(Math.round(x - VARLD[0]), 0, RX - 1);
const rutP = (i) => V(i % RX + VARLD[0], 0, Math.floor(i / RX) + VARLD[2]);
function byggRutor() {
  rutor = new Uint8Array(RX * RZ); ringar = new Uint8Array(RX * RZ); const m = 0.75, alla = [...lador, ...TRAPPOR.map((t) => [t.x - 1.9, t.x + 1.9, t.topp - 4, t.fot - 0.2])];
  for (let i = 0; i < rutor.length; i++) { const { x, z } = rutP(i); if (alla.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m) || hinder.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + m)) rutor[i] = 1; STALLEN.forEach((s, k) => { if (!s.rutsch && Math.hypot(s.p.x - x, s.p.z - z) < s.r * 0.8 + 0.6) ringar[i] = k + 1; }); }
}
function fri(x, z) { if (!rutor) byggRutor(); return !rutor[ruta(x, z)]; }
const iVagen = (i, a, b) => { const k = ringar[i]; return k && k !== ringar[ruta(a.x, a.z)] && k !== ringar[ruta(b.x, b.z)]; };
function friLinje(a, b) { const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.4); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (!fri(x, z) || (undvik && iVagen(ruta(x, z), a, b))) return false; } return true; }
function narmastFri(x, z) { for (let r = 0; r < 16; r += 0.5) for (let k = 0; k < 16; k++) { const a = x + Math.cos(k * 0.3927) * r, b = z + Math.sin(k * 0.3927) * r; if (fri(a, b)) return ruta(a, b); } return ruta(x, z); }
const kostnad = new Float32Array(RX * RZ), fran = new Int32Array(RX * RZ);
function letaVag(a, b) {
  const start = narmastFri(a.x, a.z), mal = narmastFri(b.x, b.z), mx = mal % RX, mz = Math.floor(mal / RX), hog = [[0, start]]; kostnad.fill(Infinity); kostnad[start] = 0; fran[start] = -1;
  const upp = (e) => { let i = hog.push(e) - 1; while (i) { const f = (i - 1) >> 1; if (hog[f][0] <= e[0]) break; hog[i] = hog[f]; i = f; } hog[i] = e; };
  const ner = () => { const ut = hog[0], e = hog.pop(); if (hog.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= hog.length) break; if (k + 1 < hog.length && hog[k + 1][0] < hog[k][0]) k++; if (hog[k][0] >= e[0]) break; hog[i] = hog[k]; i = k; } hog[i] = e; } return ut[1]; };
  const klart = new Uint8Array(RX * RZ);
  while (hog.length) {
    const i = ner(); if (i === mal) break; if (klart[i]) continue; klart[i] = 1; const x = i % RX, z = Math.floor(i / RX);
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
      const nx = x + dx, nz = z + dz, n = nz * RX + nx; if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= RX || nz >= RZ || rutor[n] || (dx && dz && (rutor[i + dx] || rutor[i + dz * RX]))) continue;
      const k = kostnad[i] + (dx && dz ? 1.414 : 1) + (undvik && iVagen(n, a, b) ? 12 : 0); if (k < kostnad[n]) { kostnad[n] = k; fran[n] = i; upp([k + Math.hypot(nx - mx, nz - mz), n]); }
    }
  }
  if (kostnad[mal] === Infinity) return [b.clone()]; const ut = []; for (let i = mal; i >= 0; i = fran[i]) ut.push(rutP(i)); ut.reverse(); ut.push(V(b.x, 0, b.z)); return ut;
}
const vagP = V();
function vag(o, mal) { // punkten figuren ska gå mot just nu för att komma till mal
  const p = o.p;
  if (p.trappa !== (mal.trappa || null)) { const t = p.trappa || mal.trappa; if (p.trappa) return vagP.set(t.x, 0, t.fot + 1.5); if (Math.abs(p.x - t.x) < 1 && p.z < t.fot + 2.2 && p.z > t.fot - 1.2) return vagP.set(t.x, 0, p.z - 2); mal = V(t.x, 0, t.fot + 1.5); }
  if (p.trappa) return mal;
  undvik = o === gang && lage === 'spelar';
  const w = o.vag; if (o !== gang && !w && tid < o.friTill && o.friTill < tid + 1) return mal; if ((!w || tid > w.koll) && friLinje(p, mal)) { o.vag = null; o.friTill = tid + 0.2; return mal; } // kollar sikten några gånger i sekunden
  const flyttad = w ? Math.hypot(w.mal.x - mal.x, w.mal.z - mal.z) : 99;
  if (!w || tid < w.tid || (flyttad > 1 && tid - w.tid > 0.25) || tid - w.tid > 6) { if (o !== gang && letat > 2) return w ? w.p[w.i] : mal; letat++; o.vag = { mal: mal.clone(), tid, p: letaVag(p, mal), i: 0, koll: 0 }; }
  const v = o.vag; if (tid > v.koll) { v.koll = tid + 0.15; for (let i = Math.min(v.p.length - 1, v.i + 14); i > v.i; i--) if (friLinje(p, v.p[i])) { v.i = i; break; } }
  if (Math.hypot(v.p[v.i].x - p.x, v.p[v.i].z - p.z) < 0.4 && v.i < v.p.length - 1) v.i++;
  return v.p[v.i];
}
const vrid = (fran, till, k) => { let d = till - fran; d = Math.atan2(Math.sin(d), Math.cos(d)); return fran + d * k; };
function gaMot(o, dit, fart, dt) { // går mot målet och runt hinder
  const mal = vag(o, dit), dx = mal.x - o.p.x, dz = mal.z - o.p.z, d = Math.hypot(dx, dz); if (d < 0.1) return d; const l = Math.min(1, fart * dt / d);
  o.p.x += dx * l; o.p.z += dz * l; o.v = vrid(o.v, Math.atan2(dx, dz), Math.min(1, dt * 8)); return Math.hypot(dit.x - o.p.x, dit.z - o.p.z);
}

const gang = { p: cp, v: 0 }; // Charlie när hon springer dit man klickat
const inne = () => cp.z < GRIND_Z - 1;
function stegTjuv(t, nr, dt) {
  if (t.lage === 'rutsch') return false; const avst = Math.hypot(t.p.x - cp.x, t.p.y - cp.y, t.p.z - cp.z), latt = Math.min(LATTARE_MAX, forluster * LATTARE_PER_GANG); t.tid -= dt; t.fart = 0;
  const kanJaga = lage === 'spelar' && inne();
  if (lage === 'gor' && t.lage !== 'hemma' && t.lage !== 'vilar') { // när Charlie äter smyger tjuven fram och väntar en bit bort
    t.lage = 'letar'; t.tid = 0; if (avst < TJUV_LURAR) t.v = vrid(t.v, Math.atan2(cp.x - t.p.x, cp.z - t.p.z), dt * 5); else if (avst < 30) { t.fart = TJUV_LETAR; gaMot(t, cp, t.fart, dt); } knuffaUt(t.p); return false;
  }
  const jaga = () => { t.lage = 'jagar'; t.tid = nr && nr !== VAKT ? HJALPARE_ORKAR : TJUV_ORKAR; if (kopparIgen <= 0) { ljud.tjuv(); if (ropTid <= 0) ropa('Akta tjuven!', 1.1); kopparIgen = 6; } };
  if (t.lage === 'letar') {
    if (kanJaga && avst < (nr ? HJALPARE_SER : TJUV_SER)) jaga();
    else { if (t.p.distanceTo(t.mal) < 2 || t.tid < -14) { t.tid = 0; t.mal = kanJaga && Math.random() < 0.65 ? cp.clone().add(V((Math.random() - 0.5) * 16, 0, (Math.random() - 0.5) * 16)).setY(0) : slumpPlats(); } t.fart = TJUV_LETAR; gaMot(t, t.mal, t.fart, dt); }
  } else if (t.lage === 'jagar') {
    if (!kanJaga) t.lage = nr === VAKT ? 'hem' : 'letar'; else { t.fart = TJUV_JAGAR + klara.size * TJUV_SNABBARE - latt; gaMot(t, cp, t.fart, dt); if (avst < TJUV_TAR) return true; if (t.tid <= 0 || (nr === VAKT && t.p.distanceTo(t.hem) > 19)) { t.lage = 'vilar'; t.tid = TJUV_VILAR; } }
  } else if (t.lage === 'vilar') { if (t.tid <= 0) { t.lage = nr === VAKT ? 'hem' : 'letar'; t.tid = 0; t.mal = slumpPlats(); } }
  else if (t.lage === 'ko') { if (lage === 'spelar' && t.tid <= 0) jaga(); }
  else if (t.lage === 'hemma') { t.v = Math.sin(tid * 0.6 + nr) * 0.7; if (nr === VAKT && kanJaga && Math.hypot(cp.x - NASTE.x, cp.z - NASTE.z) < NASTET_VAKTAS) jaga(); }
  else if (t.lage === 'hem') { t.fart = TJUV_LETAR; if (gaMot(t, t.hem, t.fart, dt) < 0.6) t.lage = 'hemma'; if (kanJaga && Math.hypot(cp.x - NASTE.x, cp.z - NASTE.z) < NASTET_VAKTAS) jaga(); }
  if (t.lage !== 'ko') knuffaUt(t.p); return false;
}

function blevTagen() { forluster++; taBortSak(); malPunkt = null; byt('tagen'); for (const x of tjuvar) x.fart = 0; ljud.tagen(); ropa('Tjuven tog dig!', 2.2); }

function steg(dt) { // ett steg i spelet, utan att rita något (går att köra i test)
  tid += dt; letat = 0; lageTid += dt; kopparIgen -= dt; handerUpp -= dt; cFart = 0;
  if (ropTid > 0 && (ropTid -= dt) <= 0) $('ropa').classList.add('dold');
  if (efterTona && (efterTona.tid -= dt) <= 0) { const { gor } = efterTona; efterTona = null; gor(); $('tona').classList.remove('pa'); }
  const trycker = !pekStyr && (knappar.hoger || knappar.vanster || knappar.ner || knappar.upp) || haller; if (!trycker) slappt = true;
  if (lage === 'bil') {
    const u = Math.min(1, lageTid / 3.2); stallBil(u * (2 - u) * 0.999); if (lageTid > 3.9) { byt('spelar'); urBilen = 0.7; cv = -Math.PI / 2; ropa('Akta dig för tjuven!', 2.4, false); sag('Akta dig för tjuven, den är farlig! Spring in på röda mattan!'); }
  } else if (lage === 'rutsch') {
    const r = rut.ru.spar.ram(rut.s); rut.kraft = Math.max(0, rut.kraft - 0.75 * dt); rut.fart += (RUTSCH_FART - r.lut * 3 + rut.kraft * RUTSCH_TRYCK - rut.fart) * Math.min(1, dt * 4); rut.s += rut.fart * dt; rut.ts = Math.min(rut.s - 0.9, rut.ts + (RUTSCH_TJUV + klara.size * TJUV_SNABBARE - Math.min(LATTARE_MAX, forluster * LATTARE_PER_GANG)) * dt);
    if (Math.random() < dt * 14) stank(r.p.clone().addScaledVector(r.upp, 0.3), '#d9f6ff', 1, 3, 0.09);
    if (rut.s > rut.ru.spar.langd - 1.5) plumsa(); else if (rut.s - rut.ts < 1.3) blevTagen();
  } else if (lage === 'tur') { if (lageTid > TUR_TID) hoppaAv();
  } else if (lage === 'spelar' || lage === 'klar') {
    let dx = (knappar.hoger ? 1 : 0) - (knappar.vanster ? 1 : 0), dz = (knappar.ner ? 1 : 0) - (knappar.upp ? 1 : 0);
    if (pekStyr) dx = dz = 0; if (urBilen > 0) { urBilen -= dt; dx = dz = 0; malPunkt = V(1.5, 0, 48.5); } else if (dx || dz) malPunkt = null; else if (haller) peka({ clientX: pekX, clientY: pekY });
    if (!dx && !dz && malPunkt) { dx = malPunkt.x - cp.x; dz = malPunkt.z - cp.z; if (Math.hypot(dx, dz) < 0.35 && (cp.trappa || null) === (malPunkt.trappa || null)) { dx = dz = 0; if (!haller) malPunkt = null; } }
    const l = Math.hypot(dx, dz);
    if (l) { const fx = cp.x, fz = cp.z; cFart = CHARLIE_FART; if (malPunkt) { gang.v = cv; gaMot(gang, malPunkt, cFart, dt); cv = gang.v; } else { cp.x += dx / l * cFart * dt; cp.z += dz / l * cFart * dt; cv = vrid(cv, Math.atan2(dx, dz), Math.min(1, dt * 12)); } knuffaUt(cp); if (Math.hypot(cp.x - fx, cp.z - fz) < cFart * dt * 0.2) { stillaTid += dt; if (stillaTid > 0.4 && !haller) malPunkt = null; } else stillaTid = 0; }
    const val = lage === 'klar' ? [SCENSTALLE] : STALLEN; nu = val.find((s) => Math.hypot(s.p.x - cp.x, s.p.z - cp.z) < s.r && Math.abs(s.p.y - cp.y) < 1.5) || null; if (!nu) auto = null;
    // Allt startar av sig självt i ringen, även andra gången. Man måste gå ut ur ringen innan det kan starta igen.
    if (nu && nu !== auto && lage === 'spelar' && Math.hypot(nu.p.x - cp.x, nu.p.z - cp.z) < nu.r * 0.8) gorSak();
  } else if (lage === 'gor') {
    cv = vrid(cv, nu.id === 'fisk' ? Math.PI : 0.35, Math.min(1, dt * 8));
    if (sakenIHanden && smultit < 5 && lageTid - 0.6 > BETT_TID * (smultit + 0.45)) { // en riktig tugga: ett klot skärs bort ur maten
      const m = sakenIHanden; BETT[smultit].set(m.axel.x * m.bett[smultit] + (m.axel.x ? 0 : (smultit % 2 ? 0.07 : -0.07)), m.axel.y * m.bett[smultit] + (m.axel.y ? 0 : 0.06), 0, m.r); smultit++; ljud.bett(); if (smultit === 5) m.g.visible = false;
      charlie.g.updateMatrixWorld(); stank(charlie.g.localToWorld(V(0, 1.33, 0.32)), m.smula, 5, 1.6, 0.028);
    }
    if (slappt && trycker) { taBortSak(); byt('spelar'); ropa('Du hann inte klart!', 1.2, false); } // springer man iväg får man börja om med maten
    else if (lageTid > nu.tid) { // ett litet försprång när hon ätit klart
      taBortSak(); for (const t of tjuvar) if (t.lage === 'letar' && t.p.distanceTo(cp) < 20) { t.lage = 'vilar'; t.tid = 1.5; } klarMed(nu.id);
    }
  } else if (lage === 'sjunger') {
    if (lageTid > 1 && !konf.visible) kastaKonfetti(V(0, 6, -4)); if (konf.visible && Math.floor(lageTid / 5) !== Math.floor((lageTid - dt) / 5)) kastaKonfetti(V(0, 6, -4));
    if (lageTid > SANG_TID) { byt('vunnit'); ljud.jubel(); forluster = 0; $('slutRubrik').textContent = 'Du vann!'; $('slutText').textContent = 'Hela nöjesparken jublar för dig!'; $('slutKnapp').textContent = 'Spela igen'; $('slutKnapp').onclick = tillMeny; $('slutIgen').classList.remove('dold'); visaRuta('slut'); sag('Bravo! Du vann!'); }
  } else if (lage === 'tagen' && lageTid > 2.2 && $('slut').classList.contains('dold')) { $('slutRubrik').textContent = 'Tjuven tog dig!'; $('slutText').textContent = 'Nu börjar hela spelet om.'; $('slutKnapp').textContent = 'Börja om'; $('slutKnapp').onclick = () => { nollstall(); borja(); }; $('slutIgen').classList.add('dold'); visaRuta('slut'); }
  if (['spelar', 'gor', 'aker', 'tur', 'klar', 'rutsch'].includes(lage)) for (const [i, t] of tjuvar.entries()) if (stegTjuv(t, i, dt)) { blevTagen(); break; }
  for (const ba of BANOR) stegTag(ba, dt); flyttaStank(dt);
  for (const b of besokare) {
    b.gar = 0; if (b.sate >= 0) continue;
    if (b.stol) { if ((b.turTid -= dt) <= 0) { b.stol = null; b.p.copy(b.st.av).add(V(Math.random() * 2 - 1, 0, 0)); valjMal(b); } continue; }
    if (b.rutsch) { b.rutschS += dt * 7; if (b.rutschS > b.rutsch.spar.langd - 1.5) { stank(V(95, 0.7, -18), '#bdeeff', 6, 4); b.rutsch = null; b.p.set(93 + Math.random() * 4, 0, -11.4); valjMal(b); } continue; }
    const iKo = b.plats || b.gor !== 'bana' ? -1 : b.bana.ko.indexOf(b), mal = b.plats || (iKo >= 0 ? b.bana.koPlats(iKo) : b.mal);
    if (b.vila > 0 && !b.plats) { b.vila -= dt; continue; }
    const fart = b.plats ? 3.4 : b.fart, d = Math.hypot(mal.x - b.p.x, mal.z - b.p.z);
    if (d < 0.5) { if (b.plats) b.v = vrid(b.v, Math.PI, Math.min(1, dt * 6)); else if (iKo >= 0) b.v = vrid(b.v, Math.PI / 2, Math.min(1, dt * 6));
      else if (b.gor === 'tur') { const stol = ledigStol(b.st); if (stol) { b.stol = stol; b.turTid = 26; b.gor = null; } else valjMal(b); }
      else if (b.gor === 'rutsch') { const ru = RUTSCHOR.find((q) => q.trappa === mal.trappa); if (b.p.trappa === ru.trappa && !(rut && rut.ru === ru) && !besokare.some((q) => q.rutsch === ru && q.rutschS < 6)) { b.p.trappa = null; b.p.y = 0; b.rutsch = ru; b.rutschS = 0; b.gor = null; } }
      else if (b.gor && b.gor !== 'bana') { if (b.gorTid <= 0) b.gorTid = 4 + Math.random() * 4; b.gorTid -= dt; b.v = vrid(b.v, b.gor === 'fisk' ? Math.PI : Math.sin(b.i) * 0.8, Math.min(1, dt * 6)); if (b.gorTid <= 0) valjMal(b); }
      else { valjMal(b); b.vila = Math.random() * 3; } }
    else { gaMot(b, mal, fart, dt); b.gar = 1; b.fas += dt * fart * 3.4; if (iKo < 0) { knuffaUt(b.p, 0.35); if (b.gor && b.gor !== 'rutsch' && !b.plats && d < 3 && (b.trott = (b.trott || 0) + dt) > 4) { b.trott = 0; valjMal(b); } } }
    if (!b.plats) { const dx = b.p.x - cp.x, dz = b.p.z - cp.z, q = Math.hypot(dx, dz); if (q < 0.9 && q > 0 && !b.p.trappa) { b.p.x += dx / q * dt * 5; b.p.z += dz / q * dt * 5; } } // kliver åt sidan för Charlie
  }
}
let pekStyr = false; // motor.js gör om tryck på skärmen till piltangenter. Det ska inte styra här.
addEventListener('touchstart', () => { pekStyr = true; }, { passive: true }); addEventListener('keydown', () => { pekStyr = false; });

// ================= KAMERA OCH LJUS =================
const kP = V(), kM = V(), kU = V(0, 1, 0), kUpp = V(0, 1, 0), r1 = {}, r2 = {}, r3 = {}, m4 = new THREE.Matrix4();
function kameraLage(dt, hoppaDit = false) {
  const st = innerWidth < innerHeight, p = V(), m = V(), u = V(0, 1, 0); let mj = 6;
  if (lage === 'aker') { const { spar, s } = aktiv; spar.ram(s, r1); spar.ram(s - 6, r2); spar.ram(s + 5, r3); p.copy(r2.p).addScaledVector(r2.upp, 3.7).addScaledVector(r2.sida, st ? 0.6 : 1.6); m.copy(r3.p).addScaledVector(r3.upp, 1); u.copy(r1.upp); mj = 11; }
  else if (minStol && lage === 'tur') { // karusellen: bredvid hästen. Pariserhjulet: framför korgen
    minStol.getWorldPosition(m); const hj = tur.id === 'hjul'; if (hj) { p.set(Math.sin(0.35), 0.12, Math.cos(0.35)).multiplyScalar(st ? 9 : 7.5).add(m); m.y -= 0.6; } else { p.copy(m).sub(V(17, 0, 16)).setY(0).normalize().multiplyScalar(st ? 6 : 5).applyAxisAngle(kUpp, 0.5).add(m); p.y = 3.6; m.y += 0.5; } mj = 14;
  } else if (rut && (lage === 'rutsch' || lage === 'tagen')) { const { spar } = rut.ru; spar.ram(rut.s, r1); spar.ram(rut.s + 5.5, r2); spar.ram(rut.s - 5, r3); const n = Math.max(0, rut.s + 5.5 - spar.langd); p.copy(r2.p).addScaledVector(r2.fram, n).add(V(0, st ? 3.6 : 3, 0)).addScaledVector(r2.sida, st ? 0.2 : 0.7); m.copy(r3.p).lerp(r1.p, st ? 0.85 : 0.6).add(V(0, 0.8, 0)); mj = 22; } // framifrån, så att man ser tjuven komma
  else if (lage === 'sjunger' || lage === 'vunnit') { const v = Math.sin(lageTid * 0.3) * 3, nara = lage === 'sjunger' && Math.floor(lageTid / 7) % 2; p.set(v, nara ? 3.6 : 7, nara ? -2 : st ? 17 : 20); m.set(0, nara ? 2.4 : 3.2, -9); mj = 2.5; }
  else if (lage === 'meny') { p.set(Math.sin(tid * 0.3) * 0.6 - (st ? 2.6 : 5.2), 3.3, st ? 71 : 69); m.set(st ? -2.6 : -5.2, 3.3, 40); mj = 3; }
  else if (lage === 'bil') { p.set(2, 6.5, st ? 72 : 69); m.copy(charliesBil.position).lerp(V(0, 3, 40), 0.35); mj = 3; }
  else if (lage === 'tagen') { p.copy(cp).add(V(2.2, 3.4, 5.4)); m.copy(cp).add(V(0, 1, 0)); mj = 3; }
  else if (lage === 'gor') { p.copy(cp).add(nu?.id === 'fisk' ? V(1, 3.6, st ? 11 : 8) : V(1.2, 1.7, st ? 3.1 : 2.4)); m.copy(cp).add(V(0, nu?.id === 'fisk' ? 2.4 : 1.15, nu?.id === 'fisk' ? -1 : 0)); mj = 3.5; }
  else { const h = begransa((cp.z - 26) / 8, 0, 1); p.copy(cp).add(V(0, (st ? 13 : 10.5) - h * 5, (st ? 11.5 : 11) + h)); m.copy(cp).add(V(0, 0.8 + h * 2, st ? -1.5 : -2.2)); mj = 5; }
  const k = hoppaDit ? 1 : 1 - Math.exp(-mj * dt); kP.lerp(p, k); kM.lerp(m, k); kU.lerp(u, k).normalize(); kamera.position.copy(kP); kamera.up.copy(kU); kamera.lookAt(kM);
  const fov = lage === 'aker' ? (st ? 76 : 62) + begransa(aktiv.fart - 9, 0, 10) : st ? 62 : 52, w = innerWidth, h = innerHeight; kamera.fov += (fov - kamera.fov) * (hoppaDit ? 1 : Math.min(1, dt * 3));
  const ruta = !$('meny').classList.contains('dold') || !$('slut').classList.contains('dold'); // flytta motivet så att rutan inte täcker det
  if (ruta) kamera.setViewOffset(w, h, st ? 0 : -w * 0.17, st ? h * 0.15 : 0, w, h); else if (kamera.view?.enabled) kamera.clearViewOffset(); kamera.updateProjectionMatrix();
}
const DAG = new THREE.Color('#bfe8fb'), KVALL = new THREE.Color('#3b2a6e');
function ljussatt() { scen.background.copy(DAG).lerp(KVALL, natt); scen.fog.color.copy(scen.background); himmelLjus.intensity = 1.5 - natt * 0.3; sol.intensity = 2.1 - natt * 1.35; }

// Pilar i skärmkanten mot ställen och tjuvar som inte syns
const kanter = [...STALLEN, SCENSTALLE, ...tjuvar].map((o) => { const e = document.createElement('div'); e.className = 'kant dold' + (o.ikon ? '' : ' tjuv'); e.innerHTML = `<i></i><div class="malikon">${o.ikon || TJUVIKON}</div>`; $('kanter').append(e); return { o, e, pil: e.firstChild }; });
function visaKanter() {
  const w = innerWidth, h = innerHeight, q = V();
  const nara = STALLEN.filter((s) => !klara.has(s.id)).sort((a, b) => a.p.distanceTo(cp) - b.p.distanceTo(cp)).slice(0, 3);
  for (const { o, e, pil } of kanter) {
    const stalle = !!o.ikon, vis = (lage === 'spelar' || lage === 'klar') && (stalle ? (o === SCENSTALLE ? lage === 'klar' : lage === 'spelar' && inne() && nara.includes(o)) : lage === 'spelar' && inne() && ['jagar', 'letar', 'ko'].includes(o.lage) && o.p.distanceTo(cp) < 30);
    if (vis) q.copy(o.p).setY(o.p.y + 1).project(kamera); const syns = vis && Math.abs(q.x) < 0.94 && Math.abs(q.y) < 0.9 && q.z < 1; e.classList.toggle('dold', !vis || syns); if (!vis || syns) continue;
    const dx = (o.p.x - cp.x), dy = (o.p.z - cp.z) * 0.85, a = Math.atan2(dy, dx), mx = w / 2 - 38, topp = 100, bott = h - 118, cy = (topp + bott) / 2, my = (bott - topp) / 2, s = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6));
    e.style.transform = `translate(${w / 2 + Math.cos(a) * s}px,${cy + Math.sin(a) * s}px)`; pil.style.transform = `rotate(${a}rad) translateX(33px)`;
  }
}

// ================= VARJE BILDRUTA =================
function uppdatera(dt) {
  steg(dt); for (const f of snurror) f(dt, tid);
  const kvall = lage === 'sjunger' || lage === 'vunnit' ? 1 : 0; if (natt !== kvall) { natt += begransa(kvall - natt, -dt, dt * 0.8); ljussatt(); }
  // Charlie
  const g = charlie.g, d = charlie.del, aker = lage === 'aker', vagn = aktiv.vagnar[0], iBil = lage === 'meny' || lage === 'bil', rutar = !!rut && (lage === 'rutsch' || lage === 'tagen'), iTur = lage === 'tur', iHjul = iTur && tur.id === 'hjul'; charlie.bas = cp.y; badring.visible = rutar;
  if (aker || iBil || rutar || iTur) {
    const i = iTur ? minStol : aker ? vagn : iBil ? charliesBil : flotte; if (rutar) { rut.ru.spar.ram(rut.s, r1); flotte.position.copy(r1.p); flotte.quaternion.setFromRotationMatrix(m4.makeBasis(r1.sida, r1.upp, r1.fram)); }
    if (g.parent !== i) { i.add(g); g.rotation.set(0, 0, 0); g.position.set(iBil ? 0.1 : 0, iBil ? 0.38 : rutar ? -0.62 : -0.12, iBil ? -0.95 : -0.25); g.rotation.y = iBil ? -1.1 : 0; g.scale.setScalar(iHjul ? 1.25 : 1); if (iTur) g.position.set(0, iHjul ? -1.8 : -0.45, iHjul ? 0 : -0.1); d.kjol.scale.set(0.95, 0.6, 1.05); d.kjol.position.set(0, 0.84, 0.06); }
    d.benV.rotation.x = d.benH.rotation.x = -1.45; const upp = handerUpp > 0 || (rutar && lage !== 'tagen' && Math.sin(tid * 2) > 0.2) || iBil || iHjul, m = upp ? 2.75 + Math.sin(tid * 11) * 0.12 : 0.15; for (const [a, t] of [[d.armV, -1], [d.armH, 1]]) a.rotation.set(upp ? 0 : -1.1, 0, THREE.MathUtils.lerp(a.rotation.z, t * m, 0.2)); if (iBil) d.armV.rotation.set(-1, 0, -0.2);
  } else {
    if (g.parent !== scen) { scen.add(g); g.rotation.set(0, 0, 0); g.scale.setScalar(1); d.kjol.scale.set(1, 1, 1); d.kjol.position.set(0, 0.72, 0); }
    g.position.copy(cp); g.rotation.set(0, cv, 0);
    if (cFart) { charlie.ga(dt, cFart * 0.72); } else {
      for (const k of ['benV', 'benH', 'armV', 'armH']) d[k].rotation.x *= 0.8; d.armV.rotation.z = -0.12; d.armH.rotation.z = 0.12;
      if (lage === 'gor' && nu?.id !== 'fisk') { // maten åker upp till munnen, hon biter, tuggar och tar en tugga till
        const at = Math.max(0, lageTid - 0.6), u = (at % BETT_TID) / BETT_TID, k = Math.min(4, Math.floor(at / BETT_TID)), m2 = MAT[nu.id], upp = THREE.MathUtils.smoothstep(u, 0.05, 0.38) - THREE.MathUtils.smoothstep(u, 0.5, 0.8);
        m2.g.position.set(0.02, 1.36, 0.24).addScaledVector(m2.dit, -(m2.bett[k] - 0.06) * MAT_STORLEK); m2.g.position.y -= (1 - upp) * 0.24; m2.g.position.z += (1 - upp) * 0.14;
        const ar = -1.25 - upp * 0.4; d.armH.rotation.set(ar, 0, -0.42); d.armV.rotation.set(ar, 0, 0.42); g.rotation.x = upp * 0.06; mun.scale.set(1.15, u > 0.18 && u < 0.45 ? 1.7 : 0.35 + Math.abs(Math.sin(lageTid * 13)) * 0.6, 1);
      } else if (lage === 'gor') charlie.dansa(tid * 0.6, 0, 0.05); 
      else if (lage === 'sjunger') { const nu2 = sangNoter.find(([a, l]) => lageTid - 0.1 >= a && lageTid - 0.1 < a + l * 0.85); g.position.y += Math.abs(Math.sin(lageTid * Math.PI / SLAG)) * 0.07; g.rotation.y = Math.sin(lageTid * 1.6) * 0.3; d.armH.rotation.set(-2.2, 0, -0.35); d.armV.rotation.set(0, 0, -1.7 + Math.sin(lageTid * 3) * 0.7); mun.scale.set(1, nu2 ? 1.5 : 0.35, 1); }
      else if (lage === 'vunnit') { charlie.dansa(tid); }
    }
  }
  mun.visible = lage === 'sjunger' || (lage === 'gor' && nu?.id !== 'fisk');
  for (const { spar, s, vagnar } of BANOR) vagnar.forEach((v, i) => { spar.ram(s + i * VAGN_AVSTAND, r1); v.position.copy(r1.p).addScaledVector(r1.upp, 0.02); v.quaternion.setFromRotationMatrix(m4.makeBasis(r1.sida, r1.upp, r1.fram)); });
  // Tjuvarna
  if (kvall) tjuvar.forEach((t, i) => { t.p.set(-9.5 - i * 1.2, 0, 1 + i); t.v = 2.2; });
  for (const t of tjuvar) {
    if (t.lage === 'rutsch' && rut) { // åker efter Charlie, eller springer upp för de sista trappstegen
      const { spar, trappa } = rut.ru; t.puh.visible = false; t.utrop.visible = true;
      if (rut.ts > 0) { spar.ram(rut.ts, r2); t.g.quaternion.setFromRotationMatrix(m4.makeBasis(r2.sida, r2.upp, r2.fram)); t.g.position.copy(r2.p).addScaledVector(r2.upp, -0.75); t.f.del.benV.rotation.x = t.f.del.benH.rotation.x = -1.45; for (const [k, z] of [['armV', -0.3], ['armH', 0.3]]) t.f.del[k].rotation.set(-1.7 + Math.sin(tid * 12 + z) * 0.3, 0, z); }
      else { const z = trappa.topp - 3.4 - rut.ts * 0.9; t.g.rotation.set(0, Math.PI, 0); t.f.bas = trappHojd(trappa, z); t.f.ga(dt, 5); t.g.position.x = trappa.x; t.g.position.z = z; } continue;
    }
    t.g.rotation.set(0, 0, 0); t.g.position.copy(t.p); t.g.rotation.y = t.v; t.f.bas = t.p.y; if (t.fart) t.f.ga(dt, t.fart * 0.8); else for (const k of ['benV', 'benH']) t.f.del[k].rotation.x *= 0.8;
    if (t.lage === 'jagar') { t.f.del.armV.rotation.x = -1.45 + Math.sin(tid * 12) * 0.25; t.f.del.armH.rotation.x = -1.45 - Math.sin(tid * 12) * 0.25; } else if (t.lage === 'ko') t.f.vinka(tid); else if (!t.fart) for (const k of ['armV', 'armH']) t.f.del[k].rotation.set(0, 0, k === 'armV' ? -0.12 : 0.12);
    t.g.rotation.x = t.lage === 'vilar' ? 0.35 + Math.sin(tid * 7) * 0.05 : 0; t.puh.visible = t.lage === 'vilar'; t.puh.rotation.y += dt * 5; t.utrop.visible = t.lage === 'jagar'; if (lage === 'tagen') t.g.rotation.y = Math.atan2(cp.x - t.p.x, cp.z - t.p.z);
  }
  for (const b of besokare) ritaBesokare(b, b.gar || 0, kvall, tid); for (const n in delar) delar[n].instanceMatrix.needsUpdate = true;
  // Ringar, ridå och konfetti
  for (const s of [...STALLEN, SCENSTALLE]) { const k = klara.has(s.id), v = s === SCENSTALLE ? lage === 'klar' : lage === 'spelar' || lage === 'meny'; s.ring.visible = v; s.pil.visible = v && !k; s.ring.material.color.set(k ? '#35b779' : '#ff3d8f'); if (v) { s.ring.scale.setScalar(1 + Math.sin(tid * 4) * 0.06); s.pil.position.y = s.p.y + 2.6 + Math.sin(tid * 4) * 0.25; s.pil.rotation.y += dt * 2; } }
  const oppen = ['klar', 'sjunger', 'vunnit'].includes(lage) ? 0.13 : 1; for (const r of ridaer) r.scale.x += (oppen - r.scale.x) * Math.min(1, dt * 2.5); lampor.forEach((l, i) => { l.rotation.z = Math.sin(tid * 1.6 + i) * 0.4; });
  flyttaKonfetti(dt); kameraLage(dt); visaKanter();
  const c = iTur ? minStol.getWorldPosition(stolP) : aker ? vagn.position : rutar ? flotte.position : iBil ? charliesBil.position : cp; sol.position.set(c.x + 12, c.y + 30, c.z + 14); sol.target.position.copy(c);
  if (vind) { const v = aker ? begransa((aktiv.fart - 7) / 12, 0, 1) : 0; vind.g.gain.setTargetAtTime(v * 0.22, ac.currentTime, 0.15); vind.f.frequency.setTargetAtTime(350 + v * 900, ac.currentTime, 0.15); }
  musik(tjuvar.some((t) => t.lage === 'jagar'));
  const text = aker || iTur ? 'Händerna upp!' : lage === 'rutsch' ? 'Fortare!' : (lage === 'spelar' || lage === 'klar') && nu ? (klara.has(nu.id) && nu.id !== 'scen' ? nu.knapp + ' igen' : nu.knapp) : ''; if ($('tryck').textContent !== text) $('tryck').textContent = text; $('tryck').classList.toggle('dold', !text);
}
// Badringen i rutschbanan
const flotte = new THREE.Group(), badring = mesh(new THREE.TorusGeometry(0.52, 0.2, 12, 26), mat('#ff3d8f', { roughness: 0.35 }), 0, 0.16, 0.05); badring.rotation.x = Math.PI / 2; flotte.add(badring); scen.add(flotte);
// Charlies mun när hon sjunger och äter
const mun = mesh(new THREE.SphereGeometry(0.045, 12, 8), mat('#8c1f2f'), 0, 1.355, 0.19); mun.visible = false; charlie.g.add(mun);

tillMeny();
startaLoop(uppdatera, { scen, kamera, renderer, ritaInte: () => !!window.__aktaTjuven?.paus });

// Testkrok (paus = rita inte)
window.__aktaTjuven = { paus: false, steg, uppdatera, gorSak, borja, tillMeny, klarMed, cp, tjuvar, STALLEN, SCENSTALLE, BANOR, RUTSCHOR, TRAPPOR, hinder, lador, fri, VARLD, besokare, ga: (x, z, trappa = null) => { malPunkt = V(x, 0, z); malPunkt.trappa = trappa; }, renderer, rita: () => { uppdatera(0.016); renderer.render(scen, kamera); },
  get lage() { return { lage, lageTid, tid, klara: [...klara], nu: nu?.id, x: cp.x, z: cp.z, y: cp.y, rut: rut && { s: rut.s, ts: rut.ts, l: rut.ru.spar.langd }, tag: { s: aktiv.s, fart: aktiv.fart }, gor: besokare.map((b) => b.gorTid > 0 ? b.gor : b.sate >= 0 ? 'åker' : b.rutsch ? 'rutsch' : '').filter(Boolean).join(), forluster, besok: besokare.length }; } };
