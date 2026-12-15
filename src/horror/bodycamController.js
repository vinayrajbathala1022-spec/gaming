import * as THREE from 'three';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _flOrigin = new THREE.Vector3();
const _flDir = new THREE.Vector3();
const _flTargetPos = new THREE.Vector3();
const _bounceNormal = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();
const _leanOffset = new THREE.Vector3();

/**
 * First-Person Bodycam Controller:
 * - WASD walk, Shift sprint, Space jump, C crouch, Q/E corner leaning (with clip check)
 * - Held Tactical Flashlight (F) with realistic handheld lag & SpotLight shadow casting
 * - Raycast Bounced Wall Light (G) casting soft indirect bounce illumination off walls/floors
 */
export class BodycamPlayerController {
  constructor({ scene, camera, domElement, physics, audio, textures, bounceTargets, initialSpawn }) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.physics = physics;
    this.audio = audio;
    this.bounceTargets = bounceTargets;

    this.pos = new THREE.Vector3(...initialSpawn.position);
    this.footY = initialSpawn.position[1];
    this.verticalVel = 0;
    this.grounded = true;
    this.velocity = new THREE.Vector3();

    this.yaw = initialSpawn.yaw;
    this.pitch = initialSpawn.pitch || 0;
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;

    this.crouching = false;
    this.currentEyeHeight = 1.68;
    this.leanAmount = 0; // -1 left (Q), +1 right (E)
    this.bobPhase = 0;
    this.lastStepSin = 0;

    this.sensitivity = 1.0;
    this.paused = false;
    this.pointerLocked = false;
    this.dragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.keys = {};

    // Held Tactical Flashlight (F)
    this.flashlightOn = true;
    this.bounceLightEnabled = true;

    this.flashlight = new THREE.SpotLight(0xf2f7ff, 58, 56, 0.44, 0.48, 1.55);
    this.flashlight.map = textures.flashlightMap;
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.camera.near = 0.25;
    this.flashlight.shadow.camera.far = 52;
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.normalBias = 0.025;
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlight.target);

    this.flCurrentDir = new THREE.Vector3(0, 0, -1);

    // Raycast Bounced Wall Light (G)
    this.bounceLight = new THREE.PointLight(0xc2d8f8, 0, 15, 1.65);
    this.scene.add(this.bounceLight);
    this.bounceRaycaster = new THREE.Raycaster();
    this.bounceRaycaster.far = 24;
  }

  teleportTo(spawn) {
    this.pos.set(spawn.position[0], spawn.position[1], spawn.position[2]);
    this.footY = spawn.position[1];
    this.verticalVel = 0;
    this.grounded = true;
    this.velocity.set(0, 0, 0);
    this.yaw = spawn.yaw;
    this.targetYaw = spawn.yaw;
    this.pitch = spawn.pitch || 0;
    this.targetPitch = this.pitch;
    this.crouching = false;
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
    if (!this.flashlightOn) this.bounceLight.intensity = 0;
    this.audio.playFlashlightClick();
    return this.flashlightOn;
  }

  toggleBounceLight() {
    this.bounceLightEnabled = !this.bounceLightEnabled;
    if (!this.bounceLightEnabled) this.bounceLight.intensity = 0;
    return this.bounceLightEnabled;
  }

  setPaused(paused) {
    this.paused = paused;
    if (paused) {
      for (const k of Object.keys(this.keys)) this.keys[k] = false;
      this.dragging = false;
    }
  }

  applyQualityPreset(preset, isSoftwareGl) {
    const allowShadows = !isSoftwareGl && preset.shadowMapSize > 0;
    this.flashlight.castShadow = allowShadows;
    if (allowShadows && this.flashlight.shadow.mapSize.width !== preset.shadowMapSize) {
      this.flashlight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (this.flashlight.shadow.map) {
        this.flashlight.shadow.map.dispose();
        this.flashlight.shadow.map = null;
      }
    }
    this.bounceLightEnabled = preset.bounceLightDefault;
    if (!this.bounceLightEnabled) {
      this.bounceLight.intensity = 0;
    }
  }

  applyRecoilKick(kickPitch, kickYaw) {
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + kickPitch, -1.3, 1.3);
    this.targetYaw += kickYaw;
  }

  onKeyDown(code) {
    if (this.paused) return;
    this.keys[code] = true;
    if (code === 'Space' && this.grounded) {
      this.verticalVel = 5.4;
      this.grounded = false;
      this.crouching = false;
    } else if (code === 'KeyC') {
      this.crouching = !this.crouching;
    }
  }

  onKeyUp(code) {
    this.keys[code] = false;
  }

  onMouseMove(dx, dy, weapons) {
    if (this.paused) return;
    const scale = 0.0021 * this.sensitivity;
    this.targetYaw -= dx * scale;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * scale * 0.92, -1.28, 1.28);
    weapons?.addMouseSway(dx, dy);
  }

  update(delta, weapons) {
    // Arrow-key look fallback for laptop trackpads
    if (!this.paused) {
      const turn = 1.65 * delta;
      if (this.keys['ArrowLeft']) this.targetYaw += turn;
      if (this.keys['ArrowRight']) this.targetYaw -= turn;
      if (this.keys['ArrowUp']) this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + 1.15 * delta, -1.28, 1.28);
      if (this.keys['ArrowDown']) this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - 1.15 * delta, -1.28, 1.28);
    }

    // Consume weapon recoil kick
    if (weapons) {
      const kick = weapons.consumeCameraKick();
      if (kick.pitch !== 0 || kick.yaw !== 0) {
        this.applyRecoilKick(kick.pitch, kick.yaw);
      }
    }

    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 18, delta);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 18, delta);

    // Q / E Corner Leaning (smooth lateral peek + bodycam roll!)
    const targetLean = this.paused
      ? 0
      : (this.keys['KeyE'] ? 1 : 0) - (this.keys['KeyQ'] ? 1 : 0);
    this.leanAmount = THREE.MathUtils.damp(this.leanAmount, targetLean, 10, delta);

    // Movement: WASD + Shift Sprint + C Crouch
    const sprinting = !this.paused && !this.crouching && Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const maxSpeed = this.crouching ? 1.85 : sprinting ? 6.2 : 3.45;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    _moveDir.set(0, 0, 0);

    if (!this.paused) {
      if (this.keys['KeyW']) _moveDir.add(_forward);
      if (this.keys['KeyS']) _moveDir.sub(_forward);
      if (this.keys['KeyD']) _moveDir.add(_right);
      if (this.keys['KeyA']) _moveDir.sub(_right);
    }

    if (_moveDir.lengthSq() > 0) {
      _moveDir.normalize().multiplyScalar(maxSpeed);
    }

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _moveDir.x, 11, delta);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _moveDir.z, 11, delta);

    this.pos.x += this.velocity.x * delta;
    this.pos.z += this.velocity.z * delta;

    // Horizontal wall sliding
    const playerH = this.crouching ? 1.15 : 1.66;
    this.physics.resolveHorizontalCollision(this.pos, this.footY, 0.38, playerH);

    // Vertical floor, entrance steps, and split dog-leg stairs resolution
    const targetFloorY = this.physics.resolveFloorHeight(this.pos.x, this.pos.z, this.footY);
    if (!this.grounded || this.footY > targetFloorY + 0.08) {
      this.verticalVel -= 15.8 * delta;
      this.footY += this.verticalVel * delta;
      if (this.footY <= targetFloorY) {
        this.footY = targetFloorY;
        this.verticalVel = 0;
        this.grounded = true;
      }
    } else {
      this.footY = THREE.MathUtils.damp(this.footY, targetFloorY, 18, delta);
      this.grounded = true;
    }

    // Smooth crouch eye-height transition
    const targetEye = this.crouching ? 1.06 : 1.68;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 12, delta);

    // Realistic bodycam stride bob & footstep trigger
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const indoors = this.physics.isIndoors(this.pos.x, this.footY, this.pos.z);

    if (speed > 0.35 && this.grounded) {
      const freq = this.crouching ? 5.6 : sprinting ? 11.4 : 8.0;
      this.bobPhase += delta * freq;
      const curSin = Math.sin(this.bobPhase);
      if (this.lastStepSin >= -0.65 && curSin < -0.65) {
        this.audio.playFootstep(indoors, sprinting, this.crouching);
      }
      this.lastStepSin = curSin;
    }

    const bobAmp = this.crouching ? 0.022 : sprinting ? 0.068 : 0.038;
    const bobY = speed > 0.35 && this.grounded ? Math.sin(this.bobPhase) * bobAmp : 0;
    const bobRoll = speed > 0.35 && this.grounded ? Math.cos(this.bobPhase * 0.5) * (sprinting ? 0.016 : 0.008) : 0;

    // Corner-lean offset safely clamped against walls
    _leanOffset.copy(this.pos).addScaledVector(_right, this.leanAmount * 0.42);
    if (Math.abs(this.leanAmount) > 0.02) {
      this.physics.resolveHorizontalCollision(_leanOffset, this.footY, 0.28, playerH);
    }

    const roll = -this.leanAmount * 0.18 + bobRoll;
    this.camera.position.set(_leanOffset.x, this.footY + this.currentEyeHeight + bobY, _leanOffset.z);
    this.camera.rotation.set(this.pitch, this.yaw, roll, 'YXZ');

    // Dynamic FOV slight widen while sprinting
    const desiredFov = sprinting && speed > 4.0 ? 74 : 68;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 7, delta);
      this.camera.updateProjectionMatrix();
    }

    // Update Held Tactical Flashlight (smooth slight handheld inertia) + Raycast Bounced Wall Light (G)
    this.camera.getWorldDirection(_flDir);
    this.flCurrentDir.lerp(_flDir, 1 - Math.exp(-15 * delta)).normalize();

    _flOrigin
      .copy(this.camera.position)
      .addScaledVector(_right, -0.18)
      .add(new THREE.Vector3(0, -0.14, 0));

    this.flashlight.position.copy(_flOrigin);
    _flTargetPos.copy(_flOrigin).addScaledVector(this.flCurrentDir, 12);
    this.flashlight.target.position.copy(_flTargetPos);

    if (this.flashlightOn && this.bounceLightEnabled && this.bounceTargets.length > 0) {
      this.bounceRaycaster.set(_flOrigin, this.flCurrentDir);
      const hits = this.bounceRaycaster.intersectObjects(this.bounceTargets, false);
      if (hits.length > 0) {
        const hit = hits[0];
        if (hit.face) {
          _normalMat.getNormalMatrix(hit.object.matrixWorld);
          _bounceNormal.copy(hit.face.normal).applyMatrix3(_normalMat).normalize();
        } else {
          _bounceNormal.copy(this.flCurrentDir).negate();
        }
        this.bounceLight.position.copy(hit.point).addScaledVector(_bounceNormal, 0.5);
        const proximity = THREE.MathUtils.clamp(1 - hit.distance / 24, 0, 1);
        const targetIntensity = proximity * proximity * 4.4 + proximity * 0.8;
        this.bounceLight.intensity = THREE.MathUtils.damp(this.bounceLight.intensity, targetIntensity, 14, delta);
      } else {
        this.bounceLight.intensity = THREE.MathUtils.damp(this.bounceLight.intensity, 0, 10, delta);
      }
    } else {
      this.bounceLight.intensity = THREE.MathUtils.damp(this.bounceLight.intensity, 0, 12, delta);
    }

    return { speed, sprinting, indoors, bobPhase: this.bobPhase };
  }
}
