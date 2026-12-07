// Live Three.js WebGL2 Top-70% Commercial-Grade Sam & Max 3D Character Portrait Stage!
// Loads sculpted & textured Telltale-style GLB characters on Left & Right with 3-point comic-noir lighting,
// inverted-hull black comic ink outlines, active-speaker zoom/spotlight, and voice-RMS reactive animation!

import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

/**
 * Adds a crisp Telltale Sam & Max inverted-hull comic ink outline shell along smooth vertex normals!
 */
export function applyComicOutline(root, thickness = 0.011, color = 0x100e14) {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const toAdd = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || obj.userData._isOutline) return;
    if (obj.material) {
      obj.material.roughness = 0.72;
      obj.material.metalness = 0.04;
    }
    const geo = obj.geometry.clone();
    const pos = geo.attributes.position;
    const nrm = geo.attributes.normal;
    if (pos && nrm) {
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(
          i,
          pos.getX(i) + nrm.getX(i) * thickness,
          pos.getY(i) + nrm.getY(i) * thickness,
          pos.getZ(i) + nrm.getZ(i) * thickness
        );
      }
      pos.needsUpdate = true;
    }
    const shell = new THREE.Mesh(geo, outlineMat);
    shell.userData._isOutline = true;
    toAdd.push({ parent: obj.parent || root, shell, ref: obj });
  });
  for (const { parent, shell, ref } of toAdd) {
    shell.position.copy(ref.position);
    shell.rotation.copy(ref.rotation);
    shell.scale.copy(ref.scale);
    parent.add(shell);
  }
}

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
    this.renderer = null;
    this.isSoftwareGL = false;
  }

  initRenderer() {
    if (this.renderer) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      const gl = this.renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = gl ? (dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))) : '';
      this.isSoftwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
      this.renderer.setPixelRatio(this.isSoftwareGL ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;
    } catch (e) {
      console.warn('Portrait3D WebGL init fallback:', e);
      this.renderer = null;
      return;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(25, 16 / 9, 0.1, 30);
    this.camera.position.set(0, 1.44, 3.22);
    this.camera.lookAt(0, 1.38, 0);

    // Commercial Telltale Sam & Max 4-Point Theatrical Lighting (warm face eye-catch fill so Gyeon-yu's eyes gleam!)
    this.ambient = new THREE.HemisphereLight(0xfff5e4, 0x2c3046, 1.18);
    this.scene.add(this.ambient);

    this.faceFill = new THREE.DirectionalLight(0xfff0d4, 1.15);
    this.faceFill.position.set(0.0, 1.55, 3.6);
    this.scene.add(this.faceFill);

    this.keyLeft = new THREE.SpotLight(0xfff4dd, 4.2, 12, Math.PI / 2.8, 0.55);
    this.keyLeft.position.set(-2.0, 2.6, 3.2);
    this.scene.add(this.keyLeft);

    this.keyRight = new THREE.SpotLight(0xfff4dd, 4.2, 12, Math.PI / 2.8, 0.55);
    this.keyRight.position.set(2.0, 2.6, 3.2);
    this.scene.add(this.keyRight);

    this.rimBack = new THREE.DirectionalLight(0x88ccff, 1.55);
    this.rimBack.position.set(0, 2.3, -3.0);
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
    const narrow = w / h < 1.15;
    this.camera.position.z = narrow ? 4.45 : 3.22;
    this.camera.updateProjectionMatrix();
  }

  async loadModel(charId) {
    if (!this.renderer) return null;
    if (!this.modelCache.has(charId)) {
      const p = new Promise((resolve) => {
        this.loader.load(
          `assets/models/${charId}.glb`,
          (gltf) => {
            applyComicOutline(gltf.scene, charId === 'apo' ? 0.008 : 0.010, 0x100e14);
            resolve(gltf.scene);
          },
          undefined,
          () => resolve(null)
        );
      });
      this.modelCache.set(charId, p);
    }
    const base = await this.modelCache.get(charId);
    if (!base) return null;
    const clone = base.clone(true);
    // Normalize framing so both tall human/hound detectives and shorter Apo fill the Top-70% bust frame cleanly!
    const isApo = charId === 'apo';
    const baseScale = isApo ? 1.16 : 1.0;
    const baseY = isApo ? 0.42 : 0.0;
    clone.position.y = baseY;
    clone.scale.setScalar(baseScale);
    return { root: clone, baseScale, baseY, charId };
  }

  async setCast(leftId, rightId, activeSide = 'left') {
    this.activeSide = activeSide;
    if (!this.renderer) this.initRenderer();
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
    if (!this.renderer) this.initRenderer();
    this.resize();
    if (!this.rafId && this.renderer) {
      let lastDraw = 0;
      const minFrameMs = this.isSoftwareGL ? 160 : 0;
      const loop = (now) => {
        if (!this.visible) {
          this.rafId = null;
          return;
        }
        if (!minFrameMs || lastDraw === 0 || now - lastDraw >= minFrameMs) {
          lastDraw = now;
          this.render(now / 1000);
        }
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
    const xBase = isLeft ? -0.78 : 0.78;
    const yawBase = isLeft ? 0.34 : -0.34;

    // Dramatic speaker emphasis zoom & comic-noir voice-RMS squash/nod!
    const targetScale = isActive ? 1.18 : 1.02;
    const curS = slot.scale.x || 1.08;
    const s = curS + (targetScale - curS) * 0.12;
    const talkSquash = isActive ? mouth * 0.032 : 0;
    slot.scale.set(s * (1 - talkSquash * 0.45), s * (1 + talkSquash), s);

    const targetZ = isActive ? 0.32 : -0.18;
    slot.position.x = xBase;
    slot.position.z += (targetZ - slot.position.z) * 0.12;

    const breathe = Math.sin(t * 2.1 + (isLeft ? 0 : 1.8)) * 0.015;
    const talkBounce = isActive ? mouth * 0.032 * Math.abs(Math.sin(t * 11)) : 0;
    slot.position.y = -0.26 + breathe + talkBounce;

    slot.rotation.y = yawBase + Math.sin(t * 0.95 + (isLeft ? 0 : 2.0)) * 0.055;
    slot.rotation.x = isActive ? Math.sin(t * 6.0) * 0.045 * (0.25 + mouth) : Math.sin(t * 1.4) * 0.015;
    slot.rotation.z = (isLeft ? -1 : 1) * (isActive ? 0.025 + mouth * 0.03 : 0.0) + Math.sin(t * 1.7 + (isLeft ? 0 : 1)) * 0.022;
  }

  render(t) {
    if (!this.renderer) return;
    const mouth = Math.max(0, Math.min(1, Number(this.mouthGetter() || 0)));
    const leftActive = this.activeSide === 'left' || this.activeSide === 'both';
    const rightActive = this.activeSide === 'right' || this.activeSide === 'both';

    this.keyLeft.intensity += ((leftActive ? 4.4 : 1.5) - this.keyLeft.intensity) * 0.12;
    this.keyRight.intensity += ((rightActive ? 4.4 : 1.5) - this.keyRight.intensity) * 0.12;

    this.animateRig(this.leftSlot, this.leftModel, 'left', t, leftActive, leftActive ? mouth : 0);
    this.animateRig(this.rightSlot, this.rightModel, 'right', t, rightActive, rightActive ? mouth : 0);

    this.renderer.render(this.scene, this.camera);
  }
}
