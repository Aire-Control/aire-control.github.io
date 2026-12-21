// Aire Control · Simulador 3D: piezas, geometrías y partículas
import * as THREE from 'three';
const V3 = THREE.Vector3, TAU = Math.PI * 2;
export const C = {
  cu: 0xc8794a, cuD: 0xa85f34, st: 0x9aa6b2, stD: 0x5d6873, sh: 0x2f3842, shL: 0x46525e, wh: 0xeef2f6, gr: 0xc3ccd5,
  al: 0xd3dbe2, blue: 0x2f7fd0, red: 0xd9473f, oil: 0xe2a12a, pcb: 0x1d6b48, blk: 0x202428, rub: 0x2a2a2a, foam: 0x2b2f33,
  yel: 0xf2c230, mag: 0xcfd6dc, cyan: 0x0e9fb8, ora: 0xf08a24, ice: 0xdfeefa, green: 0x3fa35a
};
export function mat(col, o = {}) {
  const M = new THREE.MeshStandardMaterial({color: col, metalness: o.m ?? 0.25, roughness: o.r ?? 0.55, side: THREE.DoubleSide, transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1, depthWrite: (o.op ?? 1) >= 0.5});
  if (o.em) { M.emissive = new THREE.Color(o.em); M.emissiveIntensity = o.ei ?? 0.6; M.userData.em = new THREE.Color(o.em); M.userData.ei = o.ei ?? 0.6; }
  M.userData.bo = o.op ?? 1;
  return M;
}
export function mk(geo, col, o = {}) { const m = new THREE.Mesh(geo, o.material || mat(col, o)); if (o.keep) m.userData.keep = true; if (o.noPick) m.userData.noPick = true; return m; }
export function at(o, p = [0, 0, 0], r = [0, 0, 0], s) { o.position.set(...p); o.rotation.set(...(typeof r === 'number' ? [0, r, 0] : r)); if (s) o.scale.set(...(Array.isArray(s) ? s : [s, s, s])); return o; }
const add = (g, m, p, r, s) => { g.add(at(m, p, r, s)); return m; };
export const cyl = (g, r, h, col, p, rot, o = {}) => add(g, mk(new THREE.CylinderGeometry(r, o.r2 ?? r, h, o.seg || 28, 1, !!o.open), col, o), p, rot, o.s);
export const box = (g, w, h, d, col, p, rot, o = {}) => add(g, mk(new THREE.BoxGeometry(w, h, d), col, o), p, rot, o.s);
export const sph = (g, r, col, p, o = {}) => add(g, mk(new THREE.SphereGeometry(r, o.seg || 20, 14), col, o), p, o.r3, o.s);
export const tor = (g, R, t, col, p, rot, o = {}) => add(g, mk(new THREE.TorusGeometry(R, t, 10, o.seg || 36, o.arc ?? TAU), col, o), p, rot, o.s);
export function ring(g, R, r, h, col, p, rot, o = {}) {
  const pts = [new THREE.Vector2(r, -h / 2), new THREE.Vector2(R, -h / 2), new THREE.Vector2(R, h / 2), new THREE.Vector2(r, h / 2), new THREE.Vector2(r, -h / 2)];
  return add(g, mk(new THREE.LatheGeometry(pts, o.seg || 40), col, o), p, rot, o.s);
}
export function dome(g, R, col, p, down, o = {}) {
  const m = mk(new THREE.SphereGeometry(R, 32, 12, 0, TAU, 0, Math.PI / 2), col, o);
  return add(g, m, p, [down ? Math.PI : 0, 0, 0], [1, o.k ?? 0.5, 1]);
}
export function can(g, R, H, col, p = [0, 0, 0], o = {}) {
  const s = new THREE.Group(); at(s, p); g.add(s);
  cyl(s, R, H, col, [0, 0, 0], 0, {...o, open: true, seg: 40});
  dome(s, R, col, [0, H / 2, 0], false, o); dome(s, R, col, [0, -H / 2, 0], true, o);
  return s;
}
export function rpath(pts, rad = 0.12) {
  const P = pts.map(a => a.isVector3 ? a.clone() : new V3(...a)), cp = new THREE.CurvePath();
  let prev = P[0];
  const line = (a, b) => { if (a.distanceTo(b) > 1e-4) cp.add(new THREE.LineCurve3(a.clone(), b.clone())); };
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], r = Math.min(rad, a.distanceTo(b) / 2, b.distanceTo(c) / 2);
    if (r < 1e-4) { line(prev, b); prev = b; continue; }
    const p1 = b.clone().add(a.clone().sub(b).setLength(r)), p2 = b.clone().add(c.clone().sub(b).setLength(r));
    line(prev, p1); cp.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2)); prev = p2;
  }
  line(prev, P[P.length - 1]);
  return cp;
}
export function pipe(g, pts, r, col, o = {}) {
  const path = o.smooth ? new THREE.CatmullRomCurve3(pts.map(a => new V3(...a)), false, 'centripetal') : rpath(pts, o.bend ?? Math.max(r * 3, 0.08));
  const m = mk(new THREE.TubeGeometry(path, o.seg || Math.max(24, pts.length * 14), r, o.rs || 10, false), col, {m: 0.5, r: 0.35, ...o});
  g.add(m); return m;
}
export function helix(R, pitch, turns, p = [0, 0, 0], axis = 'y', n = 24) {
  const out = [];
  for (let i = 0; i <= turns * n; i++) {
    const a = i / n * TAU, h = i / n * pitch;
    const v = axis === 'y' ? [Math.cos(a) * R, h, Math.sin(a) * R] : axis === 'x' ? [h, Math.cos(a) * R, Math.sin(a) * R] : [Math.cos(a) * R, Math.sin(a) * R, h];
    out.push([v[0] + p[0], v[1] + p[1], v[2] + p[2]]);
  }
  return out;
}
export function spring(g, R, H, turns, r, col, p, axis = 'y') { return pipe(g, helix(R, H / turns, turns, p, axis), r, col, {smooth: true, seg: turns * 24}); }
// Serpentín con aletas: tubos a lo largo de x, aletas finas a lo largo de x
export function finned(g, w, h, d, o = {}) {
  const grp = new THREE.Group(); at(grp, o.p || [0, 0, 0], o.rot || [0, 0, 0]); g.add(grp);
  const nf = o.fins || Math.round(w / 0.05), rows = o.rows || Math.max(2, Math.round(h / 0.12)), cols = o.cols || 1;
  const fm = mat(o.fc || C.al, {m: 0.6, r: 0.35});
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, h, d), fm, nf);
  const M = new THREE.Matrix4();
  for (let i = 0; i < nf; i++) { M.makeTranslation(-w / 2 + (i + 0.5) * w / nf, 0, 0); fins.setMatrixAt(i, M); }
  grp.add(fins);
  const tr = o.tr || Math.min(0.025, h / rows / 4);
  const pts = [];
  for (let c = 0; c < cols; c++) for (let j = 0; j < rows; j++) {
    const y = h / 2 - (j + 0.5) * h / rows, z = cols > 1 ? -d / 2 + (c + 0.5) * d / cols : 0;
    cyl(grp, tr, w + 0.06, o.tc || C.cu, [0, y, z], [0, 0, Math.PI / 2], {m: 0.6, r: 0.3, seg: 10});
    if (j < rows - 1) { const xe = (j % 2 ? -1 : 1) * (w / 2 + 0.03), dy = h / rows; tor(grp, dy / 2, tr, o.tc || C.cu, [xe, y - dy / 2, z], [0, j % 2 ? Math.PI : 0, Math.PI / 2 * 0], {arc: Math.PI, seg: 12, m: 0.6, r: 0.3}).rotation.set(0, 0, (j % 2 ? 1 : -1) * Math.PI / 2); }
  }
  // recorrido del refrigerante (local al grupo)
  const local = [];
  for (let j = 0; j < rows; j++) { const y = h / 2 - (j + 0.5) * h / rows, s = j % 2 ? 1 : -1; local.push([s * (w / 2 + 0.03), y, 0], [-s * (w / 2 + 0.03), y, 0]); }
  grp.userData.path = local;
  return grp;
}
export function worldPts(obj, pts) { obj.updateWorldMatrix(true, false); return pts.map(p => obj.localToWorld(new V3(...p))); }
// Hélice axial
export function axialFan(g, R, n, col, p, rot) {
  const f = new THREE.Group(); at(f, p, rot); g.add(f);
  cyl(f, R * 0.22, R * 0.35, C.blk, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Group(); b.rotation.z = i / n * TAU; f.add(b);
    const sh = new THREE.Shape(); sh.moveTo(R * 0.18, -R * 0.12); sh.quadraticCurveTo(R * 0.7, -R * 0.38, R, -R * 0.12); sh.quadraticCurveTo(R * 0.95, R * 0.3, R * 0.6, R * 0.32); sh.quadraticCurveTo(R * 0.3, R * 0.28, R * 0.18, R * 0.12);
    const m = mk(new THREE.ShapeGeometry(sh), col, {m: 0.1, r: 0.6}); m.rotation.x = 0.35; b.add(m);
  }
  return f;
}
// Turbina tangencial: álabes a lo largo de x
export function crossFan(g, R, L, col, p) {
  const f = new THREE.Group(); at(f, p); g.add(f);
  const n = 26, im = new THREE.InstancedMesh(new THREE.BoxGeometry(L, 0.012, R * 0.42), mat(col, {r: 0.5}), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const a = i / n * TAU; e.set(a + 0.5, 0, 0); q.setFromEuler(e); M.compose(new V3(0, Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8), q, new V3(1, 1, 1)); im.setMatrixAt(i, M); }
  f.add(im);
  for (let k = 0; k <= 6; k++) cyl(f, R, 0.012, col, [-L / 2 + k * L / 6, 0, 0], [0, 0, Math.PI / 2], {seg: 24});
  return f;
}
// Flecha (calor, aire)
export function arrow(g, len, col, p, dir, o = {}) {
  const a = new THREE.Group(); a.position.set(...p); g.add(a);
  cyl(a, o.r || 0.025, len, col, [0, len / 2, 0], 0, {em: col, ei: 0.35, ...o});
  cyl(a, 0, len * 0.35, col, [0, len + len * 0.17, 0], 0, {r2: (o.r || 0.025) * 2.6, em: col, ei: 0.35, ...o});
  a.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(...dir).normalize());
  return a;
}
// Textura de texto (rótulos, carátulas)
export function tex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function texMat(t, o = {}) { const M = new THREE.MeshStandardMaterial({map: t, transparent: !!o.tr, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.05}); M.userData.bo = 1; return M; }

// Estados del refrigerante: 0 vapor caliente, 1 líquido caliente, 2 mezcla fría, 3 vapor frío
const SC = [new THREE.Color(0xe8392f), new THREE.Color(0xf29b1c), new THREE.Color(0x63c6f2), new THREE.Color(0x1f63d6)];
export function stateColor(s, out = new THREE.Color()) { const i = Math.max(0, Math.min(2, Math.floor(s))); return out.copy(SC[i]).lerp(SC[i + 1], Math.min(1, s - i)); }
export const AIRW = new THREE.Color(0xffb36b), AIRC = new THREE.Color(0x8fd3ff);

// Partículas sobre un recorrido. segs: [{pts:[V3...], s:[s0,s1]}] o pts simples con color fijo.
export class Flow {
  constructor(parent, segs, o = {}) {
    if (!Array.isArray(segs[0]?.pts)) segs = [{pts: segs, s: o.s || [0, 0]}];
    const cp = new THREE.CurvePath(), info = [];
    let L = 0;
    for (const sg of segs) {
      const P = sg.pts.map(a => a.isVector3 ? a : new V3(...a)), c = o.smooth ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : rpath(P, o.bend ?? 0.06);
      const l = c.getLength(); if (l < 1e-5) continue;
      cp.add(c); info.push({a: L, b: L + l, s: sg.s}); L += l;
    }
    this.L = L; this.info = info; this.n = o.n || Math.max(12, Math.round(L / (o.gap || 0.16)));
    this.v = o.v || 0.9; this.off = 0; this.dir = 1; this.col = o.col ? new THREE.Color(o.col) : null; this.airCol = o.air;
    this.samples = cp.getSpacedPoints(Math.max(200, Math.round(L * 60)));
    this.im = new THREE.InstancedMesh(new THREE.SphereGeometry(o.r || 0.035, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: !!o.op, opacity: o.op || 1, depthWrite: !o.op}), this.n);
    this.im.userData.noPick = true; this.im.frustumCulled = false;
    this.tmp = new THREE.Color(); this.M = new THREE.Matrix4(); this.on = true; this.cond = o.cond; this.mec = o.mec;
    parent.add(this.im); this.update(0, 0, {ex: 0});
  }
  stateAt(u) { const d = u * this.L; for (const k of this.info) if (d <= k.b) { const f = (d - k.a) / (k.b - k.a); return k.s[0] + (k.s[1] - k.s[0]) * f; } return this.info.at(-1).s[1]; }
  posAt(u, out = new V3()) { const S = this.samples, f = ((u % 1) + 1) % 1 * (S.length - 1), i = Math.floor(f); return out.copy(S[i]).lerp(S[Math.min(S.length - 1, i + 1)], f - i); }
  update(ph, dt, st) {
    const vis = this.on && (st.ex ?? 0) < 0.05 && (this.mec || st.view !== 'mec') && (!this.cond || this.cond(st));
    this.im.visible = vis; if (!vis) return;
    this.off = (this.off + dt * this.v / this.L * this.dir + 1) % 1;
    const p = new V3();
    for (let i = 0; i < this.n; i++) {
      const u = ((i / this.n + this.off) % 1 + 1) % 1;
      this.posAt(u, p); this.M.makeTranslation(p.x, p.y, p.z); this.im.setMatrixAt(i, this.M);
      if (this.col) this.tmp.copy(this.col);
      else if (this.airCol) this.tmp.copy(this.airCol[0]).lerp(this.airCol[1], Math.min(1, Math.max(0, (this.stateAt(u)))));
      else stateColor(this.stateAt(u), this.tmp);
      this.im.setColorAt(i, this.tmp);
    }
    this.im.instanceMatrix.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true;
  }
}

export function kit(root) {
  const parts = [], byId = {}, flows = [];
  const K = {
    parts, byId, flows, root,
    part(id, name, desc, o = {}) {
      const g = new THREE.Group(); g.userData.pid = id; (o.parent || root).add(g);
      if (o.p) g.position.set(...o.p);
      const P = {id, name, desc, g, shell: !!o.shell, mech: !!o.mech, cut: !!o.cut, hidden: !!o.hidden, ex: new V3(...(o.ex || [0, 0, 0])), noLabel: !!o.noLabel, noFit: !!o.noFit, anchorOff: o.anchor};
      parts.push(P); byId[id] = P; return g;
    },
    flow(segs, o) { const f = new Flow(o?.parent || root, segs, o); flows.push(f); return f; },
    finish() {
      root.updateMatrixWorld(true);
      for (const P of parts) {
        P.home = P.g.position.clone();
        const b = new THREE.Box3().setFromObject(P.g);
        const c = b.isEmpty() ? new V3() : b.getCenter(new V3());
        if (P.anchorOff) c.add(new V3(...P.anchorOff));
        P.anchor = P.g.worldToLocal(c);
      }
    }
  };
  return K;
}
export {THREE, V3, TAU};
