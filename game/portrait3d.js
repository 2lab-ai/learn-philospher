// Live Three.js WebGL2 Top-70% 3D Blender Character Portrait Stage!
// Renders HUGE sculpted Blender GLB characters on Left & Right with 3-point theatrical lighting,
// active-speaker zoom/spotlight, idle breathing, blinking eyelids, ear bounce, and voice-synced jaw lip-sync!

import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

export class Portrait3DStage {
  constructor(canvas) {
    this.canvas = canvas;
    this.loader = new GLTFLoader();
    this.modelCache = new Map();
    this.visible = false;
    this.rafId = null;

    this.leftId = null;
    this.rightId = null;
    this.leftModel = null;
    this.rightModel = null;
    this.activeSide = 'left'; // 'left' | 'right' | 'both'
    this.mouthGetter = () => 0;

    this.initRenderer();
  }

  initRenderer() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
    } catch (e) {
      console.warn('Portrait3D WebGL init fallback:', e);
      this.renderer = null;
      return;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(27, 16 / 9, 0.1, 30);
    this.camera.position.set(0, 1.18, 3.85);
    this.camera.lookAt(0, 1.10, 0);

    // Dramatic AAA Studio 3-Point Portrait Lighting!
    this.ambient = new THREE.HemisphereLight(0xdce8ff, 0x261e2a, 0.85);
    this.scene.add(this.ambient);

    this.keyLeft = new THREE.SpotLight(0xfff1d6, 3.8, 12, Math.PI / 3.2, 0.55);
    this.keyLeft.position.set(-2.2, 2.5, 3.2);
    this.scene.add(this.keyLeft);

    this.keyRight = new THREE.SpotLight(0xfff1d6, 3.8, 12, Math.PI / 3.2, 0.55);
    this.keyRight.position.set(2.2, 2.5, 3.2);
    this.scene.add(this.keyRight);

    this.rimBack = new THREE.DirectionalLight(0xffcf7a, 1.8);
    this.rimBack.position.set(0, 2.2, -3.0);
    this.scene.add(this.rimBack);

    this.leftSlot = new THREE.Group();
    this.rightSlot = new THREE.Group();
    this.scene.add(this.leftSlot);
    this.scene.add(this.rightSlot);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.renderer) return;
    const w = Math.max(320, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(200, this.canvas.clientHeight || Math.floor(window.innerHeight * 0.7));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // On narrow mobile screens, pull camera back slightly so both huge 3D portraits fit comfortably!
    const narrow = w / h < 1.15;
    this.camera.position.z = narrow ? 5.15 : 3.75;
    this.camera.updateProjectionMatrix();
  }

  async loadModel(charId) {
    if (!this.renderer) return null;
    if (!this.modelCache.has(charId)) {
      const p = new Promise((resolve) => {
        this.loader.load(
          `assets/models/${charId}.glb`,
          (gltf) => resolve(gltf.scene),
          undefined,
          () => resolve(null)
        );
      });
      this.modelCache.set(charId, p);
    }
    const base = await this.modelCache.get(charId);
    if (!base) return null;
    const clone = base.clone(true);
    // Locate articulated bones/nodes exported from Blender!
    const rig = { root: clone, torso: null, head: null, jaw: null, earL: null, earR: null, lidL: null, lidR: null, armL: null, armR: null, baseY: 0 };
    clone.traverse((obj) => {
      if (obj.name === 'Torso') rig.torso = obj;
      else if (obj.name === 'Head') rig.head = obj;
      else if (obj.name === 'Jaw') rig.jaw = obj;
      else if (obj.name === 'EarL') rig.earL = obj;
      else if (obj.name === 'EarR') rig.earR = obj;
      else if (obj.name === 'EyelidL') rig.lidL = obj;
      else if (obj.name === 'EyelidR') rig.lidR = obj;
      else if (obj.name === 'ArmL') rig.armL = obj;
      else if (obj.name === 'ArmR') rig.armR = obj;
    });
    // Adjust height for shorter Apo so his expressive face & tall ears fill the top 70% frame cleanly!
    rig.baseY = charId === 'apo' ? 0.22 : 0.0;
    clone.position.y = rig.baseY;
    return rig;
  }

  async setCast(leftId, rightId, activeSide = 'left') {
    this.activeSide = activeSide;
    if (!this.renderer) return;

    if (leftId !== this.leftId) {
      this.leftId = leftId;
      while (this.leftSlot.children.length) this.leftSlot.remove(this.leftSlot.children[0]);
      this.leftModel = leftId ? await this.loadModel(leftId) : null;
      if (this.leftModel) this.leftSlot.add(this.leftModel.root);
    }
    if (rightId !== this.rightId) {
      this.rightId = rightId;
      while (this.rightSlot.children.length) this.rightSlot.remove(this.rightSlot.children[0]);
      this.rightModel = rightId ? await this.loadModel(rightId) : null;
      if (this.rightModel) this.rightSlot.add(this.rightModel.root);
    }
  }

  setActiveSide(side) {
    this.activeSide = side;
  }

  show(mouthGetter) {
    this.mouthGetter = mouthGetter || (() => 0);
    this.visible = true;
    this.resize();
    if (!this.rafId && this.renderer) {
      const loop = (now) => {
        if (!this.visible) {
          this.rafId = null;
          return;
        }
        this.render(now / 1000);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  hide() {
    this.visible = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  animateRig(slot, rig, side, t, isActive, mouth) {
    if (!rig) return;
    const isLeft = side === 'left';
    const xBase = isLeft ? -1.04 : 1.04;
    const yawBase = isLeft ? 0.36 : -0.36;

    // Dramatic scale & spotlight framing (make portraits HUGE across the 70% stage!)
    const targetScale = isActive ? 1.38 : 1.18;
    const curS = slot.scale.x || 1.25;
    const s = curS + (targetScale - curS) * 0.12;
    slot.scale.set(s, s, s);

    const targetZ = isActive ? 0.35 : -0.18;
    slot.position.x = xBase;
    slot.position.z += (targetZ - slot.position.z) * 0.12;
    slot.position.y = -0.32 + Math.sin(t * 2.1 + (isLeft ? 0 : 1.8)) * 0.018;
    slot.rotation.y = yawBase + Math.sin(t * 0.9 + (isLeft ? 0 : 2)) * 0.06;

    // Head conversational nod & jaw voice lip-sync!
    if (rig.head) {
      rig.head.rotation.x = isActive ? Math.sin(t * 5.2) * 0.045 * (0.3 + mouth) : Math.sin(t * 1.4) * 0.02;
      rig.head.rotation.z = Math.sin(t * 1.6 + (isLeft ? 0 : 1)) * 0.03;
    }
    if (rig.jaw) {
      const open = isActive ? mouth * 0.38 : 0.0;
      rig.jaw.rotation.x = open;
    }
    // Periodic natural eye blink!
    const blinkCycle = (t + (isLeft ? 0.4 : 2.1)) % 4.3;
    const blink = blinkCycle > 4.14 ? 2.6 : 0.35;
    if (rig.lidL) rig.lidL.scale.y = blink;
    if (rig.lidR) rig.lidR.scale.y = blink;

    // Expressive ear bounce on Gyeon-yu & Apo!
    if (rig.earL) rig.earL.rotation.z = Math.sin(t * (isActive ? 6.5 : 2.0)) * (isActive ? 0.12 : 0.04);
    if (rig.earR) rig.earR.rotation.z = -Math.sin(t * (isActive ? 6.5 : 2.0) + 0.5) * (isActive ? 0.12 : 0.04);

    if (rig.armL && rig.armR) {
      const gest = isActive ? mouth * 0.22 : 0;
      rig.armL.rotation.x = -0.1 - gest * Math.sin(t * 4.5);
      rig.armR.rotation.x = -0.1 + gest * Math.cos(t * 4.5);
    }
  }

  render(t) {
    if (!this.renderer) return;
    const mouth = Math.max(0, Math.min(1, Number(this.mouthGetter() || 0)));
    const leftActive = this.activeSide === 'left' || this.activeSide === 'both';
    const rightActive = this.activeSide === 'right' || this.activeSide === 'both';

    // Focus key spotlights dynamically onto the speaking character!
    this.keyLeft.intensity += ((leftActive ? 4.6 : 1.4) - this.keyLeft.intensity) * 0.12;
    this.keyRight.intensity += ((rightActive ? 4.6 : 1.4) - this.keyRight.intensity) * 0.12;

    this.animateRig(this.leftSlot, this.leftModel, 'left', t, leftActive, leftActive ? mouth : 0);
    this.animateRig(this.rightSlot, this.rightModel, 'right', t, rightActive, rightActive ? mouth : 0);

    this.renderer.render(this.scene, this.camera);
  }
}
