import * as THREE from 'three';

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _spreadDir = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();
const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3();

function normalizeLoadedWeapon(sceneRoot, targetLength) {
  const wrap = new THREE.Group();
  const clone = sceneRoot.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetLength / maxDim;
  clone.position.sub(center).multiplyScalar(scale);
  clone.scale.setScalar(scale);
  clone.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = false;
      c.receiveShadow = false;
    }
  });
  wrap.add(clone);
  return wrap;
}

function buildProceduralPistol(disposables) {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.34, metalness: 0.88 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.82, metalness: 0.14 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x454d58, roughness: 0.25, metalness: 0.92 });
  const sightMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });
  disposables.push(steelMat, polymerMat, barrelMat, sightMat);

  const mk = (geom, mat, x, y, z, rx = 0) => {
    disposables.push(geom);
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    return m;
  };

  // Animated top slide group
  const slideGroup = new THREE.Group();
  slideGroup.add(mk(new THREE.BoxGeometry(0.036, 0.04, 0.22), steelMat, 0, 0.036, -0.02));
  // Rear & front glowing tritium iron sights
  slideGroup.add(mk(new THREE.BoxGeometry(0.006, 0.009, 0.008), sightMat, -0.009, 0.06, 0.08));
  slideGroup.add(mk(new THREE.BoxGeometry(0.006, 0.009, 0.008), sightMat, 0.009, 0.06, 0.08));
  slideGroup.add(mk(new THREE.BoxGeometry(0.006, 0.011, 0.01), sightMat, 0, 0.061, -0.12));
  g.add(slideGroup);

  // Lower frame & under-rail
  g.add(mk(new THREE.BoxGeometry(0.033, 0.024, 0.2), polymerMat, 0, 0.008, -0.01));
  // Recessed barrel tip
  const barrel = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10), barrelMat, 0, 0.035, -0.14, Math.PI / 2);
  g.add(barrel);
  // Angled stippled grip
  g.add(mk(new THREE.BoxGeometry(0.032, 0.115, 0.052), polymerMat, 0, -0.055, 0.055, 0.26));
  // Magazine baseplate
  g.add(mk(new THREE.BoxGeometry(0.035, 0.012, 0.058), steelMat, 0, -0.112, 0.072, 0.26));
  // Trigger guard & trigger
  g.add(mk(new THREE.BoxGeometry(0.012, 0.006, 0.055), polymerMat, 0, -0.03, 0.002));
  g.add(mk(new THREE.BoxGeometry(0.012, 0.032, 0.007), polymerMat, 0, -0.014, -0.024));
  g.add(mk(new THREE.BoxGeometry(0.006, 0.022, 0.006), steelMat, 0, -0.014, 0.008, -0.35));

  g.userData.slideGroup = slideGroup;
  return g;
}

function buildProceduralShotgun(disposables) {
  const g = new THREE.Group();
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.36, metalness: 0.88 });
  const receiverMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.48, metalness: 0.78 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x4d2e1b, roughness: 0.74, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe2b34c, roughness: 0.25, metalness: 0.9 });
  disposables.push(gunmetalMat, receiverMat, walnutMat, brassMat);

  const mk = (geom, mat, x, y, z, rx = 0) => {
    disposables.push(geom);
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    return m;
  };

  // Heavy steel receiver
  g.add(mk(new THREE.BoxGeometry(0.048, 0.066, 0.24), receiverMat, 0, 0.02, 0.04));
  // Long top barrel + ventilated sight rib
  g.add(mk(new THREE.CylinderGeometry(0.015, 0.016, 0.62, 12), gunmetalMat, 0, 0.042, -0.36, Math.PI / 2));
  g.add(mk(new THREE.BoxGeometry(0.012, 0.009, 0.56), gunmetalMat, 0, 0.059, -0.35));
  // Brass bead front sight
  g.add(mk(new THREE.SphereGeometry(0.0055, 8, 8), brassMat, 0, 0.067, -0.64));
  // Under-barrel tubular magazine
  g.add(mk(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 10), gunmetalMat, 0, 0.008, -0.31, Math.PI / 2));

  // Animated pump-action forend group
  const pumpGroup = new THREE.Group();
  pumpGroup.add(mk(new THREE.CylinderGeometry(0.024, 0.025, 0.22, 10), walnutMat, 0, 0.006, -0.31, Math.PI / 2));
  g.add(pumpGroup);

  // Stock & grip
  g.add(mk(new THREE.BoxGeometry(0.042, 0.068, 0.28), walnutMat, 0, -0.022, 0.27, 0.14));
  g.add(mk(new THREE.BoxGeometry(0.014, 0.032, 0.06), receiverMat, 0, -0.028, 0.12));

  g.userData.pumpGroup = pumpGroup;
  return g;
}

export class WeaponsAndDestructiblesSystem {
  constructor({ scene, camera, models, audio, physics, destructibles, bounceTargets, disposables }) {
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.physics = physics;
    this.destructibles = destructibles;
    this.bounceTargets = bounceTargets;
    this.disposables = disposables;

    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 95;

    // Weapon state
    this.activeWeapon = 'pistol'; // 'pistol' | 'shotgun'
    this.weapons = {
      pistol: {
        name: 'PISTOL 9MM',
        mag: 12,
        magSize: 12,
        reserve: 72,
        fireCooldown: 0.22,
        reloadDuration: 1.35,
        pellets: 1,
        spread: 0.006,
        recoilKick: 0.065,
        recoilPitch: 0.042,
        damage: 1,
      },
      shotgun: {
        name: 'SHOTGUN 12G',
        mag: 6,
        magSize: 6,
        reserve: 24,
        fireCooldown: 0.78,
        reloadDuration: 2.05,
        pellets: 7,
        spread: 0.055,
        recoilKick: 0.14,
        recoilPitch: 0.095,
        damage: 1,
      },
    };

    this.cooldownTimer = 0;
    this.reloadTimer = 0;
    this.pumpTimer = 0;
    this.recoilZ = 0;
    this.recoilRotX = 0;
    this.recoilRoll = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.muzzleFlashTimer = 0;
    this.cameraKickPitch = 0;
    this.cameraKickYaw = 0;

    // Viewmodel container mounted to camera
    this.viewmodelRoot = new THREE.Group();
    this.camera.add(this.viewmodelRoot);

    this.pistolMesh = models.pistolScene
      ? normalizeLoadedWeapon(models.pistolScene, 0.28)
      : buildProceduralPistol(disposables);
    this.shotgunMesh = models.shotgunScene
      ? normalizeLoadedWeapon(models.shotgunScene, 0.78)
      : buildProceduralShotgun(disposables);

    this.pistolMesh.position.set(0.22, -0.21, -0.38);
    this.shotgunMesh.position.set(0.24, -0.24, -0.44);
    this.viewmodelRoot.add(this.pistolMesh);
    this.viewmodelRoot.add(this.shotgunMesh);

    // Muzzle flash light & 3D star flare
    this.muzzleLight = new THREE.PointLight(0xffaa44, 0, 18, 1.8);
    this.muzzleLight.position.set(0.22, -0.14, -0.82);
    this.camera.add(this.muzzleLight);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const flashGeom = new THREE.PlaneGeometry(0.24, 0.24);
    disposables.push(flashMat, flashGeom);
    this.muzzleFlashGroup = new THREE.Group();
    const f1 = new THREE.Mesh(flashGeom, flashMat);
    const f2 = new THREE.Mesh(flashGeom, flashMat);
    f2.rotation.z = Math.PI / 4;
    this.muzzleFlashGroup.add(f1, f2);
    this.muzzleFlashGroup.visible = false;
    this.viewmodelRoot.add(this.muzzleFlashGroup);

    // Shared Debris & Shatter Particles
    this.debris = [];
    this.glassShardGeom = new THREE.TetrahedronGeometry(0.09, 0);
    this.glassShardMat = new THREE.MeshPhysicalMaterial({
      color: 0x9bd2f2,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    });
    this.woodSplinterGeom = new THREE.BoxGeometry(0.32, 0.06, 0.05);
    this.woodSplinterMat = new THREE.MeshStandardMaterial({
      color: 0x9b7248,
      roughness: 0.85,
    });
    this.sparkGeom = new THREE.BoxGeometry(0.035, 0.035, 0.035);
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc864 });
    disposables.push(
      this.glassShardGeom,
      this.glassShardMat,
      this.woodSplinterGeom,
      this.woodSplinterMat,
      this.sparkGeom,
      this.sparkMat,
    );

    this.selectWeapon('pistol');
  }

  selectWeapon(type) {
    if (type !== 'pistol' && type !== 'shotgun') return;
    if (this.activeWeapon === type && this.pistolMesh.visible !== this.shotgunMesh.visible) return;
    this.activeWeapon = type;
    this.reloadTimer = 0;
    this.cooldownTimer = 0.25;
    this.pistolMesh.visible = type === 'pistol';
    this.shotgunMesh.visible = type === 'shotgun';
    this.recoilZ = 0.08;
    this.recoilRotX = -0.25;
  }

  startReload() {
    const w = this.weapons[this.activeWeapon];
    if (this.reloadTimer > 0) return false;
    if (w.mag >= w.magSize || w.reserve <= 0) return false;
    this.reloadTimer = w.reloadDuration;
    this.audio.playReload(this.activeWeapon);
    return true;
  }

  getHudState() {
    const w = this.weapons[this.activeWeapon];
    return {
      weaponKey: this.activeWeapon,
      weaponName: w.name,
      mag: w.mag,
      reserve: w.reserve,
      reloading: this.reloadTimer > 0,
    };
  }

  addMouseSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00028, -0.045, 0.045);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00024, -0.035, 0.035);
  }

  fire(indoors) {
    if (this.cooldownTimer > 0 || this.reloadTimer > 0) return false;
    const w = this.weapons[this.activeWeapon];
    if (w.mag <= 0) {
      this.audio.playDryFire();
      this.cooldownTimer = 0.22;
      return false;
    }

    w.mag -= 1;
    this.cooldownTimer = w.fireCooldown;
    this.recoilZ = w.recoilKick;
    this.recoilRotX = w.recoilPitch * 4.2;
    this.recoilRoll = (Math.random() - 0.5) * 0.14;
    this.cameraKickPitch += w.recoilPitch;
    this.cameraKickYaw += (Math.random() - 0.5) * w.recoilPitch * 0.45;
    this.muzzleFlashTimer = 0.055;
    if (this.activeWeapon === 'shotgun') {
      this.pumpTimer = 0.55;
    }

    // Muzzle flash position & sound
    this.muzzleFlashGroup.position.set(
      this.activeWeapon === 'pistol' ? 0.22 : 0.24,
      this.activeWeapon === 'pistol' ? -0.17 : -0.19,
      this.activeWeapon === 'pistol' ? -0.58 : -1.08,
    );
    this.muzzleFlashGroup.rotation.z = Math.random() * Math.PI;
    this.muzzleFlashGroup.visible = true;
    this.muzzleLight.intensity = this.activeWeapon === 'shotgun' ? 18 : 11;

    if (this.activeWeapon === 'shotgun') {
      this.audio.playShotgunShot(indoors);
    } else {
      this.audio.playPistolShot(indoors);
    }

    // Perform hitscan raycast(s) against destructibles + world architecture
    this.camera.getWorldPosition(_rayOrigin);
    this.camera.getWorldDirection(_rayDir);
    _right.crossVectors(_rayDir, _up).normalize();

    const hitTargets = [];
    for (let i = 0; i < this.destructibles.length; i++) {
      if (!this.destructibles[i].userData.destructible?.broken) {
        hitTargets.push(this.destructibles[i]);
      }
    }
    for (let i = 0; i < this.bounceTargets.length; i++) {
      hitTargets.push(this.bounceTargets[i]);
    }

    let glassBrokenThisShot = false;
    let woodBrokenThisShot = false;
    let concreteHitThisShot = false;

    for (let p = 0; p < w.pellets; p++) {
      _spreadDir.copy(_rayDir);
      if (w.spread > 0) {
        _spreadDir.addScaledVector(_right, (Math.random() - 0.5) * w.spread * 2);
        _spreadDir.addScaledVector(_up, (Math.random() - 0.5) * w.spread * 2);
        _spreadDir.normalize();
      }
      this.raycaster.set(_rayOrigin, _spreadDir);
      const hits = this.raycaster.intersectObjects(hitTargets, false);
      if (hits.length === 0) continue;

      const hit = hits[0];
      const obj = hit.object;
      const dInfo = obj.userData.destructible;

      if (dInfo && !dInfo.broken) {
        dInfo.hp -= w.damage;
        if (dInfo.type === 'glass') {
          if (dInfo.hp <= 0) {
            dInfo.broken = true;
            obj.visible = false;
            this.spawnGlassShards(hit.point, obj.position, dInfo.size);
            glassBrokenThisShot = true;
          }
        } else if (dInfo.type === 'plank') {
          this.spawnWoodSplinters(hit.point, 5);
          woodBrokenThisShot = true;
          if (dInfo.hp <= 0) {
            dInfo.broken = true;
            obj.visible = false;
            this.spawnWoodSplinters(obj.position, 10);
            const remaining = (dInfo.barricadeMap.get(dInfo.doorwayId) || 1) - 1;
            dInfo.barricadeMap.set(dInfo.doorwayId, remaining);
            if (remaining <= 0) {
              this.physics.removeWallById(dInfo.doorwayId);
            }
          }
        }
      } else {
        // World wall/floor bullet impact sparks
        if (hit.face) {
          _normalMatrix.getNormalMatrix(obj.matrixWorld);
          _hitNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
        } else {
          _hitNormal.set(0, 1, 0);
        }
        this.spawnSparks(hit.point, _hitNormal, this.activeWeapon === 'shotgun' ? 2 : 5);
        concreteHitThisShot = true;
      }
    }

    if (glassBrokenThisShot) this.audio.playGlassShatter();
    else if (woodBrokenThisShot) this.audio.playWoodBreak();
    else if (concreteHitThisShot) this.audio.playConcreteImpact();

    return true;
  }

  spawnGlassShards(hitPoint, paneCenter, size) {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.glassShardGeom, this.glassShardMat);
      m.position.set(
        paneCenter.x + (Math.random() - 0.5) * Math.min(size[0], 1.6),
        paneCenter.y + (Math.random() - 0.5) * Math.min(size[1], 1.4),
        paneCenter.z + (Math.random() - 0.5) * Math.min(size[2], 1.6),
      );
      m.scale.setScalar(0.55 + Math.random() * 1.15);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 4.5 + (m.position.x - hitPoint.x) * 1.4,
        1.2 + Math.random() * 2.8,
        (Math.random() - 0.5) * 4.5 + (m.position.z - hitPoint.z) * 1.4,
      );
      this.scene.add(m);
      this.debris.push({
        mesh: m,
        vel,
        rotVel: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
        life: 3.4,
        floorY: Math.max(0, Math.floor((paneCenter.y - 2) / 4.2) * 4.2 + 2.02),
      });
    }
  }

  spawnWoodSplinters(origin, count) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.woodSplinterGeom, this.woodSplinterMat);
      m.position.copy(origin).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.4),
      );
      m.scale.set(0.5 + Math.random() * 0.9, 0.7 + Math.random() * 0.6, 0.7 + Math.random() * 0.6);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 5.2,
        1.4 + Math.random() * 2.8,
        (Math.random() - 0.5) * 5.2,
      );
      this.scene.add(m);
      this.debris.push({
        mesh: m,
        vel,
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        life: 3.6,
        floorY: Math.max(0, origin.y - 1.2),
      });
    }
  }

  spawnSparks(point, normal, count) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeom, this.sparkMat);
      m.position.copy(point).addScaledVector(normal, 0.04);
      const vel = normal
        .clone()
        .multiplyScalar(2.0 + Math.random() * 3.0)
        .add(new THREE.Vector3((Math.random() - 0.5) * 3.2, Math.random() * 2.4, (Math.random() - 0.5) * 3.2));
      this.scene.add(m);
      this.debris.push({
        mesh: m,
        vel,
        rotVel: new THREE.Vector3(8, 8, 8),
        life: 0.35 + Math.random() * 0.2,
        floorY: point.y - 2.0,
      });
    }
  }

  update(delta, moveSpeed, sprinting, bobPhase) {
    if (this.cooldownTimer > 0) this.cooldownTimer = Math.max(0, this.cooldownTimer - delta);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= delta;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const w = this.weapons[this.activeWeapon];
        const needed = w.magSize - w.mag;
        const load = Math.min(needed, w.reserve);
        w.mag += load;
        w.reserve -= load;
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= delta;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashGroup.visible = false;
        this.muzzleLight.intensity = 0;
      }
    } else if (this.muzzleLight.intensity > 0.01) {
      this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 35, delta);
    }

    // Spring-back recoil & sway damping
    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 14, delta);
    this.recoilRotX = THREE.MathUtils.damp(this.recoilRotX, 0, 12, delta);
    this.recoilRoll = THREE.MathUtils.damp(this.recoilRoll, 0, 12, delta);
    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 9, delta);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 9, delta);

    // Pistol slide blowback animation
    const slide = this.pistolMesh.userData.slideGroup;
    if (slide) {
      slide.position.z = THREE.MathUtils.damp(slide.position.z, this.recoilZ * 0.85, 28, delta);
    }

    // Shotgun pump-action rack animation
    const pump = this.shotgunMesh.userData.pumpGroup;
    if (pump && this.pumpTimer > 0) {
      this.pumpTimer = Math.max(0, this.pumpTimer - delta);
      const t = 1 - this.pumpTimer / 0.55;
      const pull = t > 0.35 && t < 0.85 ? Math.sin(((t - 0.35) / 0.5) * Math.PI) * 0.11 : 0;
      pump.position.z = pull;
    }

    // Bodycam weapon walking figure-8 bob + reload dip
    const moveFactor = Math.min(1, moveSpeed / 4.5);
    const bobX = Math.cos(bobPhase * 0.5) * 0.012 * moveFactor;
    const bobY = Math.abs(Math.sin(bobPhase)) * -0.014 * moveFactor;
    const reloadDip = this.reloadTimer > 0 ? Math.sin(this.reloadTimer * 4.5) * 0.06 - 0.14 : 0;
    const reloadRoll = this.reloadTimer > 0 ? 0.55 : 0;
    const sprintTilt = sprinting && moveSpeed > 3.5 && this.reloadTimer <= 0 ? -0.22 : 0;

    this.viewmodelRoot.position.set(this.swayX + bobX, this.swayY + bobY + reloadDip, this.recoilZ);
    this.viewmodelRoot.rotation.set(
      this.recoilRotX + sprintTilt,
      this.swayX * 1.4,
      this.recoilRoll + reloadRoll + sprintTilt * 0.7,
    );

    // Update tumbling 3D debris (glass shards, wood splinters, sparks)
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= delta;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
        continue;
      }
      d.vel.y -= 13.5 * delta;
      d.mesh.position.addScaledVector(d.vel, delta);
      d.mesh.rotation.x += d.rotVel.x * delta;
      d.mesh.rotation.y += d.rotVel.y * delta;
      d.mesh.rotation.z += d.rotVel.z * delta;
      if (d.mesh.position.y < d.floorY) {
        d.mesh.position.y = d.floorY;
        d.vel.y *= -0.35;
        d.vel.x *= 0.65;
        d.vel.z *= 0.65;
        d.rotVel.multiplyScalar(0.6);
      }
    }
  }

  consumeCameraKick() {
    const pitch = this.cameraKickPitch;
    const yaw = this.cameraKickYaw;
    this.cameraKickPitch = 0;
    this.cameraKickYaw = 0;
    return { pitch, yaw };
  }
}
