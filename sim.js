// Aire Control · Simulador 3D (motor y UI). Modelos y textos en sim-lessons.js
import * as THREE from 'three';
import {OrbitControls} from './lib/OrbitControls.js';
import {CATS, LESSONS, kit} from './sim-lessons.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const LS = 'ac-sim-done';
let done = new Set(JSON.parse(localStorage.getItem(LS) || '[]'));
let R, scene, cam, ctl, root, K, api, les, inited = false, running = false, last = 0;
const st = {ph: 0, playing: true, speed: 1, view: 'ext', ex: 0, sel: null, step: -1, labels: false, c: null, tour: null, quiz: null, tw: null};
const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
const HL = new THREE.Color(0x0e9fb8), FOC = new THREE.Color(0xffb020);

/* ---------- init ---------- */
function init() {
  inited = true;
  const box = $('#smStage');
  R = new THREE.WebGLRenderer({antialias: true, alpha: true});
  R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  R.localClippingEnabled = true;
  R.outputColorSpace = THREE.SRGBColorSpace;
  box.prepend(R.domElement);
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
  const d1 = new THREE.DirectionalLight(0xffffff, 1.6); d1.position.set(4, 8, 6); scene.add(d1);
  const d2 = new THREE.DirectionalLight(0xbfd8ff, 0.7); d2.position.set(-6, 3, -4); scene.add(d2);
  ctl = new OrbitControls(cam, R.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.enablePan = true; ctl.screenSpacePanning = true;
  ctl.minDistance = 0.6; ctl.maxDistance = 40;
  new ResizeObserver(resize).observe(box);
  // picking
  let down = null;
  R.domElement.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
  R.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
    const r = R.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
    const hits = ray.intersectObject(root, true).filter(h => visibleChain(h.object) && !h.object.userData.noPick && passesCut(h));
    let pid = null;
    for (const h of hits) { let o = h.object; while (o && !o.userData.pid) o = o.parent; if (o) { pid = o.userData.pid; break; } }
    pick(pid);
  });
  bindUI();
}
function visibleChain(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
function passesCut(h) { const m = h.object.material; if (!m || !m.clippingPlanes || !m.clippingPlanes.length) return true; return cutPlane.distanceToPoint(h.point) >= 0; }
function resize() {
  const box = $('#smStage'), w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return;
  R.setSize(w, h, false); R.domElement.style.width = w + 'px'; R.domElement.style.height = h + 'px';
  cam.aspect = w / h; cam.updateProjectionMatrix();
}

/* ---------- lesson load ---------- */
function dispose(o) {
  o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach(x => x.dispose()); });
}
function load(id) {
  les = LESSONS.find(l => l.id === id) || LESSONS.find(l => l.id === 'split');
  if (root) { scene.remove(root); dispose(root); }
  root = new THREE.Group(); scene.add(root);
  K = kit(root);
  st.c = les.control ? les.control.val : null;
  api = les.build(K, st, les) || {};
  K.finish();
  Object.assign(st, {ph: les.ph0 || 0, playing: true, speed: st.speed, view: les.view || 'ext', ex: 0, sel: null, step: -1, tw: null});
  stopTour(); endQuiz3d();
  cutPlane.constant = les.cutZ || 0;
  applyView(true);
  fit(true); if (st.view === 'mec' || st.view === 'despiece') fitVis(st.view, true);
  try { localStorage.setItem('ac-sim-last', les.id); } catch (e) {}
  ui();
  if (location.hash !== '#sim-' + les.id) history.replaceState(null, '', '#sim-' + les.id);
}
function applyView(force) {
  for (const p of K.parts) {
    const hide = st.view === 'mec' && (p.shell || p.mech);
    p.g.visible = !hide && !p.hidden;
    const open = st.view === 'abierta' && p.shell, cut = (st.view === 'corte' && (p.shell || p.cut)) || (st.view === 'mec' && p.cut);
    p.g.traverse(m => {
      if (!m.isMesh || !m.material || m.userData.keep) return;
      const M = m.material, bo = M.userData.bo ?? 1;
      const op = open ? Math.min(bo, 0.13) : bo;
      if (M.opacity !== op || force) { M.opacity = op; M.transparent = op < 1; M.depthWrite = op >= 0.5; }
      const cp = cut ? [cutPlane] : null;
      if ((M.clippingPlanes ? 1 : 0) !== (cp ? 1 : 0) || force) { M.clippingPlanes = cp; M.needsUpdate = true; }
    });
  }
  document.querySelectorAll('#smViews button').forEach(b => b.classList.toggle('on', b.dataset.v === st.view));
}
function setView(v) { const was = st.view; st.view = v; applyView(); if (v === 'mec' || v === 'despiece') fitVis(v); else if (was === 'mec' || was === 'despiece') fit(); }
function fitVis(v, now) {
  if (v === 'despiece') for (const p of K.parts) p.g.position.copy(p.home).add(p.ex);
  root.updateMatrixWorld(true);
  const b = bounds(), s = b.getBoundingSphere(new THREE.Sphere());
  if (v === 'despiece') { for (const p of K.parts) p.g.position.copy(p.home).addScaledVector(p.ex, st.ex); root.updateMatrixWorld(true); }
  if (!isFinite(s.radius)) return;
  const md = v === 'mec' && les.mecDir;
  const dir = md ? new THREE.Vector3(...md).normalize() : cam.position.clone().sub(ctl.target).normalize();
  const vf = THREE.MathUtils.degToRad(cam.fov / 2), hf = Math.atan(Math.tan(vf) * cam.aspect);
  tween(s.center.clone().add(dir.multiplyScalar(s.radius / Math.sin(Math.min(vf, hf)) * (v === 'mec' ? (les.mecZoom || 0.95) : 1))), s.center.clone(), now);
}

/* ---------- camera ---------- */
function bounds() { const b = new THREE.Box3(); for (const p of K.parts) if (p.g.visible && !p.noFit) b.expandByObject(p.g); return b; }
function fit(now) {
  const b = bounds(), s = b.getBoundingSphere(new THREE.Sphere());
  const t = les.cam ? new THREE.Vector3(...les.cam.t) : s.center.clone();
  const dir = les.cam ? new THREE.Vector3(...les.cam.p).sub(t).normalize() : new THREE.Vector3(0.55, 0.35, 1).normalize();
  const r = s.radius + s.center.distanceTo(t) * 0.6;
  const vf = THREE.MathUtils.degToRad(cam.fov / 2), hf = Math.atan(Math.tan(vf) * cam.aspect);
  const d = r / Math.sin(Math.min(vf, hf)) * (les.zoom || 0.92);
  tween(t.clone().add(dir.multiplyScalar(d)), t, now);
}
function tween(p, t, now) {
  if (now) { cam.position.copy(p); ctl.target.copy(t); ctl.update(); st.tw = null; return; }
  st.tw = {p0: cam.position.clone(), t0: ctl.target.clone(), p, t, k: 0};
}
function focusPart(p) {
  const b = new THREE.Box3().setFromObject(p.g), s = b.getBoundingSphere(new THREE.Sphere());
  if (!isFinite(s.radius) || s.radius <= 0) return;
  const dir = cam.position.clone().sub(ctl.target).normalize();
  const d = Math.max(s.radius * 3.2, 1.6) * (cam.aspect < 0.8 ? 1.3 : 1);
  tween(s.center.clone().add(dir.multiplyScalar(d)), s.center.clone());
}
function zoom(k) { const v = cam.position.clone().sub(ctl.target).multiplyScalar(k); tween(ctl.target.clone().add(v), ctl.target.clone()); }
function rot90() { const v = cam.position.clone().sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); tween(ctl.target.clone().add(v), ctl.target.clone()); }

/* ---------- highlight / select ---------- */
function paint() {
  const focus = new Set(curStep()?.f || []);
  for (const p of K.parts) {
    const s = st.sel === p.id, f = focus.has(p.id);
    p.g.traverse(m => {
      if (!m.isMesh || !m.material || !m.material.emissive || m.userData.glow) return;
      m.material.emissive.copy(s ? HL : f ? FOC : m.material.userData.em || new THREE.Color(0));
      m.material.emissiveIntensity = s ? 0.6 : f ? 0.28 : (m.material.userData.ei ?? 1);
    });
  }
}
function pick(pid) {
  if (st.quiz3d && !st.quiz3d.done) { quizAnswer3d(pid); return; }
  st.sel = pid; paint(); card();
  document.querySelectorAll('#smParts li').forEach(li => li.classList.toggle('on', li.dataset.p === pid));
}
function card() {
  const p = st.sel && K.byId[st.sel], c = $('#smCard');
  if (!p) { c.hidden = true; return; }
  c.hidden = false;
  c.innerHTML = `<b>${esc(p.name)}</b><p>${esc(p.desc)}</p><span><button data-a="x" aria-label="Cerrar">✕</button></span>`;
}

/* ---------- steps ---------- */
function curStep() {
  const S = les.steps || [];
  if (st.step >= 0) return S[st.step];
  return S.find(s => s.ph && st.ph >= s.ph[0] && st.ph < s.ph[1]);
}
function stepIdx() { const s = curStep(); return s ? les.steps.indexOf(s) : -1; }
function goStep(i) {
  const s = les.steps[i]; if (!s) return;
  if (s.ph) { st.ph = (s.ph[0] + s.ph[1]) / 2; st.playing = false; st.step = -1; }
  else st.step = i;
  if (s.view) setView(s.view);
  if (s.f && s.f.length && s.zoom !== false) {
    const b = new THREE.Box3(); s.f.forEach(id => K.byId[id] && b.expandByObject(K.byId[id].g));
    const sp = b.getBoundingSphere(new THREE.Sphere());
    if (isFinite(sp.radius) && s.zoom) { const dir = cam.position.clone().sub(ctl.target).normalize(); tween(sp.center.clone().add(dir.multiplyScalar(Math.max(sp.radius * 2.6, 1.8))), sp.center.clone()); }
  }
  syncAnim(); paint(); stepUI();
}

/* ---------- tour ---------- */
function startTour() {
  const list = K.parts.filter(p => !p.noLabel && p.g.visible && !p.hidden);
  st.tour = {list, i: -1, t: 0};
  $('#smTour').textContent = '■ Detener guía'; nextTour();
}
function nextTour() {
  const T = st.tour; if (!T) return;
  T.i++; T.t = 0;
  if (T.i >= T.list.length) { stopTour(); return; }
  const p = T.list[T.i]; st.sel = p.id; paint(); card(); focusPart(p);
  $('#smCard').insertAdjacentHTML('afterbegin', `<small>${T.i + 1} de ${T.list.length}</small>`);
}
function stopTour() { if (!st.tour) return; st.tour = null; $('#smTour').textContent = '▶ Guíame pieza por pieza'; fit(); }

/* ---------- loop ---------- */
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  const per = (les.period || 4) / (api.rate ? api.rate(st) : 1);
  if (st.playing) st.ph = (st.ph + dt * st.speed / per) % 1;
  // explode
  const exT = st.view === 'despiece' ? 1 : 0;
  if (Math.abs(st.ex - exT) > 0.001) { st.ex += (exT - st.ex) * Math.min(1, dt * 6); for (const p of K.parts) p.g.position.copy(p.home).addScaledVector(p.ex, st.ex); }
  if (api.update) api.update(st.ph, st.playing ? dt * st.speed : 0, st);
  for (const f of K.flows) f.update(st.ph, st.playing ? dt * st.speed : 0, st);
  if (st.tw) {
    const w = st.tw; w.k = Math.min(1, w.k + dt * 2.2); const e = 1 - Math.pow(1 - w.k, 3);
    cam.position.lerpVectors(w.p0, w.p, e); ctl.target.lerpVectors(w.t0, w.t, e); if (w.k >= 1) st.tw = null;
  }
  if (st.tour) { st.tour.t += dt; if (st.tour.t > 3.4) nextTour(); }
  if (api.info && (now - (frame.it || 0)) > 150) { frame.it = now; const h = api.info(st); if (h !== frame.ih) { frame.ih = h; $('#smInfo').innerHTML = h; } }
  ctl.update();
  R.render(scene, cam);
  labels();
  // UI sync (cheap)
  const sl = $('#smPos'); if (document.activeElement !== sl) sl.value = Math.round(st.ph * 1000);
  const si = stepIdx(); if (si !== frame.si) { frame.si = si; stepUI(); paint(); }
}
const _v = new THREE.Vector3();
function labels() {
  const lay = $('#smLabels'), w = lay.clientWidth, h = lay.clientHeight;
  const focus = new Set(curStep()?.f || []);
  for (const p of K.parts) {
    const el = p.el; if (!el) continue;
    const show = p.g.visible && (st.labels || focus.has(p.id) || st.sel === p.id);
    if (!show) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
    p.g.localToWorld(_v.copy(p.anchor)); _v.project(cam);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { el.style.display = 'none'; continue; }
    el.style.display = '';
    el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * w}px,${(-_v.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
    el.classList.toggle('on', st.sel === p.id); el.classList.toggle('f', focus.has(p.id));
  }
}

/* ---------- UI ---------- */
function ui() {
  const cat = CATS.find(c => c.id === les.cat), inCat = LESSONS.filter(l => l.cat === les.cat), n = inCat.indexOf(les) + 1;
  $('#smTitle').innerHTML = `<small>${esc(cat.name)} · ${n} de ${inCat.length}</small>${esc(les.title)}`;
  // views
  const V = les.views || ['ext', 'abierta', 'corte', 'despiece'];
  const VN = {ext: 'Exterior', abierta: 'Abierta', corte: 'Corte', despiece: 'Despiece', mec: 'Mecanismo'};
  $('#smViews').innerHTML = V.map(v => `<button data-v="${v}">${VN[v]}</button>`).join('');
  applyView();
  // labels layer
  $('#smLabels').innerHTML = '';
  for (const p of K.parts) { if (p.noLabel) continue; const el = document.createElement('span'); el.textContent = p.name; el.dataset.p = p.id; p.el = el; $('#smLabels').append(el); }
  $('#smLab').classList.toggle('on', st.labels);
  // control
  const C = les.control, cb = $('#smCtl');
  if (!C) { cb.hidden = true; cb.innerHTML = ''; }
  else {
    cb.hidden = false;
    if (C.type === 'seg') cb.innerHTML = `<label>${esc(C.label)}</label><div class="seg2">${C.opts.map(o => `<button data-v="${o.v}"${o.v === st.c ? ' class="on"' : ''}>${esc(o.l)}</button>`).join('')}</div><div class="rd" id="smRd"></div>`;
    else cb.innerHTML = `<label for="smRange">${esc(C.label)}</label><input type="range" id="smRange" min="${C.min}" max="${C.max}" step="${C.step}" value="${st.c}"><div class="rd" id="smRd"></div>`;
    ctlRead();
  }
  $('#smCard').hidden = true;
  $('#smInfo').hidden = !api.info; $('#smInfo').innerHTML = ''; frame.ih = null;
  $('#smDone').classList.toggle('on', done.has(les.id));
  $('#smDone').textContent = done.has(les.id) ? '✓ Completada' : 'Marcar como completada';
  const all = LESSONS, i = all.indexOf(les);
  $('#smPrev').disabled = i === 0; $('#smNext').disabled = i === all.length - 1;
  syncAnim(); tab(st.tab || 'res'); tem();
}
function ctlRead() { const C = les.control; if (C && C.read) $('#smRd').innerHTML = C.read(st.c, st); }
function syncAnim() { $('#smPlay').textContent = st.playing ? '❚❚' : '▶'; $('#smPlay').setAttribute('aria-label', st.playing ? 'Pausar' : 'Reproducir'); }
function tab(t) {
  st.tab = t;
  document.querySelectorAll('#smTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  const B = $('#smBody'), S = les.steps || [];
  if (t === 'res') {
    B.innerHTML = `<h3>${esc(les.title)}</h3>${les.res.map(p => `<p>${p}</p>`).join('')}
      ${S.length ? `<h4>${les.stepsTitle || 'El mecanismo paso a paso'}</h4><ol class="stp" id="smSteps">${S.map((s, i) => `<li><button data-s="${i}"><b>${esc(s.n)}</b><span>${esc(s.d)}</span></button></li>`).join('')}</ol>` : ''}
      ${les.extra ? `<div class="tip">${les.extra}</div>` : ''}
      ${les.mapQ ? `<button class="tomaps" data-q="${esc(les.mapQ)}">Buscar en los 120 mapas: “${esc(les.mapQ)}”</button>` : ''}`;
  } else if (t === 'piezas') {
    B.innerHTML = `<p class="hint">Tocá una pieza en la lista o directamente en el modelo.</p><ul class="pl" id="smParts">${K.parts.filter(p => !p.noLabel && !p.hidden).map(p => `<li data-p="${p.id}"${st.sel === p.id ? ' class="on"' : ''}><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></li>`).join('')}</ul>`;
  } else if (t === 'pasos') {
    B.innerHTML = S.length ? `<p class="hint">${S.some(s => s.ph) ? 'Tocá una etapa para frenar la animación justo ahí.' : 'Tocá una etapa para ver esa parte del recorrido.'}</p><ol class="stp" id="smSteps">${S.map((s, i) => `<li><button data-s="${i}"><b>${i + 1} · ${esc(s.n)}</b><span>${esc(s.d)}</span></button></li>`).join('')}</ol>` : '<p class="hint">Esta lección no tiene etapas.</p>';
  } else {
    B.innerHTML = `<p class="hint">Ejemplos orientativos. Confirmá siempre con mediciones en el equipo real.</p>${(les.fallas || []).map(f => `<div class="fl"><b>${esc(f.s)}</b><p>${esc(f.c)}</p>${f.q ? `<button class="tomaps sm" data-q="${esc(f.q)}">Ver mapas: “${esc(f.q)}”</button>` : ''}</div>`).join('')}`;
  }
  stepUI();
}
function stepUI() {
  const i = stepIdx();
  document.querySelectorAll('#smSteps button').forEach(b => b.classList.toggle('on', +b.dataset.s === i));
  const s = curStep();
  $('#smChip').textContent = s ? s.n : ''; $('#smChip').hidden = !s;
}
function tem() {
  const q = ($('#smSearch')?.value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  $('#smCount').textContent = `${[...done].filter(id => LESSONS.some(l => l.id === id)).length} de ${LESSONS.length} completadas`;
  $('#smBar').style.width = (done.size / LESSONS.length * 100) + '%';
  $('#smTem').innerHTML = CATS.map(c => {
    const ls = LESSONS.filter(l => l.cat === c.id && (!q || (l.title + ' ' + c.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)));
    if (!ls.length) return '';
    return `<h4>${esc(c.name)}</h4><ul>${ls.map(l => `<li><a href="#sim-${l.id}" class="${l === les ? 'on' : ''}"><span>${String(LESSONS.indexOf(l) + 1).padStart(2, '0')}</span>${esc(l.title)}${done.has(l.id) ? '<i>✓</i>' : ''}</a></li>`).join('')}</ul>`;
  }).join('');
}

/* ---------- quiz ---------- */
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function quiz() {
  const pool = shuffle(LESSONS.filter(l => l.cat === les.cat).flatMap(l => l.quiz || []));
  const qs = shuffle((les.quiz || [])).concat(pool.filter(q => !(les.quiz || []).includes(q))).slice(0, 4);
  st.quiz = {qs, i: 0, ok: 0};
  $('#smQuiz').hidden = false; quizQ();
}
function quizQ() {
  const Q = st.quiz, box = $('#smQz');
  if (Q.i >= Q.qs.length) {
    const parts = K.parts.filter(p => !p.noLabel && p.g.visible && !p.hidden);
    box.innerHTML = `<p class="qn">Preguntas: ${Q.ok} de ${Q.qs.length} bien.</p><h3>Reto en 3D</h3><p>Buscá la pieza en el modelo y tocala.</p><button class="pri" id="smQ3d">Empezar reto</button><button id="smQx">Cerrar</button>`;
    Q.parts = parts; return;
  }
  const q = Q.qs[Q.i], ops = shuffle(q.o.map((o, k) => ({o, k})));
  box.innerHTML = `<p class="qn">Pregunta ${Q.i + 1} de ${Q.qs.length}</p><h3>${esc(q.q)}</h3><div class="qo">${ops.map(x => `<button data-k="${x.k}">${esc(x.o)}</button>`).join('')}</div><p class="qf" id="smQf"></p>`;
}
function quizPick(btn) {
  const Q = st.quiz, q = Q.qs[Q.i], k = +btn.dataset.k;
  if (Q.lock) return; Q.lock = true;
  const ok = k === q.a; if (ok) Q.ok++;
  btn.classList.add(ok ? 'ok' : 'bad');
  if (!ok) document.querySelector(`#smQz .qo button[data-k="${q.a}"]`)?.classList.add('ok');
  $('#smQf').innerHTML = (ok ? '<b>Bien.</b> ' : '<b>No.</b> ') + esc(q.x || '') + ' <button class="pri" id="smQn">Seguir</button>';
}
function quiz3d() {
  const Q = st.quiz; $('#smQuiz').hidden = true;
  const p = Q.parts[Math.random() * Q.parts.length | 0];
  st.quiz3d = {p, tries: 0};
  st.sel = null; paint(); card(); setView(les.view || st.view);
  $('#smReto').hidden = false; $('#smReto').innerHTML = `<span>Reto: tocá <b>«${esc(p.name)}»</b></span><button id="smRx">Salir</button>`;
}
function quizAnswer3d(pid) {
  const R3 = st.quiz3d; if (!pid) return;
  if (pid === R3.p.id) {
    st.sel = pid; paint(); card();
    $('#smReto').innerHTML = `<span>✓ ¡Esa es! <b>${esc(R3.p.name)}</b></span><button id="smRn">Otro reto</button><button id="smRx">Salir</button>`;
    st.quiz3d = {done: true};
  } else {
    R3.tries++;
    const w = K.byId[pid];
    $('#smReto').innerHTML = `<span>Eso es «${esc(w ? w.name : '?')}». Buscá <b>«${esc(R3.p.name)}»</b>${R3.tries >= 2 ? ' (te la marco)' : ''}</span><button id="smRx">Salir</button>`;
    if (R3.tries >= 2) { st.sel = R3.p.id; paint(); focusPart(R3.p); }
  }
}
function endQuiz3d() { st.quiz3d = null; const r = $('#smReto'); if (r) r.hidden = true; }

/* ---------- bindings ---------- */
function bindUI() {
  $('#smViews').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); });
  $('#smLab').addEventListener('click', () => { st.labels = !st.labels; $('#smLab').classList.toggle('on', st.labels); });
  const setFull = on => { const s = $('#smStage'); s.classList.toggle('full', on); document.documentElement.classList.toggle('smfull', on); $('#smFull').classList.toggle('on', on); $('#smFull').setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa'); placeCard(); };
  $('#smFull').addEventListener('click', () => setFull(!$('#smStage').classList.contains('full')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('#smStage').classList.contains('full')) setFull(false); });
  addEventListener('hashchange', () => { if (!location.hash.startsWith('#sim')) setFull(false); });
  $('#smZin').addEventListener('click', () => zoom(0.75));
  $('#smZout').addEventListener('click', () => zoom(1.33));
  $('#smRot').addEventListener('click', rot90);
  $('#smHome').addEventListener('click', () => fit());
  $('#smTour').addEventListener('click', () => st.tour ? stopTour() : startTour());
  $('#smPlay').addEventListener('click', () => { st.playing = !st.playing; if (st.playing) st.step = -1; syncAnim(); });
  $('#smRe').addEventListener('click', () => { st.ph = 0; st.step = -1; st.playing = true; syncAnim(); });
  $('#smPos').addEventListener('input', e => { st.ph = e.target.value / 1000; st.playing = false; st.step = -1; syncAnim(); });
  $('#smSpd').addEventListener('change', e => st.speed = +e.target.value);
  $('#smCtl').addEventListener('input', e => { if (e.target.id === 'smRange') { st.c = +e.target.value; ctlRead(); } });
  $('#smCtl').addEventListener('click', e => { const b = e.target.closest('.seg2 button'); if (!b) return; st.c = b.dataset.v; document.querySelectorAll('#smCtl .seg2 button').forEach(x => x.classList.toggle('on', x === b)); if (api.onCtl) api.onCtl(st); applyView(); ctlRead(); if (st.tab === 'piezas') tab('piezas'); });
  $('#smTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); });
  $('#smBody').addEventListener('click', e => {
    const s = e.target.closest('[data-s]'); if (s) { goStep(+s.dataset.s); return; }
    const li = e.target.closest('#smParts li'); if (li) { pick(li.dataset.p); const p = K.byId[li.dataset.p]; if (p.g.visible) focusPart(p); $('#smStage').scrollIntoView({behavior: 'smooth', block: 'nearest'}); return; }
    const m = e.target.closest('.tomaps'); if (m) toMaps(m.dataset.q);
  });
  const mqCard = matchMedia('(max-width:699px)'), placeCard = () => { const c = $('#smCard'), st0 = $('#smStage'), fs = st0.classList.contains('full'), below = mqCard.matches && !fs; c.classList.toggle('below', below); c.classList.toggle('fs', mqCard.matches && fs); if (below) { if (c.parentElement.id === 'smStage') $('#smInfo').before(c); } else if (c.parentElement.id !== 'smStage') $('#smTour').before(c); };
  placeCard(); mqCard.addEventListener('change', placeCard);
  $('#smCard').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'x') { stopTour(); pick(null); } else if (st.sel) focusPart(K.byId[st.sel]); });
  $('#smLabels').addEventListener('click', e => { const s = e.target.closest('span'); if (s) pick(s.dataset.p); });
  $('#smDone').addEventListener('click', () => { done.has(les.id) ? done.delete(les.id) : done.add(les.id); localStorage.setItem(LS, JSON.stringify([...done])); ui(); });
  $('#smPrev').addEventListener('click', () => go(LESSONS[LESSONS.indexOf(les) - 1]));
  $('#smNext').addEventListener('click', () => go(LESSONS[LESSONS.indexOf(les) + 1]));
  $('#smMenu').addEventListener('click', () => { $('#smDrawer').classList.add('on'); tem(); });
  $('#smDrawer').addEventListener('click', e => { if (e.target.id === 'smDrawer' || e.target.closest('#smDx') || e.target.closest('a')) $('#smDrawer').classList.remove('on'); });
  $('#smSearch').addEventListener('input', tem);
  $('#smQuizBtn').addEventListener('click', quiz);
  $('#smQuiz').addEventListener('click', e => {
    if (e.target.id === 'smQuiz' || e.target.id === 'smQx') { $('#smQuiz').hidden = true; return; }
    if (e.target.id === 'smQn') { st.quiz.i++; st.quiz.lock = false; quizQ(); return; }
    if (e.target.id === 'smQ3d') { quiz3d(); return; }
    const b = e.target.closest('.qo button'); if (b) quizPick(b);
  });
  $('#smReto').addEventListener('click', e => { if (e.target.id === 'smRx') endQuiz3d(); if (e.target.id === 'smRn') { st.quiz.parts = K.parts.filter(p => !p.noLabel && p.g.visible); quiz3d(); } });
}
function go(l) { if (l) location.hash = 'sim-' + l.id; }
function toMaps(q) {
  location.hash = 'mapas';
  setTimeout(() => { const i = document.querySelector('#q'); if (i) { i.value = q; i.dispatchEvent(new Event('input')); } }, 60);
}

/* ---------- public ---------- */
export function open(id) {
  if (!inited) init();
  id = id || localStorage.getItem('ac-sim-last') || 'split';
  if (!les || les.id !== id) load(id);
  resize();
  if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
}
export function close() { running = false; stopTour(); }
