// Aire Control · Simulador: electricidad (modelos propios)
import {THREE, V3, TAU, C, mat, mk, cyl, box, sph, tor, ring, can, pipe, helix, spring, arrow, tex, texMat, stateColor} from './sim-kit.js';

const glow = (m, r, g, b, k = 1) => { m.material.emissive.setRGB(r * k, g * k, b * k); m.material.emissiveIntensity = 1; };
function label(g, txt, p, w = 0.5, h = 0.18, rot = [-Math.PI / 2, 0, 0], col = '#fff', bg = null) {
  const t = tex((c, W, H) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); } c.fillStyle = col; c.font = `700 ${H * 0.62}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, H / 2 + 2); }, 256, Math.round(256 * h / w));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat(t, {tr: !bg})); m.position.set(...p); m.rotation.set(...rot); m.userData.noPick = true; g.add(m); return m;
}
// puntos de "carga" que van y vienen o avanzan por un cable
function charges(g, pts, n, col, r = 0.025) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'centripetal');
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({color: col}), n); im.userData.noPick = true; g.add(im);
  const M = new THREE.Matrix4(), P = new V3();
  return (off, vis = true) => { im.visible = vis; if (!vis) return; for (let i = 0; i < n; i++) { const u = (((i + 0.5) / n + off) % 1 + 1) % 1; curve.getPointAt(u, P); M.makeTranslation(P.x, P.y, P.z); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; };
}

/* ---------- capacitor de marcha ---------- */
function buildCap(K, st) {
  const sh = K.part('carcasa', 'Carcasa de aluminio', 'Envase sellado. Si el capacitor se infla o se deforma arriba, actuó su protección interna y hay que cambiarlo.', {shell: true, ex: [0, 0, -2.2]});
  cyl(sh, 0.6, 1.6, 0xc9d1d8, [0, 0, 0], 0, {m: 0.75, r: 0.3, open: true, seg: 48}); cyl(sh, 0.6, 0.02, 0xc9d1d8, [0, -0.8, 0], 0, {m: 0.75});
  label(sh, 'CBB65  35+5 µF  450 V~', [0, 0.1, 0.61], 1.0, 0.16, [0, 0, 0], '#1b2733');
  const tp = K.part('tapa', 'Tapa con terminales', 'Tres grupos de terminales: C (común), HERM (al compresor) y FAN (al ventilador). En un capacitor doble son dos capacitores en un mismo envase con el común compartido.', {ex: [0, 1.4, 0]});
  cyl(tp, 0.6, 0.12, 0x2b3036, [0, 0.86, 0], 0, {r: 0.7}); const T = [];
  [['HERM', -0.3], ['C', 0], ['FAN', 0.3]].forEach(([n, x]) => {
    box(tp, 0.2, 0.14, 0.34, 0x3b4249, [x, 1.0, 0], 0, {r: 0.6});
    for (const z of [-0.1, 0.1]) box(tp, 0.12, 0.12, 0.012, 0xd9dee3, [x, 1.13, z], 0, {m: 0.85, r: 0.2});
    T.push(label(tp, n, [x, 1.081, 0.0], 0.2, 0.07)); T.at(-1).position.set(x, 1.075, 0.23); T.at(-1).rotation.set(-Math.PI / 2, 0, 0);
  });
  const rl = K.part('bobina', 'Rollo de film', 'Dos láminas de plástico muy fino (polipropileno) metalizadas, enrolladas juntas. Cada capa de metal es una placa del capacitor.', {cut: true, ex: [0, 0, 1.6]});
  const layers = [];
  for (let i = 0; i < 9; i++) { const r = 0.12 + i * 0.045, M = cyl(rl, r, 1.3, i % 2 ? 0xe6c35c : 0xb9c6d2, [0, -0.05, 0], 0, {open: true, seg: 40, m: 0.6, em: 0x000000, ei: 0}); layers.push(M); }
  cyl(rl, 0.08, 1.32, 0x6b7783, [0, -0.05, 0]);
  const fi = K.part('relleno', 'Relleno aislante', 'Aceite o resina que rodea el rollo: aísla, disipa calor y evita la humedad.', {shell: true, ex: [0, -1.4, 0]});
  const fm = mk(new THREE.CylinderGeometry(0.57, 0.57, 1.45, 40), 0xf2d27a, {op: 0.22}); fm.position.y = -0.03; fi.add(fm);
  const pr = K.part('proteccion', 'Protección por sobrepresión', 'Si el capacitor se recalienta y genera gas, la tapa se levanta y corta los cables internos. Por eso un capacitor “inflado” queda abierto.', {ex: [0.9, 1.4, 0]});
  const dia = cyl(pr, 0.45, 0.03, 0x8a96a2, [0, 0.79, 0], 0, {m: 0.7});
  const le = K.part('cables', 'Conexiones internas', 'Unen los extremos metalizados del rollo con los terminales de la tapa.', {cut: true, ex: [0, 0.7, 1.2]});
  for (const [x, z] of [[-0.3, 0.05], [0, -0.05], [0.3, 0.05]]) pipe(le, [[x * 0.5, 0.6, z], [x, 0.8, z], [x, 0.95, 0]], 0.012, C.cu, {smooth: true});
  const q1 = charges(K.root, [[-0.3, 1.0, 0], [-0.15, 0.62, 0.05], [0, 0.3, 0.2]], 10, 0xff5a4e), q2 = charges(K.root, [[0, 1.0, 0], [0, 0.62, -0.05], [0, 0.3, -0.2]], 10, 0x4ea2ff);
  return {
    update(ph, dt, s) {
      const v = Math.sin(ph * TAU);
      layers.forEach((L, i) => { const sg = i % 2 ? v : -v; glow(L, Math.max(0, sg), 0.1 * Math.abs(sg), Math.max(0, -sg), 0.55); });
      const show = s.view !== 'ext' || true; q1(v * 0.08 + 0.5, show && s.ex < 0.05); q2(-v * 0.08 + 0.5, show && s.ex < 0.05);
      dia.position.y = 0.79;
    },
    info: s => { const c = +s.c, E = 0.5 * c * 1e-6 * 311 * 311; return `Pico de 220 V ≈ 311 V · Energía guardada ≈ <b>${E.toFixed(1)} J</b> · Corriente de marcha a 50 Hz ≈ ${(220 * TAU * 50 * c * 1e-6).toFixed(2)} A`; }
  };
}

/* ---------- relé ---------- */
function buildRele(K, st) {
  const sh = K.part('carcasa', 'Tapa transparente', 'Cubierta plástica. En muchos relés se ve adentro si los contactos están quemados o pegados.', {shell: true, ex: [0, 1.6, 0]});
  box(sh, 2.2, 1.5, 1.3, 0xbcd6ea, [0, 0.55, 0], 0, {op: 0.25, r: 0.2});
  const ba = K.part('base', 'Base y patas', 'Patas de conexión: dos para la bobina y tres para los contactos (común, normal abierto y normal cerrado).', {ex: [0, -0.9, 0]});
  box(ba, 2.2, 0.15, 1.3, 0x2b3036, [0, -0.28, 0]);
  [[-0.8, 0.4], [-0.8, -0.4], [0.2, 0], [0.8, 0.4], [0.8, -0.4]].forEach(([x, z]) => box(ba, 0.08, 0.5, 0.03, 0xd9dee3, [x, -0.55, z], 0, {m: 0.85}));
  const bo = K.part('bobina', 'Bobina', 'Alambre de cobre esmaltado enrollado en un carretel. Con tensión (por ejemplo 12 V de la placa o 220 V en un contactor) se vuelve un imán.', {cut: true, ex: [-1.4, 0, 0.6]});
  const coil = cyl(bo, 0.32, 0.8, 0xb86b32, [-0.55, 0.3, 0], 0, {m: 0.6, r: 0.35, em: 0x000000, ei: 0});
  cyl(bo, 0.4, 0.06, 0x1e252c, [-0.55, 0.73, 0]); cyl(bo, 0.4, 0.06, 0x1e252c, [-0.55, -0.13, 0]);
  const nu = K.part('nucleo', 'Núcleo', 'Hierro dulce en el centro de la bobina. Concentra el campo magnético.', {ex: [-1.4, 1.0, 0]});
  cyl(nu, 0.13, 1.0, 0x7e8a95, [-0.55, 0.32, 0], 0, {m: 0.7});
  const yu = K.part('yugo', 'Yugo', 'Chapa en L que cierra el camino magnético desde abajo del núcleo hasta el pivote de la armadura.', {ex: [-0.5, -0.6, -0.9]});
  box(yu, 0.9, 0.08, 0.5, 0x7e8a95, [-0.3, -0.18, 0]); box(yu, 0.08, 1.05, 0.5, 0x7e8a95, [0.12, 0.33, 0]);
  const ar = K.part('armadura', 'Armadura', 'Chapa móvil articulada. Cuando la bobina se energiza, el núcleo la atrae y empuja el contacto móvil.', {ex: [0.3, 1.2, 0.8]});
  const ag = new THREE.Group(); ag.position.set(0.12, 0.86, 0); ar.add(ag); box(ag, 0.85, 0.06, 0.45, 0x8f9ba6, [-0.4, 0, 0], 0, {m: 0.7}); box(ag, 0.06, 0.06, 0.12, 0xdfe5ea, [0.06, -0.06, 0]);
  const re = K.part('resorte', 'Resorte', 'Devuelve la armadura a su lugar cuando se corta la bobina.', {ex: [0.6, 1.6, 0]});
  const rsg = new THREE.Group(); rsg.position.set(0.3, 0.95, 0); re.add(rsg); spring(rsg, 0.04, 0.35, 6, 0.01, C.yel, [0, 0, 0]);
  const cm = K.part('movil', 'Contacto móvil (común)', 'Lámina flexible con una pastilla de plata. Pasa del contacto NC al NA cuando la armadura la empuja.', {ex: [1.2, 0.4, 0.7]});
  const mg = new THREE.Group(); mg.position.set(0.2, -0.1, 0); cm.add(mg); box(mg, 0.06, 1.2, 0.3, 0xc58a4a, [0, 0.6, 0], 0, {m: 0.8}); const pad = sph(mg, 0.07, 0xd9dee3, [0.06, 1.0, 0], {m: 0.9, r: 0.2, em: 0x000000, ei: 0});
  const na = K.part('na', 'Contacto NA', 'Normalmente abierto: se cierra sólo con la bobina energizada. Es el que alimenta al compresor o al ventilador.', {ex: [1.6, 0, -0.6]});
  box(na, 0.5, 0.06, 0.3, 0xc58a4a, [0.55, 0.9, 0], 0, {m: 0.8}); box(na, 0.06, 1.15, 0.3, 0xc58a4a, [0.8, 0.35, 0.4 * 0], 0, {m: 0.8}); const naP = sph(na, 0.07, 0xd9dee3, [0.34, 0.9, 0], {m: 0.9, em: 0x000000, ei: 0});
  const nc = K.part('nc', 'Contacto NC', 'Normalmente cerrado: hace contacto con el relé en reposo y se abre al energizar la bobina.', {ex: [-0.4, 0.2, -1.3]});
  box(nc, 0.3, 0.06, 0.3, 0xc58a4a, [-0.1, 1.15, 0.0], 0, {m: 0.8}); sph(nc, 0.07, 0xd9dee3, [0.13, 1.15, 0], {m: 0.9});
  const ld = K.part('carga', 'Carga (ej.: compresor)', 'Lo que el relé enciende. Representada con una lámpara: se prende cuando el contacto NA cierra.', {ex: [0.8, 0, 0]});
  const lamp = sph(ld, 0.22, 0xfff2b0, [1.75, 0.9, 0.4], {op: 0.9, em: 0x000000, ei: 0}); cyl(ld, 0.12, 0.2, 0x8f9ba6, [1.75, 0.62, 0.4]);
  pipe(ld, [[0.8, -0.25, 0], [1.75, -0.25, 0.4], [1.75, 0.52, 0.4]], 0.015, 0x1e252c);
  const qc = charges(K.root, [[-0.8, -0.8, 0.4], [-0.8, -0.2, 0.3], [-0.55, 0.3, 0.33]], 8, 0x4ea2ff), ql = charges(K.root, [[0.2, -0.8, 0], [0.2, 0.9, 0.05], [0.8, 0.9, 0.05], [0.8, -0.25, 0.05], [1.75, -0.25, 0.4], [1.75, 0.6, 0.4]], 18, 0xffd24a);
  return {
    update(ph, dt, s) {
      const on = ph > 0.15 && ph < 0.68, k = ph < 0.15 ? 0 : ph < 0.22 ? (ph - 0.15) / 0.07 : ph < 0.68 ? 1 : ph < 0.75 ? 1 - (ph - 0.68) / 0.07 : 0;
      glow(coil, 0.9, 0.35, 0, on ? 0.7 : 0); ag.rotation.z = -0.13 * k; mg.rotation.z = -0.1 * k; rsg.scale.y = 1 - 0.25 * k;
      glow(pad, 1, 0.8, 0.2, k > 0.98 ? 1 : 0); glow(naP, 1, 0.8, 0.2, k > 0.98 ? 1 : 0); glow(lamp, 1, 0.85, 0.3, k > 0.98 ? 1.2 : 0);
      qc((ph * 6) % 1, on && s.ex < 0.05); ql((ph * 4) % 1, k > 0.98 && s.ex < 0.05);
    }
  };
}

/* ---------- sensor NTC ---------- */
const ntc = T => 10 * Math.exp(3950 * (1 / (T + 273.15) - 1 / 298.15));
function buildSensor(K, st) {
  const tu = K.part('cano', 'Caño de cobre', 'Donde se mide: la serpentina del evaporador, la descarga del compresor o el caño de líquido, según el sensor.', {ex: [0, -0.8, 0]});
  const pipeM = cyl(tu, 0.22, 3.6, C.cu, [0, 0, 0], [0, 0, Math.PI / 2], {m: 0.6, r: 0.3, em: 0x000000, ei: 0});
  const cl = K.part('clip', 'Grampa', 'Mantiene el bulbo apretado contra el caño. Si se afloja, el sensor mide aire en vez de caño y la placa se equivoca.', {ex: [0, 0.9, 0.9]});
  for (const x of [-0.25, 0.25]) tor(cl, 0.25, 0.025, 0xb0bac3, [x, 0.12, 0], [0, Math.PI / 2, 0], {m: 0.8});
  const bu = K.part('bulbo', 'Cápsula del sensor', 'Tubito de cobre o de epoxi que protege al termistor y le transmite la temperatura del caño.', {shell: true, ex: [0, 1.4, 0]});
  cyl(bu, 0.1, 0.8, 0xb9784a, [0, 0.33, 0], [0, 0, Math.PI / 2], {m: 0.6, open: true}); sph(bu, 0.1, 0xb9784a, [0.4, 0.33, 0], {m: 0.6});
  const be = K.part('termistor', 'Termistor NTC', 'Perlita de material semiconductor. Su resistencia baja cuando sube la temperatura (coeficiente negativo). Los de aire acondicionado suelen ser de 10 kΩ, 15 kΩ o 20 kΩ a 25 °C.', {ex: [0, 1.4, 0.9]});
  const bead = sph(be, 0.065, 0x333333, [0.25, 0.33, 0], {m: 0.2, r: 0.4, em: 0x000000, ei: 0});
  pipe(be, [[0.2, 0.33, 0.02], [-0.4, 0.33, 0.02]], 0.01, 0xd0d6dc); pipe(be, [[0.2, 0.33, -0.02], [-0.4, 0.33, -0.02]], 0.01, 0xd0d6dc);
  const ca = K.part('cable', 'Cable', 'Par de cables hasta la placa. Un cable cortado o pelado da lecturas absurdas (por ejemplo −40 °C o 120 °C) y error de sensor.', {ex: [-0.5, 0.6, 0]});
  pipe(ca, [[-0.4, 0.33, 0], [-1.1, 0.4, 0], [-1.5, 1.0, 0.3], [-1.6, 1.6, 0.6]], 0.04, 0x2b3036, {smooth: true});
  const co = K.part('conector', 'Conector', 'Ficha de dos pines que entra en la placa. Revisá que no tenga sulfato ni pines flojos.', {ex: [-0.7, 0.9, 0]});
  box(co, 0.3, 0.2, 0.18, 0xf2f2ee, [-1.6, 1.72, 0.6], 0, {r: 0.6});
  const pc = K.part('placa', 'Entrada en la placa', 'La placa arma un divisor de tensión con una resistencia fija y lee la tensión resultante: de ahí calcula la temperatura.', {ex: [-0.7, 1.4, 0]});
  box(pc, 1.0, 0.05, 0.7, C.pcb, [-1.6, 1.85, 0.6]); box(pc, 0.18, 0.06, 0.06, 0x2a4f8a, [-1.3, 1.9, 0.75]); box(pc, 0.22, 0.06, 0.22, 0x111111, [-1.85, 1.9, 0.45]);
  const ql = charges(K.root, [[0.2, 0.34, 0.02], [-0.4, 0.34, 0.02], [-1.1, 0.42, 0.02], [-1.5, 1.02, 0.32], [-1.6, 1.62, 0.62]], 14, 0x7fe3f5, 0.02);
  let off = 0;
  return {
    update(ph, dt, s) {
      const T = +s.c, R = ntc(T), hot = (T + 20) / 80;
      glow(bead, hot, 0.25, 1 - hot, 0.6); glow(pipeM, hot * 0.5, 0.1, (1 - hot) * 0.5, 0.4);
      off = (off + dt * 0.25 * Math.min(4, 10 / R)) % 1; ql(off, s.ex < 0.05);
    },
    info: s => { const T = +s.c, R = ntc(T), V = 5 * 10 / (10 + R); return `NTC 10 kΩ (B 3950) a <b>${T} °C</b> → <b>${R < 10 ? R.toFixed(2) : R.toFixed(1)} kΩ</b> · Con divisor de 10 kΩ a 5 V la placa lee ≈ ${V.toFixed(2)} V`; }
  };
}

/* ---------- placa inverter ---------- */
function buildPlaca(K, st) {
  const pcb = K.part('pcb', 'Placa (PCB)', 'Plaqueta de fibra con pistas de cobre. Tiene dos zonas: potencia (alta tensión) y control (baja tensión), separadas.', {ex: [0, -0.8, 0]});
  box(pcb, 4.2, 0.06, 2.6, C.pcb, [0, 0, 0], 0, {r: 0.6});
  const P = (id, n, d, ex) => K.part(id, n, d, {ex});
  const inp = P('entrada', 'Bornera de entrada (L y N)', 'Llegan los 220 V de la red.', [-0.6, 0.6, 0]);
  box(inp, 0.35, 0.3, 0.5, 0x2f9e5e, [-1.85, 0.18, -0.9]); for (const z of [-1.0, -0.8]) cyl(inp, 0.05, 0.1, 0xd9dee3, [-1.85, 0.37, z]);
  const fu = P('fusible', 'Fusible', 'Primera protección. Si está abierto, hay que buscar por qué antes de cambiarlo: suele ser un cortocircuito en el puente, el IPM o el varistor.', [-0.6, 0.6, 0.4]);
  cyl(fu, 0.07, 0.4, 0xdff0ff, [-1.4, 0.12, -0.9], [0, 0, Math.PI / 2], {op: 0.7}); for (const x of [-1.6, -1.2]) cyl(fu, 0.075, 0.07, 0xd9dee3, [x, 0.12, -0.9], [0, 0, Math.PI / 2], {m: 0.8});
  const emi = P('emi', 'Filtro EMI y varistor', 'Bobina de choque y capacitores que frenan el ruido eléctrico hacia la red. El varistor (disco azul) se “sacrifica” ante picos de tensión.', [-0.6, 0.6, 0.8]);
  tor(emi, 0.17, 0.08, 0x3b3f44, [-0.8, 0.25, -0.85], [0, 0, 0]); box(emi, 0.3, 0.22, 0.14, 0xf2c230, [-0.8, 0.14, -0.4]); cyl(emi, 0.12, 0.03, 0x2a6fd6, [-1.3, 0.2, -0.45], [Math.PI / 2, 0, 0]);
  const br = P('puente', 'Puente rectificador', 'Cuatro diodos en un bloque: convierte la alterna en continua pulsante.', [0, 0.8, -0.6]);
  box(br, 0.45, 0.1, 0.25, 0x15181b, [-0.25, 0.1, -0.85]);
  const pfc = P('pfc', 'Inductor PFC', 'Junto con un transistor corrige el factor de potencia y puede subir el bus de continua a unos 380–400 V.', [0, 0.6, -1.0]);
  box(pfc, 0.5, 0.4, 0.5, 0x3d4b58, [0.35, 0.21, -0.8]); tor(pfc, 0.18, 0.06, C.cu, [0.35, 0.42, -0.8], [Math.PI / 2, 0, 0]);
  const caps = P('capacitores', 'Capacitores del bus de continua', 'Electrolíticos grandes que filtran la continua: unos 310 V con 220 V de red, más si hay PFC. Guardan carga un rato largo después de desenchufar.', [0, 1.4, 0]);
  const capM = []; for (const [x, z] of [[1.0, -0.8], [1.45, -0.8], [1.0, -0.3]]) { capM.push(cyl(caps, 0.2, 0.7, 0x2a4f8a, [x, 0.38, z], 0, {r: 0.5, em: 0x000000, ei: 0})); cyl(caps, 0.2, 0.02, 0xb8c2cb, [x, 0.74, z], 0, {m: 0.8}); }
  const ipm = P('ipm', 'Módulo IPM', 'Seis transistores (IGBT o MOSFET) con su driver. Prenden y apagan el bus de continua miles de veces por segundo para armar las tres fases U, V, W del compresor.', [0.6, 1.0, 0.8]);
  box(ipm, 0.8, 0.12, 0.4, 0x111417, [0.8, 0.1, 0.5]); for (let i = 0; i < 10; i++) box(ipm, 0.03, 0.12, 0.03, 0xd9dee3, [0.45 + i * 0.08, 0.06, 0.73]);
  const hs = P('disipador', 'Disipador', 'Aluminio con aletas atornillado sobre el IPM y el puente, con pasta térmica. Si la pasta se seca, la placa corta por temperatura.', [0.6, 1.8, 0.8]);
  for (let i = 0; i < 9; i++) box(hs, 0.03, 0.5, 0.9, C.al, [0.35 + i * 0.11, 0.45, 0.2], 0, {m: 0.6}); box(hs, 1.05, 0.08, 0.95, C.al, [0.8, 0.2, 0.2], 0, {m: 0.6});
  const mcu = P('mcu', 'Microcontrolador', 'El “cerebro”: lee sensores, habla con la unidad interior y decide la frecuencia del compresor y la apertura de la válvula.', [-0.4, 0.8, 1.0]);
  box(mcu, 0.4, 0.06, 0.4, 0x15181b, [-0.9, 0.07, 0.7]); label(mcu, 'MCU', [-0.9, 0.105, 0.7], 0.3, 0.1);
  const smp = P('fuente', 'Fuente conmutada', 'Saca del bus de alta las tensiones chicas para el control: 15 V, 12 V y 5 V.', [-0.8, 0.8, 0.6]);
  box(smp, 0.35, 0.3, 0.3, 0xf0c44c, [-1.6, 0.18, 0.4]);
  const out = P('salida', 'Salida U, V, W al compresor', 'Tres cables (rojo, blanco y azul, según la marca). Entre fases debe haber la misma tensión; nunca se mide a la ligera: es alta tensión conmutada.', [0.9, 0.6, 1.0]);
  [[0xd23b33, 1.6], [0xeeeeee, 1.75], [0x2a6fd6, 1.9]].forEach(([c, x]) => { box(out, 0.1, 0.14, 0.12, 0xdcdcd0, [x, 0.12, 0.95]); pipe(out, [[x, 0.2, 0.95], [x, 0.3, 1.25], [x + 0.3, 0.3, 1.7]], 0.03, c, {smooth: true}); });
  const sens = P('sensores', 'Conectores de sensores', 'Entradas de los termistores: descarga, serpentina exterior, aire exterior y succión.', [-0.4, 0.6, 1.2]);
  for (let i = 0; i < 4; i++) box(sens, 0.16, 0.12, 0.1, 0xf2f2ee, [-0.3 + i * 0.22, 0.1, 1.15]);
  const ac = 0xffd24a, dc = 0xff5a4e, out3 = 0xb46bff;
  const f1 = charges(K.root, [[-1.85, 0.4, -0.9], [-1.4, 0.3, -0.9], [-0.8, 0.45, -0.85], [-0.25, 0.25, -0.85]], 10, ac, 0.035);
  const f2 = charges(K.root, [[-0.25, 0.25, -0.85], [0.35, 0.5, -0.8], [1.0, 0.8, -0.7], [1.45, 0.8, -0.6], [1.0, 0.8, -0.3], [0.8, 0.3, 0.5]], 12, dc, 0.035);
  const f3 = charges(K.root, [[0.8, 0.3, 0.6], [1.6, 0.3, 0.95], [1.75, 0.35, 1.3], [2.05, 0.35, 1.7]], 9, out3, 0.035);
  return {
    update(ph, dt, s) {
      const vis = s.ex < 0.05; f1((ph * 3) % 1, vis); f2((ph * 3) % 1, vis); f3((ph * 3) % 1, vis);
      capM.forEach(m => glow(m, 0.6, 0.1, 0.05, 0.25 + 0.15 * Math.sin(ph * TAU * 4)));
    },
    info: () => '220 V~ → puente → <b>≈ 310 V de continua</b> (√2 × 220) → IPM → tres fases de frecuencia variable al compresor'
  };
}

/* ---------- motor de imanes permanentes ---------- */
function buildMotor(K, st) {
  const sh = K.part('carcasa', 'Carcasa', 'Cuerpo del motor. En los motores de ventilador de equipos inverter suele traer la electrónica de manejo adentro.', {shell: true, ex: [0, 0, -2.4]});
  cyl(sh, 1.05, 1.0, 0x30363c, [0, 0, 0], [Math.PI / 2, 0, 0], {open: true, seg: 48, m: 0.5}); ring(sh, 1.05, 0.12, 0.05, 0x30363c, [0, 0, -0.5], [Math.PI / 2, 0, 0]);
  const stt = K.part('estator', 'Estator con bobinas', 'Nueve dientes con bobinas de cobre agrupadas en tres fases (U, V, W). La electrónica las energiza en orden para que el campo gire.', {cut: true, ex: [0, 0, -1.2]});
  ring(stt, 0.95, 0.75, 0.7, 0x5d6873, [0, 0, 0], [Math.PI / 2, 0, 0], {m: 0.6});
  const coils = []; const PH = [0xd23b33, 0xf2c230, 0x2a6fd6];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, g = new THREE.Group(); g.rotation.z = a; stt.add(g);
    box(g, 0.26, 0.12, 0.7, 0x5d6873, [0.62, 0, 0], 0, {m: 0.6}); box(g, 0.06, 0.26, 0.7, 0x5d6873, [0.47, 0, 0], 0, {m: 0.6});
    const c = box(g, 0.22, 0.24, 0.82, C.cu, [0.63, 0, 0], 0, {m: 0.6, r: 0.35, em: 0x000000, ei: 0}); c.userData.ph = i % 3; coils.push(c);
  }
  const rot = K.part('rotor', 'Rotor de imanes', 'Lleva imanes permanentes con polos alternados (norte en rojo, sur en azul). No necesita corriente: sigue al campo del estator.', {ex: [0, 0, 1.4]});
  const rg = new THREE.Group(); rot.add(rg); cyl(rg, 0.3, 0.72, 0x7e8a95, [0, 0, 0], [Math.PI / 2, 0, 0], {m: 0.7});
  for (let i = 0; i < 4; i++) { const m = mk(new THREE.CylinderGeometry(0.4, 0.4, 0.72, 16, 1, true, i / 4 * TAU, TAU / 4 - 0.05), i % 2 ? 0x2a6fd6 : 0xd23b33, {r: 0.5}); m.rotation.x = Math.PI / 2; rg.add(m); }
  const ej = K.part('eje', 'Eje', 'Transmite el giro a la hélice, la turbina o la bomba del compresor.', {ex: [0, 0, 2.6]});
  const eg = new THREE.Group(); ej.add(eg); cyl(eg, 0.06, 2.4, C.mag, [0, 0, 0.4], [Math.PI / 2, 0, 0], {m: 0.85, r: 0.2}); box(eg, 0.03, 0.02, 0.3, 0x111111, [0, 0.06, 1.4]);
  const rd = K.part('rodamientos', 'Rodamientos', 'Dos rulemanes sostienen el eje. Cuando se gastan aparece zumbido o ruido de “arena”.', {ex: [0, 1.0, 0.6]});
  for (const z of [-0.45, 0.45]) { ring(rd, 0.16, 0.06, 0.1, 0xb8c2cb, [0, 0, z], [Math.PI / 2, 0, 0], {m: 0.85}); }
  const hall = K.part('hall', 'Sensores de posición', 'Tres sensores Hall (o la misma placa midiendo la fuerza contraelectromotriz) le dicen a la electrónica dónde está el rotor para energizar la bobina justa.', {ex: [0, -1.2, -0.6]});
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.35; box(hall, 0.08, 0.08, 0.05, 0x111111, [Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.4]); }
  const pc = K.part('driver', 'Electrónica de manejo', 'En motores de ventilador DC: placa con el puente de transistores. Recibe unos 310 V de continua, 15 V de control y una señal de velocidad.', {cut: true, ex: [0, 0, -2.0]});
  cyl(pc, 0.9, 0.05, C.pcb, [0, 0, -0.62], [Math.PI / 2, 0, 0]); box(pc, 0.3, 0.3, 0.08, 0x111417, [0.3, -0.2, -0.68]);
  pipe(pc, [[0.7, -0.7, -0.62], [1.2, -1.2, -0.62], [1.6, -1.3, -0.62]], 0.05, 0x2b3036, {smooth: true});
  let ang = 0;
  return {
    rate: s => s.c / 50,
    update(ph, dt, s) {
      ang = ph * TAU; rg.rotation.z = ang; eg.rotation.z = ang;
      coils.forEach((c, i) => { const a = i / 9 * TAU, d = Math.cos(2 * (a - ang - Math.PI / 4)); const k = Math.max(0, d); const col = new THREE.Color(PH[c.userData.ph]); glow(c, col.r, col.g, col.b, k * 0.8); });
    },
    info: s => `<b>${s.c} Hz</b> → ${(s.c * 30).toLocaleString('es-AR')} rpm con 4 polos (rpm = 60 × f ÷ pares de polos)`
  };
}

export const ELEC = [
  {
    id: 'capacitor', cat: 'elec', title: 'Capacitor de marcha', period: 2,
    control: {type: 'range', label: 'Capacidad nominal del capacitor', min: 1.5, max: 80, step: 0.5, val: 35, read: v => `Nominal <b>${String(v).replace('.', ',')} µF</b>: con ±5 % de tolerancia tiene que medir entre <b>${(v * 0.95).toFixed(1).replace('.', ',')}</b> y <b>${(v * 1.05).toFixed(1).replace('.', ',')} µF</b>.`},
    res: ['En los compresores y motores monofásicos el capacitor desfasa la corriente del bobinado auxiliar. Ese desfasaje arma un campo giratorio que hace arrancar y girar al motor en el sentido correcto.',
      'Por dentro es un rollo de film plástico metalizado. Cada capa de metal es una placa y el plástico es el aislante. Con alterna se carga y descarga cien veces por segundo, como muestra el modelo.',
      'Un capacitor débil hace que el compresor zumbe, tarde en arrancar o caliente. Se mide con el equipo desenergizado y después de descargarlo, con un capacímetro o un tester con escala de µF.'],
    steps: [{n: 'Carga positiva', d: 'En medio ciclo una placa se llena de cargas positivas y la otra de negativas.', ph: [0, 0.5], f: ['bobina']}, {n: 'Inversión', d: 'La alterna cambia de sentido y las cargas se invierten. Eso adelanta la corriente respecto a la tensión.', ph: [0.5, 1], f: ['bobina', 'cables']}],
    extra: 'Antes de tocar los bornes, descargalo con una resistencia (por ejemplo 20 kΩ, 5 W) entre terminales. Nunca en corto directo con el destornillador.',
    fallas: [{s: 'Capacitor inflado o con aceite afuera', c: 'Reemplazar por uno de igual µF y igual o mayor tensión. Revisar que el ventilador exterior funcione: el calor los acorta.', q: 'capacitor'}, {s: 'Mide menos de lo que dice', c: 'Si está fuera del ±5 % (o ±6 % según marca), cambiarlo. Un capacitor débil hace consumir más al compresor.', q: 'capacitor'}, {s: 'Ventilador exterior arranca sólo si se lo empuja', c: 'Clásico de la sección FAN del capacitor doble agotada.', q: 'ventilador'}],
    quiz: [{q: 'Un capacitor de 40 µF ±5 %, ¿entre qué valores tiene que medir?', o: ['38 y 42 µF', '30 y 50 µF', '40 y 45 µF'], a: 0, x: '5 % de 40 es 2: de 38 a 42 µF.'}, {q: 'En un capacitor doble, ¿a qué se conecta HERM?', o: ['Al compresor', 'Al ventilador', 'A tierra'], a: 0, x: 'HERM viene de hermético: el compresor. FAN es el ventilador y C el común.'}, {q: '¿Qué hay que hacer antes de tocar sus bornes?', o: ['Descargarlo con una resistencia', 'Mojarlo', 'Nada'], a: 0, x: 'Puede guardar carga aunque el equipo esté desenchufado.'}],
    build: buildCap, zoom: 1.05, views: ['ext', 'abierta', 'corte', 'despiece'], view: 'corte', cutZ: 0, cam: {p: [2.2, 2.2, 3.6], t: [0, 0.2, 0]}, mapQ: 'capacitor'
  },
  {
    id: 'rele', cat: 'elec', title: 'Relé y contactor', period: 4,
    res: ['Un relé es un interruptor que se maneja con electricidad. Una corriente chica por la bobina mueve un contacto que puede manejar una corriente mucho mayor, como la del compresor.',
      'En reposo, el contacto común toca el NC (normalmente cerrado). Al energizar la bobina, el núcleo atrae la armadura y el común pasa al NA (normalmente abierto). Al cortar, el resorte lo devuelve.',
      'El contactor de la unidad exterior es lo mismo pero más grande, con bobina de 220 V (o 24 V) y contactos para varios amperes. En heladeras, el relé de arranque puede ser amperométrico o un PTC.'],
    steps: [{n: 'Reposo', d: 'Sin tensión en la bobina: el común está sobre el NC y la carga apagada.', ph: [0, 0.15], f: ['nc', 'movil']}, {n: 'Bobina energizada', d: 'La placa manda tensión a la bobina: se vuelve imán y atrae la armadura.', ph: [0.15, 0.22], f: ['bobina', 'nucleo', 'armadura']}, {n: 'Contacto cerrado', d: 'El común cierra con el NA y la carga recibe corriente.', ph: [0.22, 0.68], f: ['na', 'carga']}, {n: 'Corte', d: 'Sin tensión en la bobina, el resorte devuelve la armadura y se abre el NA.', ph: [0.68, 1], f: ['resorte', 'armadura']}],
    fallas: [{s: 'El contactor “chicharrea”', c: 'Tensión baja en la bobina, núcleo sucio o mal asentado. Medí la tensión de bobina con el equipo pidiendo frío.', q: 'contactor'}, {s: 'Contactos picados o pegados', c: 'El compresor puede no arrancar o no cortar nunca. Medí caída de tensión entre entrada y salida de cada contacto cerrado: debe ser casi cero.', q: 'contactor'}, {s: 'La bobina no recibe tensión', c: 'El problema está antes: placa, termostato, protecciones o comunicación con la unidad interior.', q: 'placa'}],
    quiz: [{q: '¿Qué contacto se cierra cuando se energiza la bobina?', o: ['El NA', 'El NC', 'Ninguno'], a: 0, x: 'Normalmente abierto: se cierra sólo con la bobina energizada.'}, {q: '¿Qué devuelve la armadura a su lugar?', o: ['El resorte', 'El imán', 'La carga'], a: 0, x: 'Al cortar la bobina, el resorte la vuelve al reposo.'}],
    build: buildRele, zoom: 0.82, views: ['ext', 'abierta', 'despiece'], view: 'abierta', cam: {p: [1.2, 1.9, 4.2], t: [0.3, 0.35, 0]}, mapQ: 'contactor'
  },
  {
    id: 'sensor', cat: 'elec', title: 'Sensor de temperatura (NTC)', period: 4,
    control: {type: 'range', label: 'Temperatura del caño', min: -20, max: 60, step: 1, val: 25, read: v => `A <b>${v} °C</b> un NTC de 10 kΩ mide unos <b>${ntc(v).toFixed(1).replace('.', ',')} kΩ</b>.`},
    res: ['Los equipos usan termistores NTC para medir temperatura: aire de la habitación, serpentina interior, serpentina exterior, descarga del compresor. Su resistencia baja cuando sube la temperatura.',
      'La placa no lee grados: lee una tensión en un divisor y la convierte con una tabla. Si el sensor cambió de valor, la placa “cree” una temperatura falsa y el equipo hace cosas raras: corta antes, no descongela o tira error.',
      'Para probarlo, desconectalo y medí su resistencia comparando con la tabla del fabricante a la temperatura real (con un termómetro al lado). Las curvas cambian entre marcas: 5, 10, 15, 20 o 50 kΩ a 25 °C.'],
    steps: [{n: 'Contacto térmico', d: 'El bulbo toma la temperatura del caño gracias a la grampa.', f: ['clip', 'bulbo', 'cano'], zoom: true}, {n: 'Cambio de resistencia', d: 'Más calor, menos resistencia; más frío, más resistencia.', f: ['termistor'], zoom: true}, {n: 'Lectura de la placa', d: 'La placa mide la tensión del divisor y la traduce a grados.', f: ['conector', 'placa'], zoom: true}],
    fallas: [{s: 'Error de sensor en el display', c: 'Sensor abierto o en corto, o ficha floja. Medí resistencia y comparala con la tabla.', q: 'sensor'}, {s: 'Corta antes de llegar a la temperatura', c: 'Sensor de ambiente mal ubicado o cambiado de valor; puede estar tocando el aire frío de salida.', q: 'sensor'}, {s: 'La exterior no descongela en calor', c: 'Sensor de serpentina exterior que marca de más o grampa floja.', q: 'sensor'}],
    quiz: [{q: 'En un NTC, si sube la temperatura la resistencia…', o: ['Baja', 'Sube', 'No cambia'], a: 0, x: 'Coeficiente negativo de temperatura: NTC.'}, {q: '¿Cómo se prueba un sensor?', o: ['Midiendo resistencia y comparando con su tabla', 'Con 220 V', 'Calentándolo con soplete'], a: 0, x: 'Desconectado, con tester y un termómetro de referencia.'}],
    build: buildSensor, views: ['ext', 'abierta', 'corte', 'despiece'], view: 'abierta', cutZ: 0, cam: {p: [0.6, 1.8, 4.0], t: [-0.6, 0.6, 0]}, mapQ: 'sensor'
  },
  {
    id: 'placa', cat: 'elec', title: 'Placa inverter', period: 4,
    res: ['La placa de la unidad exterior de un inverter transforma los 220 V de la red en tres fases de frecuencia variable para el compresor. Lo hace en etapas: filtra, rectifica, guarda en continua y vuelve a armar una alterna a medida.',
      'Los capacitores del bus quedan en unos 310 V de continua (o más con PFC). Pueden tardar minutos en descargarse: siempre medí que estén en cero antes de tocar.',
      'El IPM es la pieza que más sufre: calor, picos y fallas del compresor lo dañan. Un fusible quemado casi siempre es la consecuencia de otra falla, no la causa.'],
    steps: [{n: 'Entrada y protección', d: 'Fusible, varistor y filtro EMI.', f: ['entrada', 'fusible', 'emi'], zoom: true}, {n: 'Rectificación', d: 'El puente convierte la alterna en continua.', f: ['puente', 'pfc'], zoom: true}, {n: 'Bus de continua', d: 'Los capacitores la filtran y la guardan.', f: ['capacitores'], zoom: true}, {n: 'Inversor', d: 'El IPM arma tres fases para el compresor según lo que pida el microcontrolador.', f: ['ipm', 'disipador', 'salida', 'mcu'], zoom: true}],
    extra: 'Seguridad: con el equipo desenchufado, esperá y medí tensión de continua en los capacitores antes de trabajar. Algunas placas tienen un led que se apaga cuando el bus bajó.',
    fallas: [{s: 'Fusible quemado', c: 'Antes de cambiarlo, medí puente rectificador, IPM (diodos entre P, N y U, V, W) y varistor. Si no, se vuelve a quemar.', q: 'placa'}, {s: 'Error de IPM o sobrecorriente', c: 'Puede ser el compresor (bobinados, trabado) o el módulo. Probá el compresor primero.', q: 'compresor'}, {s: 'Error de comunicación interior-exterior', c: 'Cable de señal, bornera, neutro flojo o falla de alguna de las dos placas.', q: 'comunicacion'}],
    quiz: [{q: '¿Cuánta tensión continua hay en el bus con 220 V de red (sin PFC)?', o: ['Unos 310 V', '220 V', '12 V'], a: 0, x: 'La continua filtrada llega al pico de la alterna: 220 × √2 ≈ 311 V.'}, {q: '¿Qué pieza arma las tres fases del compresor?', o: ['El módulo IPM', 'El fusible', 'El varistor'], a: 0, x: 'Sus seis transistores conmutan el bus de continua.'}],
    build: buildPlaca, views: ['ext', 'despiece'], view: 'ext', cam: {p: [0.6, 3.6, 3.4], t: [0, 0, 0.1]}, mapQ: 'placa'
  },
  {
    id: 'motor', cat: 'elec', title: 'Motor de imanes permanentes', period: 2.4,
    control: {type: 'range', label: 'Frecuencia', min: 10, max: 100, step: 1, val: 25, read: v => `<b>${v} Hz</b> → <b>${(v * 30).toLocaleString('es-AR')} rpm</b>`},
    res: ['Los ventiladores y compresores de los equipos inverter usan motores de imanes permanentes (BLDC). El rotor no tiene bobinas: tiene imanes, y gira siguiendo el campo que arma el estator.',
      'La electrónica energiza las bobinas de a grupos, en secuencia, y necesita saber dónde está el rotor: lo averigua con sensores Hall o midiendo la tensión que el propio motor genera al girar.',
      'Son más eficientes y regulables que los motores con capacitor. Los de ventilador suelen tener cinco cables: continua de potencia (unos 310 V), masa, 15 V de control, señal de velocidad y señal de giro.'],
    steps: [{n: 'Campo giratorio', d: 'Las bobinas se encienden por turnos (los colores son las tres fases).', ph: [0, 0.5], f: ['estator', 'driver']}, {n: 'Rotor sincronizado', d: 'Los polos del rotor persiguen al campo: misma velocidad, sin resbalamiento.', ph: [0.5, 1], f: ['rotor', 'hall']}],
    fallas: [{s: 'Ventilador DC no gira y la placa tira error', c: 'Medí los 310 V y los 15 V en la ficha del motor. Si llegan y la señal de velocidad también, el motor (o su electrónica interna) está dañado.', q: 'ventilador'}, {s: 'Gira con ruido o vibración', c: 'Rodamientos gastados, hélice desbalanceada o floja en el eje.', q: 'ruido'}],
    quiz: [{q: '¿Qué tiene el rotor de un motor BLDC?', o: ['Imanes permanentes', 'Bobinas y escobillas', 'Un capacitor'], a: 0, x: 'Por eso no necesita corriente en el rotor.'}, {q: 'Con 40 Hz y 4 polos, ¿cuántas rpm?', o: ['1200', '2400', '600'], a: 0, x: '60 × 40 ÷ 2 = 1200 rpm.'}],
    build: buildMotor, views: ['ext', 'abierta', 'corte', 'despiece'], view: 'abierta', cutZ: 0, cam: {p: [1.6, 1.6, 3.6], t: [0, 0, 0]}, mapQ: 'ventilador'
  }
];
