// Aire Control · Simulador: ciclo frigorífico (esquema propio)
import {THREE, V3, TAU, C, mat, mk, cyl, box, sph, tor, ring, can, pipe, helix, spring, finned, worldPts, axialFan, arrow, tex, texMat, stateColor, AIRW, AIRC} from './sim-kit.js';

/* ---------- tabla presión-temperatura de la app (pt.json) ---------- */
let PT = null;
export const ptReady = fetch('pt.json').then(r => r.json()).then(d => PT = d).catch(() => null);
export function sat(ref, T, liq) {
  const R = PT && PT[ref]; if (!R) return null;
  for (let i = 1; i < R.length; i++) if (R[i][0] >= T) { const a = R[i - 1], b = R[i], f = (T - a[0]) / (b[0] - a[0]); const k = liq ? 1 : 2; return a[k] + f * (b[k] - a[k]); }
  return null;
}
const f0 = v => v == null ? '…' : Math.round(v).toLocaleString('es-AR');

/* ---------- manómetro ---------- */
export function gauge(g, p, max, col, label, rot = [0, 0, 0]) {
  const G = new THREE.Group(); G.position.set(...p); G.rotation.set(...rot); g.add(G);
  const t = tex((c, w, h) => {
    c.fillStyle = '#f7f9fb'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 4, 0, TAU); c.fill();
    c.lineWidth = 10; c.strokeStyle = col; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 8, 0, TAU); c.stroke();
    c.fillStyle = '#1b2733'; c.font = '600 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + i / 8 * Math.PI * 1.5, r1 = w / 2 - 22, r2 = w / 2 - 38; c.lineWidth = 4; c.strokeStyle = '#1b2733'; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1); c.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2); c.stroke(); if (i % 2 === 0) c.fillText(String(Math.round(max * i / 8)), w / 2 + Math.cos(a) * (r2 - 22), h / 2 + Math.sin(a) * (r2 - 22)); }
    c.font = '700 24px sans-serif'; c.fillStyle = col; c.fillText(label, w / 2, h * 0.7); c.font = '500 18px sans-serif'; c.fillStyle = '#5a6b7b'; c.fillText('psi', w / 2, h * 0.79);
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), texMat(t)); face.position.z = 0.051; G.add(face);
  cyl(G, 0.33, 0.1, col, [0, 0, 0], [Math.PI / 2, 0, 0], {m: 0.4});
  const nd = new THREE.Group(); nd.position.z = 0.06; G.add(nd);
  box(nd, 0.012, 0.24, 0.01, 0xc0392b, [0, 0.1, 0], 0, {em: 0xc0392b, ei: 0.4}); cyl(nd, 0.03, 0.02, C.blk, [0, 0, 0], [Math.PI / 2, 0, 0]);
  return v => { nd.rotation.z = -(Math.PI * 0.75 + Math.max(0, Math.min(1, v / max)) * Math.PI * 1.5) + Math.PI / 2 + Math.PI; };
}
// calor / aire que atraviesa una serpentina
export function airFlows(K, xs, y, z0, z1, warm, o = {}) {
  for (const x of xs) K.flow([[x, y, z0], [x, y, z1]], {r: 0.03, v: 0.8, gap: 0.22, air: warm ? [AIRC, AIRW] : [AIRW, AIRC], op: 0.75, s: [0, 1], cond: o.cond});
}

/* ---------- modelo del ciclo ---------- */
export function buildCycle(K, st, les) {
  const ref = () => st.ref || 'R410A';
  // compresor
  const cp = K.part('compresor', 'Compresor', 'Aspira vapor frío a baja presión y lo descarga caliente a alta presión. Es la bomba que hace circular el refrigerante.', {ex: [-0.8, -0.4, 0.6]});
  can(cp, 0.42, 0.7, C.sh, [-2.3, -1.25, 0], {m: 0.45}); can(cp, 0.17, 0.5, 0x3a444e, [-1.7, -1.15, 0]);
  const tb = new THREE.Group(); tb.position.set(-2.3, -0.65, 0.12); cp.add(tb); box(tb, 0.2, 0.1, 0.16, C.blk, [0, 0, 0]);
  // descarga y condensador
  const dl = K.part('linea_alta', 'Línea de descarga', 'Caño que lleva el gas recalentado (puede pasar los 70 °C) del compresor al condensador.', {ex: [-0.5, 0.3, 0]});
  pipe(dl, [[-2.3, -0.65, 0], [-2.3, 1.45, 0], [-1.42, 1.45, 0]], 0.05, C.cu);
  const cd = K.part('condensador', 'Condensador', 'Serpentina con aletas donde el gas cede calor al aire de afuera. Primero se enfría, después se condensa y sale líquido.', {ex: [0, 0.8, 0]});
  const cg = finned(cd, 2.6, 0.75, 0.28, {p: [0, 1.65, 0], rows: 5});
  const cf = K.part('vent_cond', 'Ventilador del condensador', 'Mueve aire exterior a través del condensador. Si se para o el condensador está sucio, sube la presión de alta.', {ex: [0, 0.8, -1.0]});
  const fan1 = axialFan(cf, 0.36, 4, 0x2f3b47, [0, 1.65, -0.45], [0, 0, 0]); cyl(cf, 0.12, 0.2, C.blk, [0, 1.65, -0.62], [Math.PI / 2, 0, 0]);
  // línea de líquido
  const ll = K.part('linea_liq', 'Línea de líquido', 'Caño fino que baja con líquido a alta presión, tibio, hacia el dispositivo de expansión.', {ex: [0.6, 0, 0]});
  const ce = worldPts(cg, cg.userData.path); const cOut = ce.at(-1);
  pipe(ll, [[cOut.x + 0.02, cOut.y, 0], [2.25, cOut.y, 0], [2.25, 0.25, 0]], 0.035, C.cu);
  const fd = K.part('filtro', 'Filtro deshidratador', 'Retiene humedad y suciedad antes de que lleguen al capilar o a la válvula. Si está tapado, se enfría o escarcha a la salida.', {ex: [0.9, 0, 0]});
  cyl(fd, 0.09, 0.45, 0xb08a3e, [2.25, 0.5, 0], 0, {m: 0.6}); cyl(fd, 0.045, 0.1, C.cu, [2.25, 0.25, 0]);
  // expansión: capilar / termostática / electrónica
  const ex = K.part('capilar', 'Tubo capilar', 'Caño finísimo y largo. Frena el paso del líquido y hace caer la presión: el refrigerante sale como mezcla fría de líquido y vapor.', {ex: [0.9, -0.3, 0.3], hidden: les.exp && les.exp !== 'cap'});
  pipe(ex, helix(0.14, 0.05, 6, [2.25, -0.55, 0], 'y'), 0.014, C.cu, {smooth: true, seg: 220}); pipe(ex, [[2.25, 0.2, 0], [2.39, -0.25, 0]], 0.014, C.cu, {smooth: true});
  const tx = K.part('txv', 'Válvula termostática', 'Abre más o menos según la temperatura del bulbo en la salida del evaporador: mantiene el sobrecalentamiento estable.', {ex: [0.9, -0.3, 0.3], hidden: les.exp !== 'txv'});
  box(tx, 0.26, 0.3, 0.22, 0x9c7c38, [2.25, -0.35, 0], 0, {m: 0.6}); cyl(tx, 0.12, 0.08, 0x9c7c38, [2.25, -0.13, 0]); pipe(tx, [[2.25, -0.05, 0], [2.25, 0.25, 0]], 0.035, C.cu);
  pipe(tx, [[2.37, -0.3, 0], [2.7, -0.2, 0.3], [2.6, -1.0, 0.3], [-0.9, -0.95, 0.3], [-1.05, -1.1, 0.22]], 0.012, C.cu, {smooth: true, seg: 160});
  cyl(tx, 0.045, 0.3, C.cu, [-1.05, -1.2, 0.22], 0, {m: 0.6});
  const ev2 = K.part('eev', 'Válvula electrónica (EEV)', 'Una aguja movida por un motor paso a paso. La placa la abre por pasos (por ejemplo 0 a 480) según los sensores de temperatura.', {ex: [0.9, -0.3, 0.3], hidden: les.exp !== 'eev'});
  cyl(ev2, 0.1, 0.36, 0xa8b4bf, [2.25, -0.35, 0], 0, {m: 0.6}); const coil = cyl(ev2, 0.16, 0.26, C.blk, [2.25, -0.25, 0], 0, {r: 0.7}); pipe(ev2, [[2.25, -0.1, 0], [2.25, 0.25, 0]], 0.035, C.cu);
  const needle = cyl(ev2, 0.03, 0.2, 0xffb020, [2.25, -0.4, 0.13], 0, {em: 0xffb020, ei: 0.5});
  // evaporador
  const ev = K.part('evaporador', 'Evaporador', 'Serpentina fría. La mezcla de líquido y vapor hierve adentro tomando calor del aire del ambiente y sale toda como vapor.', {ex: [0, -0.8, 0]});
  const eg = finned(ev, 2.6, 0.75, 0.28, {p: [0, -1.55, 0], rows: 5});
  const ep = worldPts(eg, eg.userData.path).reverse(), eIn = ep[0], eOut = ep.at(-1);
  pipe(ev, [[2.25, -0.85, 0], [2.25, eIn.y, 0], [eIn.x + 0.02, eIn.y, 0]], 0.03, C.cu);
  const ice = K.part('escarcha', 'Escarcha', 'Aparece cuando la serpentina trabaja bajo 0 °C: poco aire (filtro sucio, turbina lenta) o falta de gas.', {ex: [0, -0.8, 0], noLabel: true});
  const iceM = box(ice, 2.7, 0.82, 0.36, 0xeef6ff, [0, -1.55, 0], 0, {op: 0.0, r: 0.9}); iceM.userData.keep = true; iceM.visible = false;
  const ef = K.part('vent_evap', 'Ventilador del evaporador', 'Hace pasar el aire del ambiente por el evaporador: el aire se enfría y deja su humedad en las aletas.', {ex: [0, -0.8, -1.0]});
  const fan2 = axialFan(ef, 0.36, 5, 0x6d7c8a, [0, -1.55, -0.45], [0, 0, 0]); cyl(ef, 0.12, 0.2, C.blk, [0, -1.55, -0.62], [Math.PI / 2, 0, 0]);
  const sl = K.part('linea_baja', 'Línea de succión', 'Caño grueso que vuelve al compresor con vapor frío a baja presión. Al tacto está fría y, a veces, transpira.', {ex: [-0.5, -0.3, 0]});
  pipe(sl, [[eOut.x - 0.02, eOut.y, 0], [-1.7, eOut.y, 0], [-1.7, -0.85, 0]], 0.055, C.cu);
  // manómetros
  const mg = K.part('manometros', 'Manómetros', 'Baja (azul) en la succión y alta (rojo) en la línea de alta. Con la tabla presión-temperatura dicen a qué temperatura hierve y condensa el gas.', {ex: [0, 0, 1.0]});
  pipe(mg, [[-1.7, -0.55, 0], [-1.7, -0.55, 0.55], [-1.3, -0.55, 0.55]], 0.015, 0x2f7fd0); pipe(mg, [[-2.3, 0.6, 0], [-2.3, 0.6, 0.55], [-1.9, 0.6, 0.55]], 0.015, 0xc0392b);
  const gLo = gauge(mg, [-1.0, -0.55, 0.55], 250, '#2f7fd0', 'BAJA'), gHi = gauge(mg, [-1.6, 0.6, 0.55], 800, '#c0392b', 'ALTA');
  // calor
  const hz = K.part('calor', 'Calor', 'Flechas rojas: calor que se va al aire de afuera. Flechas azules: calor que el evaporador le saca al ambiente.', {ex: [0, 0, 0], noLabel: true});
  const ar = []; for (const x of [-0.8, 0, 0.8]) { ar.push(arrow(hz, 0.4, 0xe8392f, [x, 2.15, 0.1], [0, 1, 0], {r: 0.03})); ar.push(arrow(hz, 0.4, 0x2f7fd0, [x, -2.55, 0.1], [0, 1, 0], {r: 0.03})); }
  airFlows(K, [-0.9, 0, 0.9], 1.65, -0.6, 0.9, true); airFlows(K, [-0.9, 0, 0.9], -1.55, -0.6, 0.9, false);
  // refrigerante
  const cpath = worldPts(cg, cg.userData.path).map(v => [v.x, v.y, v.z]), epath = ep.map(v => [v.x, v.y, v.z]);
  const n = cpath.length;
  K.flow([
    {pts: [[-2.3, -0.9, 0], [-2.3, 1.45, 0], [cpath[0][0] - 0.02, cpath[0][1], 0], cpath[0]], s: [0, 0]},
    {pts: cpath.slice(0, 2), s: [0, 0.15]}, {pts: cpath.slice(1, n - 1), s: [0.15, 0.95]}, {pts: cpath.slice(n - 2), s: [0.95, 1]},
    {pts: [cpath[n - 1], [2.25, cOut.y, 0], [2.25, -0.05, 0]], s: [1, 1]},
    {pts: [[2.25, -0.05, 0], [2.25, -0.85, 0]], s: [1, 2]},
    {pts: [[2.25, -0.85, 0], [2.25, eIn.y, 0], epath[0]], s: [2, 2]},
    {pts: epath.slice(0, epath.length - 1), s: [2, 2.85]}, {pts: epath.slice(epath.length - 2), s: [2.85, 3]},
    {pts: [epath.at(-1), [-1.7, eOut.y, 0], [-1.7, -0.9, 0], [-2.3, -1.2, 0], [-2.3, -0.9, 0]], s: [3, 3]}
  ], {r: 0.045, v: 0.9, gap: 0.13});
  st.ref = les.control?.kind === 'ref' ? st.c : 'R410A';
  return {
    onCtl(s) {
      if (les.control?.type === 'seg' && les.control.kind === 'ref') s.ref = s.c;
      if (les.control?.kind === 'exp') for (const [id, k] of [['capilar', 'cap'], ['txv', 'txv'], ['eev', 'eev']]) K.byId[id].hidden = s.c !== k;
    },
    update(ph, dt, s) {
      const ang = (s.playing ? 1 : 0) * dt * 14; fan1.rotation.z += ang; fan2.rotation.z += ang * (les.air ? s.c / 100 : 1);
      const v = vals(s, les); gLo(v.lo ?? 0); gHi(v.hi ?? 0);
      const fr = v.te < 0 ? Math.min(1, -v.te / 4) : 0; iceM.visible = fr > 0; iceM.material.opacity = 0.25 + fr * 0.55;
      needle.position.y = -0.4 + 0.06 * Math.sin(ph * TAU);
      ar.forEach((a, i) => { const k = (ph * 2 + i * 0.17) % 1; a.position.y = (i % 2 ? -2.55 : 2.05) + k * 0.3; a.scale.setScalar(0.6 + 0.4 * Math.sin(k * Math.PI)); });
    },
    info(s) { const v = vals(s, les); return les.info ? les.info(v, s) : `<b>${s.ref}</b> · Baja ${f0(v.lo)} psig (hierve a ${v.te} °C) · Alta ${f0(v.hi)} psig (condensa a ${v.tc} °C)`; }
  };
}
function vals(s, les) {
  let te = 5, tc = 45, ref = s.ref || 'R410A';
  if (les.control?.kind === 'te') te = +s.c;
  if (les.control?.kind === 'amb') tc = +s.c + 13;
  if (les.control?.kind === 'air') te = Math.round((5 - (100 - s.c) * 0.13) * 10) / 10;
  return {te, tc, ref, lo: sat(ref, te, false), hi: sat(ref, tc, true)};
}

const VIEWS = ['ext', 'despiece'];
const CAM = {p: [1.2, 1.0, 7.0], t: [0, 0, 0]};
const STEPS_ALL = [
  {n: 'Compresión', d: 'El compresor aspira vapor frío de baja y lo entrega caliente y a alta presión.', f: ['compresor', 'linea_alta'], zoom: true},
  {n: 'Condensación', d: 'En el condensador el gas larga el calor al aire de afuera y se vuelve líquido.', f: ['condensador', 'vent_cond'], zoom: true},
  {n: 'Expansión', d: 'El capilar o la válvula frenan el líquido: cae la presión y con ella la temperatura.', f: ['capilar', 'txv', 'eev', 'filtro'], zoom: true},
  {n: 'Evaporación', d: 'En el evaporador la mezcla fría hierve tomando calor del ambiente y vuelve como vapor.', f: ['evaporador', 'vent_evap'], zoom: true}
];
const FALLAS_CICLO = [
  {s: 'Baja presión de succión y evaporador escarchado sólo al principio', c: 'Típico de falta de gas: busca fugas antes de cargar. Confirmalo con sobrecalentamiento alto en la calculadora.', q: 'gas'},
  {s: 'Alta presión muy alta', c: 'Condensador sucio, ventilador exterior lento o parado, recirculación de aire caliente, o exceso de carga.', q: 'presion'},
  {s: 'Baja muy baja y alta normal o baja', c: 'Restricción: capilar o filtro tapado, válvula de expansión trabada. La restricción se nota fría o escarchada justo después del punto tapado.', q: 'escarcha'}
];
export const CICLO = [
  {
    id: 'ciclo', cat: 'ciclo', title: 'Cómo funciona el ciclo', period: 6,
    control: {type: 'seg', kind: 'ref', label: 'Refrigerante (presiones con la tabla de la app)', opts: [{v: 'R410A', l: 'R410A'}, {v: 'R32', l: 'R32'}, {v: 'R22', l: 'R22'}], val: 'R410A'},
    res: ['Un aire acondicionado no fabrica frío: traslada calor de adentro hacia afuera. Para eso hace circular un refrigerante que hierve a muy baja temperatura y lo obliga a cambiar de estado una y otra vez.',
      'El circuito tiene dos lados. Del lado de alta (rojo y naranja) el gas está caliente y a alta presión; del lado de baja (celeste y azul) está frío y a baja presión. Los separan el compresor y el dispositivo de expansión.',
      'Los manómetros del modelo usan la misma tabla presión-temperatura de la app, con 5 °C de evaporación y 45 °C de condensación como ejemplo. Cambiá el refrigerante para ver cómo cambian las presiones.'],
    stepsTitle: 'Las cuatro etapas', steps: STEPS_ALL,
    extra: 'Colores del gas: <b style="color:#e8392f">rojo</b> vapor caliente, <b style="color:#f29b1c">naranja</b> líquido tibio, <b style="color:#63c6f2">celeste</b> mezcla fría, <b style="color:#1f63d6">azul</b> vapor frío.',
    fallas: FALLAS_CICLO,
    quiz: [
      {q: '¿Qué hace el refrigerante en el evaporador?', o: ['Hierve tomando calor del ambiente', 'Se condensa largando calor', 'Se comprime'], a: 0, x: 'Al pasar de líquido a vapor absorbe mucho calor: eso enfría el aire.'},
      {q: '¿Qué separa el lado de alta del de baja?', o: ['El compresor y el dispositivo de expansión', 'Los ventiladores', 'El filtro'], a: 0, x: 'El compresor sube la presión y el capilar o la válvula la bajan.'},
      {q: 'Un aire acondicionado…', o: ['Traslada calor de adentro hacia afuera', 'Fabrica frío con el gas', 'Gasta el gas mientras enfría'], a: 0, x: 'El gas no se gasta: circula siempre por el mismo circuito cerrado.'}
    ],
    build: buildCycle, views: VIEWS, view: 'ext', cam: CAM, mapQ: 'enfria'
  },
  {
    id: 'compresion', cat: 'ciclo', title: 'Compresión', period: 6,
    control: {type: 'range', kind: 'te', label: 'Temperatura de evaporación', min: -15, max: 15, step: 1, val: 5, read: v => `El gas hierve a <b>${v} °C</b>. Cuanto más baja, menos presión de succión y más tiene que trabajar el compresor.`},
    info: v => `Succión ${f0(v.lo)} psig · Descarga ${f0(v.hi)} psig · Relación ≈ <b>${v.lo && v.hi ? ((v.hi + 14.7) / (v.lo + 14.7)).toFixed(1) : '…'}</b> (R410A, presiones absolutas)`,
    res: ['El compresor es el corazón del ciclo. Aspira el vapor frío que llega del evaporador y lo comprime: al achicarle el volumen sube la presión y, con ella, la temperatura.',
      'Esa suba de temperatura es la clave: el gas tiene que quedar más caliente que el aire de afuera para poder largarle calor en el condensador, aun en un día de 35 °C.',
      'La relación de compresión (presión de descarga dividida la de succión, en absoluto) dice cuánto se esfuerza. Si baja mucho la succión o sube mucho la descarga, el compresor calienta y consume más.'],
    steps: [STEPS_ALL[0], {n: 'Entrada al compresor', d: 'Tiene que llegar sólo vapor. Un poco de sobrecalentamiento (vapor algo más caliente que su punto de ebullición) asegura que no entre líquido.', f: ['linea_baja', 'compresor'], zoom: true}, {n: 'Salida caliente', d: 'La descarga sale muy caliente y a alta presión rumbo al condensador.', f: ['linea_alta', 'manometros'], zoom: true}],
    fallas: [{s: 'Succión y descarga casi iguales con el compresor andando', c: 'El compresor no comprime (válvulas, desgaste) o la válvula de 4 vías quedó a mitad de camino.', q: 'compresor'}, ...FALLAS_CICLO.slice(0, 2)],
    quiz: [{q: '¿Por qué el compresor calienta el gas?', o: ['Porque al comprimirlo sube su temperatura', 'Porque tiene una resistencia', 'Porque roza'], a: 0, x: 'Comprimir un gas le sube la presión y la temperatura a la vez.'},
      {q: 'Si la temperatura de evaporación baja, la presión de succión…', o: ['Baja', 'Sube', 'No cambia'], a: 0, x: 'Presión y temperatura de saturación van juntas: es lo que muestra la tabla P-T.'}],
    build: buildCycle, views: VIEWS, view: 'ext', cam: {p: [-0.6, 0.6, 4.6], t: [-1.6, -0.2, 0]}, zoom: 0.62, mapQ: 'compresor'
  },
  {
    id: 'condensacion', cat: 'ciclo', title: 'Condensación', period: 6,
    control: {type: 'range', kind: 'amb', label: 'Temperatura del aire exterior', min: 20, max: 45, step: 1, val: 32, read: v => `Con <b>${v} °C</b> afuera, el gas condensa a unos <b>${v + 13} °C</b> (unos 10 a 15 °C por encima del aire).`},
    info: v => `R410A · Condensa a ${v.tc} °C → alta ≈ <b>${f0(v.hi)} psig</b>`,
    res: ['El gas llega del compresor recalentado. En la primera parte del condensador sólo se enfría; después, a temperatura casi constante, se va volviendo líquido; al final sale líquido y un poco más frío (subenfriado).',
      'Para que el calor pase al aire de afuera, el gas tiene que estar más caliente que ese aire. Por eso la presión de alta sube en los días de calor: es normal, no es falta ni sobra de gas.',
      'El subenfriamiento (temperatura de condensación menos la del caño de líquido) se calcula en la pestaña Calculadora. Con condensador sucio o ventilador lento, sube la alta y baja el rendimiento.'],
    steps: [{n: 'Desrecalentamiento', d: 'Primeras vueltas: el vapor caliente baja de temperatura hasta empezar a condensar.', f: ['condensador', 'linea_alta'], zoom: true}, {n: 'Condensación', d: 'En el medio del serpentín el vapor se vuelve líquido largando mucho calor.', f: ['condensador', 'vent_cond'], zoom: true}, {n: 'Subenfriamiento', d: 'Al final el líquido se enfría unos grados más antes de salir.', f: ['linea_liq', 'filtro'], zoom: true}],
    fallas: [{s: 'Alta alta y caño de líquido muy caliente', c: 'Limpieza del condensador, ver que el ventilador gire a velocidad y que el aire no recircule (equipo encerrado).', q: 'condensadora'}, {s: 'Subenfriamiento muy alto', c: 'Puede haber exceso de gas o una restricción después del condensador.', q: 'presion'}],
    quiz: [{q: 'En un día más caluroso, la presión de alta…', o: ['Sube, y es normal', 'Baja', 'Indica falta de gas'], a: 0, x: 'El gas tiene que condensar por encima de la temperatura exterior.'},
      {q: '¿Qué sale del condensador?', o: ['Líquido a alta presión', 'Vapor frío', 'Mezcla fría'], a: 0, x: 'Sale líquido tibio rumbo al dispositivo de expansión.'}],
    build: buildCycle, views: VIEWS, view: 'ext', cam: {p: [0.4, 2.4, 4.8], t: [0.2, 1.3, 0]}, zoom: 0.62, mapQ: 'condensadora'
  },
  {
    id: 'expansion', cat: 'ciclo', title: 'Expansión', period: 6,
    control: {type: 'seg', kind: 'exp', label: 'Dispositivo de expansión', opts: [{v: 'cap', l: 'Capilar'}, {v: 'txv', l: 'Termostática'}, {v: 'eev', l: 'Electrónica'}], val: 'cap'},
    res: ['El líquido llega a alta presión y tiene que pasar a la baja. El dispositivo de expansión es una restricción: al atravesarla cae la presión, una parte del líquido hierve de golpe y enfría al resto.',
      'Hay tres tipos comunes. El capilar es fijo: barato y sin piezas móviles, pero no se adapta a la carga. La válvula termostática ajusta el paso según la temperatura de su bulbo. La electrónica (EEV) la mueve la placa paso a paso con los datos de los sensores.',
      'En la mayoría de los splits el dispositivo está en la unidad exterior. Por eso, en frío, el caño fino que va hacia adentro ya viaja frío.'],
    steps: [{n: 'Entrada de líquido', d: 'Llega líquido a alta presión, filtrado.', f: ['filtro', 'linea_liq'], zoom: true}, {n: 'Caída de presión', d: 'En la restricción la presión baja de golpe y el refrigerante se enfría.', f: ['capilar', 'txv', 'eev'], zoom: true}, {n: 'Salida fría', d: 'Sale una mezcla fría de líquido y vapor hacia el evaporador.', f: ['evaporador'], zoom: true}],
    fallas: [{s: 'Escarcha justo a la salida del capilar o del filtro', c: 'Señal de restricción: humedad congelada o suciedad. Se cambia el filtro y, si hace falta, el capilar, con vacío profundo.', q: 'escarcha'}, {s: 'Válvula electrónica que no abre', c: 'Revisá la bobina (resistencia de sus fases) y el conector. Al encender suele hacer un “tic-tic” al cerrar del todo.', q: 'valvula'}],
    quiz: [{q: '¿Qué pasa con la presión al atravesar el capilar?', o: ['Cae mucho', 'Sube', 'Se mantiene'], a: 0, x: 'Es una restricción: separa la alta de la baja.'},
      {q: '¿Quién mueve la válvula electrónica?', o: ['La placa, con un motor paso a paso', 'Un bulbo con gas', 'El compresor'], a: 0, x: 'La bobina de la EEV recibe pulsos de la placa.'}],
    build: buildCycle, exp: 'cap', views: VIEWS, view: 'ext', cam: {p: [3.6, 0.6, 3.6], t: [1.9, -0.4, 0]}, zoom: 0.62, mapQ: 'capilar'
  },
  {
    id: 'evaporacion', cat: 'ciclo', title: 'Evaporación', period: 6,
    control: {type: 'range', kind: 'air', air: true, label: 'Caudal de aire por el evaporador (filtro limpio = 100 %)', min: 20, max: 100, step: 5, val: 100, read: v => v < 70 ? `Con <b>${v} %</b> de aire la serpentina se enfría de más y puede escarchar.` : `Con <b>${v} %</b> de aire la serpentina trabaja normal.`},
    info: v => `R410A · Evapora a <b>${v.te} °C</b> → baja ≈ ${f0(v.lo)} psig${v.te < 0 ? ' · <b>riesgo de hielo</b>' : ''}`,
    res: ['La mezcla fría entra al evaporador y hierve tomando calor del aire que lo atraviesa. El aire sale frío y además seco: su humedad se condensa en las aletas y cae a la bandeja.',
      'Al final del serpentín ya no queda líquido y el vapor se calienta unos grados más: es el sobrecalentamiento, que protege al compresor. Se calcula con la presión de baja y la temperatura del caño de succión.',
      'Si pasa poco aire (filtro sucio, turbina lenta), el evaporador se enfría de más, baja la presión y aparece hielo. Probá bajar el caudal en el control.'],
    steps: [{n: 'Entrada de mezcla', d: 'Entra líquido frío con algo de vapor.', f: ['evaporador'], zoom: true}, {n: 'Ebullición', d: 'A lo largo del serpentín el líquido hierve a temperatura casi constante.', f: ['evaporador', 'vent_evap'], zoom: true}, {n: 'Sobrecalentamiento', d: 'En el tramo final el vapor sube unos grados más y vuelve al compresor.', f: ['linea_baja', 'manometros'], zoom: true}],
    fallas: [{s: 'Evaporadora congelada', c: 'Primero filtros, turbina y caudal de aire. Después falta de gas o restricción. Nunca cargues gas con la serpentina congelada.', q: 'hielo'}, {s: 'Gotea agua por adentro', c: 'Bandeja o manguera de drenaje tapada, o equipo desnivelado. El agua es la humedad que saca el evaporador.', q: 'agua'}],
    quiz: [{q: '¿Qué es el sobrecalentamiento?', o: ['Los grados de más del vapor después de evaporarse todo', 'Que el compresor calienta', 'La temperatura del aire de salida'], a: 0, x: 'Asegura que vuelva sólo vapor al compresor.'},
      {q: 'Con el filtro tapado, la presión de baja…', o: ['Baja y puede formarse hielo', 'Sube', 'No cambia'], a: 0, x: 'Menos aire, menos calor para hervir: baja la temperatura de evaporación.'}],
    build: buildCycle, air: true, views: VIEWS, view: 'ext', cam: {p: [0.4, -0.2, 4.8], t: [0.2, -1.2, 0]}, zoom: 0.62, mapQ: 'hielo'
  }
];
