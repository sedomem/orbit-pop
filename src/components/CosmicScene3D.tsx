import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WORLDS } from '../config/constants';

export interface Scene3DTelemetry {
  aimAngle: number;
  shotImpulse: number;
  impactTrauma: number;
  combo: number;
}

interface CosmicScene3DProps {
  worldId: number;
  paused?: boolean;
  layoutMode?: 'title' | 'gameplay';
  telemetryRef?: React.MutableRefObject<Scene3DTelemetry>;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetAccent = new THREE.Color();
const _targetSecondary = new THREE.Color();

interface ShardSeed {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  speed: number;
  scale: number;
  phase: number;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
      return /swiftshader|llvmpipe|software|microsoft basic render|warp/.test(rendererName);
    }
  } catch {
    // Ignore extension lookup errors
  }
  return false;
}

export function CosmicScene3D({
  worldId,
  paused = false,
  layoutMode = 'gameplay',
  telemetryRef,
}: CosmicScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    worldId,
    paused,
    layoutMode,
    dirtyRender: true,
  });

  const wakeRef = useRef<(() => void) | null>(null);

  stateRef.current.worldId = worldId;
  stateRef.current.paused = paused;
  stateRef.current.layoutMode = layoutMode;
  stateRef.current.dirtyRender = true;

  useEffect(() => {
    wakeRef.current?.();
  }, [worldId, paused, layoutMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const deviceMemory =
      typeof navigator !== 'undefined'
        ? ((navigator as { deviceMemory?: number }).deviceMemory ?? 8)
        : 8;
    const isCompactMobile = window.innerWidth < 768 || deviceMemory <= 4;

    if (isSoftwareGl) {
      renderer.setPixelRatio(1);
    } else if (isCompactMobile) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x070b19, 0.022);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0.3, 12.2);

    // PMREM Environment for crisp metallic/crystalline specular reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x070b19, 0.65);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xf8fafc, 2.1);
    dirLight.position.set(6, 9, 8);
    scene.add(dirLight);

    const coreLight = new THREE.PointLight(0x38bdf8, 5.2, 22, 1.5);
    coreLight.position.set(0, 0.5, -1.5);
    scene.add(coreLight);

    const rimLight = new THREE.PointLight(0xa855f7, 3.2, 20, 1.6);
    rimLight.position.set(-5.5, -3.5, 4);
    scene.add(rimLight);

    // Composite 9-part Procedural 3D Orbital Sanctuary Assembly
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      metalness: 0.35,
      roughness: 0.18,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    heroGroup.add(coreMesh);

    const cageGeo = new THREE.IcosahedronGeometry(1.34, 0);
    const cageMat = isCompactMobile || isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.25,
          roughness: 0.16,
          transparent: true,
          opacity: 0.28,
          wireframe: true,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          metalness: 0.15,
          roughness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          transparent: true,
          opacity: 0.28,
          wireframe: true,
        });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    heroGroup.add(cageMesh);

    const ring1Geo = new THREE.TorusGeometry(2.05, 0.048, 14, 72);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.22,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ringMat1);
    ring1.rotation.x = Math.PI * 0.38;
    heroGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.58, 0.032, 12, 72);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xa855f7,
      emissiveIntensity: 0.75,
      metalness: 0.65,
      roughness: 0.2,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ringMat2);
    ring2.rotation.x = -Math.PI * 0.32;
    ring2.rotation.y = Math.PI * 0.22;
    heroGroup.add(ring2);

    const ring3Geo = new THREE.TorusGeometry(3.12, 0.02, 10, 84);
    const ringMat3 = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.42,
      metalness: 0.9,
      roughness: 0.18,
    });
    const ring3 = new THREE.Mesh(ring3Geo, ringMat3);
    ring3.rotation.x = Math.PI * 0.46;
    ring3.rotation.z = Math.PI * 0.15;
    heroGroup.add(ring3);

    // 4 Orbiting Beacon Satellites mounted onto ring2
    const beaconGeo = new THREE.OctahedronGeometry(0.15, 0);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.0,
      metalness: 0.4,
      roughness: 0.15,
    });
    const beacons: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(Math.cos(ang) * 2.58, Math.sin(ang) * 2.58, 0);
      ring2.add(beacon);
      beacons.push(beacon);
    }

    // World 5 Singularity Knot Core Accent (fades up in high worlds)
    const knotGeo = new THREE.TorusKnotGeometry(1.52, 0.025, 96, 10, 2, 3);
    const knotMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.65,
      metalness: 0.75,
      roughness: 0.2,
      transparent: true,
      opacity: 0.0,
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    heroGroup.add(knotMesh);

    // InstancedMesh Cosmic Shard & Star Field (scaled cleanly for mobile GPUs)
    const SHARD_COUNT = isSoftwareGl ? 64 : isCompactMobile ? 88 : 150;
    const shardGeo = new THREE.OctahedronGeometry(0.09, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.55,
      roughness: 0.22,
      emissive: 0x1e293b,
      emissiveIntensity: 0.4,
    });
    const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    const shardSeeds: ShardSeed[] = [];

    for (let i = 0; i < SHARD_COUNT; i++) {
      const seed: ShardSeed = {
        x: ((Math.sin(i * 17.3) * 0.5 + 0.5) - 0.5) * 22,
        y: ((Math.cos(i * 23.7) * 0.5 + 0.5) - 0.5) * 16,
        z: -13 + ((i * 7.9) % 13),
        rx: (i * 0.43) % (Math.PI * 2),
        ry: (i * 0.71) % (Math.PI * 2),
        speed: 0.14 + (i % 7) * 0.055,
        scale: 0.45 + (i % 6) * 0.24,
        phase: i * 0.85,
      };
      shardSeeds.push(seed);

      _dummy.position.set(seed.x, seed.y, seed.z);
      _dummy.rotation.set(seed.rx, seed.ry, 0);
      _dummy.scale.setScalar(seed.scale);
      _dummy.updateMatrix();
      shardInstanced.setMatrixAt(i, _dummy.matrix);

      if (i % 3 === 0) _color.set(0x38bdf8);
      else if (i % 3 === 1) _color.set(0xa855f7);
      else _color.set(0xe2e8f0);
      shardInstanced.setColorAt(i, _color);
    }
    shardInstanced.instanceMatrix.needsUpdate = true;
    if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;
    shardInstanced.computeBoundingSphere();
    scene.add(shardInstanced);

    const handleResize = () => {
      if (!renderer || !container) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      stateRef.current.dirtyRender = true;
      wakeRef.current?.();
    };
    window.addEventListener('resize', handleResize);

    // Software WebGL fence-based pacing (per threejs/SKILL.md)
    const afterDraw = (cb: () => void) => {
      if (isSoftwareGl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.WAIT_FAILED || status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
              gl.deleteSync(sync);
              window.setTimeout(cb, 80);
            } else {
              window.setTimeout(poll, 16);
            }
          };
          window.setTimeout(poll, 0);
          return;
        }
      }
      window.setTimeout(cb, 80);
    };

    let rafId = 0;
    let scheduled = false;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastWorldApplied = -1;

    const scheduleNext = () => {
      if (disposed || scheduled) return;
      scheduled = true;
      rafId = requestAnimationFrame(tick);
    };

    wakeRef.current = () => {
      lastTime = performance.now();
      scheduleNext();
    };

    const tick = () => {
      scheduled = false;
      if (disposed || !renderer) return;

      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;

      const { worldId: curWorldId, paused: isPaused, layoutMode: mode, dirtyRender } =
        stateRef.current;

      // Apply world theme colors smoothly
      const world = WORLDS.find((w) => w.id === curWorldId) ?? WORLDS[0];
      _targetAccent.set(world.accentHex);
      _targetSecondary.set(world.secondaryHex);

      if (lastWorldApplied !== curWorldId) {
        lastWorldApplied = curWorldId;
        for (let i = 0; i < SHARD_COUNT; i++) {
          if (i % 4 === 0) _color.copy(_targetAccent);
          else if (i % 4 === 1) _color.copy(_targetSecondary);
          else if (i % 4 === 2) _color.set(0xf8fafc);
          else _color.copy(_targetAccent).lerp(_targetSecondary, 0.5);
          shardInstanced.setColorAt(i, _color);
        }
        if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;
      }

      const colorLerp = dirtyRender ? 1 : Math.min(1, dt * 4.5);
      coreMat.color.lerp(_targetAccent, colorLerp);
      coreMat.emissive.lerp(_targetAccent, colorLerp);
      ringMat1.emissive.lerp(_targetAccent, colorLerp);
      ringMat2.emissive.lerp(_targetSecondary, colorLerp);
      ringMat3.emissive.lerp(_targetAccent, colorLerp);
      beaconMat.emissive.lerp(_targetAccent, colorLerp);
      coreLight.color.lerp(_targetAccent, colorLerp);
      rimLight.color.lerp(_targetSecondary, colorLerp);

      const targetKnotOpacity = curWorldId >= 4 ? (curWorldId === 5 ? 0.85 : 0.35) : 0.0;
      knotMat.opacity = dirtyRender
        ? targetKnotOpacity
        : THREE.MathUtils.damp(knotMat.opacity, targetKnotOpacity, 3.5, dt);
      knotMesh.visible = knotMat.opacity > 0.02;
      knotMat.color.lerp(_targetSecondary, colorLerp);
      knotMat.emissive.lerp(_targetAccent, colorLerp);

      // Telemetry Bridge (aim parallax, combo spin boost, shot recoil, trauma)
      const tel = telemetryRef?.current;
      let aimOffset = 0;
      let comboBoost = 1;
      let trauma = 0;
      let impulse = 0;
      if (tel) {
        aimOffset = Math.max(-0.9, Math.min(0.9, tel.aimAngle - Math.PI / 2));
        comboBoost = 1 + Math.min(2.8, Math.max(0, tel.combo - 1) * 0.45);
        trauma = tel.impactTrauma;
        impulse = tel.shotImpulse;
        tel.impactTrauma = Math.max(0, tel.impactTrauma - dt * 2.2);
        tel.shotImpulse = Math.max(0, tel.shotImpulse - dt * 4.5);
      }

      if (!isPaused && !prefersReducedMotion) {
        elapsed += dt;
      }

      // Smooth damped camera & hero core placement
      const targetCamX = aimOffset * -0.85;
      const targetCamY = mode === 'title' ? 0.15 : 0.38;
      const targetCamZ = mode === 'title' ? 11.6 : 12.6 + impulse * 0.32 - trauma * 0.4;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 7.0, dt);
      camera.lookAt(0, mode === 'title' ? 0.3 : 0.1, -3.2);

      const targetHeroX = mode === 'title' ? 0 : aimOffset * 0.32;
      const targetHeroY = mode === 'title' ? 2.15 + Math.sin(elapsed * 0.8) * 0.1 : 0.55;
      const targetHeroZ = mode === 'title' ? -3.8 : -6.2 - impulse * 0.25;
      const heroScale =
        (mode === 'title' ? 0.68 : 0.72) + trauma * 0.12 + Math.sin(elapsed * 1.4) * 0.015;

      heroGroup.position.x = THREE.MathUtils.damp(heroGroup.position.x, targetHeroX, 5, dt);
      heroGroup.position.y = THREE.MathUtils.damp(heroGroup.position.y, targetHeroY, 5, dt);
      heroGroup.position.z = THREE.MathUtils.damp(heroGroup.position.z, targetHeroZ, 6, dt);
      heroGroup.scale.setScalar(THREE.MathUtils.damp(heroGroup.scale.x, heroScale, 8, dt));

      // Animate core & gyroscopic orbital rings
      if (!isPaused && !prefersReducedMotion) {
        const spinRate = dt * comboBoost;
        coreMesh.rotation.y += 0.38 * spinRate;
        coreMesh.rotation.x += 0.16 * spinRate;
        cageMesh.rotation.y -= 0.28 * spinRate;
        cageMesh.rotation.z += 0.22 * spinRate;
        ring1.rotation.z += 0.52 * spinRate;
        ring2.rotation.z -= 0.42 * spinRate;
        ring2.rotation.y += 0.14 * spinRate;
        ring3.rotation.z += 0.26 * spinRate;
        knotMesh.rotation.x += 0.32 * spinRate;
        knotMesh.rotation.y -= 0.45 * spinRate;

        for (let i = 0; i < beacons.length; i++) {
          beacons[i].rotation.x += 1.6 * dt;
          beacons[i].rotation.y += 1.9 * dt;
        }

        // Update InstancedMesh shards (zero heap allocations)
        for (let i = 0; i < SHARD_COUNT; i++) {
          const s = shardSeeds[i];
          const py = ((s.y + elapsed * s.speed + 8) % 16) - 8;
          const px = s.x + Math.sin(elapsed * 0.35 + s.phase) * 0.35;
          _dummy.position.set(px, py, s.z);
          _dummy.rotation.set(s.rx + elapsed * 0.45, s.ry + elapsed * 0.65, 0);
          _dummy.scale.setScalar(s.scale * (1 + trauma * 0.35));
          _dummy.updateMatrix();
          shardInstanced.setMatrixAt(i, _dummy.matrix);
        }
        shardInstanced.instanceMatrix.needsUpdate = true;
      }

      coreMat.emissiveIntensity = 0.58 + Math.sin(elapsed * 2.2) * 0.14 + trauma * 1.1;
      coreLight.intensity = 4.8 + trauma * 5.0 + Math.sin(elapsed * 2.2) * 0.6;

      if (!isPaused || dirtyRender) {
        stateRef.current.dirtyRender = false;
        renderer.render(scene, camera);
      }

      if (!isPaused && !prefersReducedMotion) {
        if (isSoftwareGl) {
          afterDraw(() => {
            if (!disposed) scheduleNext();
          });
        } else {
          scheduleNext();
        }
      }
    };

    scheduleNext();

    return () => {
      disposed = true;
      wakeRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);

      coreGeo.dispose();
      coreMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      ring1Geo.dispose();
      ringMat1.dispose();
      ring2Geo.dispose();
      ringMat2.dispose();
      ring3Geo.dispose();
      ringMat3.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      knotGeo.dispose();
      knotMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      shardInstanced.dispose();
      envTex.dispose();
      pmremGenerator.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [telemetryRef]);

  return (
    <div
      ref={containerRef}
      data-testid="cosmic-scene-3d"
      className="absolute inset-0 pointer-events-none"
      aria-hidden="true"
    />
  );
}
