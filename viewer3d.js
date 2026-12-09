import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

class WineClub3DViewer {
  constructor() {
    this.container = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.pmrem = null;
    this.envRT = null;
    this.gridHelper = null;
    this.modelRoot = null;
    this.wireOverlays = [];
    this.currentUrl = null;
    this.currentMode = 'material'; // 'clay' | 'wireframe' | 'material'
    this.autoRotate = false;
    this.showGrid = true;
    this.active = false;
    this.rafId = null;
    this.resizeObserver = null;
    this.loadToken = 0;

    // Studio clay & wireframe shared materials
    this.clayMat = new THREE.MeshStandardMaterial({
      color: 0x8e939b,
      roughness: 0.62,
      metalness: 0.0,
      side: THREE.DoubleSide
    });

    this.clayOffsetMat = new THREE.MeshStandardMaterial({
      color: 0x8e939b,
      roughness: 0.62,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1.2,
      polygonOffsetUnits: 1.2
    });

    this.wireMat = new THREE.MeshBasicMaterial({
      color: 0x56c8f5,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });

    // Loaders (100% offline local Draco WASM/JS decoder, relative URL compatible with GitHub Pages subpaths)
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      new URL('./vendor/three/addons/libs/draco/gltf/', import.meta.url).toString()
    );
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.defaultCamPos = new THREE.Vector3(2.8, 2.0, 3.2);
    this.defaultTarget = new THREE.Vector3(0, 0.8, 0);
  }

  init(containerEl) {
    if (this.renderer && this.container === containerEl) return;
    this.container = containerEl;

    const w = Math.max(containerEl.clientWidth, 320);
    const h = Math.max(containerEl.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    containerEl.innerHTML = '';
    containerEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#141416');

    // Studio PMREM RoomEnvironment for realistic metallic / glass / velvet PBR reflections
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;

    // Three-point calibrated studio lighting (crucial for Clay & Clay+Wireframe volume readability)
    const hemiLight = new THREE.HemisphereLight(0xf2f4f8, 0x26282e, 0.65);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.85);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = false;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.85);
    fillLight.position.set(-6, 4, 3);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.05);
    rimLight.position.set(-2, 6, -7);
    this.scene.add(rimLight);

    // Subtle ground grid
    this.gridHelper = new THREE.GridHelper(12, 24, 0x45454e, 0x25252b);
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.72;
    this.gridHelper.visible = this.showGrid;
    this.scene.add(this.gridHelper);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.01, 200);
    this.camera.position.copy(this.defaultCamPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.screenSpacePanning = true;
    this.controls.autoRotate = this.autoRotate;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(containerEl);
  }

  setActive(isActive) {
    this.active = Boolean(isActive);
    if (this.active) {
      this.resize();
      if (!this.rafId) this._animate();
    } else if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setBackground(hexColor) {
    if (!this.scene) return;
    try {
      this.scene.background = new THREE.Color(hexColor || '#141416');
    } catch (_) {}
  }

  resize() {
    if (!this.renderer || !this.camera || !this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    if (!this.active) {
      this.rafId = null;
      return;
    }
    this.rafId = requestAnimationFrame(() => this._animate());
    if (this.controls) this.controls.update();
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _disposeCurrentModel() {
    if (this.modelRoot && this.scene) {
      this.scene.remove(this.modelRoot);
      this.modelRoot.traverse((obj) => {
        if (obj.isMesh && !obj.userData.isWireOverlay) {
          if (obj.geometry) obj.geometry.dispose();
          const orig = obj.userData.origMaterial || obj.material;
          const mats = Array.isArray(orig) ? orig : [orig];
          for (const m of mats) {
            if (!m || m === this.clayMat || m === this.clayOffsetMat || m === this.wireMat) continue;
            for (const val of Object.values(m)) {
              if (val && val.isTexture) val.dispose();
            }
            if (typeof m.dispose === 'function') m.dispose();
          }
        }
      });
    }
    this.modelRoot = null;
    this.wireOverlays = [];
  }

  loadModel(url, { onProgress, onLoaded, onError } = {}) {
    if (!this.renderer) return;
    if (this.currentUrl === url && this.modelRoot) {
      this.applyDisplayMode(this.currentMode);
      if (onLoaded) onLoaded(this._cachedStats || {});
      return;
    }

    const token = ++this.loadToken;
    this.currentUrl = url;
    this._disposeCurrentModel();

    this.gltfLoader.load(
      url,
      (gltf) => {
        if (token !== this.loadToken) return;

        const root = gltf.scene || gltf.scenes[0];
        if (!root) {
          if (onError) onError(new Error('GLB 模型中未检测到有效场景根节点'));
          return;
        }

        // Compute bounding box & center prop cleanly resting on Y=0
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const wrapper = new THREE.Group();
        root.position.x -= center.x;
        root.position.z -= center.z;
        root.position.y -= box.min.y;
        wrapper.add(root);

        let totalVerts = 0;
        let totalTris = 0;
        let meshCount = 0;
        const matSet = new Set();

        const meshList = [];
        wrapper.traverse((obj) => {
          if (obj.isMesh) {
            meshList.push(obj);
          }
        });

        for (const mesh of meshList) {
          meshCount++;
          const geom = mesh.geometry;
          if (geom) {
            const pos = geom.attributes.position;
            if (pos) totalVerts += pos.count;
            if (geom.index) {
              totalTris += Math.round(geom.index.count / 3);
            } else if (pos) {
              totalTris += Math.round(pos.count / 3);
            }
          }

          // Backup original PBR materials and calibrate envMapIntensity
          mesh.userData.origMaterial = mesh.material;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m) {
              matSet.add(m);
              if (typeof m.envMapIntensity === 'number') {
                m.envMapIntensity = Math.max(m.envMapIntensity, 1.0);
              }
            }
          }

          // Attach zero-copy wireframe overlay child (toggled in 'wireframe' mode)
          const wireMesh = new THREE.Mesh(mesh.geometry, this.wireMat);
          wireMesh.userData.isWireOverlay = true;
          wireMesh.visible = false;
          wireMesh.renderOrder = 2;
          mesh.add(wireMesh);
          this.wireOverlays.push(wireMesh);
        }

        this.modelRoot = wrapper;
        this.scene.add(wrapper);

        // Fit grid & camera nicely to bounding box
        const maxDim = Math.max(size.x, size.y, size.z, 0.25);
        const gridScale = Math.max(1, Math.ceil(maxDim * 2.2) / 12);
        this.gridHelper.scale.set(gridScale, 1, gridScale);

        const fovRad = (this.camera.fov * Math.PI) / 180;
        const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.55;
        this.defaultTarget.set(0, size.y * 0.48, 0);
        this.defaultCamPos.set(
          dist * 0.72,
          size.y * 0.55 + dist * 0.38,
          dist * 0.85
        );

        this.camera.near = Math.max(0.005, maxDim * 0.002);
        this.camera.far = Math.max(120, maxDim * 80);
        this.camera.updateProjectionMatrix();
        this.resetCamera();

        this.applyDisplayMode(this.currentMode);

        this._cachedStats = {
          verts: totalVerts,
          tris: totalTris,
          meshes: meshCount,
          materials: matSet.size,
          dimensions: {
            x: Number(size.x.toFixed(2)),
            y: Number(size.y.toFixed(2)),
            z: Number(size.z.toFixed(2))
          }
        };

        if (onLoaded) onLoaded(this._cachedStats);
      },
      (xhr) => {
        if (token !== this.loadToken) return;
        if (onProgress) {
          const pct =
            xhr.lengthComputable && xhr.total > 0
              ? Math.min(100, Math.round((xhr.loaded / xhr.total) * 100))
              : null;
          onProgress(pct, xhr.loaded, xhr.total);
        }
      },
      (err) => {
        if (token !== this.loadToken) return;
        this.currentUrl = null;
        if (onError) onError(err);
      }
    );
  }

  /**
   * 3 Display Modes:
   * - 'clay'      : 灰模 (Neutral studio matte clay #8e939b)
   * - 'wireframe' : 带网格的灰模 (Clay with polygonOffset + sharp wireframe overlay)
   * - 'material'  : 带材质的效果 (Original PBR materials + RoomEnvironment IBL)
   */
  applyDisplayMode(mode) {
    this.currentMode = mode;
    if (!this.scene) return;

    // Use RoomEnvironment IBL strongly in material mode; soften slightly in clay modes so studio 3-point key/fill/rim shapes form cleanly
    if (this.envRT) {
      this.scene.environment = mode === 'material' ? this.envRT.texture : null;
    }

    if (!this.modelRoot) return;
    this.modelRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.userData.isWireOverlay) {
        obj.visible = mode === 'wireframe';
        return;
      }
      if (mode === 'clay') {
        obj.material = this.clayMat;
      } else if (mode === 'wireframe') {
        obj.material = this.clayOffsetMat;
      } else {
        if (obj.userData.origMaterial) {
          obj.material = obj.userData.origMaterial;
        }
      }
    });
  }

  resetCamera() {
    if (!this.camera || !this.controls) return;
    this.camera.position.copy(this.defaultCamPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
    if (this.controls) this.controls.autoRotate = this.autoRotate;
  }

  setShowGrid(visible) {
    this.showGrid = Boolean(visible);
    if (this.gridHelper) this.gridHelper.visible = this.showGrid;
  }
}

window.WineClub3DViewer = new WineClub3DViewer();
window.dispatchEvent(new CustomEvent('wineclub-3d-ready'));
