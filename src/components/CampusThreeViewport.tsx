import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { AtmospherePreset, WeatherTriggerEffect } from '../types/world';
import { buildCbitCampusWorld, type BuiltCampusWorld } from '../engines/cbitCampusBuilder';
import type { CampusSpawnPoint } from '../engines/campusCollision';
import { CAMPUS_SCALE, REAL_SCALE_SPAWN_POINTS } from '../engines/campusConfig';
import { WorldAmbientAudio } from '../engines/ambientAudio';

export interface CampusTriggerEvent {
  seq: number;
  effect: WeatherTriggerEffect;
  label: string;
}

export interface CampusTeleportRequest {
  seq: number;
  spawnId: string;
}

export interface CampusWalkStats {
  metersWalked: number;
  distToBlockB3F: number;
}

interface CampusThreeViewportProps {
  triggerEvent: CampusTriggerEvent | null;
  teleportRequest: CampusTeleportRequest | null;
  audioMuted: boolean;
  onLocationChange: (locationLabel: string) => void;
  onWalkStatsChange?: (stats: CampusWalkStats) => void;
  onPointerLockChange: (locked: boolean) => void;
}

// Reusable module-scope math objects (zero per-frame GC allocations)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _targetFogColor = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetParticleColor = new THREE.Color();

// Reference coordinate for Block-B 3rd Floor Corridor
const BLOCK_B_3F_TARGET = new THREE.Vector3(-100, 0.55 + 4.1 * 3, 46);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function CampusThreeViewport({
  triggerEvent,
  teleportRequest,
  audioMuted,
  onLocationChange,
  onWalkStatsChange,
  onPointerLockChange,
}: CampusThreeViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const onLocationRef = useRef(onLocationChange);
  const onWalkStatsRef = useRef(onWalkStatsChange);
  const onPointerLockRef = useRef(onPointerLockChange);
  onLocationRef.current = onLocationChange;
  onWalkStatsRef.current = onWalkStatsChange;
  onPointerLockRef.current = onPointerLockChange;

  const audioRef = useRef<WorldAmbientAudio | null>(null);
  const weatherRef = useRef<AtmospherePreset>('day');
  const pendingTeleportRef = useRef<CampusSpawnPoint | null>(null);

  useEffect(() => {
    audioRef.current?.setMuted(audioMuted);
  }, [audioMuted]);

  useEffect(() => {
    if (!triggerEvent) return;
    audioRef.current?.playTriggerCue(triggerEvent.effect);
    if (triggerEvent.effect === 'pulse') {
      weatherRef.current = 'day';
    } else {
      weatherRef.current = triggerEvent.effect;
    }
  }, [triggerEvent]);

  useEffect(() => {
    if (!teleportRequest) return;
    const target = REAL_SCALE_SPAWN_POINTS.find((s) => s.id === teleportRequest.spawnId);
    if (target) {
      pendingTeleportRef.current = target;
      audioRef.current?.playTriggerCue('pulse');
    }
  }, [teleportRequest]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();

    const audio = new WorldAmbientAudio();
    audio.setMuted(audioMuted);
    audioRef.current = audio;

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0xc4d5e6, 0.0022);
    scene.fog = fog;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(64, width / height, 0.14, 1500);
    camera.rotation.order = 'YXZ';

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setLoadError('WebGL is unavailable on this device.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Physical Atmospheric Sky (Preetham / Rayleigh-Mie scattering — zero painted skybox!)
    const sky = new Sky();
    sky.scale.setScalar(1200);
    scene.add(sky);
    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 3.6;
    skyUniforms['rayleigh'].value = 1.6;
    skyUniforms['mieCoefficient'].value = 0.005;
    skyUniforms['mieDirectionalG'].value = 0.82;

    // Studio IBL environment map for authentic metallic, glass & glossy granite reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Subtle GPU Post-Processing (calibrated bloom on ceiling tubes & avenue lamps; bypassed on software WebGL)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.36, 0.94);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    // Physically grounded outdoor sunlight + hemisphere bounce + cool sky fill
    const hemiLight = new THREE.HemisphereLight(0xd8ecff, 0x6b5c47, 0.88);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 340;
    sunLight.shadow.camera.left = -88;
    sunLight.shadow.camera.right = 88;
    sunLight.shadow.camera.top = 88;
    sunLight.shadow.camera.bottom = -88;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.032;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight(0x9bc2ea, 0.42);
    fillLight.position.set(-75, 48, 80);
    scene.add(fillLight);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const campus: BuiltCampusWorld = buildCbitCampusWorld(maxAniso);
    scene.add(campus.root);

    // Initial vista: standing on West Avenue facing the monumental 4-story Block-A & Block-B facades
    const initialSpawn = REAL_SCALE_SPAWN_POINTS[1];
    const playerPos = new THREE.Vector3(
      initialSpawn.position[0],
      initialSpawn.position[1],
      initialSpawn.position[2],
    );
    let footY = initialSpawn.position[1];
    let verticalVel = 0;
    let grounded = true;
    const velocity = new THREE.Vector3();
    let yaw = initialSpawn.yaw;
    let pitch = initialSpawn.pitch ?? 0;
    let targetYaw = yaw;
    let targetPitch = pitch;
    let bobPhase = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let lightningFlash = 0;
    let lastLocationLabel = '';
    let metersWalked = 0;
    let lastReportedWalkM = -1;
    let lastReportedDistM = -1;

    // Smoothly interpolated physical sky parameters
    let currentSunElev = 42;
    let currentSunAzim = 142;
    let currentTurbidity = 3.6;
    let currentRayleigh = 1.6;
    let currentMie = 0.005;

    const EYE_HEIGHT = CAMPUS_SCALE.eyeHeightM;
    camera.position.set(playerPos.x, footY + EYE_HEIGHT, playerPos.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');

    // Initialize sun vector before first compile
    const initPhi = THREE.MathUtils.degToRad(90 - currentSunElev);
    const initTheta = THREE.MathUtils.degToRad(currentSunAzim);
    _sunDir.setFromSphericalCoords(1, initPhi, initTheta);
    skyUniforms['sunPosition'].value.copy(_sunDir);
    sunLight.target.position.set(playerPos.x, 0, playerPos.z);
    sunLight.position.copy(sunLight.target.position).addScaledVector(_sunDir, 155);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const keys: Record<string, boolean> = {};
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      audio.unlock();
      keys[e.code] = true;
      if (e.code === 'Space' && grounded) {
        e.preventDefault();
        verticalVel = 5.1;
        grounded = false;
      } else if (e.code === 'KeyL' && document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onBlur = () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      dragging = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        targetYaw -= e.movementX * 0.0021;
        targetPitch = THREE.MathUtils.clamp(targetPitch - e.movementY * 0.0019, -1.15, 1.15);
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw -= dx * 0.004;
      targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0035, -1.15, 1.15);
    };

    const onPointerUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };

    const onDoubleClick = () => {
      audio.unlock();
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };

    const onPointerLock = () => {
      onPointerLockRef.current(document.pointerLockElement === renderer.domElement);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };

    const onContextRestored = () => {
      setContextLost(false);
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerlockchange', onPointerLock);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Handle instant campus waypoint teleportation
      if (pendingTeleportRef.current) {
        const tp = pendingTeleportRef.current;
        pendingTeleportRef.current = null;
        playerPos.set(tp.position[0], tp.position[1], tp.position[2]);
        footY = tp.position[1];
        verticalVel = 0;
        grounded = true;
        velocity.set(0, 0, 0);
        yaw = tp.yaw;
        targetYaw = tp.yaw;
        pitch = tp.pitch ?? -0.02;
        targetPitch = pitch;
        if (tp.id === 'main-gate') {
          metersWalked = 0;
        }
      }

      // Keyboard arrow look (laptop-friendly)
      const turnRate = 1.65;
      if (keys['ArrowLeft']) targetYaw += turnRate * delta;
      if (keys['ArrowRight']) targetYaw -= turnRate * delta;
      if (keys['ArrowUp']) targetPitch = THREE.MathUtils.clamp(targetPitch + 1.15 * delta, -1.15, 1.15);
      if (keys['ArrowDown']) targetPitch = THREE.MathUtils.clamp(targetPitch - 1.15 * delta, -1.15, 1.15);

      yaw = THREE.MathUtils.damp(yaw, targetYaw, 14, delta);
      pitch = THREE.MathUtils.damp(pitch, targetPitch, 14, delta);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');

      // Real-world human walking pace (2.35 m/s walk -> ~4-5 min from Gate to Block-B 3rd Floor; Shift jogs at 6.4 m/s)
      const sprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
      const maxSpeed = sprinting ? CAMPUS_SCALE.sprintSpeedMps : CAMPUS_SCALE.walkSpeedMps;

      _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      _right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
      _moveDir.set(0, 0, 0);

      if (keys['KeyW']) _moveDir.add(_forward);
      if (keys['KeyS']) _moveDir.sub(_forward);
      if (keys['KeyD']) _moveDir.add(_right);
      if (keys['KeyA']) _moveDir.sub(_right);

      if (_moveDir.lengthSq() > 0) {
        _moveDir.normalize().multiplyScalar(maxSpeed);
      }

      velocity.x = THREE.MathUtils.damp(velocity.x, _moveDir.x, 10, delta);
      velocity.z = THREE.MathUtils.damp(velocity.z, _moveDir.z, 10, delta);

      const prevX = playerPos.x;
      const prevZ = playerPos.z;
      playerPos.x += velocity.x * delta;
      playerPos.z += velocity.z * delta;

      // Resolve wall sliding collision on current floor
      campus.physics.resolveHorizontalCollision(playerPos, footY, 0.42);
      metersWalked += Math.hypot(playerPos.x - prevX, playerPos.z - prevZ);

      // Resolve multi-floor, switchback staircase & lowered (-1.15m) sports ground elevation smoothly
      const targetFloorY = campus.physics.resolveFloorHeight(playerPos.x, playerPos.z, footY);
      if (!grounded || footY > targetFloorY + 0.08) {
        verticalVel -= 15.5 * delta;
        footY += verticalVel * delta;
        if (footY <= targetFloorY) {
          footY = targetFloorY;
          verticalVel = 0;
          grounded = true;
        }
      } else {
        footY = THREE.MathUtils.damp(footY, targetFloorY, 18, delta);
        grounded = true;
      }

      const speed = Math.hypot(velocity.x, velocity.z);
      const speedRatio = THREE.MathUtils.clamp(speed / CAMPUS_SCALE.sprintSpeedMps, 0, 1);
      if (speed > 0.25 && grounded) {
        bobPhase += delta * (sprinting ? 10.6 : 7.2);
      }
      const bob =
        speed > 0.25 && grounded
          ? Math.sin(bobPhase) * (sprinting ? 0.068 : 0.036) * Math.min(1, speed / CAMPUS_SCALE.walkSpeedMps)
          : 0;

      camera.position.set(playerPos.x, footY + EYE_HEIGHT + bob, playerPos.z);

      // Subtle cinematic FOV widen on jog/sprint
      const targetFov = sprinting && speed > 3.5 ? 70 : 64;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, delta);
        camera.updateProjectionMatrix();
      }

      // Spin all classroom ceiling fans smoothly
      for (let i = 0; i < campus.ceilingFans.length; i++) {
        const rotor = campus.ceilingFans[i].userData.rotor as THREE.Group | undefined;
        if (rotor) rotor.rotation.y += delta * 5.2;
      }

      // Physical Sky + Atmospheric Lighting Transitions (Midday / Golden Hour / Monsoon Storm / Evening)
      const mode = weatherRef.current;
      let targetFogDensity = 0.0019;
      let targetSunIntensity = 2.35;
      let targetHemiIntensity = 0.88;
      let targetNightGlow = 0.35;
      let targetLampIntensity = 0.0;
      let targetExposure = 0.96;
      let targetSunElev = 42;
      let targetSunAzim = 142;
      let targetTurbidity = 3.6;
      let targetRayleigh = 1.6;
      let targetMie = 0.005;

      if (mode === 'storm') {
        _targetFogColor.setHex(0x4b5868);
        _targetSunColor.setHex(0x9fb5ce);
        _targetHemiSky.setHex(0x6c7f94);
        _targetHemiGround.setHex(0x3a3e44);
        _targetParticleColor.setHex(0xdbeafe);
        targetFogDensity = 0.0058;
        targetSunIntensity = 0.85;
        targetHemiIntensity = 0.64;
        targetNightGlow = 1.25;
        targetLampIntensity = 1.2;
        targetExposure = 0.86;
        targetSunElev = 24;
        targetSunAzim = 155;
        targetTurbidity = 12.5;
        targetRayleigh = 0.45;
        targetMie = 0.032;
        if (Math.random() < delta * 0.28) lightningFlash = 1.0;
      } else if (mode === 'golden') {
        _targetFogColor.setHex(0xdca97e);
        _targetSunColor.setHex(0xffa44b);
        _targetHemiSky.setHex(0xf8cf9e);
        _targetHemiGround.setHex(0x5e4635);
        _targetParticleColor.setHex(0xfde68a);
        targetFogDensity = 0.0026;
        targetSunIntensity = 2.55;
        targetHemiIntensity = 0.78;
        targetNightGlow = 1.1;
        targetLampIntensity = 0.95;
        targetExposure = 0.98;
        targetSunElev = 7.2;
        targetSunAzim = 245;
        targetTurbidity = 8.4;
        targetRayleigh = 2.8;
        targetMie = 0.012;
      } else if (mode === 'twilight') {
        _targetFogColor.setHex(0x131c2e);
        _targetSunColor.setHex(0x6d92cc);
        _targetHemiSky.setHex(0x2c426e);
        _targetHemiGround.setHex(0x171b24);
        _targetParticleColor.setHex(0x93c5fd);
        targetFogDensity = 0.0038;
        targetSunIntensity = 0.35;
        targetHemiIntensity = 0.38;
        targetNightGlow = 2.1;
        targetLampIntensity = 2.6;
        targetExposure = 0.88;
        targetSunElev = -2.2;
        targetSunAzim = 262;
        targetTurbidity = 6.0;
        targetRayleigh = 0.9;
        targetMie = 0.008;
      } else {
        // Clear bright Andhra midday sunlight
        _targetFogColor.setHex(0xc8daec);
        _targetSunColor.setHex(0xfff1d6);
        _targetHemiSky.setHex(0xd8ecff);
        _targetHemiGround.setHex(0x6b5c47);
        _targetParticleColor.setHex(0xfef9c3);
        targetFogDensity = 0.0018;
        targetSunIntensity = 2.35;
        targetHemiIntensity = 0.88;
        targetNightGlow = 0.45;
        targetLampIntensity = 0.0;
        targetExposure = 0.96;
        targetSunElev = 42;
        targetSunAzim = 142;
        targetTurbidity = 3.6;
        targetRayleigh = 1.6;
        targetMie = 0.005;
      }

      currentSunElev = THREE.MathUtils.damp(currentSunElev, targetSunElev, 2.2, delta);
      currentSunAzim = THREE.MathUtils.damp(currentSunAzim, targetSunAzim, 2.2, delta);
      currentTurbidity = THREE.MathUtils.damp(currentTurbidity, targetTurbidity, 2.2, delta);
      currentRayleigh = THREE.MathUtils.damp(currentRayleigh, targetRayleigh, 2.2, delta);
      currentMie = THREE.MathUtils.damp(currentMie, targetMie, 2.2, delta);

      const phi = THREE.MathUtils.degToRad(90 - currentSunElev);
      const theta = THREE.MathUtils.degToRad(currentSunAzim);
      _sunDir.setFromSphericalCoords(1, phi, theta);
      skyUniforms['sunPosition'].value.copy(_sunDir);
      skyUniforms['turbidity'].value = currentTurbidity;
      skyUniforms['rayleigh'].value = currentRayleigh;
      skyUniforms['mieCoefficient'].value = currentMie;

      // Keep crisp 2048x2048 directional shadow frustum centered around the player across the 450m campus!
      const shadowSunElev = Math.max(12, currentSunElev);
      const sPhi = THREE.MathUtils.degToRad(90 - shadowSunElev);
      sunLight.target.position.set(
        Math.round(playerPos.x * 0.5) * 2,
        0,
        Math.round(playerPos.z * 0.5) * 2,
      );
      sunLight.position
        .setFromSphericalCoords(155, sPhi, theta)
        .add(sunLight.target.position);

      lightningFlash = THREE.MathUtils.damp(lightningFlash, 0, 8, delta);
      fog.color.lerp(_targetFogColor, 1 - Math.exp(-2.8 * delta));
      fog.density = THREE.MathUtils.damp(fog.density, targetFogDensity, 2.5, delta);
      sunLight.color.lerp(_targetSunColor, 1 - Math.exp(-3.0 * delta));
      sunLight.intensity = THREE.MathUtils.damp(
        sunLight.intensity,
        targetSunIntensity + lightningFlash * 2.5,
        4,
        delta,
      );
      hemiLight.color.lerp(_targetHemiSky, 1 - Math.exp(-3.0 * delta));
      hemiLight.groundColor.lerp(_targetHemiGround, 1 - Math.exp(-3.0 * delta));
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetHemiIntensity, 3, delta);
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetExposure,
        3,
        delta,
      );

      for (let i = 0; i < campus.nightLightMeshes.length; i++) {
        // First material is avenue lamps; subsequent materials are interior classroom/corridor fluorescent tubes
        const isInteriorTube = i > 0;
        const desiredGlow = isInteriorTube ? Math.max(1.35, targetNightGlow) : targetNightGlow;
        campus.nightLightMeshes[i].emissiveIntensity = THREE.MathUtils.damp(
          campus.nightLightMeshes[i].emissiveIntensity,
          desiredGlow,
          3.2,
          delta,
        );
      }
      for (let i = 0; i < campus.nightPointLights.length; i++) {
        const pt = campus.nightPointLights[i];
        // Interior ceiling lights have white color; outdoor avenue lamps have warm amber
        const isInterior = pt.color.b > 0.85;
        const desired = isInterior ? Math.max(1.05, targetLampIntensity * 0.9) : targetLampIntensity;
        pt.intensity = THREE.MathUtils.damp(pt.intensity, desired, 3.0, delta);
      }

      // Rain / sunlight atmospheric particles
      const pAttr = campus.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
      const pArr = pAttr.array as Float32Array;
      const pBase = campus.particleBasePositions;
      const pMat = campus.particlePoints.material as THREE.PointsMaterial;
      pMat.color.lerp(_targetParticleColor, 1 - Math.exp(-3 * delta));
      const isStorm = mode === 'storm';
      pMat.opacity = THREE.MathUtils.damp(pMat.opacity, isStorm ? 0.72 : 0.18, 3, delta);

      for (let i = 0; i < pArr.length; i += 3) {
        if (isStorm) {
          pArr[i + 1] -= delta * 22;
          pArr[i] -= delta * 4.2;
          if (pArr[i + 1] < -2) {
            pArr[i] = playerPos.x + (Math.random() - 0.5) * 110;
            pArr[i + 1] = footY + 14 + Math.random() * 18;
            pArr[i + 2] = playerPos.z + (Math.random() - 0.5) * 110;
          }
        } else {
          const idx = i / 3;
          pArr[i] = pBase[i] + Math.sin(elapsed * 0.35 + idx) * 1.1;
          pArr[i + 1] = pBase[i + 1] + Math.cos(elapsed * 0.45 + idx * 0.6) * 0.6;
          pArr[i + 2] = pBase[i + 2] + Math.cos(elapsed * 0.32 + idx) * 1.1;
        }
      }
      pAttr.needsUpdate = true;

      // Update zone readout & distance walked when integer values change
      const loc = campus.physics.getLocationLabel(playerPos.x, footY, playerPos.z);
      if (loc !== lastLocationLabel) {
        lastLocationLabel = loc;
        onLocationRef.current(loc);
      }

      const walkedRounded = Math.round(metersWalked);
      const distRounded = Math.round(
        Math.hypot(
          playerPos.x - BLOCK_B_3F_TARGET.x,
          footY - BLOCK_B_3F_TARGET.y,
          playerPos.z - BLOCK_B_3F_TARGET.z,
        ),
      );
      if (walkedRounded !== lastReportedWalkM || distRounded !== lastReportedDistM) {
        lastReportedWalkM = walkedRounded;
        lastReportedDistM = distRounded;
        onWalkStatsRef.current?.({
          metersWalked: walkedRounded,
          distToBlockB3F: distRounded,
        });
      }

      audio.updateMovement(grounded ? speedRatio : 0, isStorm, delta);

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerlockchange', onPointerLock);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }

      campus.disposables.forEach((d) => d.dispose());
      sky.geometry.dispose();
      sky.material.dispose();
      bloomPass?.dispose();
      composer?.dispose();
      envTarget.dispose();
      renderer.dispose();
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0D11]">
      <div ref={mountRef} className="absolute inset-0" />
      {(contextLost || loadError) && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0D11]/90 p-6">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#141820] p-6 text-center">
            <h3 className="font-display text-lg font-semibold text-slate-100">
              {contextLost ? '3D Graphics Context Paused' : 'WebGL Unavailable'}
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              {loadError || 'Waiting for GPU context restoration.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
