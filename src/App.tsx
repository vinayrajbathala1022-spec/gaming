import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AtmospherePreset,
  EngineMode,
  GenieConnectionStatus,
  WeatherTriggerEffect,
  WorldItem,
  WorldTrigger,
} from './types/world';
import {
  createDefaultTriggers,
  loadPersistedOverrides,
  savePersistedOverride,
  STARTER_WORLDS,
} from './data/starterWorlds';
import { prepareImageForGenie } from './utils/imageProcessing';
import { REAL_SCALE_SPAWN_POINTS } from './engines/campusConfig';
import LauncherView from './components/LauncherView';
import ThreeWorldViewport, { type ThreeTriggerEvent } from './components/ThreeWorldViewport';
import CampusThreeViewport, {
  type CampusTeleportRequest,
  type CampusWalkStats,
} from './components/CampusThreeViewport';
import GenieWorldViewport, { type GenieSteerRequest } from './components/GenieWorldViewport';
import PlayHudOverlay from './components/PlayHudOverlay';
import ControlsModal from './components/ControlsModal';

function formatTitleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Custom World';
  return base
    .split(/\s+/)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function inferThreeWeatherFromCommand(command: string): WeatherTriggerEffect {
  const lower = command.toLowerCase();
  if (/(storm|rain|thunder|snow|wind|squall|tempest|lightning|monsoon)/.test(lower)) return 'storm';
  if (/(gold|sunset|sunrise|sun|amber|warm|dawn)/.test(lower)) return 'golden';
  if (/(night|dusk|twilight|dark|mist|fog|evening|moon|blue|lantern|lights)/.test(lower)) return 'twilight';
  return 'pulse';
}

export default function App() {
  const [worlds, setWorlds] = useState<WorldItem[]>(() => {
    const overrides = loadPersistedOverrides();
    return STARTER_WORLDS.map((w) => {
      const ov = overrides[w.id];
      return ov ? { ...w, ...ov } : w;
    });
  });

  const [selectedWorldId, setSelectedWorldId] = useState<string>(STARTER_WORLDS[0].id);
  // Launch directly into the playable 3D CBIT Campus so the user can explore right away
  const [activeView, setActiveView] = useState<'launcher' | 'play'>('play');
  const [engineMode, setEngineMode] = useState<EngineMode>('threejs');

  const [genieStatus, setGenieStatus] = useState<GenieConnectionStatus>('idle');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(120);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [nearbyPortal, setNearbyPortal] = useState<WorldItem | null>(null);
  const [campusLocation, setCampusLocation] = useState<string>('West Avenue · Academic Frontage');
  const [campusWalkStats, setCampusWalkStats] = useState<CampusWalkStats>({
    metersWalked: 0,
    distToBlockB3F: 58,
  });
  const [controlsOpen, setControlsOpen] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [threeTrigger, setThreeTrigger] = useState<ThreeTriggerEvent | null>(null);
  const [campusTeleport, setCampusTeleport] = useState<CampusTeleportRequest | null>(null);
  const [genieSteer, setGenieSteer] = useState<GenieSteerRequest | null>(null);

  const triggerSeqRef = useRef(0);
  const teleportSeqRef = useRef(0);
  const bannerTimerRef = useRef<number | null>(null);
  const uploadedUrlsRef = useRef<Set<string>>(new Set());

  const selectedWorld = useMemo(
    () => worlds.find((w) => w.id === selectedWorldId) ?? worlds[0],
    [worlds, selectedWorldId],
  );

  const otherWorlds = useMemo(
    () => worlds.filter((w) => w.id !== selectedWorld.id),
    [worlds, selectedWorld.id],
  );

  const isCampusArchitectural = selectedWorld.kind === 'campus-architectural';

  const flashBanner = useCallback((message: string | null) => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setStatusBanner(message);
    if (message) {
      bannerTimerRef.current = window.setTimeout(() => {
        setStatusBanner(null);
      }, 2600);
    }
  }, []);

  // Revoke blob URLs on app unmount
  useEffect(() => {
    const urls = uploadedUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const handleUploadFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        setAnalyzeError('Please select valid image files (JPG, PNG, or WebP).');
        return;
      }

      setAnalyzeError(null);
      const created: WorldItem[] = files.map((file, idx) => {
        const url = URL.createObjectURL(file);
        uploadedUrlsRef.current.add(url);
        const title = formatTitleFromFilename(file.name);
        return {
          id: `upload-${Date.now()}-${idx}`,
          title,
          subtitle: 'Uploaded Scene · Custom World',
          source: 'upload',
          kind: 'image-terrain',
          previewUrl: url,
          atmosphere: 'day',
          worldPrompt: `Continuous first-person walking camera stepping smoothly forward into ${title}, exploring its natural depth, surfaces, and distant horizon with crisp footsteps and atmospheric wind.`,
          triggers: createDefaultTriggers(title),
          createdAt: Date.now() + idx,
        };
      });

      setWorlds((prev) => [...created, ...prev]);
      setSelectedWorldId(created[0].id);
    },
    [],
  );

  const handleDeleteWorld = useCallback(
    (id: string) => {
      setWorlds((prev) => {
        const target = prev.find((w) => w.id === id);
        if (target?.source === 'upload') {
          URL.revokeObjectURL(target.previewUrl);
          uploadedUrlsRef.current.delete(target.previewUrl);
        }
        const remaining = prev.filter((w) => w.id !== id);
        if (id === selectedWorldId && remaining.length > 0) {
          setSelectedWorldId(remaining[0].id);
        }
        return remaining;
      });
    },
    [selectedWorldId],
  );

  const handleUpdatePrompt = useCallback((worldId: string, worldPrompt: string) => {
    setWorlds((prev) => prev.map((w) => (w.id === worldId ? { ...w, worldPrompt } : w)));
    savePersistedOverride(worldId, { worldPrompt });
  }, []);

  const handleUpdateTitle = useCallback((worldId: string, title: string) => {
    setWorlds((prev) => prev.map((w) => (w.id === worldId ? { ...w, title } : w)));
    savePersistedOverride(worldId, { title });
  }, []);

  const handleAnalyzeImage = useCallback(async (world: WorldItem) => {
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const prepared = await prepareImageForGenie(world.previewUrl);
      const resp = await fetch('/api/worlds/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: prepared.base64Jpeg,
          mimeType: 'image/jpeg',
        }),
      });
      const data = (await resp.json()) as {
        title?: string;
        worldPrompt?: string;
        atmosphere?: AtmospherePreset;
        triggers?: Array<{
          label: string;
          steerPrompt: string;
          weatherEffect: WeatherTriggerEffect;
        }>;
        message?: string;
      };

      if (!resp.ok) {
        throw new Error(data.message || 'Could not analyze image.');
      }

      const hotkeys: Array<'1' | '2' | '3' | '4'> = ['1', '2', '3', '4'];
      const mappedTriggers: WorldTrigger[] | undefined =
        Array.isArray(data.triggers) && data.triggers.length === 4
          ? data.triggers.map((t, idx) => ({
              id: `${world.id}-tr-${idx}`,
              label: t.label,
              hotkey: hotkeys[idx],
              steerPrompt: t.steerPrompt,
              weatherEffect: t.weatherEffect,
            }))
          : undefined;

      setWorlds((prev) =>
        prev.map((w) =>
          w.id === world.id
            ? {
                ...w,
                title: data.title || w.title,
                worldPrompt: data.worldPrompt || w.worldPrompt,
                atmosphere: data.atmosphere || w.atmosphere,
                triggers: mappedTriggers || w.triggers,
              }
            : w,
        ),
      );
      savePersistedOverride(world.id, {
        title: data.title,
        worldPrompt: data.worldPrompt,
        atmosphere: data.atmosphere,
        triggers: mappedTriggers,
      });
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze image right now.');
    } finally {
      setAnalyzing(false);
    }
  }, []);

  const handleTriggerEvent = useCallback(
    (trigger: WorldTrigger) => {
      triggerSeqRef.current += 1;
      if (engineMode === 'threejs') {
        setThreeTrigger({
          seq: triggerSeqRef.current,
          effect: trigger.weatherEffect,
          label: trigger.label,
        });
        flashBanner(`Active weather: ${trigger.label}`);
      } else {
        setGenieSteer({
          seq: triggerSeqRef.current,
          text: trigger.steerPrompt,
        });
      }
    },
    [engineMode, flashBanner],
  );

  const handleCustomSteer = useCallback(
    (text: string) => {
      triggerSeqRef.current += 1;
      if (engineMode === 'threejs') {
        const effect = inferThreeWeatherFromCommand(text);
        setThreeTrigger({
          seq: triggerSeqRef.current,
          effect,
          label: text,
        });
        flashBanner(`Campus atmosphere updated: ${text}`);
      } else {
        setGenieSteer({
          seq: triggerSeqRef.current,
          text,
        });
      }
    },
    [engineMode, flashBanner],
  );

  const handleTeleportCampus = useCallback(
    (spawnId: string) => {
      teleportSeqRef.current += 1;
      setCampusTeleport({ seq: teleportSeqRef.current, spawnId });
      const sp = REAL_SCALE_SPAWN_POINTS.find((s) => s.id === spawnId);
      if (sp) flashBanner(`Moved to ${sp.label}`);
    },
    [flashBanner],
  );

  // Global play-mode hotkeys: 1-4 for Live World Triggers, H for Cinema/Zen HUD collapse
  useEffect(() => {
    if (activeView !== 'play') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.repeat) return;

      if (e.code === 'KeyH') {
        setHudCollapsed((c) => !c);
        return;
      }

      const keyMap: Record<string, number> = {
        Digit1: 0,
        Digit2: 1,
        Digit3: 2,
        Digit4: 3,
      };
      const idx = keyMap[e.code];
      if (idx !== undefined && selectedWorld.triggers[idx]) {
        handleTriggerEvent(selectedWorld.triggers[idx]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, selectedWorld, handleTriggerEvent]);

  const handleSelectPortalWorld = useCallback(
    (worldId: string) => {
      const target = worlds.find((w) => w.id === worldId);
      if (!target) return;
      setSelectedWorldId(worldId);
      flashBanner(`Arrived in ${target.title}`);
    },
    [worlds, flashBanner],
  );

  return (
    <div className="h-full w-full bg-[#0B0D11]">
      {activeView === 'launcher' ? (
        <LauncherView
          worlds={worlds}
          selectedWorld={selectedWorld}
          engineMode={engineMode}
          analyzing={analyzing}
          analyzeError={analyzeError}
          onSelectWorld={setSelectedWorldId}
          onSetEngineMode={setEngineMode}
          onUploadFiles={handleUploadFiles}
          onDeleteWorld={handleDeleteWorld}
          onUpdatePrompt={handleUpdatePrompt}
          onUpdateTitle={handleUpdateTitle}
          onAnalyzeImage={handleAnalyzeImage}
          onLaunchWorld={() => {
            setHudCollapsed(false);
            setActiveView('play');
          }}
          onOpenControls={() => setControlsOpen(true)}
        />
      ) : (
        <div className="relative h-screen w-screen overflow-hidden bg-[#0B0D11]">
          {engineMode === 'threejs' ? (
            isCampusArchitectural ? (
              <CampusThreeViewport
                triggerEvent={threeTrigger}
                teleportRequest={campusTeleport}
                audioMuted={audioMuted}
                onLocationChange={setCampusLocation}
                onWalkStatsChange={setCampusWalkStats}
                onPointerLockChange={setPointerLocked}
              />
            ) : (
              <ThreeWorldViewport
                activeWorld={selectedWorld}
                otherWorlds={otherWorlds}
                triggerEvent={threeTrigger}
                audioMuted={audioMuted}
                onSelectPortalWorld={handleSelectPortalWorld}
                onNearbyPortalChange={setNearbyPortal}
                onPointerLockChange={setPointerLocked}
              />
            )
          ) : (
            <GenieWorldViewport
              activeWorld={selectedWorld}
              audioMuted={audioMuted}
              steerRequest={genieSteer}
              onStatusChange={setGenieStatus}
              onRemainingSecondsChange={setRemainingSeconds}
              onSteerFeedback={flashBanner}
              onSwitchToThreeJs={() => setEngineMode('threejs')}
            />
          )}

          <PlayHudOverlay
            activeWorld={selectedWorld}
            engineMode={engineMode}
            genieStatus={genieStatus}
            remainingSeconds={remainingSeconds}
            hudCollapsed={hudCollapsed}
            audioMuted={audioMuted}
            pointerLocked={pointerLocked}
            nearbyPortal={isCampusArchitectural ? null : nearbyPortal}
            campusLocation={isCampusArchitectural ? campusLocation : null}
            campusWalkStats={isCampusArchitectural ? campusWalkStats : null}
            campusSpawns={isCampusArchitectural ? REAL_SCALE_SPAWN_POINTS : undefined}
            statusBanner={statusBanner}
            onToggleHud={() => setHudCollapsed((c) => !c)}
            onToggleMute={() => setAudioMuted((m) => !m)}
            onSwitchEngine={(mode) => {
              setNearbyPortal(null);
              setEngineMode(mode);
            }}
            onTriggerEvent={handleTriggerEvent}
            onCustomSteer={handleCustomSteer}
            onEnterNearbyPortal={handleSelectPortalWorld}
            onTeleportCampus={handleTeleportCampus}
            onOpenControls={() => setControlsOpen(true)}
            onExitToLauncher={() => {
              setNearbyPortal(null);
              setActiveView('launcher');
            }}
          />
        </div>
      )}

      <ControlsModal open={controlsOpen} onClose={() => setControlsOpen(false)} />
    </div>
  );
}
