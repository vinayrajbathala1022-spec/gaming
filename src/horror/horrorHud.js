import { HORROR_SPAWN_POINTS } from './horrorPhysics.js';

export const HARDWARE_PRESETS = {
  low: {
    id: 'low',
    name: 'LOW (Lab PC / 128 MB)',
    subtitle: '0.7× scale · Shadows OFF · Bounce OFF',
    resolutionScale: 0.7,
    maxPixelRatio: 0.7,
    shadowMapSize: 0,
    bounceLightDefault: false,
    cameraFar: 105,
    anisotropy: 1,
  },
  medium: {
    id: 'medium',
    name: 'MEDIUM',
    subtitle: '1.0× scale · 512 Shadows · Bounce OFF',
    resolutionScale: 1.0,
    maxPixelRatio: 1.0,
    shadowMapSize: 512,
    bounceLightDefault: false,
    cameraFar: 155,
    anisotropy: 4,
  },
  high: {
    id: 'high',
    name: 'HIGH',
    subtitle: '1.25× cap · 1024 Flashlight Shadows · Bounce ON',
    resolutionScale: 1.0,
    maxPixelRatio: 1.25,
    shadowMapSize: 1024,
    bounceLightDefault: true,
    cameraFar: 220,
    anisotropy: 8,
  },
  ultra: {
    id: 'ultra',
    name: 'ULTRA',
    subtitle: 'Native DPR · 2048 Flashlight Shadows · Bounce ON',
    resolutionScale: 1.0,
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    bounceLightDefault: true,
    cameraFar: 280,
    anisotropy: 16,
  },
};

export class HorrorHudController {
  constructor({
    mountContainer,
    initialPresetId,
    onSelectPreset,
    onTeleport,
    onSensitivityChange,
    onVolumeChange,
    onToggleMute,
    onResume,
    onPauseMenuToggle,
  }) {
    this.mountContainer = mountContainer;
    this.currentPresetId = initialPresetId;
    this.menuOpen = false;
    this.hintsCollapsed = false;
    this.muted = false;
    this.onResume = onResume;
    this.onPauseMenuToggle = onPauseMenuToggle;

    this.root = document.createElement('div');
    this.root.className = 'pointer-events-none fixed inset-0 z-30 select-none text-slate-100';
    this.root.innerHTML = `
      <!-- Subtle Bodycam Corner Vignette Framing (zero blur/backdrop-filter) -->
      <div class="pointer-events-none fixed inset-0 border border-white/[0.04]"></div>

      <!-- Top-Left Bodycam Stamp & Zone (clean unboxed monospace, zero pills, zero pulsing dots) -->
      <div class="fixed left-5 top-4 flex flex-col gap-0.5 font-mono-tabular">
        <div class="flex items-center gap-2 text-xs tracking-wider text-slate-200">
          <span class="font-semibold text-slate-100">BODYCAM-04</span>
          <span class="text-slate-500">·</span>
          <span id="hud-timecode" class="text-slate-300">00:00:00</span>
          <span class="text-slate-500">·</span>
          <span id="hud-preset-tag" class="text-amber-400">HIGH</span>
        </div>
        <div id="hud-zone" class="text-xs text-slate-400">B-Block Entrance</div>
      </div>

      <!-- Top-Right Minimal Menu Trigger -->
      <div class="pointer-events-auto fixed right-5 top-4 flex items-center gap-2">
        <button id="hud-menu-btn" type="button" class="rounded-md border border-white/15 bg-[#0a0d12]/85 px-3 py-1.5 font-mono-tabular text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white">
          ESC · MENU
        </button>
      </div>

      <!-- Center Minimal Precision Reticle -->
      <div id="hud-reticle" class="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-transform duration-75">
        <div class="h-1 w-1 rounded-full bg-white/80"></div>
      </div>

      <!-- Transient Status Toast -->
      <div id="hud-toast" class="pointer-events-none fixed left-1/2 top-14 -translate-x-1/2 rounded-md border border-white/12 bg-[#0a0d12]/90 px-3.5 py-1.5 font-mono-tabular text-xs text-amber-200 opacity-0 transition-opacity duration-200"></div>

      <!-- Bottom-Right Weapon, Ammo & Flashlight Readout -->
      <div class="fixed bottom-5 right-5 flex flex-col items-end gap-1 font-mono-tabular">
        <div class="flex items-baseline gap-2">
          <span id="hud-weapon-name" class="text-xs font-semibold tracking-wider text-slate-300">PISTOL 9MM</span>
          <span class="text-slate-600">·</span>
          <span id="hud-ammo" class="text-lg font-semibold text-slate-100">12 / 72</span>
        </div>
        <div class="flex items-center gap-2 text-[11px] text-slate-400">
          <span id="hud-flashlight">FL: ON [F]</span>
          <span class="text-slate-600">·</span>
          <span id="hud-bounce">BOUNCE: ON [G]</span>
          <span class="text-slate-600">·</span>
          <span id="hud-stance">STAND</span>
        </div>
      </div>

      <!-- Collapsible Bottom-Left Keybind Strip (H to hide) -->
      <div class="pointer-events-auto fixed bottom-5 left-5 flex flex-col items-start gap-1.5">
        <button id="hud-hints-toggle" type="button" class="font-mono-tabular text-[11px] text-slate-500 transition-colors hover:text-slate-200">
          [H] Hide Keys
        </button>
        <div id="hud-hints-bar" class="rounded-md border border-white/10 bg-[#0a0d12]/85 px-3 py-2 font-mono-tabular text-[11px] leading-relaxed text-slate-400">
          <div><span class="text-slate-200">WASD</span> Move · <span class="text-slate-200">Shift</span> Sprint · <span class="text-slate-200">Space</span> Jump · <span class="text-slate-200">C</span> Crouch · <span class="text-slate-200">Q/E</span> Lean</div>
          <div><span class="text-slate-200">Click</span> Lock & Shoot · <span class="text-slate-200">1/2</span> Pistol/Shotgun · <span class="text-slate-200">R</span> Reload · <span class="text-slate-200">F</span> Light · <span class="text-slate-200">G</span> Bounce</div>
        </div>
      </div>

      <!-- ESC PAUSE & HARDWARE SCALABILITY MENU (Solid dark surface, zero backdrop-filter) -->
      <div id="esc-menu-backdrop" class="pointer-events-auto fixed inset-0 z-40 hidden items-center justify-center bg-[#020407]/82 p-4">
        <div class="w-full max-w-2xl rounded-xl border border-white/12 bg-[#0c1017] p-6 shadow-2xl">
          <div class="flex items-start justify-between border-b border-white/10 pb-4">
            <div>
              <h1 class="font-display text-xl font-bold tracking-wide text-slate-100">CBIT MIDNIGHT CAMPUS</h1>
              <p class="mt-1 font-mono-tabular text-xs text-slate-400">Hardware Scalability, Controls & Campus Waypoints</p>
            </div>
            <button id="esc-resume-btn" type="button" class="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold tracking-wide text-[#090c11] transition-colors hover:bg-amber-400">
              RESUME EXPLORATION
            </button>
          </div>

          <!-- Hardware Presets -->
          <div class="mt-5">
            <div class="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Graphics & Hardware Preset
            </div>
            <div id="preset-grid" class="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2"></div>
          </div>

          <!-- Campus Quick Waypoints -->
          <div class="mt-5">
            <div class="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Jump to Campus Location
            </div>
            <div id="waypoint-grid" class="mt-2 flex flex-wrap gap-1.5"></div>
          </div>

          <!-- Sensitivity & Audio Controls -->
          <div class="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <div>
              <div class="flex items-center justify-between font-mono-tabular text-xs text-slate-300">
                <span>Mouse Sensitivity</span>
                <span id="sens-val">1.0×</span>
              </div>
              <input id="sens-slider" type="range" min="0.3" max="2.4" step="0.1" value="1.0" class="mt-2 w-full accent-amber-500" />
            </div>
            <div>
              <div class="flex items-center justify-between font-mono-tabular text-xs text-slate-300">
                <span>Master Audio</span>
                <button id="mute-btn" type="button" class="text-amber-400 hover:underline">Sound ON</button>
              </div>
              <input id="vol-slider" type="range" min="0" max="1" step="0.05" value="0.8" class="mt-2 w-full accent-amber-500" />
            </div>
          </div>

          <div class="mt-4 flex items-center justify-between border-t border-white/10 pt-3 font-mono-tabular text-[11px] text-slate-500">
            <span>Shoot glass windows & wooden door planks to break open barricaded rooms.</span>
            <span>Press ESC to toggle menu</span>
          </div>
        </div>
      </div>
    `;

    this.mountContainer.appendChild(this.root);

    this.elTimecode = this.root.querySelector('#hud-timecode');
    this.elPresetTag = this.root.querySelector('#hud-preset-tag');
    this.elZone = this.root.querySelector('#hud-zone');
    this.elWeapon = this.root.querySelector('#hud-weapon-name');
    this.elAmmo = this.root.querySelector('#hud-ammo');
    this.elFlashlight = this.root.querySelector('#hud-flashlight');
    this.elBounce = this.root.querySelector('#hud-bounce');
    this.elStance = this.root.querySelector('#hud-stance');
    this.elReticle = this.root.querySelector('#hud-reticle');
    this.elToast = this.root.querySelector('#hud-toast');
    this.elHintsBar = this.root.querySelector('#hud-hints-bar');
    this.elHintsToggle = this.root.querySelector('#hud-hints-toggle');
    this.elEscMenu = this.root.querySelector('#esc-menu-backdrop');
    this.elPresetGrid = this.root.querySelector('#preset-grid');
    this.elWaypointGrid = this.root.querySelector('#waypoint-grid');
    this.elSensVal = this.root.querySelector('#sens-val');
    this.elMuteBtn = this.root.querySelector('#mute-btn');
    this.toastTimer = null;

    // Populate Hardware Presets
    this.presetButtons = {};
    Object.values(HARDWARE_PRESETS).forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rounded-lg border p-3 text-left transition-colors';
      btn.innerHTML = `
        <div class="font-mono-tabular text-xs font-semibold text-slate-100">${preset.name}</div>
        <div class="mt-0.5 text-[11px] text-slate-400">${preset.subtitle}</div>
      `;
      btn.addEventListener('click', () => {
        this.setActivePreset(preset.id);
        onSelectPreset(preset);
      });
      this.elPresetGrid.appendChild(btn);
      this.presetButtons[preset.id] = btn;
    });
    this.setActivePreset(initialPresetId);

    // Populate Campus Waypoints
    HORROR_SPAWN_POINTS.forEach((sp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'rounded-md border border-white/10 bg-[#141a24] px-2.5 py-1.5 font-mono-tabular text-[11px] text-slate-200 transition-colors hover:border-amber-400/60 hover:text-amber-300';
      btn.textContent = sp.label;
      btn.addEventListener('click', () => {
        onTeleport(sp);
        this.setMenuOpen(false);
        this.onResume();
      });
      this.elWaypointGrid.appendChild(btn);
    });

    // Controls bindings
    this.root.querySelector('#hud-menu-btn').addEventListener('click', () => {
      this.setMenuOpen(!this.menuOpen);
    });
    this.root.querySelector('#esc-resume-btn').addEventListener('click', () => {
      this.setMenuOpen(false);
      this.onResume();
    });
    this.elHintsToggle.addEventListener('click', () => this.toggleHints());

    const sensSlider = this.root.querySelector('#sens-slider');
    sensSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.elSensVal.textContent = `${val.toFixed(1)}×`;
      onSensitivityChange(val);
    });

    const volSlider = this.root.querySelector('#vol-slider');
    volSlider.addEventListener('input', (e) => {
      onVolumeChange(Number(e.target.value));
    });

    this.elMuteBtn.addEventListener('click', () => {
      this.muted = !this.muted;
      this.elMuteBtn.textContent = this.muted ? 'Sound MUTED' : 'Sound ON';
      onToggleMute(this.muted);
    });
  }

  setActivePreset(presetId) {
    this.currentPresetId = presetId;
    this.elPresetTag.textContent = presetId.toUpperCase();
    Object.entries(this.presetButtons).forEach(([id, btn]) => {
      if (id === presetId) {
        btn.className = 'rounded-lg border border-amber-400/80 bg-amber-500/12 p-3 text-left transition-colors';
      } else {
        btn.className =
          'rounded-lg border border-white/10 bg-[#121720] p-3 text-left transition-colors hover:border-white/25';
      }
    });
  }

  setMenuOpen(open) {
    this.menuOpen = open;
    if (open) {
      this.elEscMenu.classList.remove('hidden');
      this.elEscMenu.classList.add('flex');
    } else {
      this.elEscMenu.classList.add('hidden');
      this.elEscMenu.classList.remove('flex');
    }
    this.onPauseMenuToggle(open);
  }

  toggleHints() {
    this.hintsCollapsed = !this.hintsCollapsed;
    this.elHintsBar.style.display = this.hintsCollapsed ? 'none' : 'block';
    this.elHintsToggle.textContent = this.hintsCollapsed ? '[H] Show Keys' : '[H] Hide Keys';
  }

  showToast(message) {
    this.elToast.textContent = message;
    this.elToast.style.opacity = '1';
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.elToast.style.opacity = '0';
    }, 2200);
  }

  pulseReticle(isShotgun) {
    this.elReticle.style.transform = `translate(-50%, -50%) scale(${isShotgun ? 2.4 : 1.7})`;
    window.setTimeout(() => {
      this.elReticle.style.transform = 'translate(-50%, -50%) scale(1)';
    }, 85);
  }

  updateHud({ zone, weaponState, flashlightOn, bounceOn, crouching, leanAmount, elapsedSeconds }) {
    if (this.elZone.textContent !== zone) {
      this.elZone.textContent = zone;
    }
    this.elWeapon.textContent = weaponState.weaponName;
    this.elAmmo.textContent = weaponState.reloading
      ? 'RELOADING'
      : `${weaponState.mag} / ${weaponState.reserve}`;
    this.elFlashlight.textContent = `FL: ${flashlightOn ? 'ON' : 'OFF'} [F]`;
    this.elBounce.textContent = `BOUNCE: ${bounceOn ? 'ON' : 'OFF'} [G]`;
    this.elStance.textContent =
      Math.abs(leanAmount) > 0.25 ? (leanAmount < 0 ? 'LEAN L' : 'LEAN R') : crouching ? 'CROUCH' : 'STAND';

    const sec = Math.floor(elapsedSeconds);
    const hh = String(Math.floor(sec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    this.elTimecode.textContent = `00:${mm}:${ss}`.replace(/^00:/, `${hh}:`);
  }
}
