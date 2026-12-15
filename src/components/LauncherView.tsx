import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Play, Upload, Wand2, Trash2, ImagePlus, Check } from 'lucide-react';
import type { EngineMode, WorldItem } from '../types/world';

interface LauncherViewProps {
  worlds: WorldItem[];
  selectedWorld: WorldItem;
  engineMode: EngineMode;
  analyzing: boolean;
  analyzeError: string | null;
  onSelectWorld: (id: string) => void;
  onSetEngineMode: (mode: EngineMode) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onDeleteWorld: (id: string) => void;
  onUpdatePrompt: (worldId: string, prompt: string) => void;
  onUpdateTitle: (worldId: string, title: string) => void;
  onAnalyzeImage: (world: WorldItem) => void;
  onLaunchWorld: () => void;
  onOpenControls: () => void;
}

export default function LauncherView({
  worlds,
  selectedWorld,
  engineMode,
  analyzing,
  analyzeError,
  onSelectWorld,
  onSetEngineMode,
  onUploadFiles,
  onDeleteWorld,
  onUpdatePrompt,
  onUpdateTitle,
  onAnalyzeImage,
  onLaunchWorld,
  onOpenControls,
}: LauncherViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadPanelRef = useRef<HTMLDivElement | null>(null);
  const filmstripRef = useRef<HTMLDivElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const scrollToUpload = () => {
    uploadPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const scrollToWorlds = () => {
    filmstripRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  return (
    <div
      className="relative flex min-h-screen flex-col bg-[#0B0D11] text-[#F4F6F9]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden multi-image file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Full-bleed atmospheric backdrop of selected world */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {!heroImgError ? (
          <img
            key={selectedWorld.previewUrl}
            src={selectedWorld.previewUrl}
            alt={selectedWorld.title}
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="h-full w-full object-cover opacity-55 transition-opacity duration-300"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#141820] via-[#0B0D11] to-[#1a1510]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/65 to-[#0B0D11]/50" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D11]/90 via-[#0B0D11]/45 to-transparent" />
      </div>

      {/* Strict 3-Zone Top Bar Contract (gap-8, single-element brand, concise text links, 1 primary CTA) */}
      <header className="relative z-20 flex items-center justify-between gap-8 border-b border-white/8 px-6 py-4 lg:px-10">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-xl font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Vantage
        </a>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={scrollToWorlds}
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Worlds
          </button>
          <button
            type="button"
            onClick={scrollToUpload}
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Upload
          </button>
          <button
            type="button"
            onClick={onOpenControls}
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Controls
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onLaunchWorld}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-[#0B0D11] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Launch World
          </button>
        </div>
      </header>

      {/* Main Cinematic Launcher Workspace */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-between gap-8 px-6 py-8 lg:px-10 lg:py-10">
        {/* Two-column focal hero stage */}
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left Primary Focal Anchor: Active World Details, Engine Toggle, & Launch */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-7">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <span>{selectedWorld.source === 'upload' ? 'Uploaded Image' : 'Curated Starter'}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedWorld.subtitle}</span>
              </div>

              <input
                type="text"
                value={selectedWorld.title}
                onChange={(e) => onUpdateTitle(selectedWorld.id, e.target.value)}
                aria-label="World title"
                className="mt-2 w-full bg-transparent font-display text-4xl font-bold tracking-tight text-slate-100 text-balance focus:outline-none lg:text-5xl"
              />

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                Step inside any uploaded image in first person. Explore immediately on your PC GPU in Three.js 3D with connected image portals, or stream a live generative world with Genie 4.
              </p>
            </div>

            {/* Engine Selection + Primary Launch Controls */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141820]/95 p-1">
                  <button
                    type="button"
                    onClick={() => onSetEngineMode('threejs')}
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      engineMode === 'threejs'
                        ? 'bg-amber-500 text-[#0B0D11]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Three.js 3D Explorer
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetEngineMode('genie4')}
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      engineMode === 'genie4'
                        ? 'bg-amber-500 text-[#0B0D11]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Genie 4 Live AI World
                  </button>
                </div>

                <span className="text-xs text-slate-400">
                  {engineMode === 'threejs'
                    ? 'Unlimited local WebGL play · Multi-image 3D portals · Zero key needed'
                    : '720p @ 24fps WebRTC world + stereo Foley · Up to 120s · Requires paid key'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onLaunchWorld}
                  className="inline-flex items-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-[#0B0D11] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {engineMode === 'threejs' ? 'Enter 3D World' : 'Stream Live World'}
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#141820]/90 px-5 py-3 text-sm font-medium text-slate-100 transition-colors hover:border-amber-500/45 hover:bg-[#1C212C] whitespace-nowrap shrink-0"
                >
                  <Upload className="h-4 w-4" />
                  Upload Images
                </button>
              </div>
            </div>
          </div>

          {/* Right Staging Column: Dropzone + World Prompt Editor */}
          <div
            ref={uploadPanelRef}
            className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#141820]/90 p-5 lg:col-span-5"
          >
            {/* Multi-image dropzone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-dashed px-4 py-4 transition-colors ${
                dragActive
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-white/15 bg-[#0B0D11]/70 hover:border-amber-500/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <ImagePlus className="h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-slate-100">
                    Drop one or multiple images here
                  </p>
                  <p className="text-xs text-slate-400">
                    JPG, PNG, or WebP · Auto-cropped to 16:9 for Genie 4 &amp; full-res in Three.js
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-amber-400 whitespace-nowrap shrink-0">
                Browse
              </span>
            </div>

            {/* Editable First-Person World Prompt */}
            <div className="flex flex-1 flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="world-prompt-input"
                  className="text-xs font-semibold text-slate-300"
                >
                  First-Person World Prompt
                </label>
                <button
                  type="button"
                  onClick={() => onAnalyzeImage(selectedWorld)}
                  disabled={analyzing}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 transition-colors hover:text-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {analyzing ? 'Analyzing image...' : 'Auto-Describe Image'}
                </button>
              </div>
              <textarea
                id="world-prompt-input"
                rows={4}
                value={selectedWorld.worldPrompt}
                onChange={(e) => onUpdatePrompt(selectedWorld.id, e.target.value)}
                placeholder="Describe continuous first-person movement, terrain feel, and ambient sounds..."
                className="w-full flex-1 resize-none rounded-lg border border-white/10 bg-[#0B0D11] p-3 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
              />
              {analyzeError && (
                <p className="text-xs text-amber-300">{analyzeError}</p>
              )}
            </div>

            {/* Trigger summary line (unboxed metadata) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/8 pt-3 text-xs text-slate-400">
              <span className="font-medium text-slate-300">Live Triggers:</span>
              {selectedWorld.triggers.map((t, idx) => (
                <span key={t.id} className="inline-flex items-center gap-1">
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{t.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Cinematic World Filmstrip */}
        <section ref={filmstripRef} className="border-t border-white/10 pt-5">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                World Library
              </h2>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {worlds.length} {worlds.length === 1 ? 'scene' : 'scenes'}
              </span>
              <span aria-hidden="true">·</span>
              <span>All scenes connect as walkable 3D portals in Three.js mode</span>
            </div>
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-2">
            {worlds.map((world) => {
              const active = world.id === selectedWorld.id;
              return (
                <div
                  key={world.id}
                  onClick={() => {
                    setHeroImgError(false);
                    onSelectWorld(world.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setHeroImgError(false);
                      onSelectWorld(world.id);
                    }
                  }}
                  className={`group relative w-56 shrink-0 cursor-pointer overflow-hidden rounded-lg border transition-all duration-150 ${
                    active
                      ? 'border-amber-500 ring-1 ring-amber-500/40'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="relative aspect-video w-full bg-[#141820]">
                    <img
                      src={world.previewUrl}
                      alt={world.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/90 via-transparent to-transparent" />

                    {active && (
                      <div className="absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[#0B0D11]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                    )}

                    {world.source === 'upload' && (
                      <button
                        type="button"
                        aria-label={`Remove ${world.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteWorld(world.id);
                        }}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-[#0B0D11]/80 text-slate-300 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <div className="absolute bottom-2 left-2.5 right-2.5">
                      <p className="truncate font-display text-sm font-semibold text-slate-100">
                        {world.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {world.source === 'upload' ? 'Uploaded photo' : 'Starter world'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add More Images Tile */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex aspect-video w-48 shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-[#141820]/70 text-slate-300 transition-colors hover:border-amber-500/50 hover:text-amber-300"
            >
              <Upload className="h-5 w-5" />
              <span className="text-xs font-medium">Add Your Images</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
