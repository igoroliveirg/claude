// Realistic 3D ghost hands (three.js). Rigged hand models (adapted in Blender
// from the MIT-licensed WebXR generic-hand assets) are posed every frame with a
// small CCD inverse-kinematics solver so each fingertip lands on its key.
// The 3D render is composited into the caller's 2D canvas.
//
// Build: npm run build:hands  ->  js/hands3d.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import rightGlb from '../models/right-hand.glb';
import leftGlb from '../models/left-hand.glb';

const KH = (window.KH = window.KH || {});

const WHITE_W = 0.0235; // real white-key width in metres
const TILT = (38 * Math.PI) / 180; // camera tilt from straight down
const COS = Math.cos(TILT);
const SIN = Math.sin(TILT);

const FINGERS = {
  1: 'thumb',
  2: 'index-finger',
  3: 'middle-finger',
  4: 'ring-finger',
  5: 'pinky-finger',
};

// Hand frame (both models): fingers point -Z, palm faces -Y, X is lateral.
const FLEX_AXIS = new THREE.Vector3(-1, 0, 0);
const ABD_AXIS = new THREE.Vector3(0, 1, 0);
// A relaxed piano hand: fingers curved, wrist level.
const NATURAL = { mcp: 0.3, pip: 0.6, dipRatio: 0.65 };

let models = null; // { left: gltfScene, right: gltfScene }
let renderer = null;
let failed = false;

function parse(bytes) {
  return new Promise((resolve, reject) => {
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    new GLTFLoader().parse(buf, '', (g) => resolve(g.scene), reject);
  });
}

const ready = Promise.all([parse(rightGlb), parse(leftGlb)])
  .then(([right, left]) => {
    models = { right, left };
  })
  .catch((e) => {
    failed = true;
    console.warn('3D hands unavailable, using 2D hands', e);
  });

function getRenderer() {
  if (renderer || failed) return renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  } catch (e) {
    failed = true;
    console.warn('WebGL unavailable, using 2D hands', e);
  }
  return renderer;
}

const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpV3 = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();

// One rigged hand with joint state and an IK solver.
class Hand {
  constructor(side) {
    this.side = side;
    this.root = cloneSkinned(models[side]);
    this.mats = [];
    this.root.traverse((o) => {
      if (o.isMesh) {
        const m = new THREE.MeshPhysicalMaterial({
          color: 0xe0a585,
          roughness: 0.52,
          metalness: 0,
          sheen: 0.7,
          sheenRoughness: 0.45,
          sheenColor: new THREE.Color(0xff9c80),
          clearcoat: 0.08,
          clearcoatRoughness: 0.6,
        });
        o.material = m;
        o.frustumCulled = false;
        this.mats.push(m);
      }
    });
    this.bones = {};
    this.root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
    });
    this.group = new THREE.Group();
    this.group.add(this.root);
    // Joint records. Hinge axes are expressed in each bone's own rest frame.
    this.root.updateMatrixWorld(true);
    const rootInv = new THREE.Quaternion();
    this.root.getWorldQuaternion(rootInv).invert();
    const restRel = (b) => b.getWorldQuaternion(new THREE.Quaternion()).premultiply(rootInv);
    const joint = (name) => {
      const b = this.bones[name];
      const rel = restRel(b);
      const inv = rel.clone().invert();
      return {
        b,
        rest: b.quaternion.clone(),
        flexAxis: FLEX_AXIS.clone().applyQuaternion(inv).normalize(),
        abdAxis: ABD_AXIS.clone().applyQuaternion(inv).normalize(),
        off: new THREE.Quaternion(),
        flex: 0,
        abd: 0,
      };
    };
    this.fingers = {};
    for (let f = 2; f <= 5; f++) {
      const n = FINGERS[f];
      this.fingers[f] = {
        mcp: joint(`${n}-phalanx-proximal`),
        pip: joint(`${n}-phalanx-intermediate`),
        dip: joint(`${n}-phalanx-distal`),
        tip: this.bones[`${n}-tip`],
      };
    }
    this.thumb = {
        cmc: joint('thumb-metacarpal'),
        mcp: joint('thumb-phalanx-proximal'),
        ip: joint('thumb-phalanx-distal'),
        tip: this.bones['thumb-tip'],
    };
    // Natural pose and the fingertip offsets it produces (hand frame, metres).
    this.setNatural();
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    this.natTip = {};
    for (let f = 1; f <= 5; f++) {
      const tip = f === 1 ? this.thumb.tip : this.fingers[f].tip;
      this.natTip[f] = tip.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    }
    // thumb base and reach, so the hand can be placed where the thumb reaches
    const jp = (b) => b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const cmc = jp(this.thumb.cmc.b);
    const mcp = jp(this.thumb.mcp.b);
    const ip = jp(this.thumb.ip.b);
    this.base = { 1: cmc };
    this.reach = { 1: cmc.distanceTo(mcp) + mcp.distanceTo(ip) + ip.distanceTo(this.natTip[1]) };
    for (let f = 2; f <= 5; f++) {
      const F = this.fingers[f];
      const a = jp(F.mcp.b);
      const b = jp(F.pip.b);
      const c = jp(F.dip.b);
      this.base[f] = a;
      this.reach[f] = a.distanceTo(b) + b.distanceTo(c) + c.distanceTo(jp(F.tip));
    }
    this.pos = null;
    this.tgt = {};
    this.corr = new THREE.Vector3(); // learned offset that lets every finger reach
    this.yaw = 0; // learned hand rotation (pinky side deeper or shallower)
  }

  setNatural() {
    for (let f = 2; f <= 5; f++) {
      const F = this.fingers[f];
      F.mcp.flex = NATURAL.mcp;
      F.mcp.abd = 0;
      F.pip.flex = NATURAL.pip;
      this.applyFinger(F);
    }
    const T = this.thumb;
    T.cmc.off.identity();
    T.mcp.off.identity();
    T.ip.off.identity();
    this.applyThumb();
  }

  applyFinger(F) {
    const q = (j, a, ang) => tmpQ.setFromAxisAngle(a, ang);
    F.mcp.b.quaternion.copy(F.mcp.rest).multiply(q(F.mcp, F.mcp.flexAxis, F.mcp.flex)).multiply(tmpQ2.setFromAxisAngle(F.mcp.abdAxis, F.mcp.abd));
    F.pip.b.quaternion.copy(F.pip.rest).multiply(q(F.pip, F.pip.flexAxis, F.pip.flex));
    F.dip.b.quaternion.copy(F.dip.rest).multiply(q(F.dip, F.dip.flexAxis, F.pip.flex * NATURAL.dipRatio));
  }

  applyThumb() {
    for (const j of [this.thumb.cmc, this.thumb.mcp, this.thumb.ip]) j.b.quaternion.copy(j.rest).multiply(j.off);
  }

  // Signed rotation about world axis a that turns (tip - p) toward (target - p).
  static hingeStep(p, tip, target, a) {
    const v1 = tmpV1.subVectors(tip, p);
    const v2 = tmpV2.subVectors(target, p);
    v1.addScaledVector(a, -a.dot(v1));
    v2.addScaledVector(a, -a.dot(v2));
    if (v1.lengthSq() < 1e-9 || v2.lengthSq() < 1e-9) return 0;
    const cross = tmpV3.crossVectors(v1, v2);
    return Math.atan2(a.dot(cross), v1.dot(v2));
  }

  solveFinger(F, target, iters) {
    const p = new THREE.Vector3();
    const tip = new THREE.Vector3();
    const a = new THREE.Vector3();
    const wq = new THREE.Quaternion();
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    for (let it = 0; it < iters; it++) {
      // PIP (DIP follows it)
      F.pip.b.updateMatrixWorld(true);
      F.pip.b.getWorldPosition(p);
      F.tip.getWorldPosition(tip);
      a.copy(F.pip.flexAxis).applyQuaternion(F.pip.b.getWorldQuaternion(wq));
      F.pip.flex = clamp(F.pip.flex + 0.6 * Hand.hingeStep(p, tip, target, a), 0.05, 1.7);
      this.applyFinger(F);
      // MCP flexion
      F.mcp.b.updateMatrixWorld(true);
      F.mcp.b.getWorldPosition(p);
      F.tip.getWorldPosition(tip);
      a.copy(F.mcp.flexAxis).applyQuaternion(F.mcp.b.getWorldQuaternion(wq));
      F.mcp.flex = clamp(F.mcp.flex + 0.6 * Hand.hingeStep(p, tip, target, a), -0.25, 1.45);
      this.applyFinger(F);
      // MCP spread
      F.mcp.b.updateMatrixWorld(true);
      F.tip.getWorldPosition(tip);
      a.copy(F.mcp.abdAxis).applyQuaternion(F.mcp.b.getWorldQuaternion(wq));
      F.mcp.abd = clamp(F.mcp.abd + 0.7 * Hand.hingeStep(p, tip, target, a), -0.75, 0.75);
      this.applyFinger(F);
    }
    F.mcp.b.updateMatrixWorld(true);
  }

  solveThumb(target, iters) {
    const T = this.thumb;
    const p = new THREE.Vector3();
    const tip = new THREE.Vector3();
    const wq = new THREE.Quaternion();
    const limits = [
      [T.ip, 1.2],
      [T.mcp, 1.1],
      [T.cmc, 1.8],
    ];
    for (let it = 0; it < iters; it++) {
      for (const [j, max] of limits) {
        j.b.updateMatrixWorld(true);
        j.b.getWorldPosition(p);
        T.tip.getWorldPosition(tip);
        const inv = j.b.getWorldQuaternion(wq).invert();
        const v1 = tmpV1.subVectors(tip, p).applyQuaternion(inv).normalize();
        const v2 = tmpV2.subVectors(target, p).applyQuaternion(inv).normalize();
        const d = tmpQ.setFromUnitVectors(v1, v2);
        d.slerp(tmpQ2.identity(), 0.35);
        j.off.multiply(d);
        const ang = 2 * Math.acos(Math.min(1, Math.abs(j.off.w)));
        if (ang > max) j.off.slerpQuaternions(tmpQ2.identity(), j.off.clone(), max / ang);
        this.applyThumb();
      }
    }
    T.cmc.b.updateMatrixWorld(true);
  }
}

// One 3D view per keyboard (game canvas, lesson keyboard, chord lab).
class View {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);
    this.scene.add(new THREE.HemisphereLight(0xfff3ec, 0x3a2414, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(-0.35, 1, 0.75);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xffa060, 1.3);
    rim.position.set(0.5, 0.5, -1);
    this.scene.add(rim);
    this.hands = {};
  }

  hand(side) {
    if (!this.hands[side]) {
      const h = new Hand(side);
      this.hands[side] = h;
      this.scene.add(h.group);
    }
    return this.hands[side];
  }

  // cur: GhostHands state {left|right: {xs, alpha, pressed}}
  render(g, cur, geo, dt) {
    const R = getRenderer();
    if (!R || !models) return null;
    const dpr = window.devicePixelRatio || 1;
    const W = g.canvas.width / dpr;
    const H = g.canvas.height / dpr;
    const top = geo.top;
    const h = geo.h;
    const s = geo.ww / WHITE_W; // pixels per metre
    const k = 1 - Math.exp(-(dt || 0.016) * 14);

    // camera: screenX = x, screenY = top + z*cos - y*sin (pixel units)
    const z0 = (H / 2 - top) / COS;
    const P0 = new THREE.Vector3(W / 2, 0, z0);
    const d = new THREE.Vector3(0, -COS, -SIN);
    this.camera.left = -W / 2;
    this.camera.right = W / 2;
    this.camera.top = H / 2;
    this.camera.bottom = -H / 2;
    this.camera.up.set(0, SIN, -COS);
    this.camera.position.copy(P0).addScaledVector(d, -8000);
    this.camera.lookAt(P0);
    this.camera.updateProjectionMatrix();

    const toWorld = (px, py, yM) => {
      const y = yM * s;
      return new THREE.Vector3(px, y, (py - top + y * SIN) / COS);
    };
    const toScreen = (v) => ({ x: v.x, y: top + v.z * COS - v.y * SIN });

    const badges = [];
    const shadows = [];
    let fadeA = Infinity; // where the forearm starts fading out (screen y)
    let fadeB = Infinity; // fully transparent from here (at the wrist)
    let any = false;
    let alpha = 0;
    for (const side of ['left', 'right']) {
      const c = cur[side];
      const hd = this.hands[side];
      if (!c) {
        if (hd) hd.group.visible = false;
        continue;
      }
      any = true;
      const H3 = this.hand(side);
      H3.group.visible = true;
      alpha = Math.max(alpha, c.alpha);
      const pressed = c.pressed || {};
      // fingertip targets
      const goal = {};
      for (let f = 1; f <= 5; f++) {
        const note = pressed[f];
        let py;
        let yM;
        if (note != null) {
          const black = geo.isBlack(note);
          py = black ? top + h * 0.34 : top + h * (f === 1 ? 0.93 : 0.64);
          yM = black ? 0.006 : -0.003;
        } else {
          py = top + h * (f === 1 ? 0.95 : 0.66);
          yM = f === 1 ? 0.006 : 0.009;
        }
        goal[f] = toWorld(c.xs[f], py, yM);
      }
      // place the hand so a relaxed pose already sits near the targets
      const pos = new THREE.Vector3();
      let n = 0;
      for (let f = 2; f <= 5; f++) {
        pos.x += goal[f].x - H3.natTip[f].x * s;
        n++;
      }
      pos.x /= n;
      let zs = 0;
      let ys = 0;
      for (let f = 2; f <= 4; f++) {
        zs += goal[f].z - H3.natTip[f].z * s;
        ys += goal[f].y - H3.natTip[f].y * s;
      }
      // move the hand forward if the pinky could not reach otherwise
      pos.z = Math.min(zs / 3, goal[5].z - H3.natTip[5].z * s + 0.012 * s);
      pos.y = ys / 3 - 0.006 * s; // a little lower than relaxed: flatter, more visible fingers
      // Nudge the hand (forwards/backwards, up/down, never sideways) until every
      // finger can reach its target comfortably: not over-stretched, not cramped.
      for (let i = 0; i < 40; i++) {
        let moved = false;
        for (let f = 1; f <= 5; f++) {
          const v = goal[f].clone().sub(H3.base[f].clone().multiplyScalar(s).add(pos));
          const dist = v.length();
          const L = H3.reach[f] * s;
          const max = L * (f === 1 ? 0.9 : 0.93);
          const min = L * 0.5;
          v.x = 0;
          if (v.lengthSq() < 1e-6) continue;
          v.normalize();
          if (dist > max) {
            pos.addScaledVector(v, Math.min(dist - max, 0.004 * s));
            moved = true;
          } else if (dist < min && f > 1) {
            pos.addScaledVector(v, -Math.min(min - dist, 0.004 * s));
            moved = true;
          }
        }
        if (!moved) break;
      }
      // learned correction from previous frames (see feedback below)
      pos.add(H3.corr);
      if (!H3.pos) {
        H3.pos = pos.clone();
        for (let f = 1; f <= 5; f++) H3.tgt[f] = goal[f].clone();
      }
      H3.pos.lerp(pos, k);
      for (let f = 1; f <= 5; f++) H3.tgt[f].lerp(goal[f], Math.min(1, k * 1.4));
      H3.group.position.copy(H3.pos);
      H3.group.rotation.set(0, H3.yaw, 0);
      H3.group.scale.setScalar(s);
      H3.group.updateMatrixWorld(true);
      for (let f = 2; f <= 5; f++) H3.solveFinger(H3.fingers[f], H3.tgt[f], 6);
      H3.solveThumb(H3.tgt[1], 12);
      H3.group.updateMatrixWorld(true);

      // Feedback: wherever fingertips still miss, shift and turn the whole hand
      // toward the misses (like a pianist adjusting the hand), learned over frames.
      {
        const res = new THREE.Vector3();
        let wsum = 0;
        let torque = 0;
        let inertia = 0;
        for (let f = 1; f <= 5; f++) {
          const w = pressed[f] != null ? 1 : 0.2;
          const tip = (f === 1 ? H3.thumb.tip : H3.fingers[f].tip).getWorldPosition(new THREE.Vector3());
          const r = H3.tgt[f].clone().sub(tip);
          res.addScaledVector(r, w);
          wsum += w;
          const ax = tip.x - H3.pos.x;
          const az = tip.z - H3.pos.z;
          torque += w * (az * r.x - ax * r.z); // (a x r).y
          inertia += w * (ax * ax + az * az);
        }
        res.multiplyScalar(0.6 / wsum);
        H3.corr.add(res);
        const lim = 0.07 * s;
        if (H3.corr.length() > lim) H3.corr.setLength(lim);
        if (inertia > 1e-6) H3.yaw = Math.max(-0.5, Math.min(0.5, H3.yaw + (0.5 * torque) / inertia));
      }
      for (let f = 1; f <= 5; f++) {
        const tp = (f === 1 ? H3.thumb.tip : H3.fingers[f].tip).getWorldPosition(new THREE.Vector3());
        const gap = Math.max(0, tp.y) / s;
        shadows.push({ ...toScreen(new THREE.Vector3(tp.x, 0, tp.z)), a: c.alpha * Math.max(0, 0.45 - gap * 25), r: geo.ww * (0.32 + gap * 8) });
      }
      for (let f = 1; f <= 5; f++) {
        if (pressed[f] == null) continue;
        const tip = (f === 1 ? H3.thumb.tip : H3.fingers[f].tip).getWorldPosition(new THREE.Vector3());
        badges.push({ ...toScreen(tip), f, side, alpha: c.alpha });
      }
      const wrist = H3.bones['wrist'].getWorldPosition(new THREE.Vector3());
      const knuckle = H3.fingers[3].mcp.b.getWorldPosition(new THREE.Vector3());
      const ks = toScreen(knuckle);
      const ws = toScreen(wrist);
      fadeA = Math.min(fadeA, ks.y + (ws.y - ks.y) * 0.6);
      fadeB = Math.min(fadeB, ws.y);
      const lp = toScreen(knuckle.lerp(wrist, 0.8));
      badges.push({ label: true, side, x: lp.x, y: H - 16, alpha: c.alpha });
    }
    if (!any) return [];

    R.setPixelRatio(dpr);
    const size = R.getSize(new THREE.Vector2());
    if (size.x !== W || size.y !== H) R.setSize(W, H, false);
    R.render(this.scene, this.camera);
    for (const sh of shadows) {
      if (sh.a <= 0.01) continue;
      const grd = g.createRadialGradient(sh.x, sh.y, 0, sh.x, sh.y, sh.r);
      grd.addColorStop(0, `rgba(0, 0, 0, ${sh.a})`);
      grd.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(sh.x, sh.y, sh.r, sh.r * 0.6, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Soft edges: fade the back of the hand high above the keys and the forearm
    // towards the wrist, so no hard cut (canvas edge or the model's open wrist) shows.
    const cw = g.canvas.width;
    const ch = g.canvas.height;
    if (!this.tmp) this.tmp = document.createElement('canvas');
    const tmp = this.tmp;
    if (tmp.width !== cw || tmp.height !== ch) {
      tmp.width = cw;
      tmp.height = ch;
    }
    const t = tmp.getContext('2d');
    t.globalCompositeOperation = 'copy';
    t.drawImage(R.domElement, 0, 0, cw, ch);
    t.globalCompositeOperation = 'destination-in';
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const stops = [
      [Math.max(0, top - h * 0.85), 0],
      [Math.max(0, top - h * 0.2), 0.24],
      [top + h * 0.3, 0.8],
      [Math.min(H - 2, fadeA, fadeB - 4), 1],
      [Math.min(H, fadeB), 0],
    ];
    const grd = t.createLinearGradient(0, 0, 0, ch);
    let last = -1;
    for (const [y, a] of stops) {
      const f = clamp01((y * dpr) / ch);
      const pos = Math.max(last, f);
      grd.addColorStop(pos, `rgba(0,0,0,${a})`);
      last = pos;
    }
    t.fillStyle = grd;
    t.fillRect(0, 0, cw, ch);
    t.globalCompositeOperation = 'source-over';
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    // rendered opaque, made translucent here so the hand reads as one clean layer
    g.globalAlpha = 0.62 * alpha;
    g.drawImage(tmp, 0, 0);
    g.restore();
    return badges;
  }
}

KH.Hands3D = {
  ready,
  get ok() {
    return !!models && !failed;
  },
  View,
};
