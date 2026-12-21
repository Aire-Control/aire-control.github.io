// Aire Control · Simulador: lecciones de compresores (modelos propios)
import {THREE, V3, TAU, C, mat, mk, cyl, box, sph, tor, ring, can, pipe, spring, arrow, stateColor} from './sim-kit.js';

/* ---------- piezas comunes ---------- */
export function shellCan(K, R, H, o = {}) {
  const g = K.part('carcasa', 'Carcasa hermética', 'Envase de acero soldado que encierra motor y bomba. Adentro hay gas de succión o de descarga según el diseño, y abajo queda el aceite.', {shell: true, ex: o.ex || [0, 0, -3.2]});
  can(g, R, H, o.col || C.sh, [0, 0, 0], {m: 0.45, r: 0.45});
  for (const a of [0.8, 2.4, 4.0]) box(g, 0.5, 0.06, 0.18, C.shL, [Math.cos(a) * (R + 0.08), -H / 2 - R * 0.3, Math.sin(a) * (R + 0.08)], -a);
  return g;
}
export function terminals(K, par, p, n = 3, names) {
  const g = K.part('bornera', 'Bornera', names || 'Pasamuros de vidrio con tres terminales: común (C), arranque (S) y marcha (R). Por acá entra la corriente al motor sin perder hermeticidad.', {parent: par, p, mech: true, ex: [0, 0.5, 0]});
  cyl(g, 0.22, 0.08, C.gr, [0, 0, 0], 0, {m: 0.6});
  for (let i = 0; i < n; i++) { const a = i / n * TAU; cyl(g, 0.03, 0.2, C.cu, [Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1], 0, {m: 0.8, r: 0.25}); }
  box(g, 0.5, 0.18, 0.4, C.blk, [0, 0.2, 0], 0, {op: 0.35});
  return g;
}

/* ---------- compresor rotativo (pistón rodante) ---------- */
export function buildRotary(K, st, o = {}) {
  const e = 0.17, Rb = 0.55, Rr = 0.38, yc = -0.75, inv = !!o.inv;
  const sh = shellCan(K, 1, 2.4);
  terminals(K, sh, [-0.42, 1.52, 0.35], 3, inv ? 'Tres terminales U, V y W: llegan las tres fases que arma la placa inverter. No hay capacitor ni relé de arranque.' : undefined).rotation.set(0.25, 0, -0.25);
  const dg = K.part('descarga', 'Tubo de descarga', 'Sale por arriba: lleva el gas caliente a alta presión hacia el condensador (o a la válvula de 4 vías).', {parent: sh, mech: true, ex: [0, 0.9, 0]});
  pipe(dg, [[0, 1.6, 0], [0, 2.35, 0], [0.5, 2.35, 0]], 0.07, C.cu);
  // acumulador
  const ax = 1.42, az = 0.42;
  const ac = K.part('acumulador', 'Acumulador de succión', 'Botella al costado del compresor. Atrapa gotas de líquido y aceite que vuelven por la succión para que no lleguen al cilindro.', {mech: true, ex: [1.4, 0, 0.4]});
  can(ac, 0.36, 1.1, 0x3a444e, [ax, 0.25, az], {m: 0.4});
  pipe(ac, [[ax, 1.0, az], [ax, 1.6, az], [ax + 0.4, 1.6, az]], 0.065, C.cu);
  for (const y of [-0.05, 0.55]) tor(ac, 0.37, 0.03, C.blk, [ax, y, az], [Math.PI / 2, 0, 0]);
  const su = K.part('succion', 'Entrada de succión', 'Caño que une el acumulador con el cilindro. Entra el vapor frío que vuelve del evaporador.', {mech: true, ex: [1.0, 0, 0.3]});
  const sa = 0.35;
  pipe(su, [[ax, -0.3, az], [ax, yc, az], [1.0 * Math.cos(sa), yc, 1.0 * Math.sin(sa)], [0.86 * Math.cos(sa), yc, 0.86 * Math.sin(sa)]], 0.06, C.cu);
  // motor
  const stt = K.part('estator', inv ? 'Estator trifásico' : 'Estator (bobinado)', inv ? 'Bobinas de cobre en tres fases. La placa las alimenta en secuencia y arma un campo magnético que gira a la velocidad que pide.' : 'Paquete de chapas con bobinas de cobre. Al recibir corriente arma el campo magnético que hace girar al rotor.', {mech: true, cut: true, ex: [0, 1.1, 0]});
  ring(stt, 0.95, 0.52, 0.8, C.stD, [0, 0.45, 0], 0, {m: 0.6});
  const coils = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; const c = mk(new THREE.TorusGeometry(0.1, 0.045, 8, 16), C.cu, {m: 0.7, r: 0.3, em: 0x000000, ei: 0}); c.position.set(Math.cos(a) * 0.7, 0.9, Math.sin(a) * 0.7); c.rotation.set(Math.PI / 2, 0, a); c.scale.set(1.2, 0.8, 0.7); stt.add(c); coils.push(c); const d = c.clone(); d.material = c.material; d.position.y = -0.02; stt.add(d); }
  const rot = K.part('rotor', inv ? 'Rotor de imanes' : 'Rotor', inv ? 'Lleva imanes permanentes adentro. Sigue al campo del estator sin resbalar, por eso la velocidad depende sólo de la frecuencia.' : 'Cilindro de chapas con barras de aluminio (jaula de ardilla). Gira arrastrado por el campo del estator y mueve el eje.', {cut: true, mech: true, ex: [-1.7, 1.2, 0]});
  const rg = new THREE.Group(); rot.add(rg);
  cyl(rg, 0.48, 0.78, C.st, [0, 0.45, 0], 0, {m: 0.55});
  if (inv) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; box(rg, 0.06, 0.74, 0.32, i % 2 ? 0xc0392b : 0x2e6bd6, [Math.cos(a) * 0.36, 0.45, Math.sin(a) * 0.36], -a); }
  else for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; box(rg, 0.05, 0.8, 0.05, C.al, [Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45], -a); }
  ring(rg, 0.48, 0.3, 0.05, C.al, [0, 0.86, 0]); ring(rg, 0.48, 0.3, 0.05, C.al, [0, 0.04, 0]);
  // eje
  const ej = K.part('eje', 'Eje con excéntrica', 'Une el rotor con la bomba. En la parte de abajo tiene una leva corrida del centro: al girar, empuja el rodillo contra la pared del cilindro.', {ex: [-3.0, 0.4, 0]});
  const eg = new THREE.Group(); ej.add(eg);
  cyl(eg, 0.1, 2.05, C.mag, [0, 0.0, 0], 0, {m: 0.8, r: 0.2});
  cyl(eg, 0.2, 0.28, C.mag, [e, yc, 0], 0, {m: 0.8, r: 0.2});
  cyl(eg, 0.035, 0.4, C.oil, [0, -1.15, 0], 0, {em: C.oil, ei: 0.2});
  // bomba
  const cy = K.part('cilindro', 'Cilindro', 'Bloque con un agujero redondo donde trabaja el rodillo. Tiene la ranura de la paleta, la boca de succión y la de descarga.', {cut: true, ex: [0, 0, 0]});
  ring(cy, 0.86, Rb, 0.3, 0x7d8a96, [0, yc, 0], 0, {m: 0.55});
  const ro = K.part('rodillo', 'Rodillo (pistón rodante)', 'Anillo templado montado en la excéntrica. Rueda pegado a la pared del cilindro y va empujando el gas hacia la descarga.', {ex: [0, 0, 1.3]});
  const rr = ring(ro, Rr, 0.2, 0.28, 0xb9c3cc, [e, yc, 0], 0, {m: 0.7, r: 0.25});
  const pa = K.part('paleta', 'Paleta', 'Lámina que se desliza en una ranura y apoya siempre sobre el rodillo. Separa la zona de succión de la de compresión.', {ex: [1.2, 0, 0]});
  const vane = box(pa, 0.3, 0.27, 0.06, 0xe0e6ea, [0.7, yc, 0], 0, {m: 0.7, r: 0.25});
  const rs = K.part('resorte', 'Resorte de paleta', 'Empuja la paleta contra el rodillo, sobre todo al arrancar, cuando todavía no hay diferencia de presión que la apriete.', {ex: [1.9, 0, 0]});
  const spg = new THREE.Group(); rs.add(spg);
  spring(spg, 0.035, 1, 6, 0.008, C.yel, [0, 0, 0], 'x'); spg.position.set(0.86, yc, 0);
  const cs = K.part('cojsup', 'Cojinete superior', 'Tapa de arriba del cilindro. Sostiene el eje y lleva la válvula de descarga.', {mech: true, cut: true, ex: [0, 0.75, 0]});
  ring(cs, 0.66, 0.1, 0.1, 0x8794a0, [0, yc + 0.2, 0], 0, {m: 0.55}); ring(cs, 0.22, 0.1, 0.28, 0x8794a0, [0, yc + 0.38, 0]);
  const ci = K.part('cojinf', 'Cojinete inferior', 'Tapa de abajo del cilindro. Guía el eje y cierra la cámara.', {mech: true, cut: true, ex: [0, -0.7, 0]});
  ring(ci, 0.66, 0.1, 0.1, 0x8794a0, [0, yc - 0.2, 0], 0, {m: 0.55}); ring(ci, 0.2, 0.1, 0.2, 0x8794a0, [0, yc - 0.33, 0]);
  const va = K.part('valvula', 'Válvula de descarga', 'Lengüeta de acero fino sobre la boca de descarga. Se abre sola cuando la presión del cilindro supera a la de la carcasa.', {mech: true, ex: [0, 1.05, 0.4]});
  const da = -0.42, dp = [0.45 * Math.cos(da), yc + 0.255, 0.45 * Math.sin(da)];
  const vg = new THREE.Group(); vg.position.set(...dp); vg.rotation.y = -da + Math.PI / 2; va.add(vg);
  const reed = box(vg, 0.05, 0.012, 0.28, 0x34495e, [0, 0, -0.14], 0, {m: 0.7}); const rp = new THREE.Group(); vg.add(rp); rp.add(reed); reed.position.set(0, 0, -0.14);
  box(vg, 0.07, 0.03, 0.06, C.stD, [0, 0.02, -0.27]);
  const si = K.part('silenciador', 'Silenciador de descarga', 'Cúpula sobre el cojinete superior. Amortigua los golpes de presión de cada descarga y baja el ruido.', {mech: true, cut: true, ex: [0, 1.25, 0]});
  const sd = mk(new THREE.SphereGeometry(0.66, 32, 10, 0, TAU, 0, Math.PI / 2), 0x9aa6b2, {m: 0.6, op: 0.85}); sd.scale.y = 0.32; sd.position.y = yc + 0.25; si.add(sd);
  const ac2 = K.part('aceite', 'Aceite', 'Queda en el fondo. El eje es hueco y lo sube por centrifugado para lubricar cojinetes, rodillo y paleta.', {mech: true, cut: true, ex: [0, -0.9, 0]});
  const oil = mk(new THREE.CylinderGeometry(0.9, 0.9, 0.18, 40), C.oil, {op: 0.55, em: C.oil, ei: 0.15}); oil.position.y = -1.28; oil.scale.set(1, 1, 1); ac2.add(oil);
  // cámara de gas (lunas de succión y compresión)
  const cam = K.part('camara', 'Cámara de compresión', 'Espacio en forma de media luna entre rodillo y cilindro. La paleta la divide: de un lado entra gas, del otro se comprime.', {ex: [0, 0, 0]});
  const NA = 72, NR = 2, gm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}), NA * NR);
  gm.userData.keep = true; cam.add(gm);
  // flujos
  const dpos = [0.45 * Math.cos(da), yc + 0.3, 0.45 * Math.sin(da)];
  K.flow([{pts: [[ax + 0.4, 1.6, az], [ax, 1.6, az], [ax, -0.3, az], [ax, yc, az], [Math.cos(sa), yc, Math.sin(sa)], [0.5 * Math.cos(sa), yc, 0.5 * Math.sin(sa)]], s: [3, 3]}], {r: 0.04, v: 0.7});
  K.flow([{pts: [dpos, [dpos[0], yc + 0.45, dpos[2]], [0.74, -0.2, -0.1], [0.74, 1.15, -0.1], [0, 1.4, 0], [0, 2.35, 0], [0.5, 2.35, 0]], s: [0.2, 0]}], {r: 0.04, v: 1.1});
  const M = new THREE.Matrix4(), col = new THREE.Color();
  return {
    rate: inv ? s => s.c / 50 : undefined,
    update(ph, dt, s) {
      const th = ph * TAU, ex = e * Math.cos(th), ez = e * Math.sin(th);
      eg.rotation.y = -th; rg.rotation.y = -th;
      rr.position.set(ex, yc, ez);
      const tip = ex + Math.sqrt(Rr * Rr - ez * ez);
      vane.position.x = tip + 0.15;
      spg.scale.x = (0.98 - (tip + 0.3)) / 1; spg.position.x = tip + 0.3;
      rp.rotation.x = ph > 0.78 ? -Math.sin((ph - 0.78) / 0.22 * Math.PI) * 0.45 : 0;
      // gas
      let k = 0;
      for (let i = 0; i < NA; i++) {
        const phi = (i + 0.5) / NA * TAU, ux = Math.cos(phi), uz = Math.sin(phi), d = ux * ex + uz * ez;
        const t = d + Math.sqrt(Math.max(0, Rr * Rr - e * e + d * d));
        const behind = phi < th; // entre paleta y contacto: succión
        let sv = behind ? 3 : 3 - 3 * Math.pow(th / TAU, 1.6);
        if (!behind && ph > 0.8) sv = 0;
        stateColor(sv, col);
        for (let j = 0; j < NR; j++) {
          const r = t + (Rb - t) * (j + 1) / (NR + 1), vis = Rb - t > 0.03 && Math.abs(phi - th) > 0.08;
          M.makeScale(vis ? 1 : 0, vis ? 1 : 0, vis ? 1 : 0); M.setPosition(ux * r, yc, uz * r);
          gm.setMatrixAt(k, M); gm.setColorAt(k, col); k++;
        }
      }
      gm.instanceMatrix.needsUpdate = true; gm.instanceColor.needsUpdate = true;
      if (inv) coils.forEach((c, i) => { const a = Math.cos(th * 2 - i / 9 * TAU * 2); const on = Math.max(0, a); c.material.emissive.setRGB(on * 0.9, on * 0.45, 0); c.material.emissiveIntensity = 1; });
    }
  };
}

/* ---------- compresor a pistón ---------- */
function buildPiston(K, st) {
  const x0 = -0.3, yp = 0.5, r = 0.13, L = 0.55;
  const sh = shellCan(K, 1.15, 1.0, {ex: [0, 0, -3.4]});
  terminals(K, sh, [-1.17, -0.1, 0.0]).rotation.set(0, 0, Math.PI / 2);
  const tu = K.part('tubos', 'Tubos de servicio', 'Tres caños soldados a la carcasa: succión (el más grueso), descarga y el de proceso, por donde se hace vacío y se carga gas.', {parent: sh, mech: true, ex: [0, 0.6, 0]});
  pipe(tu, [[0.5, 0.95, 0.4], [0.5, 1.5, 0.4]], 0.065, C.cu); pipe(tu, [[0.15, 1.0, 0.55], [0.15, 1.45, 0.55]], 0.045, C.cu); pipe(tu, [[0.75, 0.85, 0.25], [0.75, 1.4, 0.25]], 0.04, C.cu);
  const sus = K.part('suspension', 'Resortes de suspensión', 'El conjunto motor-bomba cuelga de cuatro resortes adentro de la carcasa, así la vibración casi no pasa afuera.', {mech: true, ex: [0, -0.7, 0]});
  for (const [x, z] of [[-0.75, -0.45], [0.55, -0.45], [-0.75, 0.45], [0.55, 0.45]]) spring(sus, 0.07, 0.25, 5, 0.012, C.blk, [x, -0.82, z]);
  const stt = K.part('estator', 'Estator (bobinado)', 'Bobinado de arranque y de marcha. El relé o el PTC conectan el de arranque sólo un instante para que el motor arranque girando hacia el lado correcto.', {mech: true, cut: true, ex: [0, -1.2, 0]});
  ring(stt, 0.78, 0.38, 0.5, C.stD, [x0, -0.3, 0], 0, {m: 0.6}); tor(stt, 0.58, 0.1, C.cu, [x0, -0.02, 0], [Math.PI / 2, 0, 0], {m: 0.7}); tor(stt, 0.58, 0.1, C.cu, [x0, -0.58, 0], [Math.PI / 2, 0, 0], {m: 0.7});
  const rot = K.part('rotor', 'Rotor', 'Jaula de ardilla fijada al cigüeñal. Gira a unas 2900 rpm con red de 50 Hz.', {cut: true, ex: [0, -2.0, 0]});
  const rg = new THREE.Group(); rg.position.x = x0; rot.add(rg); cyl(rg, 0.36, 0.48, C.st, [0, -0.3, 0], 0, {m: 0.55});
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; box(rg, 0.04, 0.5, 0.04, C.al, [Math.cos(a) * 0.34, -0.3, Math.sin(a) * 0.34], -a); }
  const bl = K.part('bloque', 'Bloque (cárter)', 'Pieza de fundición que sostiene todo: el cojinete del cigüeñal arriba del motor y el cilindro de costado.', {mech: true, cut: true, ex: [0, 0.2, -1.1]});
  box(bl, 1.25, 0.12, 0.9, 0x7a8692, [x0 + 0.25, 0.12, 0]); ring(bl, 0.17, 0.07, 0.4, 0x7a8692, [x0, 0.3, 0]);
  const cil = K.part('cilindro', 'Cilindro', 'Tubo mecanizado donde corre el pistón. Al frente lo cierra la placa de válvulas.', {cut: true, ex: [0, 0.3, 0]});
  ring(cil, 0.24, 0.165, 0.5, 0x8a96a2, [0.3, yp, 0], [0, 0, Math.PI / 2], {m: 0.55});
  const cg = K.part('ciguenal', 'Cigüeñal', 'Eje con un muñón corrido del centro. Convierte el giro del motor en el ir y venir del pistón.', {ex: [-1.6, 0.6, 0]});
  const cgg = new THREE.Group(); cgg.position.x = x0; cg.add(cgg);
  cyl(cgg, 0.07, 1.25, C.mag, [0, -0.05, 0], 0, {m: 0.8, r: 0.2}); cyl(cgg, 0.17, 0.06, C.mag, [0, 0.42, 0], 0, {m: 0.8}); cyl(cgg, 0.055, 0.16, C.mag, [r, 0.5, 0], 0, {m: 0.8});
  box(cgg, 0.14, 0.06, 0.2, C.st, [-0.13, 0.42, 0]);
  const bi = K.part('biela', 'Biela', 'Barra que une el muñón del cigüeñal con el perno del pistón.', {ex: [0, 0.9, 0.9]});
  const bg = new THREE.Group(); bi.add(bg); box(bg, L, 0.05, 0.07, 0xb8c2cb, [L / 2, 0, 0], 0, {m: 0.7}); ring(bg, 0.08, 0.05, 0.07, 0xb8c2cb, [0, 0, 0], [0, 0, 0]);
  const pi = K.part('piston', 'Pistón', 'Va y viene dentro del cilindro: al retroceder aspira gas, al avanzar lo comprime contra la placa de válvulas.', {cut: true, ex: [0.5, 0.9, 0.9]});
  const pg = new THREE.Group(); pi.add(pg); cyl(pg, 0.16, 0.2, 0xdde3e8, [0, 0, 0], [0, 0, Math.PI / 2], {m: 0.75, r: 0.25});
  const pv = K.part('placa', 'Placa de válvulas', 'Disco que cierra el cilindro. Tiene la lengüeta de succión de un lado y la de descarga del otro.', {cut: true, ex: [1.0, 0.3, 0]});
  box(pv, 0.04, 0.42, 0.42, 0x5d6873, [0.57, yp, 0], 0, {m: 0.6});
  const vs = K.part('vsuc', 'Válvula de succión', 'Lengüeta del lado del cilindro. Se abre hacia adentro cuando el pistón retrocede y baja la presión.', {ex: [0.8, 0.6, 0.4]});
  const vsg = new THREE.Group(); vsg.position.set(0.545, yp - 0.07, 0.06); vs.add(vsg); box(vsg, 0.012, 0.09, 0.14, 0x2a7bc4, [0, -0.045, 0], 0, {m: 0.6, em: 0x2a7bc4, ei: 0.2});
  const vd = K.part('vdes', 'Válvula de descarga', 'Lengüeta del lado de la tapa. Se abre hacia afuera cuando la presión del cilindro supera la de descarga.', {ex: [1.4, 0.6, -0.4]});
  const vdg = new THREE.Group(); vdg.position.set(0.595, yp + 0.07, -0.06); vd.add(vdg); box(vdg, 0.012, 0.09, 0.14, 0xc0392b, [0, 0.045, 0], 0, {m: 0.6, em: 0xc0392b, ei: 0.2});
  const ta = K.part('tapa', 'Tapa de cilindro', 'Cámara sobre la placa de válvulas que separa el gas que entra del que sale.', {mech: true, cut: true, ex: [1.6, 0.3, 0]});
  box(ta, 0.14, 0.42, 0.42, 0x6b7783, [0.66, yp, 0], 0, {op: 0.8});
  const ms = K.part('silsuc', 'Silenciador de succión', 'Caja plástica que recibe el gas de succión y lo lleva a la tapa con menos ruido.', {mech: true, ex: [0.6, 0.4, 1.4]});
  box(ms, 0.3, 0.3, 0.3, 0x30363c, [0.55, yp + 0.1, 0.48], 0, {r: 0.8});
  const ac = K.part('aceite', 'Aceite', 'Abajo de todo. El cigüeñal tiene una bombita en la punta que lo sube por un canal.', {mech: true, cut: true, ex: [0, -1.6, 0]});
  const oil = mk(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 40), C.oil, {op: 0.55, em: C.oil, ei: 0.15}); oil.position.y = -0.62; ac.add(oil);
  const gas = K.part('gas', 'Gas en el cilindro', 'El color muestra el estado: azul cuando entra frío, naranja y rojo a medida que se comprime y se calienta.', {ex: [0, 0, 0]});
  const gv = mk(new THREE.CylinderGeometry(0.15, 0.15, 1, 24), 0x1f63d6, {op: 0.7, em: 0x1f63d6, ei: 0.5}); gv.rotation.z = Math.PI / 2; gv.userData.keep = true; gas.add(gv);
  K.flow([{pts: [[0.5, 1.5, 0.4], [0.5, 0.9, 0.48], [0.55, yp + 0.1, 0.48], [0.66, yp, 0.12]], s: [3, 3]}], {r: 0.035, v: 0.5, cond: s => s.ph < 0.5});
  K.flow([{pts: [[0.66, yp, -0.12], [0.7, yp + 0.3, -0.3], [0.15, 0.9, 0.55], [0.15, 1.45, 0.55]], s: [0, 0]}], {r: 0.035, v: 0.7, cond: s => s.ph > 0.86});
  const col = new THREE.Color();
  return {
    update(ph) {
      const th = ph * TAU, cx = r * Math.cos(th), cz = r * Math.sin(th);
      cgg.rotation.y = -th;
      const xp = x0 + cx + Math.sqrt(L * L - cz * cz);
      pg.position.set(xp, yp, 0);
      bg.position.set(x0 + cx, yp, cz); bg.rotation.y = Math.atan2(cz, xp - (x0 + cx));
      const face = xp + 0.1, len = 0.555 - face; gv.scale.y = Math.max(0.01, len); gv.position.set(face + len / 2, yp, 0);
      // estado del gas
      let s; if (ph < 0.5) s = 3; else if (ph < 0.86) s = 3 - 2.6 * (ph - 0.5) / 0.36; else s = 0;
      stateColor(s, col); gv.material.color.copy(col); gv.material.emissive.copy(col);
      vsg.rotation.z = ph > 0.03 && ph < 0.47 ? 0.5 * Math.sin((ph - 0.03) / 0.44 * Math.PI) : 0;
      vdg.rotation.z = ph > 0.86 ? -0.55 * Math.sin((ph - 0.86) / 0.14 * Math.PI) : 0;
    }
  };
}

/* ---------- compresor scroll ---------- */
function spiralGeo(b, t, f0, f1, h, rot = 0) {
  const sh = new THREE.Shape(), N = 160;
  for (let i = 0; i <= N; i++) { const f = f0 + (f1 - f0) * i / N, rr = b * f + t / 2; const v = [Math.cos(f + rot) * rr, Math.sin(f + rot) * rr]; i ? sh.lineTo(...v) : sh.moveTo(...v); }
  for (let i = N; i >= 0; i--) { const f = f0 + (f1 - f0) * i / N, rr = b * f - t / 2; sh.lineTo(Math.cos(f + rot) * rr, Math.sin(f + rot) * rr); }
  const g = new THREE.ExtrudeGeometry(sh, {depth: h, bevelEnabled: false, curveSegments: 4});
  g.rotateX(-Math.PI / 2); return g;
}
function buildScroll(K, st) {
  const b = 0.28 / TAU, t = 0.045, ro = Math.PI * b - t, f0 = 1.2, f1 = 6.4 * Math.PI, h = 0.3, ys = 0.75;
  const sh = shellCan(K, 1.05, 2.5, {ex: [0, 0, -3.4]});
  terminals(K, sh, [1.06, 0.2, 0.0]).rotation.set(0, 0, -Math.PI / 2);
  const tu = K.part('tubos', 'Succión y descarga', 'La succión entra por el costado, al cuerpo del compresor. La descarga sale por arriba, desde la cámara de alta.', {parent: sh, mech: true, ex: [0, 0.6, 0]});
  pipe(tu, [[0, 1.7, 0], [0, 2.4, 0], [0.5, 2.4, 0]], 0.065, C.cu); pipe(tu, [[-1.05, -0.1, 0], [-1.6, -0.1, 0]], 0.08, C.cu);
  const sep = K.part('separador', 'Separador de alta', 'Chapa que divide la carcasa: arriba queda el gas de descarga caliente, abajo el de succión.', {mech: true, cut: true, ex: [0, 1.7, 0]});
  cyl(sep, 1.02, 0.04, 0x6b7783, [0, 1.28, 0]);
  const fx = K.part('fija', 'Espiral fija', 'Espiral tallada en la tapa superior, quieta. En el centro tiene la boca de descarga.', {cut: true, ex: [0, 1.4, 0]});
  const fixed = mk(spiralGeo(b, t, f0, f1, h), 0xa9b5c0, {m: 0.6, r: 0.35}); fixed.position.y = ys; fx.add(fixed);
  const tp = K.part('tapa', 'Tapa con boca de descarga', 'Placa de arriba de la espiral fija. El agujero del centro es la descarga: por ahí sale el gas comprimido a la cámara de alta.', {mech: true, cut: true, ex: [0, 2.1, 0]});
  cyl(tp, 1.0, 0.1, 0x8f9ba6, [0, ys + h + 0.05, 0], 0, {m: 0.6}); cyl(tp, 0.06, 0.12, C.red, [0, ys + h + 0.12, 0], 0, {em: C.red, ei: 0.4});
  const ob = K.part('orbitante', 'Espiral orbitante', 'Igual a la fija pero dada vuelta. No gira: describe un círculo chico (órbita) y así las bolsas de gas se van cerrando hacia el centro.', {cut: true, ex: [0, -0.1, 1.6]});
  const og = new THREE.Group(); ob.add(og);
  const orb = mk(spiralGeo(b, t, f0, f1, h, Math.PI), 0xd8a55a, {m: 0.55, r: 0.35}); orb.position.y = ys; og.add(orb);
  cyl(og, 0.95, 0.08, 0xd8a55a, [0, ys - 0.04, 0], 0, {m: 0.55}); cyl(og, 0.16, 0.2, 0xd8a55a, [0, ys - 0.18, 0]);
  const ol = K.part('oldham', 'Anillo Oldham', 'Anillo con chavetas en cruz. Deja que la espiral orbite pero le impide girar sobre sí misma.', {ex: [0, -0.5, 2.2]});
  const olg = new THREE.Group(); ol.add(olg); ring(olg, 0.88, 0.75, 0.05, 0x9b59b6, [0, ys - 0.12, 0]);
  for (const a of [0, Math.PI]) box(olg, 0.12, 0.08, 0.12, 0x9b59b6, [Math.cos(a) * 0.82, ys - 0.06, 0]); for (const a of [1, -1]) box(olg, 0.12, 0.08, 0.12, 0x9b59b6, [0, ys - 0.18, a * 0.82]);
  const cu = K.part('cuerpo', 'Cuerpo principal', 'Soporte que aguanta la espiral orbitante y el cojinete de arriba del eje.', {mech: true, cut: true, ex: [0, 0.5, -1.6]});
  ring(cu, 1.0, 0.18, 0.18, 0x6f7b87, [0, ys - 0.38, 0], 0, {m: 0.55});
  const stt = K.part('estator', 'Estator', 'Motor eléctrico en el medio de la carcasa, enfriado por el gas de succión que pasa a su alrededor.', {mech: true, cut: true, ex: [0, -1.1, -1.4]});
  ring(stt, 0.98, 0.5, 0.95, C.stD, [0, -0.45, 0], 0, {m: 0.6}); tor(stt, 0.72, 0.13, C.cu, [0, 0.07, 0], [Math.PI / 2, 0, 0]); tor(stt, 0.72, 0.13, C.cu, [0, -0.97, 0], [Math.PI / 2, 0, 0]);
  const rot = K.part('rotor', 'Rotor', 'Gira con el eje. En los scroll grandes es de jaula de ardilla; en los inverter, de imanes.', {cut: true, ex: [0, -1.9, 0]});
  const rg = new THREE.Group(); rot.add(rg); cyl(rg, 0.46, 0.9, C.st, [0, -0.45, 0], 0, {m: 0.55});
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; box(rg, 0.04, 0.92, 0.04, C.al, [Math.cos(a) * 0.44, -0.45, Math.sin(a) * 0.44], -a); }
  const ej = K.part('eje', 'Eje excéntrico', 'Arriba termina en un muñón corrido del centro que arrastra a la espiral orbitante. Lleva contrapesos para no vibrar.', {ex: [-1.9, 0.3, 0]});
  const eg = new THREE.Group(); ej.add(eg); cyl(eg, 0.1, 2.2, C.mag, [0, -0.35, 0], 0, {m: 0.8, r: 0.2}); cyl(eg, 0.08, 0.22, C.mag, [ro, ys - 0.3, 0]); box(eg, 0.3, 0.12, 0.25, C.st, [-0.25, ys - 0.62, 0]);
  const ac = K.part('aceite', 'Aceite', 'En el fondo. Sube por el eje para lubricar el muñón y el anillo Oldham.', {mech: true, cut: true, ex: [0, -1.4, 0]});
  const oil = mk(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 40), C.oil, {op: 0.55, em: C.oil, ei: 0.15}); oil.position.y = -1.3; ac.add(oil);
  const ga = K.part('bolsas', 'Bolsas de gas', 'Cada bolsa nace afuera con gas frío (azul) y viaja hacia el centro achicándose: se comprime y se calienta (rojo).', {ex: [0, 0, 0]});
  const NP = 90, gm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}), NP * 2); gm.userData.keep = true; ga.add(gm);
  K.flow([{pts: [[-1.6, -0.1, 0], [-0.95, -0.1, 0], [-0.8, 0.2, 0.3], [-0.85, ys + 0.15, 0.4]], s: [3, 3]}], {r: 0.035, v: 0.6});
  K.flow([{pts: [[0, ys + h + 0.1, 0], [0, 1.45, 0], [0, 2.4, 0], [0.5, 2.4, 0]], s: [0, 0]}], {r: 0.035, v: 0.8});
  const M = new THREE.Matrix4(), col = new THREE.Color();
  return {
    update(ph) {
      const th = ph * TAU, ox = ro * Math.cos(th), oz = ro * Math.sin(th);
      og.position.set(ox, 0, -oz); eg.rotation.y = th; rg.rotation.y = -th;
      olg.position.set(ox, 0, 0);
      let k = 0;
      for (const fam of [0.5, 1.5]) for (let i = 0; i < NP; i++) {
        const span = f1 - f0 - Math.PI * 2;
        let f = f0 + Math.PI + (((i / NP) * span - th + span * 10) % span);
        const rr = b * (f + Math.PI * fam), fx2 = Math.cos(f) * rr + ox / 2, fz2 = Math.sin(f) * rr;
        const u = (f - f0 - Math.PI) / span;
        stateColor(3 - 3 * Math.pow(1 - u, 1.4), col);
        M.makeTranslation(fx2, ys + h / 2, -fz2 + (-oz) / 2); gm.setMatrixAt(k, M); gm.setColorAt(k, col); k++;
      }
      gm.instanceMatrix.needsUpdate = true; gm.instanceColor.needsUpdate = true;
    }
  };
}

const FALLAS_COMP = [
  {s: 'El compresor zumba y no arranca, salta el protector térmico', c: 'Revisá el capacitor de marcha (o el relé/PTC en heladeras) y la tensión en bornes durante el arranque. Si todo da bien, medí resistencias de bobinado: puede estar trabado mecánicamente.', q: 'compresor'},
  {s: 'Arranca y corta a los pocos minutos', c: 'Puede ser recalentamiento por falta de gas (el vapor de succión no lo enfría), condensador sucio o ventilador exterior parado. Controlá presiones y temperatura de la carcasa.', q: 'compresor'},
  {s: 'Hace ruido metálico o golpeteo', c: 'Retorno de líquido, falta de aceite o desgaste interno. Revisá sobrecalentamiento en la succión antes de culpar al compresor.', q: 'ruido'},
  {s: 'Bornes a masa', c: 'Con el equipo desenergizado, medí aislación entre cada terminal y la carcasa. Cualquier continuidad a masa significa compresor dañado.'}
];

export const COMP = [
  {
    id: 'piston', cat: 'comp', title: 'Compresor a pistón', period: 3,
    res: ['Es el más antiguo y todavía el más común en heladeras y freezers. Un motor eléctrico hace girar un cigüeñal, y una biela convierte ese giro en el ir y venir de un pistón dentro de un cilindro.',
      'Cada vuelta tiene dos tiempos: cuando el pistón retrocede entra vapor frío por la válvula de succión; cuando avanza, lo comprime y lo empuja por la válvula de descarga hacia el condensador.',
      'Las válvulas son lengüetas de acero que se abren solas por diferencia de presión. Si se rompen o no cierran bien, el compresor gira pero no levanta presión.'],
    steps: [
      {n: 'Admisión', d: 'El pistón retrocede, baja la presión en el cilindro y la válvula de succión se abre. Entra vapor frío.', ph: [0, 0.47], f: ['vsuc', 'piston']},
      {n: 'Fin de admisión', d: 'El pistón llega al punto más alejado. El cilindro está lleno y la válvula de succión se cierra.', ph: [0.47, 0.53], f: ['piston', 'cilindro']},
      {n: 'Compresión', d: 'El pistón avanza con las dos válvulas cerradas: el volumen se achica, sube la presión y la temperatura.', ph: [0.53, 0.86], f: ['piston', 'gas']},
      {n: 'Descarga', d: 'La presión supera a la de la tapa, se abre la válvula de descarga y el gas caliente sale hacia el condensador.', ph: [0.86, 1], f: ['vdes', 'tapa']}
    ],
    fallas: [{s: 'Gira pero no levanta presión', c: 'Lengüetas de válvula rotas o placa de válvulas con pérdida. La succión queda alta y la descarga baja; el consumo es menor que el normal.', q: 'compresor'}, ...FALLAS_COMP.slice(0, 2)],
    quiz: [
      {q: '¿Qué pieza convierte el giro del motor en movimiento de ida y vuelta?', o: ['La biela y el cigüeñal', 'La válvula de descarga', 'El silenciador'], a: 0, x: 'El muñón excéntrico del cigüeñal arrastra la biela, y la biela mueve el pistón.'},
      {q: '¿Cuándo se abre la válvula de succión?', o: ['Cuando el pistón retrocede', 'Cuando el pistón avanza', 'Siempre está abierta'], a: 0, x: 'Al retroceder baja la presión del cilindro y la lengüeta se abre hacia adentro.'}
    ],
    build: buildPiston, views: ['ext', 'abierta', 'corte', 'despiece', 'mec'], view: 'corte', cutZ: 0.02, cam: {p: [1.6, 1.9, 4.2], t: [0.1, 0.05, 0]}, zoom: 0.8, mecDir: [0.3, 1.2, 1], mapQ: 'compresor'
  },
  {
    id: 'rotativo', cat: 'comp', title: 'Compresor rotativo', period: 2.6,
    res: ['Es el compresor de casi todos los splits chicos y medianos. En lugar de un pistón que va y viene tiene un rodillo montado en una excéntrica: al girar el eje, el rodillo rueda pegado a la pared del cilindro.',
      'Una paleta apoyada sobre el rodillo divide el cilindro en dos. Detrás del rodillo entra gas por la succión; delante, el gas atrapado se va achicando hasta que abre la válvula de descarga.',
      'La carcasa queda llena de gas de descarga (alta presión y caliente), por eso un rotativo trabajando quema al tacto arriba. El acumulador del costado lo protege del líquido que pueda volver.'],
    steps: [
      {n: 'Entrada de gas', d: 'Al pasar el rodillo por la paleta se abre una cámara nueva detrás de él, y por la boca de succión entra vapor frío.', ph: [0, 0.33], f: ['succion', 'camara']},
      {n: 'Compresión', d: 'El gas que entró en la vuelta anterior queda encerrado delante del rodillo. El espacio se achica y la presión sube.', ph: [0.33, 0.78], f: ['rodillo', 'paleta', 'camara']},
      {n: 'Descarga', d: 'Cuando la presión supera a la de la carcasa, la lengüeta se levanta y el gas sale al silenciador y de ahí al tubo de descarga.', ph: [0.78, 1], f: ['valvula', 'silenciador']}
    ],
    fallas: [{s: 'Mucho ruido y vibración al arrancar', c: 'Revisá los gomas antivibración de las patas y que el acumulador no esté tocando la chapa. Si el ruido es interno y metálico, puede haber desgaste de rodillo o paleta.', q: 'ruido'}, ...FALLAS_COMP],
    quiz: [
      {q: '¿Para qué sirve el acumulador de succión?', o: ['Para que no entre líquido al cilindro', 'Para guardar aceite de repuesto', 'Para enfriar el motor'], a: 0, x: 'Atrapa gotas de refrigerante líquido y aceite; el líquido no se comprime y rompe la paleta o las válvulas.'},
      {q: '¿Qué separa la zona de succión de la de compresión?', o: ['La paleta', 'El silenciador', 'El cojinete superior'], a: 0, x: 'La paleta, empujada por el resorte y la presión, apoya siempre sobre el rodillo.'},
      {q: 'En un rotativo, la carcasa está llena de…', o: ['Gas de descarga, caliente', 'Gas de succión, frío', 'Aceite'], a: 0, x: 'Por eso la parte de arriba quema: el gas comprimido pasa por el motor antes de salir.'}
    ],
    build: (K, st) => buildRotary(K, st), views: ['ext', 'abierta', 'corte', 'despiece', 'mec'], view: 'corte', cutZ: 0.0, cam: {p: [2.3, 2.6, 4.6], t: [0.25, -0.2, 0]}, mecDir: [0.35, 1.5, 1], mapQ: 'compresor'
  },
  {
    id: 'scroll', cat: 'comp', title: 'Compresor scroll', period: 3,
    res: ['Se usa en equipos de más potencia: centrales, rooftop y algunos splits grandes. Tiene dos espirales iguales encastradas: una quieta arriba y otra que orbita sin girar.',
      'En el borde exterior se forman bolsas de gas que, con cada órbita, viajan hacia el centro y se achican. En el centro el gas sale ya comprimido por la boca de descarga.',
      'Al no tener válvulas de succión ni pistones, es silencioso y tolera algo mejor un poco de líquido. Importante: si gira al revés no comprime y hace mucho ruido; en trifásico, cuidá la secuencia de fases.'],
    steps: [
      {n: 'Toma de gas', d: 'En la periferia las espirales se abren y entra vapor frío del cuerpo del compresor.', ph: [0, 0.3], f: ['fija', 'orbitante']},
      {n: 'Encierro', d: 'La órbita cierra la bolsa contra la espiral fija. Ya no se comunica con la succión.', ph: [0.3, 0.55], f: ['bolsas']},
      {n: 'Compresión', d: 'La bolsa avanza hacia el centro y su volumen se achica: sube presión y temperatura.', ph: [0.55, 0.85], f: ['bolsas', 'orbitante']},
      {n: 'Descarga', d: 'En el centro la bolsa se abre a la boca de descarga y el gas pasa a la cámara de alta.', ph: [0.85, 1], f: ['fija', 'separador']}
    ],
    fallas: [{s: 'Mucho ruido y presiones iguales en alta y baja', c: 'En trifásico, puede estar girando al revés: invertí dos fases y volvé a probar. Si persiste, desgaste de espirales.', q: 'compresor'}, ...FALLAS_COMP.slice(1)],
    quiz: [
      {q: '¿Qué hace el anillo Oldham?', o: ['Impide que la espiral orbitante gire sobre sí misma', 'Sella la descarga', 'Lubrica el eje'], a: 0, x: 'Con sus chavetas en cruz deja moverse en x y en z, pero no rotar.'},
      {q: '¿Hacia dónde viajan las bolsas de gas?', o: ['Del borde al centro', 'Del centro al borde', 'No se mueven'], a: 0, x: 'Nacen afuera y se achican hacia el centro, donde está la descarga.'}
    ],
    build: buildScroll, views: ['ext', 'abierta', 'corte', 'despiece', 'mec'], view: 'corte', cutZ: 0.0, cam: {p: [1.6, 3.4, 4.0], t: [0, 0.4, 0]}, mecDir: [0.2, 2.2, 1], mapQ: 'compresor'
  },
  {
    id: 'inverter', cat: 'comp', title: 'Compresor inverter', period: 2.6,
    control: {type: 'range', label: 'Frecuencia que manda la placa', min: 15, max: 120, step: 1, val: 50, read: v => `<b>${v} Hz</b> → ${(v * 30).toLocaleString('es-AR')} rpm (motor de 4 polos: rpm = 60 × f ÷ 2)`},
    res: ['Por dentro la bomba suele ser un rotativo (o un doble rotativo), pero el motor es distinto: el rotor lleva imanes permanentes y no tiene capacitor ni relé. Lo maneja la placa inverter con tres fases de frecuencia variable.',
      'Arranca despacio, sube a alta frecuencia para llegar rápido a la temperatura y después baja y se queda trabajando suave. Así evita los arranques y cortes constantes de un equipo convencional y gasta menos.',
      'Los tres bornes son U, V y W. Entre pares tienen que dar la misma resistencia, muy baja (unos pocos ohms o menos). Nunca se conecta directo a 220 V.'],
    steps: [
      {n: 'Placa en secuencia', d: 'La placa energiza las bobinas del estator en orden (U, V, W) y arma un campo que gira.', ph: [0, 0.35], f: ['estator', 'bornera']},
      {n: 'Rotor sincronizado', d: 'Los imanes del rotor siguen al campo sin resbalar: más frecuencia, más vueltas.', ph: [0.35, 0.7], f: ['rotor', 'eje']},
      {n: 'Bomba rotativa', d: 'Abajo, el rodillo y la paleta comprimen igual que en un rotativo común, pero al ritmo que pidió la placa.', ph: [0.7, 1], f: ['rodillo', 'paleta', 'camara']}
    ],
    fallas: [
      {s: 'Error de compresor o de IPM en la placa', c: 'Medí resistencia entre U-V, V-W y W-U (iguales) y aislación a masa. Si el compresor da bien, el problema suele estar en el módulo de potencia de la placa.', q: 'placa'},
      {s: 'Arranca y se para a los segundos', c: 'Puede ser falta de fase hacia el compresor, sensor de descarga mal leído o presión desbalanceada. Leé el código de error del fabricante.', q: 'sensor'},
      {s: 'No llega a la temperatura y trabaja siempre a baja frecuencia', c: 'La placa puede estar limitando por temperatura de descarga, de disipador o por corriente. Revisá condensador sucio y carga de gas.', q: 'condensadora'}
    ],
    quiz: [
      {q: 'Si la placa manda 60 Hz a un motor de 4 polos, ¿a cuántas rpm gira?', o: ['1800 rpm', '3600 rpm', '900 rpm'], a: 0, x: 'rpm = 60 × f ÷ pares de polos = 60 × 60 ÷ 2 = 1800.'},
      {q: '¿Qué lleva el rotor de un compresor inverter típico?', o: ['Imanes permanentes', 'Barras de aluminio en jaula', 'Escobillas'], a: 0, x: 'Por eso es sincrónico y la placa controla exactamente la velocidad.'},
      {q: '¿Se puede probar un compresor inverter conectándolo a 220 V?', o: ['No, se alimenta sólo desde la placa', 'Sí, con un capacitor', 'Sí, directo'], a: 0, x: 'Necesita tres fases de frecuencia variable que arma la placa.'}
    ],
    build: (K, st) => buildRotary(K, st, {inv: true}), views: ['ext', 'abierta', 'corte', 'despiece', 'mec'], view: 'corte', cutZ: 0.0, cam: {p: [2.3, 2.6, 4.6], t: [0.25, 0, 0]}, mecDir: [0.35, 1.5, 1], mapQ: 'compresor'
  }
];
