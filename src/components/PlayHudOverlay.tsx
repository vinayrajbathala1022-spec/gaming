import { useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Keyboard,
  LogOut,
  Send,
  Compass,
  MapPin,
} from 'lucide-react';
import type { EngineMode, GenieConnectionStatus, WorldItem, WorldTrigger } from '../types/world';
import type { CampusSpawnPoint } from '../engines/campusCollision';

interface PlayHudOverlayProps {
  activeWorld: WorldItem;
  engineMode: EngineMode;
  genieStatus: GenieConnectionStatus;
  remainingSeconds: number;
  hudCollapsed: boolean;
  audioMuted: boolean;
  pointerLocked: boolean;
  nearbyPortal: WorldItem | null;
  campusLocation?: string | null;
  campusWalkStats?: { metersWalked: number; distToBlockB3F: number } | null;
  campusSpawns?: CampusSpawnPoint[];
  statusBanner: string | null;
  onToggleHud: () => void;
  onToggleMute: () => void;
  onSwitchEngine: (mode: EngineMode) => void;
  onTriggerEvent: (trigger: WorldTrigger) => void;
  onCustomSteer: (text: string) => void;
  onEnterNearbyPortal: (worldId: string) => void;
  onTeleportCampus?: (spawnId: string) => void;
  onOpenControls: () => void;
  onExitToLauncher: () => void;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PlayHudOverlay({
  activeWorld,
  engineMode,
  genieStatus,
  remainingSeconds,
  hudCollapsed,
  audioMuted,
  pointerLocked,
  nearbyPortal,
  campusLocation,
  campusWalkStats,
  campusSpawns,
  statusBanner,
  onToggleHud,
  onToggleMute,
  onSwitchEngine,
  onTriggerEvent,
  onCustomSteer,
  onEnterNearbyPortal,
  onTeleportCampus,
  onOpenControls,
  onExitToLauncher,
}: PlayHudOverlayProps) {
  const [customText, setCustomText] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    onCustomSteer(trimmed);
    setCustomText('');
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none">
      {/* Minimal Top-Left Readout — clean unboxed typography, zero pills, zero pulsing dots */}
      <div className="pointer-events-auto absolute left-5 top-5 flex flex-col gap-1 rounded-lg bg-[#0B0D11]/80 px-3.5 py-2.5 border border-white/10">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="font-display font-semibold tracking-wide text-slate-100">
            {activeWorld.title}
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span className="text-xs font-medium text-amber-400">
            {engineMode === 'genie4' ? 'Genie 4 Live' : campusLocation || 'Three.js 3D'}
          </span>
          {engineMode === 'genie4' && genieStatus === 'live' && (
            <>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-mono-tabular text-xs text-slate-200">
                {formatTimer(remainingSeconds)}
              </span>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>WASD Walk</span>
          <span aria-hidden="true">·</span>
          <span>
            {engineMode === 'threejs'
              ? pointerLocked
                ? 'Mouse Locked (Esc to free)'
                : 'Arrows or Drag to Look · Shift Jog'
              : 'Arrow Keys to Look'}
          </span>
          {engineMode === 'threejs' && campusWalkStats && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-slate-300">
                Walked {campusWalkStats.metersWalked} m
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-slate-300">
                Block-B 3F: {campusWalkStats.distToBlockB3F} m
              </span>
            </>
          )}
        </div>
      </div>

      {/* Subtle transient feedback banner (top-center) */}
      {statusBanner && (
        <div className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 rounded-lg border border-amber-500/30 bg-[#141820]/95 px-4 py-2 text-xs font-medium text-amber-200">
          {statusBanner}
        </div>
      )}

      {/* Multi-Image 3D Portal Proximity Prompt */}
      {engineMode === 'threejs' && nearbyPortal && (
        <div className="pointer-events-auto absolute bottom-40 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={() => onEnterNearbyPortal(nearbyPortal.id)}
            className="inline-flex items-center gap-2.5 rounded-lg border border-amber-500/45 bg-[#12161E]/95 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-[#1C212C]"
          >
            <Compass className="h-4 w-4 text-amber-400" />
            <span>Enter {nearbyPortal.title}</span>
            <span className="font-mono-tabular text-xs text-amber-400">[E]</span>
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Side-Panel Viewport Occlusion) */}
      <div
        className="pointer-events-auto fixed left-1/2 w-[min(960px,94vw)] -translate-x-1/2 transition-transform duration-200 ease-out"
        style={{
          bottom: '18px',
          transform: hudCollapsed ? 'translate(-50%, calc(100% - 26px))' : 'translate(-50%, 0)',
        }}
      >
        {/* Collapse / Expand Cinema-Zen Mode Tab */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onToggleHud}
            className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#12161E]/95 px-3.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show Controls (H)
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide Controls (H)
              </>
            )}
          </button>
        </div>

        {/* Dock Surface (solid translucent rgba, NO backdrop-filter over WebGL) */}
        <div className="rounded-xl border border-white/10 bg-[#12161E]/95 p-3">
          {/* Campus Architectural Fast-Travel Row (when exploring CBIT 3D Campus) */}
          {engineMode === 'threejs' && campusSpawns && campusSpawns.length > 0 && onTeleportCampus && (
            <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto border-b border-white/8 pb-2.5">
              <span className="inline-flex items-center gap-1 pr-1 text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                <MapPin className="h-3.5 w-3.5 text-amber-400" />
                Go to
              </span>
              {campusSpawns.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onTeleportCampus(sp.id)}
                  className="rounded-md border border-white/8 bg-[#0B0D11] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-amber-500/50 hover:text-amber-300 whitespace-nowrap shrink-0"
                >
                  {sp.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Segmented Engine Switcher */}
            <div className="flex items-center gap-1 rounded-lg bg-[#0B0D11] p-1 border border-white/8">
              <button
                type="button"
                onClick={() => onSwitchEngine('threejs')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  engineMode === 'threejs'
                    ? 'bg-amber-500 text-[#0B0D11]'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Three.js 3D
              </button>
              <button
                type="button"
                onClick={() => onSwitchEngine('genie4')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  engineMode === 'genie4'
                    ? 'bg-amber-500 text-[#0B0D11]'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Genie 4 Live
              </button>
            </div>

            {/* Live World Triggers (1-4) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {activeWorld.triggers.map((trigger) => (
                <button
                  key={trigger.id}
                  type="button"
                  onClick={() => onTriggerEvent(trigger)}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#1C212C] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-500/45 hover:text-white whitespace-nowrap shrink-0"
                >
                  <span className="font-mono-tabular text-[11px] text-amber-400">
                    {trigger.hotkey}
                  </span>
                  <span>{trigger.label}</span>
                </button>
              ))}
            </div>

            {/* Utility Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={audioMuted ? 'Unmute audio' : 'Mute audio'}
                title={audioMuted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1C212C] text-slate-300 transition-colors hover:text-white"
              >
                {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenControls}
                aria-label="Keyboard controls"
                title="Keyboard controls"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1C212C] text-slate-300 transition-colors hover:text-white"
              >
                <Keyboard className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onExitToLauncher}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1C212C] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-red-500/45 hover:text-red-200 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Launcher
              </button>
            </div>
          </div>

          {/* Live World Command Input Bar */}
          <form onSubmit={handleSubmit} className="mt-2.5 flex items-center gap-2 border-t border-white/8 pt-2.5">
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder={
                engineMode === 'genie4'
                  ? 'Steer live world: e.g. "Heavy rain begins falling as lantern light glows ahead..."'
                  : 'Trigger 3D atmosphere: try "monsoon rain", "golden sunset", "evening lights", or "clear midday"...'
              }
              className="w-full rounded-lg border border-white/10 bg-[#0B0D11] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!customText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C212C] border border-white/12 px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Trigger
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
