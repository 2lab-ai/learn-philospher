// Full-Screen Walkable Real-Time 3D WebGL Modern Philosophy Demo (Part 3 — Cafe of Existence)
// Loads Blender-crafted modern-cafe.glb + gyeonyu.glb + apo.glb + nietzsche.glb + wittgenstein.glb + sartre.glb
// Click ANYWHERE on the 3D checkered floor to walk 3D Gyeon-yu & Apo smoothly in real-time 3D!

import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { applyComicOutline } from './portrait3d.js';

const MONUMENTS_3D = [
  { id: 'nietzsche', actionId: 'explore-3d-nietzsche', labelKo: '니체 · 영원회귀 모래시계', pos: new THREE.Vector3(-3.6, 0, -1.4), stand: new THREE.Vector3(-2.6, 0, -0.3) },
  { id: 'wittgenstein', actionId: 'explore-3d-wittgenstein', labelKo: '비트겐슈타인 · 사다리 & 오리-토끼', pos: new THREE.Vector3(0.0, 0, -2.5), stand: new THREE.Vector3(0.0, 0, -1.1) },
  { id: 'sartre', actionId: 'explore-3d-sartre', labelKo: '사르트르 · 존재의 카페 거울', pos: new THREE.Vector3(3.6, 0, -1.4), stand: new THREE.Vector3(2.4, 0, -0.3) },
];

export class World3D {
  constructor(canvas, onInteract, onHover) {
    this.canvas = canvas;
    this.onInteract = onInteract;
    this.onHover = onHover;
    this.loader = new GLTFLoader();
    this.active = false;
    this.loaded = false;
    this.rafId = null;

    this.raycaster = new THREE.Raycaster();
    this.mouseNdc = new THREE.Vector2();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // 3D Walking Characters State
    this.gyeonPos = new THREE.Vector3(0.0, 0, 2.2);
    this.gyeonTarget = new THREE.Vector3(0.0, 0, 2.2);
    this.gyeonYaw = Math.PI;
    this.gyeonWalking = false;
    this.pendingAction = null;

    this.apoPos = new THREE.Vector3(-0.9, 0, 2.7);
    this.apoYaw = Math.PI;

    // Smooth camera orbit offset
    this.camYaw = 0;
    this.dragging = false;
    this.dragStartX = 0;
    this.dragMoved = false;

    this.hitTargets = [];
    this.monumentMarkers = new Map();
    this.rigs = {};

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.isSoftwareGL = false;
    this.bindEvents();
  }

  initRenderer() {
    if (this.renderer) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      const gl = this.renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = gl ? (dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))) : '';
      this.isSoftwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
      this.renderer.setPixelRatio(this.isSoftwareGL ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
    } catch (e) {
      console.warn('World3D WebGL init failed:', e);
      this.renderer = null;
      return;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131932);
    this.scene.fog = new THREE.FogExp2(0x131932, 0.028);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 80);
    this.camera.position.set(0, 4.4, 7.6);
    this.camera.lookAt(0, 1.1, -1.2);

    // Warm Parisian Twilight Bistro Lighting
    this.scene.add(new THREE.HemisphereLight(0xaac4ff, 0x342430, 1.08));
    const moon = new THREE.DirectionalLight(0xffe8c4, 1.55);
    moon.position.set(5, 9, 6);
    this.scene.add(moon);

    for (const [x, z, col] of [[-5.4, -4.3, 0xffc96b], [0, -4.5, 0xffd284], [5.4, -4.3, 0xffc96b], [-3.6, -1.4, 0xffc266], [3.6, -1.4, 0x7acbff]]) {
      const pt = new THREE.PointLight(col, 3.6, 15);
      pt.position.set(x, 3.5, z);
      this.scene.add(pt);
    }

    // Floating Starfield Sky Dome
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 240; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 18;
      const y = 3.5 + Math.random() * 14;
      starPos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff5d6, size: 0.14 })));

    // 3D Click-to-Walk Floor Target Ring
    const ringGeo = new THREE.RingGeometry(0.18, 0.30, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.walkRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd97d, transparent: true, opacity: 0.0, side: THREE.DoubleSide }));
    this.walkRing.position.y = 0.04;
    this.scene.add(this.walkRing);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.renderer) return;
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  loadGLB(url) {
    return new Promise((resolve) => {
      this.loader.load(url, (g) => resolve(g.scene), undefined, () => resolve(null));
    });
  }

  extractRig(model) {
    const r = { root: model, legL: null, legR: null, armL: null, armR: null, earL: null, earR: null, head: null };
    model.traverse((o) => {
      if (o.name === 'LegL') r.legL = o;
      else if (o.name === 'LegR') r.legR = o;
      else if (o.name === 'ArmL') r.armL = o;
      else if (o.name === 'ArmR') r.armR = o;
      else if (o.name === 'EarL') r.earL = o;
      else if (o.name === 'EarR') r.earR = o;
      else if (o.name === 'Head') r.head = o;
    });
    return r;
  }

  async ensureLoaded() {
    if (this.loaded || !this.renderer) return;
    this.loaded = true;

    // 1. Load Blender-crafted Modern Cafe 3D Plaza!
    const cafe = await this.loadGLB('assets/models/modern-cafe.glb');
    if (cafe) {
      this.cafeScene = cafe;
      // Rotate Y so Blender +Y depth aligns with Three -Z
      this.scene.add(cafe);
      cafe.traverse((o) => {
        if (o.name === 'DuckRabbitPoly') this.duckRabbit = o;
      });
    }

    // 2. Load playable commercial-grade 3D Detective Duo (Gyeon-yu & Apo) with Sam & Max comic ink outlines!
    const gye = await this.loadGLB('assets/models/gyeonyu.glb');
    if (gye) {
      applyComicOutline(gye, 0.011, 0x100e14);
      gye.scale.setScalar(0.88);
      gye.position.copy(this.gyeonPos);
      this.scene.add(gye);
      this.rigs.gyeonyu = this.extractRig(gye);
    }

    const apo = await this.loadGLB('assets/models/apo.glb');
    if (apo) {
      applyComicOutline(apo, 0.009, 0x100e14);
      apo.scale.setScalar(0.92);
      apo.position.copy(this.apoPos);
      this.scene.add(apo);
      this.rigs.apo = this.extractRig(apo);
    }

    // 3. Load 3D Modern Philosophers standing beside their iconic monuments!
    const npcPlacements = [
      { id: 'nietzsche', actionId: 'explore-3d-nietzsche', label: '니체 (영원회귀)', x: -2.4, z: -1.6, yaw: 0.45 },
      { id: 'wittgenstein', actionId: 'explore-3d-wittgenstein', label: '비트겐슈타인 (사다리)', x: 1.0, z: -2.2, yaw: -0.2 },
      { id: 'sartre', actionId: 'explore-3d-sartre', label: '사르트르 (존재의 거울)', x: 2.3, z: -1.4, yaw: -0.55 },
    ];
    for (const p of npcPlacements) {
      const m = await this.loadGLB(`assets/models/${p.id}.glb`);
      if (m) {
        applyComicOutline(m, 0.011, 0x100e14);
        m.scale.setScalar(0.88);
        m.position.set(p.x, 0, p.z);
        m.rotation.y = p.yaw;
        this.scene.add(m);
        this.rigs[p.id] = this.extractRig(m);
      }
      // Invisible generous raycast hitbox around philosopher + monument for effortless clicking!
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(1.25, 1.25, 2.8, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      const mon = MONUMENTS_3D.find((x) => x.id === p.id);
      hit.position.set((p.x + mon.pos.x) * 0.5, 1.3, (p.z + mon.pos.z) * 0.5);
      hit.userData = { id: p.id, actionId: p.actionId, labelKo: mon.labelKo, stand: mon.stand };
      this.scene.add(hit);
      this.hitTargets.push(hit);

      // Subtle warm atmospheric floor light-pool under each philosopher (NOT harsh debug rings!)
      const bGeo = new THREE.CircleGeometry(0.72, 28);
      bGeo.rotateX(-Math.PI / 2);
      const bMat = new THREE.MeshBasicMaterial({ color: 0xffd478, transparent: true, opacity: 0.22, depthWrite: false });
      const beacon = new THREE.Mesh(bGeo, bMat);
      beacon.position.set(p.x, 0.02, p.z);
      this.scene.add(beacon);
      this.monumentMarkers.set(p.id, beacon);
    }
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.button === 2) {
        this.dragging = true;
        this.dragStartX = e.clientX;
        this.dragMoved = false;
        return;
      }
      if (e.button === 0) {
        this.handleLeftClick(e.clientX, e.clientY);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      if (this.dragging) {
        const dx = e.clientX - this.dragStartX;
        if (Math.abs(dx) > 4) this.dragMoved = true;
        this.camYaw -= dx * 0.0055;
        this.dragStartX = e.clientX;
        return;
      }
      const hit = this.pickMonument(e.clientX, e.clientY);
      if (this.onHover) this.onHover(hit ? hit.userData : null, e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.key === 'ArrowLeft') this.camYaw -= 0.14;
      if (e.key === 'ArrowRight') this.camYaw += 0.14;
    });
  }

  setRayFromScreen(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.mouseNdc.x = ((cx - r.left) / r.width) * 2 - 1;
    this.mouseNdc.y = -((cy - r.top) / r.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
  }

  pickMonument(cx, cy) {
    if (!this.renderer || this.hitTargets.length === 0) return null;
    this.setRayFromScreen(cx, cy);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    return hits.length > 0 ? hits[0].object : null;
  }

  handleLeftClick(cx, cy) {
    if (!this.renderer) return;
    const monHit = this.pickMonument(cx, cy);
    if (monHit) {
      const info = monHit.userData;
      this.walkTo3D(info.stand.x, info.stand.z, () => {
        if (this.onInteract) this.onInteract(info.actionId, info.id);
      });
      return;
    }

    // Raycast walkable 3D cafe floor!
    this.setRayFromScreen(cx, cy);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, pt)) {
      const tx = Math.max(-5.6, Math.min(5.6, pt.x));
      const tz = Math.max(-3.6, Math.min(4.6, pt.z));
      this.walkTo3D(tx, tz, null);
    }
  }

  walkTo3D(tx, tz, onArrive) {
    this.gyeonTarget.set(tx, 0, tz);
    this.pendingAction = onArrive;
    this.gyeonWalking = true;
    if (this.walkRing) {
      this.walkRing.position.set(tx, 0.04, tz);
      this.walkRing.material.opacity = 0.9;
      this.walkRing.scale.setScalar(0.6);
    }
  }

  walkToMonumentById(id, onArrive) {
    const m = MONUMENTS_3D.find((x) => x.id === id);
    if (!m) {
      if (onArrive) onArrive();
      return;
    }
    this.walkTo3D(m.stand.x, m.stand.z, onArrive);
  }

  /** Project 3D world character head cleanly into 2D screen coords (directly above speaker's head, clear of Apo & Nietzsche!). */
  getSpeakerScreenAnchor(role) {
    const pos = role === 'rabbit' ? this.apoPos.clone() : this.gyeonPos.clone();
    if (!this.camera) {
      return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.35 };
    }
    pos.y += role === 'rabbit' ? 1.55 : 2.10;
    pos.project(this.camera);
    const sx = (pos.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-pos.y * 0.5 + 0.5) * window.innerHeight;
    return {
      x: Math.min(window.innerWidth - 220, Math.max(220, sx + 105)),
      y: Math.min(window.innerHeight - 160, Math.max(120, sy - 14)),
    };
  }

  async activate(exploredMonuments = []) {
    this.active = true;
    if (!this.renderer) this.initRenderer();
    await this.ensureLoaded();
    this.updateExplored(exploredMonuments);
    this.resize();
    if (!this.rafId && this.renderer) {
      let last = performance.now();
      let lastDraw = 0;
      const minFrameMs = this.isSoftwareGL ? 160 : 0;
      const loop = (now) => {
        if (!this.active) {
          this.rafId = null;
          return;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.update(dt, now / 1000);
        if (!minFrameMs || lastDraw === 0 || now - lastDraw >= minFrameMs) {
          lastDraw = now;
          this.renderer.render(this.scene, this.camera);
        }
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  deactivate() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  updateExplored(list) {
    const set = new Set(list || []);
    for (const [id, ring] of this.monumentMarkers.entries()) {
      ring.material.color.setHex(set.has(id) ? 0x62f5a8 : 0xffe28a);
    }
  }

  update(dt, t) {
    // 1. Walk 3D Gyeon-yu across the cafe floor!
    if (this.gyeonWalking) {
      const dx = this.gyeonTarget.x - this.gyeonPos.x;
      const dz = this.gyeonTarget.z - this.gyeonPos.z;
      const dist = Math.hypot(dx, dz);
      const speed = 3.2;
      if (dist <= speed * dt + 0.08) {
        this.gyeonPos.copy(this.gyeonTarget);
        this.gyeonWalking = false;
        if (this.pendingAction) {
          const cb = this.pendingAction;
          this.pendingAction = null;
          cb();
        }
      } else {
        this.gyeonPos.x += (dx / dist) * speed * dt;
        this.gyeonPos.z += (dz / dist) * speed * dt;
        const targetYaw = Math.atan2(dx, dz) + Math.PI;
        this.gyeonYaw = targetYaw;
      }
    }

    // Animate 3D Gyeon-yu swagger walk & comic breathing
    const gr = this.rigs.gyeonyu;
    if (gr) {
      gr.root.position.x = this.gyeonPos.x;
      gr.root.position.z = this.gyeonPos.z;
      gr.root.position.y = this.gyeonWalking ? Math.abs(Math.sin(t * 9.5)) * 0.09 : Math.sin(t * 2.2) * 0.015;
      gr.root.rotation.y = this.gyeonYaw;
      gr.root.rotation.z = this.gyeonWalking ? Math.sin(t * 9.5) * 0.065 : Math.sin(t * 1.4) * 0.015;
      gr.root.rotation.x = this.gyeonWalking ? 0.05 : 0;
    }

    // 2. Walk & Hop 3D Apo smoothly behind Gyeon-yu!
    const behindX = this.gyeonPos.x - Math.sin(this.gyeonYaw - Math.PI) * 1.15 - 0.35;
    const behindZ = this.gyeonPos.z - Math.cos(this.gyeonYaw - Math.PI) * 1.15;
    const adx = behindX - this.apoPos.x;
    const adz = behindZ - this.apoPos.z;
    const adist = Math.hypot(adx, adz);
    const apoMoving = adist > 0.16;
    if (apoMoving) {
      const sp = Math.min(3.4, adist * 2.2);
      this.apoPos.x += (adx / adist) * sp * dt;
      this.apoPos.z += (adz / adist) * sp * dt;
      this.apoYaw = Math.atan2(adx, adz) + Math.PI;
    }
    const ar = this.rigs.apo;
    if (ar) {
      ar.root.position.x = this.apoPos.x;
      ar.root.position.z = this.apoPos.z;
      const hop = apoMoving ? Math.abs(Math.sin(t * 11)) : 0;
      ar.root.position.y = apoMoving ? hop * 0.24 : Math.abs(Math.sin(t * 2.6)) * 0.035;
      ar.root.rotation.y = this.apoYaw;
      ar.root.rotation.z = apoMoving ? Math.sin(t * 11) * 0.08 : Math.sin(t * 2.0) * 0.025;
      const sq = apoMoving ? 1 + (hop - 0.5) * 0.12 : 1;
      ar.root.scale.set(0.92 / Math.sqrt(sq), 0.92 * sq, 0.92 / Math.sqrt(sq));
    }

    // Subtle living idle sway on Modern Philosophers
    for (const [id, phase] of [['nietzsche', 0.4], ['wittgenstein', 1.7], ['sartre', 3.1]]) {
      const r = this.rigs[id];
      if (r) {
        r.root.position.y = Math.sin(t * 1.9 + phase) * 0.015;
        r.root.rotation.z = Math.sin(t * 1.2 + phase) * 0.018;
      }
    }

    // 3. Ambient monument motion
    if (this.duckRabbit) {
      this.duckRabbit.rotation.y = t * 0.85;
      this.duckRabbit.rotation.x = Math.sin(t * 0.6) * 0.35;
    }
    if (this.walkRing && this.walkRing.material.opacity > 0) {
      this.walkRing.material.opacity = Math.max(0, this.walkRing.material.opacity - dt * 1.3);
      this.walkRing.scale.addScalar(dt * 1.4);
    }

    // 4. Smooth Third-Person Follow + Orbit Camera!
    const dist = 6.8;
    const camTargetX = this.gyeonPos.x * 0.55 + Math.sin(this.camYaw) * dist;
    const camTargetZ = this.gyeonPos.z * 0.45 + Math.cos(this.camYaw) * dist;
    this.camera.position.x += (camTargetX - this.camera.position.x) * Math.min(1, dt * 3.5);
    this.camera.position.z += (camTargetZ - this.camera.position.z) * Math.min(1, dt * 3.5);
    this.camera.position.y = 4.35;
    this.camera.lookAt(this.gyeonPos.x * 0.45, 1.15, this.gyeonPos.z * 0.35 - 0.8);
  }
}
