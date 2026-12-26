import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadSlice, renderCensus, initConsole } from './apparatus.js';

/* Moria Vault — The Apparatus (brief v4)
   Real GLB vault door, authored camera passage, then the tasking console inside.
   Poses via ?pose=arrival|unlock|passage|inside for deterministic QA frames.
   Census + 13F figures come from data/slice.json (see apparatus.js). */

const CONCIERGE = 'https://moriamangement.github.io/moriavault-site/concierge.html';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const params = new URLSearchParams(location.search);
const pose = params.get('pose');
/* Deterministic pose pre-hide: arrival must never ghost through the
   translucent .inside panel while assets load (Promise.all gate is too late). */
if (pose && pose !== 'arrival') document.documentElement.classList.add('pose-inside');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try { const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}
if (!webglOK()) { $('fallback').classList.add('show'); $('loading').classList.add('hide'); }

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07080a);
scene.fog = new THREE.FogExp2(0x07080a, 0.05);

const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 60);

/* ---------- environment ---------- */
const texLoader = new THREE.TextureLoader();
function tex(url, repeat, srgb) {
  const t = texLoader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const floorMat = new THREE.MeshStandardMaterial({
  map: tex('textures/floor_diff.jpg', 5, true),
  normalMap: tex('textures/floor_nor.jpg', 5, false),
  roughness: 0.95, metalness: 0.02, color: 0x63676d
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), floorMat);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const brickMat = new THREE.MeshStandardMaterial({
  map: tex('textures/brick_diff.jpg', 4, true),
  normalMap: tex('textures/brick_nor.jpg', 4, false),
  roughness: 0.95, metalness: 0.0, color: 0x8d939c
});
function brickClone(rx, ry, col) {
  const m = brickMat.clone();
  m.map = tex('textures/brick_diff.jpg', 1, true); m.map.repeat.set(rx, ry);
  m.normalMap = tex('textures/brick_nor.jpg', 1, false); m.normalMap.repeat.set(rx, ry);
  m.color = new THREE.Color(col); return m;
}
function wall(w, h, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), brickMat);
  m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m;
}
const backWall = wall(34, 6, 0, 3, -16, 0); backWall.material = brickClone(11, 2.1, 0x7d838c);
const wl = wall(16, 6, -6.6, 3, -1, Math.PI / 2); wl.material = brickClone(5.5, 2.1, 0x828891);
const wr = wall(16, 6, 6.6, 3, -1, -Math.PI / 2); wr.material = brickClone(5.5, 2.1, 0x828891);
const fl = wall(5.2, 6, -4.6, 3, 0.35, 0); fl.material = brickClone(2.1, 2.1, 0x878d96);
const fr = wall(5.2, 6, 4.6, 3, 0.35, 0); fr.material = brickClone(2.1, 2.1, 0x878d96);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(34, 34),
  new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 1 }));
ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.8; scene.add(ceil);

/* lights — cool key, blue rim, hall glow */
const key = new THREE.SpotLight(0xe9f1ff, 190, 0, 0.5, 0.65, 2);
key.position.set(3.2, 5.4, 4.6); key.target.position.set(0, 1.3, 0);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x9fb6ff, 0.7); rim.position.set(-4, 3.4, -3); scene.add(rim);
const hall = new THREE.PointLight(0xbfd4ff, 16, 16, 2); hall.position.set(0, 2.7, -4.6); scene.add(hall);
/* the corridor beyond the vault — tight walls so interior views read as a hall */
const corridorL = new THREE.Mesh(new THREE.PlaneGeometry(15, 4),
  (function(){ const m = brickMat.clone(); m.map = tex('textures/brick_diff.jpg',1,true); m.map.repeat.set(6.5,1.6);
    m.normalMap = tex('textures/brick_nor.jpg',1,false); m.normalMap.repeat.set(6.5,1.6);
    m.color = new THREE.Color(0x767c85); return m; })());
corridorL.rotation.y = Math.PI / 2; corridorL.position.set(-2.8, 1.8, -8.1); corridorL.receiveShadow = true; scene.add(corridorL);
const corridorR = new THREE.Mesh(new THREE.PlaneGeometry(15, 4),
  (function(){ const m = brickMat.clone(); m.map = tex('textures/brick_diff.jpg',1,true); m.map.repeat.set(6.5,1.6);
    m.normalMap = tex('textures/brick_nor.jpg',1,false); m.normalMap.repeat.set(6.5,1.6);
    m.color = new THREE.Color(0x767c85); return m; })());
corridorR.rotation.y = -Math.PI / 2; corridorR.position.set(2.8, 1.8, -8.1); corridorR.receiveShadow = true; scene.add(corridorR);
const corridorCeil = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 15),
  new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 1 }));
corridorCeil.rotation.x = Math.PI / 2; corridorCeil.position.set(0, 3.2, -8.1); scene.add(corridorCeil);
const endWall = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6),
  (function(){ const m = brickMat.clone(); m.map = tex('textures/brick_diff.jpg',1,true); m.map.repeat.set(3,1.7);
    m.normalMap = tex('textures/brick_nor.jpg',1,false); m.normalMap.repeat.set(3,1.7);
    m.color = new THREE.Color(0x8d939c); return m; })());
endWall.position.set(0, 1.8, -14); endWall.receiveShadow = true; scene.add(endWall);
/* recessed ceiling strips — motivated light down the hall */
const stripMat = new THREE.MeshStandardMaterial({ color: 0x0c0e12, emissive: 0xd6e4ff, emissiveIntensity: 2.4, roughness: 1 });
[-2.2, -3.8, -5.4, -8.0, -10.6].forEach(z => {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.18), stripMat);
  s.rotation.x = Math.PI / 2; s.position.set(0, 2.95, z); scene.add(s);
  const pl = new THREE.PointLight(0xcfe0ff, 3, 4, 2); pl.position.set(0, 2.6, z); scene.add(pl);
});
const wash = new THREE.SpotLight(0xb9c8e8, 75, 0, 0.5, 0.85, 2);
wash.position.set(0, 3.0, -3.0); wash.target.position.set(0, 1.6, -14); scene.add(wash, wash.target);
const seam = new THREE.PointLight(0xdfe9ff, 0, 6, 2); seam.position.set(0, 1.3, 0.5); scene.add(seam);

/* ---------- door ---------- */
const state = { door: 0, handle: 0, bolts: 0, gate: 0, cam: 0, phase: 'loading' };
let doorNode = null, handleNode = null, gateNode = null;
const bolts = [];
const doorGroup = new THREE.Group(); doorGroup.position.x = 0.7; scene.add(doorGroup);

const gltfLoader = new GLTFLoader();
const hdrPromise = new Promise(res => new RGBELoader().load('hdris/studio_1k.hdr', t => {
  t.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(t).texture;
  scene.environmentIntensity = 0.32;
  t.dispose(); pm.dispose(); res();
}, undefined, () => res()));

const doorPromise = new Promise(res => gltfLoader.load('models/door_plain.glb', g => {
  const root = g.scene;
  // center the assembly on the door face
  const box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.sub(new THREE.Vector3(c.x, 0, c.z));
  doorGroup.add(root);
  root.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    const n = o.name;
    if (n === 'door') doorNode = o;
    else if (n === 'handle') handleNode = o;
    else if (n === 'day_gate') gateNode = o;
    else if (/^bolt_\d\d$/.test(n)) {
      const p = o.position.clone();
      const dir = new THREE.Vector2(p.x - 1.5, p.y).normalize();
      bolts.push({ node: o, orig: p, dir });
    }
  });
  if (doorNode) doorNode.rotation.set(0, 0, 0); // exported pose is pre-opened; closed = identity
  /* brushed-steel grain: procedural streak roughness + micro bump */
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#8c8c8c'; cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 256, a = 0.05 + Math.random() * 0.16;
    cx.strokeStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    cx.lineWidth = Math.random() * 1.4 + 0.3;
    cx.beginPath(); cx.moveTo(0, y); cx.lineTo(256, y + (Math.random() - 0.5) * 3); cx.stroke();
  }
  const brush = new THREE.CanvasTexture(cv);
  brush.wrapS = brush.wrapT = THREE.RepeatWrapping; brush.repeat.set(8, 8);
  root.traverse(o => {
    if (o.isMesh && o.material && o.material.name === 'bank_vault_door') {
      o.material.roughness = 0.5; o.material.roughnessMap = brush;
      o.material.bumpMap = brush; o.material.bumpScale = 0.35;
      o.material.envMapIntensity = 1.3; o.material.needsUpdate = true;
    }
  });
  /* grounding: soft contact shadow + stone sill */
  const sc = document.createElement('canvas'); sc.width = sc.height = 256;
  const sx = sc.getContext('2d');
  const grd = sx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,0.62)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.3)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = grd; sx.fillRect(0, 0, 256, 256);
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 5.5),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.set(0.55, 0.012, 0.2); scene.add(shadowPlane);
  const sillMat = new THREE.MeshStandardMaterial({ color: 0x4e535b, roughness: 0.94 });
  const sill = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.13, 0.5), sillMat);
  sill.position.set(0.7, 0.065, 1.95); sill.castShadow = sill.receiveShadow = true; scene.add(sill);
  const sill2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.09, 0.55), sillMat);
  sill2.position.set(0.7, 0.045, 2.5); sill2.receiveShadow = true; scene.add(sill2);
  res();
}, undefined, e => { console.error('door load fail', e); window.__doorErr = String(e && e.message || e); res(); }));

/* ---------- camera choreography ---------- */
const CAM = {
  arrival: { p: [1.05, 1.5, 4.8], l: [0.15, 1.3, 0] },
  approach: { p: [0.35, 1.46, 2.2], l: [0.1, 1.32, 0] },
  passage: { p: [0.1, 1.5, 1.5], l: [0.05, 1.3, -9] },
  inside: { p: [-0.25, 1.6, -3.0], l: [0.05, 1.15, -14] }
};
const _p = new THREE.Vector3(), _l = new THREE.Vector3();
function setCam(a, b, t) {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // easeInOutCubic
  _p.fromArray(a.p).lerp(_l.fromArray(b.p), e);
  const la = new THREE.Vector3().fromArray(a.l), lb = new THREE.Vector3().fromArray(b.l);
  camera.position.copy(_p);
  camera.lookAt(la.lerp(lb, e));
}
function applyState() {
  if (doorNode) doorNode.rotation.y = 1.22 * state.door;
  if (handleNode) handleNode.rotation.z = -Math.PI * 3 * state.handle;
  for (let i = 0; i < bolts.length; i++) {
    const b = bolts[i];
    const stag = Math.max(0, Math.min(1, state.bolts * 1.6 - i * 0.04));
    b.node.position.set(b.orig.x - b.dir.x * 0.22 * stag, b.orig.y - b.dir.y * 0.22 * stag, b.orig.z);
  }
  if (gateNode) gateNode.position.y = 1.25 + 2.5 * state.gate;
  seam.intensity = 9 * Math.min(1, state.door * 2);
}
function setPose(name) {
  if (name === 'arrival') { Object.assign(state, { door: 0, handle: 0, bolts: 0, gate: 0 }); setCam(CAM.arrival, CAM.arrival, 0); }
  if (name === 'unlock') { Object.assign(state, { door: 0.12, handle: 1, bolts: 1, gate: 1 }); setCam(CAM.approach, CAM.approach, 0); }
  if (name === 'passage') { Object.assign(state, { door: 1, handle: 1, bolts: 1, gate: 1 }); setCam(CAM.passage, CAM.passage, 0); }
  if (name === 'inside') { Object.assign(state, { door: 1, handle: 1, bolts: 1, gate: 1 }); setCam(CAM.inside, CAM.inside, 0); showInside(); }
  applyState();
}

/* ---------- sequence ---------- */
let seqT = -1;
const SEQ = 6.4;
function tickSeq(dt) {
  if (seqT < 0) return;
  seqT += dt;
  const t = seqT;
  state.handle = clamp01(t / 0.9);
  state.bolts = clamp01((t - 0.55) / 1.25);
  state.gate = clamp01((t - 1.35) / 0.9);
  state.door = easeInOut(clamp01((t - 1.8) / 1.9));
  if (t < 2.5) setCam(CAM.arrival, CAM.approach, clamp01(t / 2.5));
  else if (t < 4.6) setCam(CAM.approach, CAM.passage, clamp01((t - 2.5) / 2.1));
  else setCam(CAM.passage, CAM.inside, clamp01((t - 4.6) / 1.6));
  applyState();
  if (t >= SEQ) { seqT = -1; showInside(); }
}
const clamp01 = x => Math.max(0, Math.min(1, x));
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function showInside() {
  state.phase = 'inside';
  $('arrival').classList.add('gone');
  $('inside').classList.add('show');
  document.body.classList.add('is-inside');
}
function startSequence() {
  if (state.phase === 'entering' || state.phase === 'inside') return;
  if (reduced) { setPose('inside'); return; }
  state.phase = 'entering'; seqT = 0;
  $('arrival').classList.add('gone');
}

/* ---------- apparatus: census telemetry + tasking console (data/slice.json) ---------- */
const slicePromise = loadSlice().then(data => {
  renderCensus(data);
  initConsole(data, CONCIERGE);
  return data;
});
$('enterBtn').onclick = startSequence;
$('skipBtn').onclick = () => setPose('inside');

/* mellon: type the elvish word for friend anywhere on the arrival and the doors open */
let spoken = '';
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  spoken = (spoken + e.key.toLowerCase()).slice(-6);
  if (spoken === 'mellon' && state.phase === 'arrival') { spoken = ''; startSequence(); }
});

/* ---------- loop ---------- */
const mouse = { x: 0, y: 0 };
addEventListener('pointermove', e => {
  mouse.x = (e.clientX / innerWidth - 0.5); mouse.y = (e.clientY / innerHeight - 0.5);
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.phase === 'entering') tickSeq(dt);
  else if (state.phase === 'arrival' && !pose) {
    // gentle parallax on arrival only
    const a = CAM.arrival;
    camera.position.set(a.p[0] + mouse.x * 0.22, a.p[1] - mouse.y * 0.12, a.p[2]);
    camera.lookAt(a.l[0], a.l[1], a.l[2]);
  }
  renderer.render(scene, camera);
}

Promise.all([hdrPromise, doorPromise, slicePromise]).then(() => {
  $('loading').classList.add('hide');
  if (pose) { setPose(pose); state.phase = pose === 'inside' ? 'inside' : 'arrival'; if (pose !== 'arrival') $('arrival').classList.add('gone'); }
  else if (reduced) { setPose('inside'); }
  else { state.phase = 'arrival'; setCam(CAM.arrival, CAM.arrival, 0); applyState(); }
  const dg = $('diag');
  if (dg && params.get('debug')) dg.textContent = `DIAG door=${doorNode ? 1 : 0} handle=${handleNode ? 1 : 0} gate=${gateNode ? 1 : 0} bolts=${bolts.length} err=${window.__doorErr || 'none'} doorWpos=${doorNode ? doorNode.getWorldPosition(new THREE.Vector3()).toArray().map(v => v.toFixed(1)).join(',') : '-'} gpos=${doorGroup.position.toArray().map(v => v.toFixed(1)).join(',')} env=${scene.environment ? 1 : 0}`;
  loop();
});
addEventListener('error', e => { document.title = 'ERR ' + e.message; });

window.__vault = { state, setPose, startSequence, THREE, camera, scene };