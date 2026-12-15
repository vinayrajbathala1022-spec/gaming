import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AtmospherePreset, WeatherTriggerEffect, WorldItem } from '../types/world';
import { extractTerrainAndPalette } from '../utils/imageProcessing';
import {
  buildImageThreeWorld,
  PLAYABLE_RADIUS,
  type BuiltThreeWorld,
} from '../engines/threeWorldBuilder';
import { WorldAmbientAudio } from '../engines/ambientAudio';

export interface ThreeTriggerEvent {
  seq: number;
  effect: WeatherTriggerEffect;
  label: string;
}

interface ThreeWorldViewportProps {
  activeWorld: WorldItem;
  otherWorlds: WorldItem[];
  triggerEvent: ThreeTriggerEvent | null;
  audioMuted: boolean;
  onSelectPortalWorld: (worldId: string) => void;
  onNearbyPortalChange: (world: WorldItem | null) => void;
  onPointerLockChange: (locked: boolean) => void;
}

// Module-scope reusable math objects for zero per-frame GC allocations
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _targetFogColor = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetParticleColor = new THREE.Color();
const _targetSkyTint = new THREE.Color();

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

export default function ThreeWorldViewport({
  activeWorld,
  otherWorlds,
  triggerEvent,
  audioMuted,
  onSelectPortalWorld,
  onNearbyPortalChange,
  onPointerLockChange,
}: ThreeWorldViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [loadingScene, setLoadingScene] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Store callbacks and dynamic props in refs so React UI updates never rebuild the WebGL context
  const onSelectPortalRef = useRef(onSelectPortalWorld);
  const onNearbyPortalRef = useRef(onNearbyPortalChange);
  const onPointerLockRef = useRef(onPointerLockChange);
  onSelectPortalRef.current = onSelectPortalWorld;
  onNearbyPortalRef.current = onNearbyPortalChange;
  onPointerLockRef.current = onPointerLockChange;

  const audioRef = useRef<WorldAmbientAudio | null>(null);
  const weatherRef = useRef<AtmospherePreset>(activeWorld.atmosphere);
  const pulseTimerRef = useRef(0);
  const pulseOriginRef = useRef(new THREE.Vector3(0, 0, 0));
  const nearbyPortalIdRef = useRef<string | null>(null);
  const activeWorldRef = useRef(activeWorld);
  const otherWorldsRef = useRef(otherWorlds);
  activeWorldRef.current = activeWorld;
  otherWorldsRef.current = otherWorlds;

  // Keep audio mute synced
  useEffect(() => {
    audioRef.current?.setMuted(audioMuted);
  }, [audioMuted]);

  // Apply Live World Triggers smoothly into the live 3D simulation
  useEffect(() => {
    if (!triggerEvent) return;
    audioRef.current?.playTriggerCue(triggerEvent.effect);
    if (triggerEvent.effect === 'pulse') {
      pulseTimerRef.current = 1.0;
    } else {
      weatherRef.current = triggerEvent.effect;
    }
  }, [triggerEvent]);

  // Sync base atmosphere when switching worlds
  useEffect(() => {
    weatherRef.current = activeWorld.atmosphere;
  }, [activeWorld.id, activeWorld.atmosphere]);

  // Core Three.js lifecycle — mounts cleanly and rebuilds world group when activeWorld changes
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let builtWorld: BuiltThreeWorld | null = null;
    const isSoftwareGl = detectSoftwareWebGL();

    const audio = new WorldAmbientAudio();
    audio.setMuted(audioMuted);
    audioRef.current = audio;

    const scene = new THREE.Scene();
    const initialFog = new THREE.FogExp2(0x161c26, 0.0115);
    scene.fog = initialFog;
    scene.background = new THREE.Color(0x0b0d11);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(66, width / height, 0.15, 420);
    camera.rotation.order = 'YXZ';

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setLoadError('WebGL is unavailable on this browser. Switch to Live AI World mode or enable hardware acceleration.');
      setLoadingScene(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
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

    // Mandatory studio environment map for PBR reflections (same on every device)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Warm/cool 3-point atmospheric lighting rig
    const hemiLight = new THREE.HemisphereLight(0xb8d4f4, 0x26201a, 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffe1b0, 1.95);
    sunLight.position.set(34, 42, -26);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 160;
    sunLight.shadow.camera.left = -48;
    sunLight.shadow.camera.right = 48;
    sunLight.shadow.camera.top = 48;
    sunLight.shadow.camera.bottom = -48;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x7fb4e8, 0.55);
    rimLight.position.set(-28, 18, 32);
    scene.add(rimLight);

    // Player exploration kinematic state
    const playerPos = new THREE.Vector3(0, 3, 6);
    const velocity = new THREE.Vector3();
    let yaw = 0;
    let pitch = -0.04;
    let targetYaw = 0;
    let targetPitch = -0.04;
    let bobPhase = 0;
    let dragging = false;
    let dragMoved = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lightningFlash = 0;

    const keys: Record<string, boolean> = {};

    const isTypingInInput = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;
      audio.unlock();
      keys[e.code] = true;

      if (e.code === 'KeyE' && nearbyPortalIdRef.current) {
        audio.playTriggerCue('pulse');
        onSelectPortalRef.current(nearbyPortalIdRef.current);
      } else if (e.code === 'KeyL' && document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const handleWindowBlur = () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      dragging = false;
    };

    const handlePointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (e.button !== 0) return;
      dragging = true;
      dragMoved = false;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        targetYaw -= e.movementX * 0.0022;
        targetPitch = THREE.MathUtils.clamp(targetPitch - e.movementY * 0.002, -0.95, 0.95);
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      targetYaw -= dx * 0.0042;
      targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0036, -0.95, 0.95);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const wasDragging = dragging;
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
      if (!wasDragging || dragMoved || !builtWorld) return;

      // Single clean click raycasts Layer 1 portal proxies so users can click any portal directly
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.layers.set(1);
      _raycaster.setFromCamera(_ndc, camera);
      const proxies = builtWorld.portals.map((p) => p.hitProxy);
      const hits = _raycaster.intersectObjects(proxies, false);
      if (hits.length > 0) {
        const hitWorldId = hits[0].object.userData?.worldId as string | undefined;
        if (hitWorldId) {
          audio.playTriggerCue('pulse');
          onSelectPortalRef.current(hitWorldId);
        }
      }
    };

    const handleDoubleClick = () => {
      audio.unlock();
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };

    const handlePointerLockEvent = () => {
      const locked = document.pointerLockElement === renderer.domElement;
      onPointerLockRef.current(locked);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };

    const handleContextRestored = () => {
      setContextLost(false);
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('resize', handleResize);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerlockchange', handlePointerLockEvent);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('dblclick', handleDoubleClick);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Software WebGL GPU-fence pacing per Three.js skill guidelines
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

    // Load active world image & build displaced 3D environment
    setLoadingScene(true);
    setLoadError(null);

    void (async () => {
      try {
        const terrainData = await extractTerrainAndPalette(activeWorldRef.current.previewUrl, 96);
        if (disposed) return;

        const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const world = await buildImageThreeWorld(
          activeWorldRef.current,
          otherWorldsRef.current,
          terrainData,
          maxAniso,
        );
        if (disposed) {
          world.disposables.forEach((d) => d.dispose());
          return;
        }

        builtWorld = world;
        scene.add(world.root);

        // Place camera at eye level above terrain looking straight toward the vista
        const startY = world.groundHeightAt(0, 8) + 2.05;
        playerPos.set(0, startY, 8);
        camera.position.copy(playerPos);

        // Pre-warm shaders once on hardware GPUs
        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
        setLoadingScene(false);

        const tick = () => {
          if (disposed) return;
          const delta = Math.min(0.06, clock.getDelta());
          const elapsed = clock.getElapsedTime();

          // Arrow key camera look for laptop / keyboard-only comfort
          const turnSpeed = 1.65;
          if (keys['ArrowLeft']) targetYaw += turnSpeed * delta;
          if (keys['ArrowRight']) targetYaw -= turnSpeed * delta;
          if (keys['ArrowUp']) targetPitch = THREE.MathUtils.clamp(targetPitch + 1.15 * delta, -0.92, 0.92);
          if (keys['ArrowDown']) targetPitch = THREE.MathUtils.clamp(targetPitch - 1.15 * delta, -0.92, 0.92);

          yaw = THREE.MathUtils.damp(yaw, targetYaw, 12, delta);
          pitch = THREE.MathUtils.damp(pitch, targetPitch, 12, delta);
          camera.rotation.set(pitch, yaw, 0, 'YXZ');

          // WASD first-person movement with sprint
          const sprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
          const maxSpeed = sprinting ? 13.5 : 7.8;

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

          velocity.x = THREE.MathUtils.damp(velocity.x, _moveDir.x, 9, delta);
          velocity.z = THREE.MathUtils.damp(velocity.z, _moveDir.z, 9, delta);

          playerPos.x += velocity.x * delta;
          playerPos.z += velocity.z * delta;

          // Keep player naturally inside the scenic ridge perimeter
          const radialDist = Math.hypot(playerPos.x, playerPos.z);
          if (radialDist > PLAYABLE_RADIUS) {
            const scale = PLAYABLE_RADIUS / radialDist;
            playerPos.x *= scale;
            playerPos.z *= scale;
          }

          const groundY = world.groundHeightAt(playerPos.x, playerPos.z);
          const speed = Math.hypot(velocity.x, velocity.z);
          const speedRatio = THREE.MathUtils.clamp(speed / 13.5, 0, 1);

          if (speed > 0.35) {
            bobPhase += delta * (sprinting ? 12.2 : 8.2);
          }
          const bobOffset = speed > 0.35 ? Math.sin(bobPhase) * (sprinting ? 0.11 : 0.065) * speedRatio : 0;
          playerPos.y = THREE.MathUtils.damp(playerPos.y, groundY + 2.05 + bobOffset, 10, delta);
          camera.position.copy(playerPos);

          // Subtle dynamic FOV widening when sprinting
          const desiredFov = sprinting && speed > 4 ? 74 : 66;
          if (Math.abs(camera.fov - desiredFov) > 0.05) {
            camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 7, delta);
            camera.updateProjectionMatrix();
          }

          // Animate beacon crystal
          world.beaconCrystal.rotation.y = elapsed * 0.85;
          world.beaconCrystal.position.y = 2.85 + Math.sin(elapsed * 2.1) * 0.14;

          // Live World Trigger: Weather & Atmosphere smooth transitions
          const mode = weatherRef.current;
          let targetFogDensity = 0.011;
          let targetSunIntensity = 1.9;
          let targetHemiIntensity = 0.82;
          let targetExposure = 1.08;

          if (mode === 'storm') {
            _targetFogColor.setHex(0x161d28);
            _targetSunColor.setHex(0x88a2c4);
            _targetHemiSky.setHex(0x52647c);
            _targetParticleColor.setHex(0xcbd5e1);
            _targetSkyTint.setHex(0x5c6b80);
            targetFogDensity = 0.022;
            targetSunIntensity = 0.95;
            targetHemiIntensity = 0.65;
            targetExposure = 0.92;
            // Occasional subtle distant lightning flash
            if (Math.random() < delta * 0.32) {
              lightningFlash = 1.0;
            }
          } else if (mode === 'golden') {
            _targetFogColor.setHex(0x2b2119);
            _targetSunColor.setHex(0xffb454);
            _targetHemiSky.setHex(0xf5d4a8);
            _targetParticleColor.setHex(0xfcd34d);
            _targetSkyTint.setHex(0xffeed6);
            targetFogDensity = 0.0105;
            targetSunIntensity = 2.35;
            targetHemiIntensity = 0.88;
            targetExposure = 1.14;
          } else if (mode === 'twilight') {
            _targetFogColor.setHex(0x0c1324);
            _targetSunColor.setHex(0x7ca6e8);
            _targetHemiSky.setHex(0x3a548c);
            _targetParticleColor.setHex(0x67e8f9);
            _targetSkyTint.setHex(0x5d78a8);
            targetFogDensity = 0.0155;
            targetSunIntensity = 1.05;
            targetHemiIntensity = 0.68;
            targetExposure = 0.98;
          } else {
            _targetFogColor.setRGB(
              0.08 + terrainData.horizonColor[0] * 0.38,
              0.09 + terrainData.horizonColor[1] * 0.38,
              0.12 + terrainData.horizonColor[2] * 0.42,
            );
            _targetSunColor.setHex(0xfff1d6);
            _targetHemiSky.setHex(0xc6dcf8);
            _targetParticleColor.setHex(0xfef3c7);
            _targetSkyTint.setHex(0xffffff);
            targetFogDensity = 0.01;
            targetSunIntensity = 1.95;
            targetHemiIntensity = 0.86;
            targetExposure = 1.08;
          }

          lightningFlash = THREE.MathUtils.damp(lightningFlash, 0, 8, delta);
          initialFog.color.lerp(_targetFogColor, 1 - Math.exp(-2.8 * delta));
          initialFog.density = THREE.MathUtils.damp(initialFog.density, targetFogDensity, 2.5, delta);
          sunLight.color.lerp(_targetSunColor, 1 - Math.exp(-3.0 * delta));
          sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetSunIntensity + lightningFlash * 2.4, 4, delta);
          hemiLight.color.lerp(_targetHemiSky, 1 - Math.exp(-3.0 * delta));
          hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetHemiIntensity, 3, delta);
          world.skyMaterial.color.lerp(_targetSkyTint, 1 - Math.exp(-2.5 * delta));
          renderer.toneMappingExposure = THREE.MathUtils.damp(renderer.toneMappingExposure, targetExposure, 3, delta);

          // Animate atmospheric particles (gentle motes vs slanted storm rain)
          const pAttr = world.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
          const pArr = pAttr.array as Float32Array;
          const pBase = world.particleBasePositions;
          const pMat = world.particlePoints.material as THREE.PointsMaterial;
          pMat.color.lerp(_targetParticleColor, 1 - Math.exp(-3 * delta));
          const isStorm = mode === 'storm';

          for (let i = 0; i < pArr.length; i += 3) {
            if (isStorm) {
              pArr[i + 1] -= delta * 18.5;
              pArr[i] -= delta * 4.5;
              if (pArr[i + 1] < 0) {
                pArr[i] = playerPos.x + (Math.random() - 0.5) * 75;
                pArr[i + 1] = playerPos.y + 14 + Math.random() * 14;
                pArr[i + 2] = playerPos.z + (Math.random() - 0.5) * 75;
              }
            } else {
              const idx = i / 3;
              pArr[i] = pBase[i] + Math.sin(elapsed * 0.45 + idx) * 1.4;
              pArr[i + 1] = pBase[i + 1] + Math.cos(elapsed * 0.65 + idx * 0.7) * 0.9;
              pArr[i + 2] = pBase[i + 2] + Math.cos(elapsed * 0.4 + idx) * 1.4;
            }
          }
          pAttr.needsUpdate = true;

          // Live World Trigger: Expanding Ground Pulse Wave
          const pulseMat = world.pulseRing.material as THREE.MeshBasicMaterial;
          if (pulseTimerRef.current > 0.001) {
            if (pulseTimerRef.current > 0.98) {
              pulseOriginRef.current.set(playerPos.x, groundY + 0.35, playerPos.z);
              world.pulseRing.position.copy(pulseOriginRef.current);
            }
            const progress = 1 - pulseTimerRef.current;
            const ringScale = 1 + progress * 38;
            world.pulseRing.scale.set(ringScale, ringScale, 1);
            pulseMat.opacity = Math.sin(progress * Math.PI) * 0.72;
            pulseTimerRef.current = Math.max(0, pulseTimerRef.current - delta * 0.65);
          } else {
            pulseMat.opacity = 0;
          }

          // Proximity check against Multi-Image Waypoint Portals
          let closestPortal: WorldItem | null = null;
          let closestDist = 7.2;
          for (const portal of world.portals) {
            const d = Math.hypot(playerPos.x - portal.position.x, playerPos.z - portal.position.z);
            if (d < closestDist) {
              closestDist = d;
              closestPortal = portal.world;
            }
          }
          const nextId = closestPortal ? closestPortal.id : null;
          if (nextId !== nearbyPortalIdRef.current) {
            nearbyPortalIdRef.current = nextId;
            onNearbyPortalRef.current(closestPortal);
          }

          // Update procedural audio wind & footsteps
          audio.updateMovement(speedRatio, isStorm, delta);

          renderer.render(scene, camera);
          if (isSoftwareGl) {
            afterDraw(tick);
          } else {
            frameId = requestAnimationFrame(tick);
          }
        };

        tick();
      } catch (err) {
        if (!disposed) {
          setLoadError(err instanceof Error ? err.message : 'Unable to construct 3D scene.');
          setLoadingScene(false);
        }
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerlockchange', handlePointerLockEvent);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('dblclick', handleDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }

      if (builtWorld) {
        builtWorld.disposables.forEach((d) => d.dispose());
      }
      envTarget.dispose();
      renderer.dispose();
      audio.dispose();
      audioRef.current = null;
      nearbyPortalIdRef.current = null;
      onNearbyPortalRef.current(null);
    };
  }, [activeWorld.id, activeWorld.previewUrl]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0D11]">
      {/* Isolated WebGL canvas container — never re-rendered by HUD state changes */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Loading scrim while extracting terrain heightfield */}
      {loadingScene && !loadError && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#0B0D11]/85">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-400" />
            <p className="font-display text-sm font-medium tracking-wide text-slate-200">
              Reconstructing 3D terrain from image
            </p>
          </div>
        </div>
      )}

      {/* WebGL context loss or fallback error surface */}
      {(contextLost || loadError) && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0D11]/90 p-6">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#141820] p-6 text-center">
            <h3 className="font-display text-lg font-semibold text-slate-100">
              {contextLost ? '3D Graphics Context Paused' : 'Unable to Start 3D Viewport'}
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              {loadError || 'Your GPU context was temporarily interrupted. Waiting for restoration.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
