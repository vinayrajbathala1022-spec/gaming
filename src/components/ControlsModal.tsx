import { X } from 'lucide-react';

interface ControlsModalProps {
  open: boolean;
  onClose: () => void;
}

const CONTROL_ROWS = [
  { keys: 'W A S D', action: 'Walk forward, backward, and strafe' },
  { keys: 'Arrow Keys', action: 'Turn camera and look up or down (both engines)' },
  { keys: 'Click & Drag', action: 'Smooth mouse or trackpad look (Three.js 3D)' },
  { keys: 'Double-Click / L', action: 'Lock pointer for full FPS mouse look (Esc to release)' },
  { keys: 'Shift / Space', action: 'Sprint with wider FOV / Hop (Three.js 3D)' },
  { keys: '1 · 2 · 3 · 4', action: 'Fire Live World Triggers (weather, light, events)' },
  { keys: 'E / Click Portal', action: 'Step into another uploaded image world (Three.js 3D)' },
  { keys: 'H', action: 'Collapse or expand the bottom control dock' },
];

export default function ControlsModal({ open, onClose }: ControlsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="controls-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-white/10 bg-[#141820] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-4">
          <h2 id="controls-modal-title" className="font-display text-xl font-semibold text-slate-100">
            PC &amp; Laptop Controls
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close controls guide"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-white/8">
          {CONTROL_ROWS.map((row) => (
            <div key={row.keys} className="flex items-center justify-between gap-4 py-3">
              <span className="font-mono-tabular text-xs font-medium text-amber-400 whitespace-nowrap">
                {row.keys}
              </span>
              <span className="text-right text-sm text-slate-300">{row.action}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-4 text-xs text-slate-400">
          <span>Works seamlessly with laptop trackpads and desktop mice.</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0B0D11] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
