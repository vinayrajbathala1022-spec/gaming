import '../index.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadHorrorCampusAssets } from './assetLoader.js';
import { buildHorrorCampusWorld } from './campusExteriorBuilder.js';
import { HORROR_SPAWN_POINTS } from './horrorPhysics.js';
import { HorrorAudioEngine } from './horrorAudio.js';
import { BodycamPlayerController } from './bodycamController.js';
import { WeaponsAndDestructiblesSystem } from './weaponsViewmodel.js';
import { HARDWARE_PRESETS, HorrorHudController } from './horrorHud.js';

const PRESET_STORAGE_KEY = 'cbit-horror-graphics-preset';

function detectSoftwareWebGL() {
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

async function bootHorrorCampus() {
  const mountRoot = document.getElementById('root');
  if (!mountRoot) return;
  mountRoot.innerHTML = '';

  const viewport = document.createElement('div');
  viewport.className = 'relative h-screen w-screen overflow-hidden bg-[#020407]';
  mountRoot.appendChild(viewport);

  const canvasHost = document.createElement('div');
  canvasHost.className = 'absolute inset-0';
  viewport.appendChild(canvasHost);

  const isSoftwareGl = detectSoftwareWebGL();
  let savedPresetId = 'high';
  try {
    const stored = window.localStorage.getItem(PRESET_STORAGE_KEY);
    if (stored && HARDWARE_PRESETS[stored]) savedPresetId = stored;
  } catch {
    // ignore storage restriction
  }
  const initialPreset = HARDWARE_PRESETS[savedPresetId] || HARDWARE_PRESETS.high;

  // Renderer setup
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    canvasHost.innerHTML =
      '<div class="flex h-full items-center justify-center p-6 text-center text-sm text-slate-300">WebGL2 is unavailable on this browser.</div>';
    return;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl && initialPreset.shadowMapSize > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.cursor = 'crosshair';
  canvasHost.appendChild(renderer.domElement);

  const applyRendererResolution = (preset) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = isSoftwareGl
      ? Math.min(1, preset.maxPixelRatio)
      : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    renderer.setPixelRatio(Math.max(0.5, dpr));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = !isSoftwareGl && preset.shadowMapSize > 0;
  };
  applyRendererResolution(initialPreset);

  // Midnight Pitch-Dark Scene & Exponential Fog (#020407, density 0.032)
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020407);
  scene.fog = new THREE.FogExp2(0x020407, 0.032);

  const camera = new THREE.PerspectiveCamera(
    68,
    window.innerWidth / window.innerHeight,
    0.08,
    initialPreset.cameraFar,
  );
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Subtle dark studio environment reflections (makes glossy checkerboard corridor tiles & weapons gleam realistically!)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.24;
  roomEnv.dispose();
  pmrem.dispose();

  // Cold subtle midnight ambient moonlight so silhouettes read in deep shadow without breaking horror darkness
  const hemiLight = new THREE.HemisphereLight(0x182640, 0x05070b, 0.3);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x3a527a, 0.22);
  moonLight.position.set(55, 85, -40);
  scene.add(moonLight);

  // Load any found public/textures/* and public/models/*.glb automatically (procedural fallbacks otherwise)
  const maxAniso = isSoftwareGl
    ? 1
    : Math.min(initialPreset.anisotropy, renderer.capabilities.getMaxAnisotropy());
  const { textures, models } = await loadHorrorCampusAssets(maxAniso);

  // Build Midnight CBIT Horror Campus (1 unit = 1m)
  const world = buildHorrorCampusWorld({ textures, models, maxAniso });
  scene.add(world.root);

  // Audio, Bodycam Player Controller, and Weapons / Shatter System
  const audio = new HorrorAudioEngine();
  const player = new BodycamPlayerController({
    scene,
    camera,
    domElement: renderer.domElement,
    physics: world.physics,
    audio,
    textures,
    bounceTargets: world.bounceTargets,
    initialSpawn: HORROR_SPAWN_POINTS[0],
  });
  player.applyQualityPreset(initialPreset, isSoftwareGl);

  const weapons = new WeaponsAndDestructiblesSystem({
    scene,
    camera,
    models,
    audio,
    physics: world.physics,
    destructibles: world.destructibles,
    bounceTargets: world.bounceTargets,
    disposables: world.disposables,
  });

  let activePreset = initialPreset;

  const hud = new HorrorHudController({
    mountContainer: viewport,
    initialPresetId: initialPreset.id,
    onSelectPreset: (preset) => {
      activePreset = preset;
      try {
        window.localStorage.setItem(PRESET_STORAGE_KEY, preset.id);
      } catch {
        // ignore
      }
      applyRendererResolution(preset);
      camera.far = preset.cameraFar;
      camera.updateProjectionMatrix();
      player.applyQualityPreset(preset, isSoftwareGl);
      hud.showToast(`Preset applied: ${preset.name}`);
    },
    onTeleport: (spawn) => {
      player.teleportTo(spawn);
      hud.showToast(`Moved to ${spawn.label}`);
    },
    onSensitivityChange: (val) => {
      player.sensitivity = val;
    },
    onVolumeChange: (val) => {
      audio.setVolume(val);
    },
    onToggleMute: (muted) => {
      audio.setMuted(muted);
    },
    onResume: () => {
      audio.unlock();
      player.setPaused(false);
      renderer.domElement.requestPointerLock?.();
    },
    onPauseMenuToggle: (open) => {
      player.setPaused(open);
      if (open && document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
    },
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Input Event Wiring
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    if (e.code === 'Escape') {
      e.preventDefault();
      hud.setMenuOpen(!hud.menuOpen);
      return;
    }
    if (e.code === 'KeyH' && !hud.menuOpen) {
      hud.toggleHints();
      return;
    }
    if (hud.menuOpen) return;

    if (e.code === 'KeyF') {
      const on = player.toggleFlashlight();
      hud.showToast(`Flashlight ${on ? 'ON' : 'OFF'}`);
    } else if (e.code === 'KeyG') {
      const on = player.toggleBounceLight();
      hud.showToast(`Bounced Wall Light ${on ? 'ON' : 'OFF'}`);
    } else if (e.code === 'Digit1') {
      weapons.selectWeapon('pistol');
      hud.showToast('Equipped Pistol 9mm');
    } else if (e.code === 'Digit2') {
      weapons.selectWeapon('shotgun');
      hud.showToast('Equipped 12-Gauge Shotgun');
    } else if (e.code === 'KeyR') {
      if (weapons.startReload()) {
        hud.showToast('Reloading...');
      }
    } else {
      player.onKeyDown(e.code);
    }
  });

  window.addEventListener('keyup', (e) => {
    player.onKeyUp(e.code);
  });

  window.addEventListener('blur', () => {
    player.setPaused(true);
    if (!hud.menuOpen) player.setPaused(false);
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === renderer.domElement;
    player.pointerLocked = locked;
    if (!locked && !hud.menuOpen) {
      // Allow pressing Esc from Pointer Lock to surface the hardware menu cleanly
      hud.setMenuOpen(true);
    }
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (hud.menuOpen) return;
    if (e.button !== 0) return;

    if (document.pointerLockElement !== renderer.domElement) {
      renderer.domElement.requestPointerLock?.();
      player.dragging = true;
      player.lastMouseX = e.clientX;
      player.lastMouseY = e.clientY;
    }

    const indoors = world.physics.isIndoors(player.pos.x, player.footY, player.pos.z);
    if (weapons.fire(indoors)) {
      hud.pulseReticle(weapons.activeWeapon === 'shotgun');
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (hud.menuOpen) return;
    if (document.pointerLockElement === renderer.domElement) {
      player.onMouseMove(e.movementX, e.movementY, weapons);
    } else if (player.dragging) {
      const dx = e.clientX - player.lastMouseX;
      const dy = e.clientY - player.lastMouseY;
      player.lastMouseX = e.clientX;
      player.lastMouseY = e.clientY;
      player.onMouseMove(dx * 1.6, dy * 1.6, weapons);
    }
  });

  window.addEventListener('pointerup', () => {
    player.dragging = false;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyRendererResolution(activePreset);
  });

  // Software WebGL GPU-sync pacing helper (prevents starving main thread on CPU renderers)
  let frameId = 0;
  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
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
  let hudTimer = 0;

  function tick() {
    const delta = Math.min(0.05, clock.getDelta());
    const elapsed = clock.getElapsedTime();

    const moveState = player.update(delta, weapons);
    weapons.update(delta, moveState.speed, moveState.sprinting, moveState.bobPhase);

    // Slow eerie ceiling fan rotation across all 72 classrooms
    for (let i = 0; i < world.ceilingFans.length; i++) {
      const fan = world.ceilingFans[i];
      if (fan.userData.rotor) {
        fan.userData.rotor.rotation.y += delta * (fan.userData.speed || 1.1);
      }
    }

    // 4 Flickering Fluorescent Corridor Tube Lights (authentic electrical stutter + audio hum proximity)
    let nearestFlickerDist = 999;
    let nearestFlickerFactor = 0;
    for (let i = 0; i < world.flickerLights.length; i++) {
      const fl = world.flickerLights[i];
      fl.nextGlitch -= delta;
      if (fl.nextGlitch <= 0) {
        fl.glitchTimer = 0.08 + Math.random() * 0.42;
        fl.nextGlitch = 0.8 + Math.random() * 3.8;
      }
      let factor = 0.92 + Math.sin(elapsed * 24 + fl.phase) * 0.06;
      if (fl.glitchTimer > 0) {
        fl.glitchTimer -= delta;
        factor = Math.random() < 0.55 ? 0.04 : 0.35 + Math.random() * 0.85;
      }
      fl.currentFactor = factor;
      fl.light.intensity = fl.baseIntensity * factor;
      fl.material.emissiveIntensity = 2.4 * factor;

      const dist = player.pos.distanceTo(fl.worldPos);
      if (dist < nearestFlickerDist) {
        nearestFlickerDist = dist;
        nearestFlickerFactor = factor;
      }
    }

    audio.updateAmbience(moveState.indoors, nearestFlickerDist, nearestFlickerFactor);

    // Throttle DOM HUD updates to ~15Hz for zero layout overhead
    hudTimer += delta;
    if (hudTimer >= 0.065) {
      hudTimer = 0;
      const zone = world.physics.getLocationLabel(player.pos.x, player.footY, player.pos.z);
      hud.updateHud({
        zone,
        weaponState: weapons.getHudState(),
        flashlightOn: player.flashlightOn,
        bounceOn: player.bounceLightEnabled,
        crouching: player.crouching,
        leanAmount: player.leanAmount,
        elapsedSeconds: elapsed,
      });
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  tick();

  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    world.disposables.forEach((d) => d.dispose?.());
    envTarget.dispose();
    renderer.dispose();
    audio.dispose();
  });
}

bootHorrorCampus();
