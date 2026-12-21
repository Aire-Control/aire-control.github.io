// Aire Control · Simulador: equipo split (modelo propio)
import {THREE, V3, TAU, C, mat, mk, cyl, box, sph, tor, ring, can, pipe, finned, worldPts, axialFan, crossFan, arrow, tex, texMat, AIRW, AIRC} from './sim-kit.js';

const A = v => v.isVector3 ? [v.x, v.y, v.z] : v;
const mode = s => (s.c === 'calor' ? 'calor' : 'frio');

/* ---------- unidad interior ---------- */
function indoor(K, O, all) {
  const P = (x, y, z) => [x + O[0], y + O[1], z + O[2]];
  const sh = K.part('carcasa_int', 'Carcasa de la unidad interior', 'Gabinete plástico con la tapa frontal que se levanta para sacar los filtros. Por arriba entra el aire de la habitación y por abajo sale tratado.', {shell: true, ex: [0, 0.2, 1.6]});
  box(sh, 2.4, 0.74, 0.5, C.wh, P(0, 0.02, 0), 0, {r: 0.35});
  box(sh, 2.36, 0.14, 0.06, 0xe3e8ed, P(0, -0.33, 0.24), [0.5, 0, 0], {r: 0.4});
  for (let i = 0; i < 14; i++) box(sh, 0.12, 0.012, 0.42, 0xdfe5ea, P(-0.98 + i * 0.15, 0.395, 0), 0);
  const fi = K.part('filtro', 'Filtros de aire', 'Mallas plásticas que atrapan el polvo antes de la serpentina. Sucios, bajan el caudal, el equipo enfría menos y puede escarchar o gotear. Se lavan con agua cada 2 a 4 semanas de uso.', {ex: [0, 0.9, 0.8]});
  const fm = mk(new THREE.BoxGeometry(2.2, 0.015, 0.42), 0x9fc4d6, {op: 0.55}); fm.position.set(...P(0, 0.35, 0)); fi.add(fm);
  for (let i = 0; i < 6; i++) box(fi, 0.015, 0.02, 0.42, 0x7aa3b8, P(-1 + i * 0.4, 0.35, 0));
  const ev = K.part('evaporador', 'Serpentina interior', 'En frío es el evaporador: el refrigerante hierve adentro y enfría el aire que pasa entre las aletas. En calor hace de condensador y calienta el aire.', {ex: [0, 0.4, 0.5]});
  const eg = finned(ev, 2.1, 0.42, 0.1, {p: P(0, 0.1, 0.08), rot: [-0.45, 0, 0], rows: 4});
  const tb = K.part('turbina', 'Turbina tangencial', 'Rodillo largo de álabes que toma el aire por arriba y lo empuja hacia adelante y abajo. Con polvo pegado en los álabes pierde caudal y hace ruido.', {mech: true, ex: [0, -0.5, 0.9]});
  const fan = crossFan(tb, 0.13, 2.0, 0xd5dce3, P(0, -0.14, -0.02));
  const mt = K.part('motor_turb', 'Motor de la turbina', 'Motor que mueve la turbina: con capacitor en los equipos on/off o de corriente continua (BLDC) en los inverter.', {ex: [0.8, 0, 0]});
  cyl(mt, 0.12, 0.18, C.blk, P(1.12, -0.14, -0.02), [0, 0, Math.PI / 2]); pipe(mt, [P(1.12, -0.02, -0.02), P(1.12, 0.1, 0.1), P(1.05, 0.15, 0.15)], 0.015, 0x2b3036, {smooth: true});
  const al = K.part('aletas', 'Aletas deflectoras', 'Orientan el aire. La horizontal la mueve un motorcito paso a paso (swing); las verticales pueden ser manuales o motorizadas.', {ex: [0, -0.6, 0.6]});
  const lv = new THREE.Group(); lv.position.set(...P(0, -0.33, 0.2)); al.add(lv); box(lv, 2.1, 0.015, 0.16, 0xf6f8fa, [0, 0, 0.06]);
  for (let i = 0; i < 9; i++) box(al, 0.01, 0.1, 0.12, 0xe9edf0, P(-0.95 + i * 0.24, -0.26, 0.12));
  const ba = K.part('bandeja', 'Bandeja y manguera de drenaje', 'Recoge el agua que se condensa en la serpentina y la saca por la manguera. Si se tapa o la manguera no tiene pendiente, el equipo gotea adentro.', {ex: [0, -0.7, 0]});
  box(ba, 2.2, 0.05, 0.18, 0x6d7a86, P(0, -0.08, 0.18)); pipe(ba, [P(-1.1, -0.08, 0.18), P(-1.3, -0.2, 0.05), P(-1.45, -0.6, -0.1), P(-1.5, -1.2, -0.1)], 0.035, 0x9aa3ac, {smooth: true});
  const pl = K.part('placa_int', 'Placa interior', 'Recibe las órdenes del control remoto, lee los sensores, maneja la turbina y las aletas, y se comunica con la unidad exterior por el cable de señal.', {ex: [0.9, 0.3, 0]});
  box(pl, 0.03, 0.32, 0.34, C.pcb, P(1.13, 0.12, 0.02)); box(pl, 0.03, 0.08, 0.12, 0x15181b, P(1.11, 0.16, 0.04));
  const se = K.part('sensores_int', 'Sensores interiores', 'Uno mide el aire que entra (temperatura de la habitación) y otro la serpentina. Con ellos la placa decide cuándo cortar, cuándo proteger contra escarcha y cuándo arrancar la turbina en calor.', {ex: [0, 0.6, 0.6]});
  sph(se, 0.03, C.blk, P(-0.6, 0.3, 0.16)); cyl(se, 0.022, 0.12, C.cu, P(-0.85, 0.18, 0.08), [0.6, 0, 0]);
  const dp = K.part('display', 'Display y receptor', 'Muestra la temperatura o los códigos de error, y tiene el receptor infrarrojo del control remoto.', {ex: [0, 0, 0.7]});
  const dt = tex((c, w, h) => { c.fillStyle = '#0d1a24'; c.fillRect(0, 0, w, h); c.fillStyle = '#5fe1f5'; c.font = '700 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('24°', w / 2, h / 2 + 4); }, 200, 100);
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), texMat(dt)); dm.position.set(...P(0.85, -0.05, 0.253)); dp.add(dm);
  // aire
  const flowsAir = [];
  for (const x of [-0.7, 0, 0.7]) {
    const pts = [P(x, 0.7, -0.02), P(x, 0.2, 0.0), P(x, -0.14, -0.06), P(x, -0.36, 0.22), P(x, -0.75, 0.8)];
    flowsAir.push(K.flow(pts, {r: 0.028, v: 0.7, gap: 0.2, air: [AIRW, AIRC], op: 0.75, s: [0, 1], cond: s => mode(s) === 'frio' && s.view !== 'mec'}));
    flowsAir.push(K.flow(pts, {r: 0.028, v: 0.7, gap: 0.2, air: [AIRC, AIRW], op: 0.75, s: [0, 1], cond: s => mode(s) === 'calor' && s.view !== 'mec'}));
  }
  const ip = worldPts(eg, eg.userData.path).map(A);
  return {fan, lv, ip, stubIn: P(-1.3, 0.14, -0.18), stubOut: P(-1.3, 0.02, -0.18), dm, dt};
}

/* ---------- unidad exterior ---------- */
function outdoor(K, O) {
  const P = (x, y, z) => [x + O[0], y + O[1], z + O[2]];
  const sh = K.part('carcasa_ext', 'Gabinete exterior', 'Chapa pintada con la rejilla del ventilador al frente y la tapa lateral que cubre la bornera y las válvulas de servicio.', {shell: true, ex: [0, 0, 2.0]});
  box(sh, 2.0, 1.4, 0.76, 0xe9edf0, P(0, 0, 0), 0, {r: 0.5, m: 0.4});
  tor(sh, 0.5, 0.025, 0x8f9ba6, P(0.3, 0, 0.385)); for (let i = -4; i <= 4; i++) box(sh, 1.0, 0.012, 0.012, 0x8f9ba6, P(0.3, i * 0.11, 0.39));
  box(sh, 2.0, 0.06, 0.8, 0xbfc7cf, P(0, -0.73, 0));
  const cd = K.part('condensador', 'Serpentina exterior', 'En frío es el condensador: el gas caliente larga su calor al aire de afuera. En calor se invierte y hace de evaporador, por eso en invierno puede escarchar y el equipo hace deshielos.', {mech: true, ex: [0, 0, -1.2]});
  const cg = finned(cd, 1.3, 1.15, 0.1, {p: P(0.3, 0, -0.3), rows: 8});
  const vf = K.part('ventilador', 'Ventilador exterior', 'Hélice que hace pasar el aire por la serpentina. Si gira lento o no gira, sube mucho la presión de alta en frío.', {mech: true, ex: [0, 0, 1.2]});
  const fan = axialFan(vf, 0.46, 3, 0x2f3b47, P(0.3, 0, 0.12), [0, 0, 0]);
  const mo = K.part('motor_vent', 'Motor del ventilador', 'Motor con capacitor o de corriente continua en los inverter. Va sujeto con un soporte a la base.', {mech: true, ex: [0, 0, 0.6]});
  cyl(mo, 0.13, 0.18, C.blk, P(0.3, 0, -0.06), [Math.PI / 2, 0, 0]); box(mo, 0.06, 0.62, 0.06, 0x5d6873, P(0.3, -0.36, -0.12));
  const cp = K.part('compresor', 'Compresor', 'El corazón del ciclo: aspira el vapor de baja y lo devuelve caliente a alta presión. En un inverter cambia su velocidad según la carga.', {ex: [-0.9, -0.2, 0.5]});
  can(cp, 0.19, 0.42, C.sh, P(-0.78, -0.37, 0.05), {m: 0.45}); box(cp, 0.12, 0.06, 0.1, C.blk, P(-0.78, -0.08, 0.2));
  const ac = K.part('acumulador', 'Acumulador de succión', 'Botellita al costado del compresor: retiene el líquido que pudiera volver por la succión para que el compresor sólo aspire vapor.', {ex: [-0.7, 0.2, -0.6]});
  can(ac, 0.08, 0.3, 0x3a444e, P(-0.52, -0.3, -0.16));
  const cv = K.part('cuatrovias', 'Válvula de 4 vías', 'Invierte el sentido del refrigerante para pasar de frío a calor. Una bobina mueve una válvula piloto y la presión del propio gas desplaza el carro interno.', {ex: [-0.6, 0.6, 0.6]});
  cyl(cv, 0.06, 0.32, 0xb08a3e, P(-0.72, 0.3, 0.05), [0, 0, Math.PI / 2], {m: 0.6}); const sol = box(cv, 0.1, 0.1, 0.1, C.blk, P(-0.72, 0.42, 0.1), 0, {em: 0x000000, ei: 0});
  const slider = cyl(cv, 0.045, 0.1, 0xffd24a, P(-0.78, 0.3, 0.11), [0, 0, Math.PI / 2], {em: 0x6b4c00, ei: 0.6});
  for (const x of [-0.82, -0.72, -0.62]) cyl(cv, 0.025, 0.1, C.cu, P(x, 0.22, 0.05), 0, {m: 0.6}); cyl(cv, 0.025, 0.1, C.cu, P(-0.72, 0.38, 0.0), 0, {m: 0.6});
  const xv = K.part('expansion', 'Válvula de expansión electrónica', 'Regula cuánto refrigerante pasa hacia la serpentina que evapora. Muchos equipos on/off usan capilares en su lugar.', {ex: [-0.6, -0.3, 0.8]});
  cyl(xv, 0.05, 0.2, 0xa8b4bf, P(-0.62, -0.58, 0.25), 0, {m: 0.6}); cyl(xv, 0.08, 0.14, C.blk, P(-0.62, -0.5, 0.25));
  const sv = K.part('valvulas', 'Válvulas de servicio', 'Las dos llaves donde se conectan las cañerías: la fina (líquido) y la gruesa (gas). En la de gas está el pico para los manómetros. Cerradas, guardan el gas en la exterior.', {ex: [-0.9, -0.3, 0.3]});
  for (const [y, r] of [[-0.45, 0.05], [-0.62, 0.035]]) { box(sv, 0.12, 0.12, 0.12, 0xc9a24a, P(-0.95, y, 0.3), 0, {m: 0.7}); cyl(sv, r, 0.12, C.cu, P(-1.06, y, 0.3), [0, 0, Math.PI / 2]); }
  cyl(sv, 0.02, 0.08, 0xc9a24a, P(-0.95, -0.45, 0.4), [Math.PI / 2, 0, 0], {m: 0.7});
  const pl = K.part('placa_ext', 'Placa exterior', 'En un inverter maneja el compresor, el ventilador, la válvula de expansión y la de 4 vías, y lee los sensores de la unidad exterior.', {ex: [-0.6, 1.0, 0]});
  box(pl, 0.5, 0.04, 0.5, C.pcb, P(-0.75, 0.58, 0.05)); box(pl, 0.22, 0.12, 0.2, C.al, P(-0.75, 0.66, -0.05), 0, {m: 0.6}); cyl(pl, 0.06, 0.18, 0x2a4f8a, P(-0.6, 0.69, 0.18));
  // cañerías internas
  const cpts = worldPts(cg, cg.userData.path).map(A), cIn = cpts[0], cOut = cpts.at(-1);
  const R = {
    dis: [P(-0.78, -0.08, 0.05), P(-0.78, 0.12, 0.05), P(-0.72, 0.2, 0.05)],
    toC: [P(-0.62, 0.2, 0.05), P(-0.5, 0.2, -0.3), [cIn[0] - 0.05, cIn[1], cIn[2]], cIn],
    cOut: [cOut, [cOut[0] - 0.05, cOut[1], cOut[2]], P(-0.45, -0.68, 0.25), P(-0.62, -0.68, 0.25)],
    xv: [P(-0.62, -0.68, 0.25), P(-0.75, -0.68, 0.3), P(-0.95, -0.62, 0.3)],
    gas: [P(-0.95, -0.45, 0.3), P(-0.82, -0.3, 0.3), P(-0.82, 0.05, 0.15), P(-0.82, 0.2, 0.05)],
    suc: [P(-0.72, 0.38, 0.0), P(-0.52, 0.38, -0.16), P(-0.52, -0.1, -0.16)],
    acc: [P(-0.52, -0.5, -0.16), P(-0.52, -0.62, -0.05), P(-0.62, -0.55, 0.05)]
  };
  const tube = K.part('caneria_ext', 'Cañerías internas', 'Unen las piezas de la unidad exterior. Las soldaduras son los puntos donde más a menudo aparecen fugas.', {ex: [0, 0, 0.9]});
  for (const k in R) pipe(tube, R[k], k === 'xv' ? 0.022 : 0.032, C.cu);
  return {fan, slider, sol, cpts, R, LV: P(-1.06, -0.62, 0.3), GV: P(-1.06, -0.45, 0.3), P};
}

/* ---------- conjunto ---------- */
function buildSplit(K, st, les, which) {
  const I = which.int ? indoor(K, [0, 1.6, 0], which.ext) : null;
  const E = which.ext ? outdoor(K, which.int ? [0.6, -1.5, 0] : [0, 0, 0]) : null;
  const F = (segs, m) => K.flow(segs, {r: 0.04, v: 0.85, gap: 0.12, cond: s => mode(s) === m});
  if (I && E) {
    const ln = K.part('lineas', 'Cañerías de interconexión', 'Dos caños de cobre aislados con espuma: el fino lleva líquido y el grueso gas. Se abocardan en las dos puntas. Siempre se hace vacío antes de abrir las válvulas.', {ex: [-0.8, 0, 0]});
    const LQ = [E.LV, [E.LV[0] - 0.4, E.LV[1], 0.3], [-1.95, E.LV[1], 0.3], [-1.95, I.stubIn[1], 0.3], [-1.6, I.stubIn[1], -0.18], I.stubIn];
    const GS = [E.GV, [E.GV[0] - 0.3, E.GV[1], 0.1], [-1.8, E.GV[1], 0.1], [-1.8, I.stubOut[1], 0.1], [-1.55, I.stubOut[1], -0.18], I.stubOut];
    pipe(ln, LQ, 0.035, C.cu); pipe(ln, GS, 0.05, C.cu);
    pipe(ln, LQ.slice(1, 4), 0.075, 0x2b2f33, {op: 0.35}); pipe(ln, GS.slice(1, 4), 0.095, 0x2b2f33, {op: 0.35});
    const ip = I.ip, iIn = [ip[0][0] - 0.03, ip[0][1], ip[0][2]], iOut = [ip.at(-1)[0] - 0.03, ip.at(-1)[1], ip.at(-1)[2]];
    pipe(ln, [I.stubIn, [-1.15, I.stubIn[1], -0.05], iIn, ip[0]], 0.03, C.cu); pipe(ln, [ip.at(-1), iOut, [-1.15, I.stubOut[1], -0.05], I.stubOut], 0.04, C.cu);
    const cp = E.cpts, R = E.R, n = cp.length, m = ip.length, rev = a => a.slice().reverse();
    const toI = [...LQ, [-1.15, I.stubIn[1], -0.05], iIn, ip[0]], fromI = [ip.at(-1), iOut, [-1.15, I.stubOut[1], -0.05], ...rev(GS)];
    F([{pts: R.dis, s: [0, 0]}, {pts: R.toC, s: [0, 0]}, {pts: cp, s: [0, 1]}, {pts: R.cOut, s: [1, 1]}, {pts: R.xv, s: [1, 2]}, {pts: toI, s: [2, 2]}, {pts: ip, s: [2, 3]}, {pts: fromI, s: [3, 3]}, {pts: R.gas, s: [3, 3]}, {pts: R.suc, s: [3, 3]}, {pts: R.acc, s: [3, 3]}], 'frio');
    F([{pts: R.dis, s: [0, 0]}, {pts: rev(R.gas), s: [0, 0]}, {pts: rev(fromI), s: [0, 0]}, {pts: rev(ip), s: [0, 1]}, {pts: rev(toI), s: [1, 1]}, {pts: rev(R.xv), s: [1, 2]}, {pts: rev(R.cOut), s: [2, 2]}, {pts: rev(cp), s: [2, 3]}, {pts: rev(R.toC), s: [3, 3]}, {pts: R.suc, s: [3, 3]}, {pts: R.acc, s: [3, 3]}], 'calor');
  } else if (E) {
    const cp = E.cpts, R = E.R, rev = a => a.slice().reverse(), lq = [E.LV, [E.LV[0] - 0.35, E.LV[1], 0.3]], gs = [[E.GV[0] - 0.35, E.GV[1], 0.3], E.GV];
    for (const L of [lq, gs]) pipe(K.byId.valvulas.g, L, 0.03, C.cu);
    F([{pts: R.dis, s: [0, 0]}, {pts: R.toC, s: [0, 0]}, {pts: cp, s: [0, 1]}, {pts: R.cOut, s: [1, 1]}, {pts: R.xv, s: [1, 2]}, {pts: lq, s: [2, 2]}], 'frio');
    F([{pts: gs, s: [3, 3]}, {pts: R.gas, s: [3, 3]}, {pts: R.suc, s: [3, 3]}, {pts: R.acc, s: [3, 3]}], 'frio');
    F([{pts: R.dis, s: [0, 0]}, {pts: rev(R.gas), s: [0, 0]}, {pts: rev(gs), s: [0, 0]}], 'calor');
    F([{pts: rev(lq), s: [1, 1]}, {pts: rev(R.xv), s: [1, 2]}, {pts: rev(R.cOut), s: [2, 2]}, {pts: rev(cp), s: [2, 3]}, {pts: rev(R.toC), s: [3, 3]}, {pts: R.suc, s: [3, 3]}, {pts: R.acc, s: [3, 3]}], 'calor');
    for (const x of [-0.1, 0.3, 0.7]) for (const y of [-0.35, 0.35]) {
      K.flow([[x, y, -0.75], [x, y, 0.95]], {r: 0.03, v: 0.8, gap: 0.22, air: [AIRC, AIRW], op: 0.7, s: [0, 1], cond: s => mode(s) === 'frio' && s.view !== 'mec'});
      K.flow([[x, y, -0.75], [x, y, 0.95]], {r: 0.03, v: 0.8, gap: 0.22, air: [AIRW, AIRC], op: 0.7, s: [0, 1], cond: s => mode(s) === 'calor' && s.view !== 'mec'});
    }
  } else if (I) {
    const ip = I.ip, iIn = [ip[0][0] - 0.03, ip[0][1], ip[0][2]], iOut = [ip.at(-1)[0] - 0.03, ip.at(-1)[1], ip.at(-1)[2]];
    const a = [[-1.7, 0.14 + 1.6, -0.18], I.stubIn, [-1.15, I.stubIn[1], -0.05], iIn, ip[0]], b = [ip.at(-1), iOut, [-1.15, I.stubOut[1], -0.05], I.stubOut, [-1.7, 0.02 + 1.6, -0.18]];
    const ln = K.part('lineas', 'Conexiones de cañería', 'Salen por atrás de la unidad: la fina es la de líquido y la gruesa la de gas. Las uniones abocardadas van aisladas para que no goteen.', {ex: [-0.8, 0, 0]});
    pipe(ln, a.slice(0, 4).concat([ip[0]]), 0.03, C.cu); pipe(ln, b, 0.04, C.cu);
    F([{pts: a, s: [2, 2]}, {pts: ip, s: [2, 3]}, {pts: b, s: [3, 3]}], 'frio');
    F([{pts: b.slice().reverse(), s: [0, 0]}, {pts: ip.slice().reverse(), s: [0, 1]}, {pts: a.slice().reverse(), s: [1, 1]}], 'calor');
  }
  let last = null;
  return {
    update(ph, dt, s) {
      const run = s.playing ? 1 : 0, m = mode(s);
      if (I) { I.fan.rotation.x -= run * dt * 16; I.lv.rotation.x = 0.35 + 0.3 * Math.sin(ph * TAU); }
      if (E) { E.fan.rotation.z -= run * dt * 12; const k = m === 'calor' ? 1 : 0; E.slider.position.x += ((E.P(-0.78 + 0.12 * k, 0, 0)[0]) - E.slider.position.x) * Math.min(1, dt * 6); E.sol.material.emissive.setRGB(k * 0.9, k * 0.5, 0); E.sol.material.emissiveIntensity = 1; }
      if (I && m !== last) { const t = I.dt, c = t.image.getContext('2d'); c.fillStyle = '#0d1a24'; c.fillRect(0, 0, 200, 100); c.fillStyle = m === 'calor' ? '#ffb36b' : '#5fe1f5'; c.font = '700 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m === 'calor' ? '26°' : '24°', 100, 54); t.needsUpdate = true; last = m; }
    },
    info: s => mode(s) === 'calor'
      ? '<b>Calor:</b> la 4 vías manda el gas caliente a la unidad interior (condensa adentro) y la exterior evapora tomando calor del aire de afuera.'
      : '<b>Frío:</b> la unidad interior evapora y le saca calor a la habitación; la exterior condensa y larga ese calor afuera.'
  };
}

const MODE = {type: 'seg', kind: 'mode', label: 'Modo', opts: [{v: 'frio', l: 'Frío'}, {v: 'calor', l: 'Calor'}], val: 'frio'};

export const SPLIT = [
  {
    id: 'split', cat: 'split', title: 'Split frío/calor completo', period: 6, control: MODE,
    res: ['Un split separa el ciclo en dos: la unidad interior, con la serpentina y la turbina, y la exterior, con el compresor, la otra serpentina y el ventilador. Las unen dos caños de cobre y un cable de alimentación y señal.',
      'En frío la serpentina interior evapora y enfría el aire de la habitación, y la exterior condensa largando el calor afuera. En calor la válvula de 4 vías invierte el sentido y los papeles se intercambian.',
      'Probá el selector Frío/Calor y mirá cómo cambia el recorrido y el color del refrigerante: rojo es gas caliente, naranja líquido, celeste mezcla fría y azul vapor frío.'],
    steps: [
      {n: 'Unidad interior', d: 'Toma el aire de la habitación, lo pasa por la serpentina y lo devuelve frío (o caliente).', f: ['carcasa_int', 'evaporador', 'turbina'], zoom: true},
      {n: 'Cañerías', d: 'La línea fina lleva líquido; la gruesa, gas.', f: ['lineas'], zoom: true},
      {n: 'Compresor', d: 'Bombea el refrigerante y le sube la presión y la temperatura.', f: ['compresor', 'acumulador'], zoom: true},
      {n: 'Válvula de 4 vías', d: 'Define si el equipo enfría o calienta.', f: ['cuatrovias'], zoom: true},
      {n: 'Unidad exterior', d: 'Su serpentina y el ventilador intercambian calor con el aire de afuera.', f: ['condensador', 'ventilador', 'expansion'], zoom: true}],
    fallas: [{s: 'Enfría poco', c: 'Primero lo simple: filtros, serpentinas sucias y ventilador exterior. Después presiones y consumo.', q: 'enfria poco'}, {s: 'En calor tira aire frío', c: 'Puede estar en deshielo (es normal unos minutos) o la 4 vías no cambia: revisá si llega tensión a su bobina.', q: '4 vias'}, {s: 'Gotea agua adentro', c: 'Drenaje tapado, manguera sin pendiente o filtros sucios que hacen escarchar la serpentina.', q: 'gotea'}],
    quiz: [{q: 'En modo frío, ¿qué hace la serpentina interior?', o: ['Evapora', 'Condensa', 'Comprime'], a: 0, x: 'Hierve el refrigerante adentro y así le saca calor al aire.'}, {q: '¿Qué pieza invierte el ciclo para calefaccionar?', o: ['La válvula de 4 vías', 'El capilar', 'El filtro'], a: 0, x: 'Cambia hacia dónde va el gas que sale del compresor.'}, {q: '¿Por qué caño viaja el gas en un split?', o: ['Por el grueso', 'Por el fino', 'Por la manguera de drenaje'], a: 0, x: 'El vapor ocupa más volumen: necesita el caño grueso.'}],
    build: (K, st, les) => buildSplit(K, st, les, {int: true, ext: true}), views: ['ext', 'abierta', 'despiece'], view: 'abierta', cam: {p: [1.6, 0.8, 6.2], t: [-0.2, 0, 0]}, zoom: 1.05, mapQ: 'enfria poco'
  },
  {
    id: 'split-int', cat: 'split', title: 'Unidad interior', period: 5, control: MODE,
    res: ['La unidad interior aspira el aire de la habitación por arriba, lo filtra, lo pasa por la serpentina y la turbina lo devuelve por abajo, guiado por las aletas.',
      'En frío la serpentina está más fría que el punto de rocío del aire: la humedad se condensa en las aletas, cae a la bandeja y sale por la manguera de drenaje. Por eso el equipo también deshumidifica.',
      'La placa interior es la que manda: lee el control remoto y los sensores y le avisa a la exterior cuánta capacidad necesita.'],
    steps: [
      {n: 'Entrada y filtro', d: 'El aire entra por arriba y deja el polvo en los filtros.', f: ['filtro', 'carcasa_int'], zoom: true},
      {n: 'Serpentina', d: 'El aire cede (o toma) calor al pasar entre las aletas.', f: ['evaporador', 'sensores_int'], zoom: true},
      {n: 'Turbina', d: 'Empuja el aire hacia afuera.', f: ['turbina', 'motor_turb'], zoom: true},
      {n: 'Aletas', d: 'Orientan el chorro de aire.', f: ['aletas'], zoom: true},
      {n: 'Drenaje', d: 'Saca el agua condensada.', f: ['bandeja'], zoom: true},
      {n: 'Control', d: 'Placa, sensores y display.', f: ['placa_int', 'display'], zoom: true}],
    extra: 'Limpieza: filtros con agua tibia y secados a la sombra; serpentina con espuma limpiadora; turbina con cepillo o hidrolavadora suave cubriendo la placa.',
    fallas: [{s: 'Gotea agua por el frente', c: 'Bandeja o manguera tapada, unidad desnivelada o serpentina que escarcha por filtros sucios.', q: 'gotea'}, {s: 'Olor a humedad', c: 'Moho en la turbina y la serpentina: limpieza a fondo y, al terminar el uso, dejar ventilando un rato.', q: 'olor'}, {s: 'La turbina hace ruido o vibra', c: 'Turbina sucia o desbalanceada, buje del lado opuesto al motor gastado.', q: 'ruido'}, {s: 'Error de sensor interior', c: 'Medir los NTC contra su tabla y revisar fichas.', q: 'sensor'}],
    quiz: [{q: '¿De dónde sale el agua que drena la unidad interior?', o: ['De la humedad del aire que se condensa en la serpentina', 'Del refrigerante', 'De una pérdida de la cañería'], a: 0, x: 'La serpentina fría condensa la humedad del aire.'}, {q: 'Con filtros muy sucios, ¿qué puede pasar en frío?', o: ['Que la serpentina escarche', 'Que suba la presión de alta', 'Nada'], a: 0, x: 'Con poco aire la serpentina baja de 0 °C.'}],
    build: (K, st, les) => buildSplit(K, st, les, {int: true}), views: ['ext', 'abierta', 'corte', 'despiece'], view: 'abierta', cutZ: 0.05, cam: {p: [1.2, 1.4, 3.6], t: [0, 1.6, 0]}, zoom: 0.9, mapQ: 'gotea'
  },
  {
    id: 'split-ext', cat: 'split', title: 'Unidad exterior', period: 5, control: MODE,
    res: ['La unidad exterior tiene dos compartimentos: el del compresor, con las válvulas, la placa y la 4 vías, y el del ventilador, con la serpentina que toma o larga calor al aire de afuera.',
      'Las válvulas de servicio son el punto de conexión con las cañerías y donde se conectan los manómetros. El pico de servicio está en la de gas.',
      'En calor la serpentina exterior trabaja fría y en invierno puede escarchar: el equipo hace un deshielo invirtiendo la 4 vías unos minutos. Es normal ver vapor saliendo de la exterior.'],
    steps: [
      {n: 'Compresor y acumulador', d: 'Aspira vapor y lo descarga a alta presión y temperatura.', f: ['compresor', 'acumulador'], zoom: true},
      {n: 'Válvula de 4 vías', d: 'Decide para qué lado va el gas caliente.', f: ['cuatrovias'], zoom: true},
      {n: 'Serpentina y ventilador', d: 'Intercambian calor con el aire de afuera.', f: ['condensador', 'ventilador', 'motor_vent'], zoom: true},
      {n: 'Expansión', d: 'Baja la presión del líquido antes de evaporar.', f: ['expansion'], zoom: true},
      {n: 'Válvulas de servicio', d: 'Conexión con la cañería y toma de presión.', f: ['valvulas'], zoom: true},
      {n: 'Placa', d: 'Maneja todo en un equipo inverter.', f: ['placa_ext'], zoom: true}],
    extra: 'Antes de desconectar una exterior se “recoge” el gas: con el equipo en frío se cierra la válvula de líquido y, cuando la baja llega a cero, se cierra la de gas.',
    fallas: [{s: 'Arranca y corta enseguida', c: 'Puede ser protección por alta (ventilador o serpentina), por corriente o por temperatura de descarga. Mirá el código de error y las presiones.', q: 'corta'}, {s: 'El ventilador exterior no gira', c: 'Capacitor de ventilador, motor o placa. Si es DC, medir la alimentación del motor.', q: 'ventilador'}, {s: 'Escarcha en la exterior en calor', c: 'Es normal en invierno: el equipo hace deshielos. Si nunca deshiela, revisar sensor de serpentina y 4 vías.', q: 'escarcha'}],
    quiz: [{q: '¿En qué válvula de servicio está el pico para el manómetro?', o: ['En la de gas (la gruesa)', 'En la de líquido', 'En ninguna'], a: 0, x: 'Ahí se mide la presión de baja en frío.'}, {q: 'En calor, la serpentina exterior…', o: ['Evapora y puede escarchar', 'Condensa', 'No trabaja'], a: 0, x: 'Toma calor del aire de afuera.'}],
    build: (K, st, les) => buildSplit(K, st, les, {ext: true}), views: ['ext', 'abierta', 'mec', 'despiece'], view: 'abierta', cam: {p: [1.4, 1.3, 3.8], t: [0, 0, 0]}, zoom: 0.9, mecDir: [0.3, 0.4, 1], mecZoom: 1.15, mapQ: 'ventilador'
  }
];
