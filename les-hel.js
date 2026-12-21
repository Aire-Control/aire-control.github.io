// Aire Control · Simulador: heladeras (modelo propio)
import {THREE, V3, TAU, C, mat, mk, cyl, box, sph, tor, ring, can, pipe, helix, finned, worldPts, axialFan, arrow, tex, texMat, AIRC} from './sim-kit.js';

const A = v => v.isVector3 ? [v.x, v.y, v.z] : v;
// fase del ciclo de deshielo: 0 frío, 1 corte, 2 calentamiento, 3 goteo
const dPhase = ph => ph < 0.55 ? 0 : ph < 0.6 ? 1 : ph < 0.85 ? 2 : 3;

function buildFridge(K, st, les) {
  const nf = !!les.nf, inv = !!les.inv, def = !!les.def;
  // gabinete
  const gb = K.part('gabinete', 'Gabinete y puertas', 'Caja de chapa pintada con un forro plástico adentro. Entre los dos va la aislación. Las puertas cierran con burletes magnéticos.', {shell: true, ex: [0, 0, 2.2]});
  box(gb, 1.2, 3.0, 1.1, C.wh, [0, 0, 0], 0, {r: 0.4, m: 0.3}); box(gb, 1.18, 0.9, 0.06, 0xf4f6f8, [0, 1.0, 0.58]); box(gb, 1.18, 2.0, 0.06, 0xf4f6f8, [0, -0.48, 0.58]);
  for (const y of [0.7, 0.35]) box(gb, 0.05, 0.3, 0.05, 0xb8c2cb, [0.5, y, 0.64], 0, {m: 0.7});
  const ai = K.part('aislacion', 'Aislación de poliuretano', 'Espuma rígida inyectada que frena la entrada de calor. Si se moja o se degrada, el gabinete transpira por fuera y el motor trabaja de más.', {shell: true, cut: true, ex: [-1.6, 0, 0]});
  box(ai, 1.1, 2.9, 1.0, 0xf2d27a, [0, 0, 0.0], 0, {r: 0.9});
  const lin = K.part('divisor', 'Divisor freezer / refrigerador', 'Pared aislada que separa los dos compartimentos.', {ex: [0, 0.4, 0.6]});
  box(lin, 1.0, 0.12, 0.9, 0xe7ecf0, [0, 0.55, 0.0]);
  const es = K.part('estantes', 'Estantes', 'Vidrio o rejilla. Dejá espacio entre los alimentos para que circule el aire.', {ex: [0, 0, 1.2]});
  for (const y of [-0.2, -0.85]) box(es, 0.98, 0.02, 0.85, 0xbfe0ef, [0, y, 0.02], 0, {op: 0.45});
  box(es, 0.98, 0.02, 0.85, 0xbfe0ef, [0, 1.0, 0.02], 0, {op: 0.45});
  const bu = K.part('burlete', 'Burletes', 'Juntas de goma con un imán adentro. Si no sellan entra aire húmedo: se forma hielo de más, el motor no corta y aparece agua.', {ex: [0, 0, 1.6]});
  for (const [yc, h] of [[1.0, 0.84], [-0.48, 1.94]]) { for (const x of [-0.56, 0.56]) box(bu, 0.03, h, 0.03, 0x8a949e, [x, yc, 0.55]); for (const y of [yc - h / 2, yc + h / 2]) box(bu, 1.12, 0.03, 0.03, 0x8a949e, [0, y, 0.55]); }
  // compresor y eléctrico
  const cp = K.part('compresor', inv ? 'Compresor inverter' : 'Compresor', inv ? 'Compresor alternativo con motor de imanes permanentes: arranca suave y cambia de velocidad. Lo maneja su propia placa.' : 'Compresor alternativo (a pistón) hermético. Arranca y para según lo que pida el termostato.', {ex: [0.6, -0.6, -1.0]});
  can(cp, 0.2, 0.18, C.blk, [0.15, -1.32, -0.75], {m: 0.4, k: 0.85}); box(cp, 0.5, 0.03, 0.4, 0x3a444e, [0.15, -1.5, -0.75]);
  const el = K.part('arranque', inv ? 'Placa del compresor' : 'Relé y protector térmico', inv ? 'Placa que transforma la red en las tres fases que necesita el motor del compresor y regula su velocidad.' : 'Relé (PTC o amperométrico) que ayuda a arrancar al motor, y protector (klixon) que lo corta si consume de más o se recalienta.', {ex: [0.9, -0.4, -0.6]});
  if (inv) { box(el, 0.32, 0.05, 0.24, C.pcb, [0.45, -1.42, -0.42]); box(el, 0.12, 0.06, 0.1, C.al, [0.4, -1.38, -0.42], 0, {m: 0.6}); }
  else { box(el, 0.12, 0.14, 0.1, C.blk, [0.37, -1.3, -0.68]); cyl(el, 0.05, 0.03, 0x6d7a86, [0.37, -1.3, -0.62], [Math.PI / 2, 0, 0]); }
  // condensador trasero de alambres
  const cd = K.part('condensador', 'Condensador', 'Serpentina negra en la parte de atrás (o escondida en los laterales en los modelos nuevos). Por convección natural larga el calor que se le sacó a la comida.', {ex: [0, 0, -0.9]});
  const cpth = [], rows = 10, y0 = 1.2, y1 = -0.9, z = -0.62;
  for (let j = 0; j < rows; j++) { const y = y0 + (y1 - y0) * j / (rows - 1), s = j % 2 ? -1 : 1; cpth.push([s * 0.48, y, z], [-s * 0.48, y, z]); }
  pipe(cd, cpth, 0.022, C.blk, {bend: 0.1});
  for (const x of [-0.42, -0.3, -0.18, -0.06, 0.06, 0.18, 0.3, 0.42]) cyl(cd, 0.006, 2.15, 0x2a2e33, [x, 0.15, z - 0.03]);
  const fd = K.part('filtro', 'Filtro deshidratador', 'Retiene humedad y partículas. Se cambia siempre que se abre el sistema.', {ex: [0.5, 0, -0.5]});
  cyl(fd, 0.04, 0.22, 0xb08a3e, [0.52, -1.08, z], 0, {m: 0.6});
  const cap = K.part('capilar', 'Tubo capilar', 'Caño finísimo que hace caer la presión. Suele ir soldado o enrollado junto a la succión para intercambiar calor con ella.', {ex: [-0.5, 0, -0.5]});
  const capPts = [[0.52, -1.2, z], [0.52, -1.27, -0.6], [-0.3, -1.27, -0.6], [-0.3, 0.75, -0.56], [-0.3, 0.85, -0.42]];
  pipe(cap, capPts, 0.01, C.cu, {bend: 0.06});
  // evaporador
  let ep, fan = null, heat = null, ice, drops = null;
  const ev = K.part('evaporador', nf ? 'Evaporador oculto' : 'Evaporador', nf ? 'Serpentina con aletas escondida detrás del panel del freezer. Un ventilador le hace pasar el aire y lo reparte por conductos a toda la heladera.' : 'Placa o serpentina en las paredes del freezer. Enfría por contacto y por convección natural; el hielo se forma sobre ella y hay que descongelar a mano.', {ex: [0, 0.6, 0.4]});
  if (nf) {
    const eg = finned(ev, 0.8, 0.5, 0.12, {p: [0, 1.0, -0.36], rows: 4});
    ep = worldPts(eg, eg.userData.path).map(A);
    const fa = K.part('ventilador', 'Ventilador del freezer', 'Mueve el aire frío del evaporador hacia el freezer y, por un conducto con regulador (damper), hacia el refrigerador.', {mech: true, ex: [0, 0.6, 0.9]});
    fan = axialFan(fa, 0.14, 4, 0x8a96a2, [0, 1.36, -0.25], [0, 0, 0]); cyl(fa, 0.06, 0.1, C.blk, [0, 1.36, -0.32], [Math.PI / 2, 0, 0]);
    const pn = K.part('panel', 'Panel y conductos de aire', 'Tapa plástica del evaporador con las rejillas de salida. El conducto baja al refrigerador; si se tapa con hielo el freezer congela pero abajo no enfría.', {ex: [0, 0, 1.0]});
    box(pn, 0.95, 0.8, 0.02, 0xdfe5ea, [0, 1.0, -0.18], 0, {op: 0.35}); box(pn, 0.2, 1.0, 0.08, 0xdfe5ea, [0, 0.05, -0.42], 0, {op: 0.5});
    const hr = K.part('resistencia', 'Resistencia de deshielo', 'Calefactor (de vidrio o de tubo) debajo del evaporador. Cada tantas horas de compresor, se prende unos minutos para derretir el hielo.', {ex: [0, -0.4, 0.7]});
    heat = pipe(hr, [[-0.38, 0.72, -0.34], [0.38, 0.72, -0.34], [0.38, 0.78, -0.34], [-0.38, 0.78, -0.34]], 0.016, 0x9a3a2a, {em: 0x000000, ei: 0});
    const bm = K.part('bimetalico', 'Bimetálico', 'Termostato de seguridad pegado al evaporador. Deja calentar la resistencia y la corta cuando la serpentina llega a unos 5 a 10 °C.', {ex: [0.5, 0.6, 0.6]});
    box(bm, 0.06, 0.06, 0.03, 0x2b3036, [0.3, 1.27, -0.3]);
    const tm = K.part('control', inv ? 'Placa de control' : 'Timer o placa de deshielo', 'Decide cuándo enfriar y cuándo descongelar. Puede ser un timer a cuerda (cuenta horas de compresor) o una placa electrónica.', {ex: [0.8, 0, 0.6]});
    box(tm, 0.2, 0.14, 0.14, 0xf2f2ee, [0.35, 0.4, 0.3], 0, {r: 0.6}); cyl(tm, 0.04, 0.05, 0x2b3036, [0.35, 0.4, 0.39], [Math.PI / 2, 0, 0]);
    const dr = K.part('drenaje', 'Canaleta de drenaje', 'Lleva el agua del deshielo a una bandeja sobre el compresor, donde se evapora. Si se congela o se tapa, aparece agua o hielo en el freezer.', {ex: [-0.6, -0.4, 0]});
    pipe(dr, [[0, 0.66, -0.36], [0, 0.6, -0.46], [-0.15, -0.6, -0.5], [-0.15, -1.25, -0.6], [-0.15, -1.25, -0.75]], 0.025, 0xd9dee3, {smooth: true}); box(dr, 0.4, 0.06, 0.3, 0xd9dee3, [-0.2, -1.12, -0.8]);
    ice = box(ev, 0.86, 0.56, 0.18, 0xeef6ff, [0, 1.0, -0.36], 0, {op: 0.0, r: 0.9}); ice.userData.keep = true;
    const dpts = [[0.1, 0.7, -0.36], [0.05, 0.6, -0.42], [0, 0.55, -0.46], [-0.15, -0.6, -0.5], [-0.15, -1.25, -0.6], [-0.15, -1.1, -0.75]];
    if (def) drops = K.flow(dpts, {r: 0.025, v: 0.6, gap: 0.12, col: 0x67b8f0, cond: s => dPhase(s._ph ?? 0) === 3 && s.view !== 'mec'});
    // aire frío
    const airOn = s => (!def || dPhase(s._ph ?? 0) === 0) && s.view !== 'mec';
    K.flow([[0, 1.36, -0.2], [0, 1.36, 0.3], [0, 1.0, 0.45], [0, 0.7, 0.3], [0.3, 0.7, -0.15], [0.3, 0.85, -0.3]], {r: 0.025, v: 0.6, gap: 0.14, col: AIRC, op: 0.7, cond: airOn});
    K.flow([[0, 1.36, -0.2], [0, 1.2, -0.4], [0, 0.5, -0.42], [0, 0.4, 0.0], [0, -0.4, 0.3], [-0.3, -1.1, 0.0], [-0.3, -0.2, -0.3], [-0.3, 0.45, -0.35], [-0.3, 0.75, -0.3]], {r: 0.025, v: 0.6, gap: 0.16, col: AIRC, op: 0.7, cond: airOn});
  } else {
    const epth = []; const er = 5;
    for (let j = 0; j < er; j++) { const y = 0.85 + j * 0.13, s = j % 2 ? 1 : -1; epth.push([s * 0.4, y, -0.42], [-s * 0.4, y, -0.42]); }
    epth.unshift([-0.3, 0.85, -0.42]); epth[1] = [-0.4, 0.85, -0.42];
    pipe(ev, epth, 0.022, C.al, {bend: 0.06}); box(ev, 0.9, 0.62, 0.02, 0xc9d1d8, [0, 1.11, -0.45], 0, {m: 0.6});
    ep = epth.slice(1);
    ice = box(ev, 0.92, 0.66, 0.08, 0xeef6ff, [0, 1.11, -0.42], 0, {op: 0.35, r: 0.9}); ice.userData.keep = true;
    const th = K.part('control', 'Termostato', 'Perilla con un bulbo que toca el evaporador. Cuando el bulbo se enfría lo suficiente, abre el contacto y para el compresor; cuando se calienta, lo vuelve a arrancar.', {ex: [0.8, 0, 0.6]});
    box(th, 0.2, 0.14, 0.14, 0xf2f2ee, [0.35, 0.4, 0.3], 0, {r: 0.6}); cyl(th, 0.05, 0.05, 0x2b3036, [0.35, 0.4, 0.39], [Math.PI / 2, 0, 0]);
    pipe(th, [[0.35, 0.47, 0.25], [0.35, 0.6, 0.0], [0.38, 0.9, -0.38]], 0.008, 0x8a949e, {smooth: true});
  }
  // succión
  const sc = K.part('succion', 'Línea de succión', 'Vuelve al compresor con vapor frío. Va pegada al capilar: el capilar se enfría (más rendimiento) y la succión se calienta (sin líquido al compresor).', {ex: [-0.5, -0.2, -0.6]});
  const eOut = ep.at(-1), sucPts = [eOut, [eOut[0] - 0.02, eOut[1] + 0.06, eOut[2] - 0.1], [-0.36, 1.0, -0.56], [-0.36, -1.2, -0.58], [0.0, -1.22, -0.7], [0.05, -1.25, -0.75]];
  pipe(sc, sucPts, 0.028, C.cu, {bend: 0.08});
  const disPts = [[0.25, -1.2, -0.75], [0.5, -1.05, -0.68], [0.5, -0.95, z], [0.5, y0 + 0.08, z], [cpth[0][0], y0, z]];
  pipe(cp, disPts, 0.022, C.cu, {bend: 0.08});
  const dis2 = [cpth.at(-1), [0.52, -0.97, z]];
  pipe(fd, dis2, 0.022, C.cu);
  const run = s => !def || dPhase(s._ph ?? 0) === 0;
  K.flow([{pts: disPts, s: [0, 0]}, {pts: cpth, s: [0, 1]}, {pts: [...dis2, [0.52, -1.2, z]], s: [1, 1]}, {pts: capPts, s: [1, 2]}, {pts: [capPts.at(-1), ep[0]], s: [2, 2]}, {pts: ep, s: [2, 3]}, {pts: sucPts, s: [3, 3]}], {r: 0.03, v: 0.6, gap: 0.1, cond: s => run(s) && s.view !== 'mec'});
  // calor que sale del condensador
  const hz = K.part('calor', 'Calor', 'El calor de adentro sale por el condensador de atrás. Por eso hay que dejar unos centímetros libres detrás y a los costados.', {ex: [0, 0, 0], noLabel: true});
  const ar = []; for (const x of [-0.3, 0.3]) ar.push(arrow(hz, 0.3, 0xe8392f, [x, 1.4, -0.72], [0, 1, 0], {r: 0.025}));
  return {
    rate: s => inv ? s.c / 3000 : 1,
    update(ph, dt, s) {
      s._ph = ph; const p = def ? dPhase(ph) : 0, on = p === 0;
      if (fan && s.playing && on) fan.rotation.z -= dt * 14;
      if (heat) { const k = p === 2 ? 0.6 + 0.4 * Math.sin(ph * TAU * 12) : 0; heat.material.emissive.setRGB(k, k * 0.25, 0); heat.material.emissiveIntensity = 1; }
      if (nf) ice.material.opacity = def ? (p === 0 ? 0.1 + 0.6 * (ph / 0.55) : p === 1 ? 0.7 : p === 2 ? 0.7 * (1 - (ph - 0.6) / 0.25) : 0) : 0.0;
      ice.visible = ice.material.opacity > 0.02;
      ar.forEach((a, i) => { const k = (ph * 3 + i * 0.5) % 1; a.position.y = 1.4 + k * 0.3; a.visible = on; });
    },
    info: s => {
      if (def) return ['<b>Enfriando:</b> compresor y ventilador andando; el hielo crece en el evaporador.', '<b>Corte:</b> el control apaga compresor y ventilador.', '<b>Deshielo:</b> la resistencia calienta el evaporador hasta que el bimetálico la corta.', '<b>Goteo:</b> el agua baja por la canaleta a la bandeja de evaporación.'][dPhase(s._ph ?? 0)];
      if (inv) return `Compresor a <b>${(+s.c).toLocaleString('es-AR')} rpm</b> · ${s.c > 3500 ? 'recuperando temperatura (puerta abierta o carga nueva)' : s.c < 2200 ? 'manteniendo: bajo consumo y poco ruido' : 'trabajo intermedio'}`;
      return null;
    }
  };
}

const CAM = {p: [2.6, 1.2, 4.2], t: [0, 0, 0]};
export const HEL = [
  {
    id: 'heladera', cat: 'hel', title: 'Heladera con freezer (convencional)', period: 6, build: buildFridge, views: ['ext', 'abierta', 'corte', 'despiece'], view: 'abierta', cutZ: 0.1, cam: CAM, zoom: 1.02,
    res: ['Una heladera hace el mismo ciclo que un aire acondicionado, en chico: compresor, condensador, capilar y evaporador. El calor que le saca a los alimentos sale por el condensador de atrás.',
      'En las convencionales (con escarcha) el evaporador está en las paredes del freezer y enfría por contacto. El termostato prende y apaga el compresor según la temperatura de su bulbo.',
      'Con el uso se forma hielo sobre el evaporador: aísla y baja el rendimiento. Hay que descongelarla cuando la capa supera unos 5 mm.'],
    steps: [{n: 'Compresor', d: 'Aspira el vapor frío y lo manda caliente al condensador.', f: ['compresor', 'arranque'], zoom: true}, {n: 'Condensador', d: 'Larga el calor al aire de la cocina y el gas se vuelve líquido.', f: ['condensador', 'filtro'], zoom: true}, {n: 'Capilar', d: 'Hace caer la presión del líquido.', f: ['capilar'], zoom: true}, {n: 'Evaporador', d: 'El refrigerante hierve y enfría el freezer.', f: ['evaporador'], zoom: true}, {n: 'Termostato', d: 'Corta y arranca el compresor.', f: ['control'], zoom: true}],
    fallas: [{s: 'No enfría y el compresor no arranca (hace clic)', c: 'Relé de arranque o protector térmico, o compresor trabado. Medí bobinados y consumo.', q: 'heladera'}, {s: 'El motor no corta nunca', c: 'Burletes que no sellan, condensador tapado de pelusa, termostato pegado o poco gas.', q: 'heladera'}, {s: 'Transpira el gabinete por fuera', c: 'Aislación húmeda o burlete roto en esa zona.', q: 'heladera'}],
    quiz: [{q: '¿Por dónde sale el calor de la heladera?', o: ['Por el condensador de atrás o de los costados', 'Por la puerta', 'Por el freezer'], a: 0, x: 'Por eso no hay que pegarla a la pared.'}, {q: '¿Qué hace el termostato de una heladera convencional?', o: ['Arranca y para el compresor', 'Regula el gas', 'Mueve el ventilador'], a: 0, x: 'Su bulbo siente la temperatura del evaporador.'}], mapQ: 'heladera'
  },
  {
    id: 'nofrost', cat: 'hel', title: 'Heladera no frost', period: 6, nf: true, build: buildFridge, views: ['ext', 'abierta', 'corte', 'mec', 'despiece'], view: 'abierta', cutZ: 0.1, cam: CAM, zoom: 1.02, mecDir: [0.4, 0.4, 1], mecZoom: 1.05,
    res: ['En una no frost el evaporador está escondido detrás de un panel y un ventilador reparte el aire frío. El hielo se forma sólo sobre esa serpentina, no sobre los alimentos ni las paredes.',
      'Cada tanto el control hace un deshielo automático: apaga el compresor y el ventilador y prende una resistencia debajo del evaporador. El agua baja por una canaleta a una bandeja donde se evapora.',
      'El aire baja al refrigerador por un conducto con regulador (damper). Por eso, si el freezer anda bien pero abajo no enfría, lo primero es mirar si el evaporador está tapado de hielo.'],
    steps: [{n: 'Evaporador oculto', d: 'Enfría el aire que lo atraviesa.', f: ['evaporador', 'panel'], zoom: true}, {n: 'Ventilador', d: 'Reparte el aire frío.', f: ['ventilador'], zoom: true}, {n: 'Deshielo', d: 'Resistencia y bimetálico.', f: ['resistencia', 'bimetalico'], zoom: true}, {n: 'Control', d: 'Timer o placa que alterna frío y deshielo.', f: ['control'], zoom: true}, {n: 'Drenaje', d: 'Saca el agua del deshielo.', f: ['drenaje'], zoom: true}],
    fallas: [{s: 'Freezer congela pero el refrigerador no enfría', c: 'Evaporador tapado de hielo: falla de deshielo (resistencia abierta, bimetálico, timer o placa) o damper trabado.', q: 'no frost'}, {s: 'Agua debajo de los cajones', c: 'Canaleta de drenaje tapada o congelada.', q: 'no frost'}, {s: 'Ruido de aleteo en el freezer', c: 'El ventilador roza contra hielo acumulado.', q: 'no frost'}],
    quiz: [{q: '¿Dónde se forma el hielo en una no frost?', o: ['Sobre el evaporador oculto', 'En las paredes del freezer', 'En los alimentos'], a: 0, x: 'Y se derrite solo en cada deshielo.'}, {q: '¿Qué corta la resistencia de deshielo cuando el evaporador ya se calentó?', o: ['El bimetálico', 'El capilar', 'El burlete'], a: 0, x: 'Es un termostato de seguridad pegado a la serpentina.'}], mapQ: 'no frost'
  },
  {
    id: 'deshielo', cat: 'hel', title: 'Ciclo de deshielo', period: 16, nf: true, def: true, build: buildFridge, views: ['ext', 'abierta'], view: 'abierta', cam: {p: [0.5, 1.4, 3.0], t: [0, 0.95, -0.3]}, zoom: 0.5,
    res: ['El deshielo automático es una secuencia de cuatro tiempos: enfriar, cortar, calentar y gotear. Miralo pasar en el modelo: el hielo crece, se derrite y el agua sale por la canaleta.',
      'El control (timer o placa) cuenta horas de compresor, típicamente entre 6 y 12. Entonces corta el frío y prende la resistencia hasta que el bimetálico detecta que la serpentina superó unos 5 a 10 °C.',
      'Después de calentar hay unos minutos de goteo para que escurra toda el agua antes de volver a enfriar.'],
    steps: [{n: 'Enfriando', d: 'Compresor y ventilador funcionan. El hielo crece sobre la serpentina.', ph: [0, 0.55], f: ['evaporador', 'ventilador']}, {n: 'Corte', d: 'El control apaga el frío.', ph: [0.55, 0.6], f: ['control']}, {n: 'Calentamiento', d: 'La resistencia derrite el hielo hasta que corta el bimetálico.', ph: [0.6, 0.85], f: ['resistencia', 'bimetalico']}, {n: 'Goteo', d: 'El agua baja por la canaleta.', ph: [0.85, 1], f: ['drenaje']}],
    fallas: [{s: 'Resistencia abierta', c: 'Medí continuidad: de vidrio suelen tener decenas de ohms. Abierta = no hay deshielo.', q: 'no frost'}, {s: 'Bimetálico abierto en frío', c: 'A temperatura de freezer tiene que estar cerrado. Si está abierto, la resistencia nunca calienta.', q: 'no frost'}, {s: 'Timer trabado en deshielo', c: 'La heladera no enfría nada y la resistencia queda prendida. Girá el timer a mano para probar.', q: 'no frost'}],
    quiz: [{q: '¿Qué se apaga durante el deshielo?', o: ['Compresor y ventilador', 'Sólo la luz', 'Nada'], a: 0, x: 'Y se prende la resistencia.'}, {q: '¿Para qué es el tiempo de goteo?', o: ['Para que escurra el agua antes de volver a enfriar', 'Para cargar gas', 'Para enfriar la resistencia'], a: 0, x: 'Si no, el agua se congela otra vez en la canaleta.'}], mapQ: 'no frost'
  },
  {
    id: 'heladera-inverter', cat: 'hel', title: 'Heladera inverter', period: 6, nf: true, inv: true, build: buildFridge, views: ['ext', 'abierta', 'corte', 'despiece'], view: 'abierta', cutZ: 0.1, cam: CAM, zoom: 1.02,
    control: {type: 'range', label: 'Velocidad del compresor', min: 1600, max: 4500, step: 100, val: 2200, read: v => `<b>${(+v).toLocaleString('es-AR')} rpm</b>`},
    res: ['En una heladera inverter el compresor no se prende y se apaga: cambia de velocidad. Después de abrir la puerta o cargar alimentos acelera; cuando llega a la temperatura, baja y se queda girando despacio.',
      'Así consume menos, hace menos ruido y la temperatura adentro varía menos. Una placa propia arma la alimentación del motor del compresor.',
      'Para diagnosticar se mira la placa: tensión de entrada, señal de la placa principal y los tres cables al compresor. Un compresor inverter no se prueba conectándolo directo a 220 V.'],
    steps: [{n: 'Compresor inverter', d: 'Motor de imanes permanentes de velocidad variable.', f: ['compresor'], zoom: true}, {n: 'Placa del compresor', d: 'Regula la velocidad según lo que pida el control.', f: ['arranque', 'control'], zoom: true}, {n: 'Ciclo', d: 'El resto es igual a una no frost.', f: ['condensador', 'capilar', 'evaporador'], zoom: true}],
    fallas: [{s: 'No arranca y la placa del compresor parpadea un código', c: 'Leé el código del fabricante: puede ser bloqueo del compresor, falta de señal o falla de la placa.', q: 'heladera'}, {s: 'Compresor “intenta” y se detiene', c: 'Placa del inverter o compresor trabado. Medí resistencia entre los tres bornes: deben ser iguales.', q: 'heladera'}],
    quiz: [{q: '¿Qué hace un compresor inverter cuando la heladera ya está fría?', o: ['Baja la velocidad y sigue andando', 'Se apaga siempre', 'Acelera'], a: 0, x: 'Mantiene la temperatura con poco consumo.'}, {q: '¿Se puede probar un compresor inverter conectándolo directo a 220 V?', o: ['No', 'Sí', 'Sólo en verano'], a: 0, x: 'Necesita la placa que arma su alimentación.'}], mapQ: 'heladera'
  }
];
