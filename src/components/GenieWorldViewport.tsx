import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw, Box } from 'lucide-react';
import type { GenieConnectionStatus, GenieMovementKey, WorldItem } from '../types/world';
import {
  startGenieWorldSession,
  type ActiveGenieSession,
} from '../engines/genieController';

export interface GenieSteerRequest {
  seq: number;
  text: string;
}

interface GenieWorldViewportProps {
  activeWorld: WorldItem;
  audioMuted: boolean;
  steerRequest: GenieSteerRequest | null;
  onStatusChange: (status: GenieConnectionStatus) => void;
  onRemainingSecondsChange: (seconds: number) => void;
  onSteerFeedback: (message: string | null) => void;
  onSwitchToThreeJs: () => void;
}

const KEY_CODE_TO_GENIE: Record<string, GenieMovementKey> = {
  KeyW: 'key_w',
  KeyA: 'key_a',
  KeyS: 'key_s',
  KeyD: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

const MAX_SESSION_SECONDS = 120;

export default function GenieWorldViewport({
  activeWorld,
  audioMuted,
  steerRequest,
  onStatusChange,
  onRemainingSecondsChange,
  onSteerFeedback,
  onSwitchToThreeJs,
}: GenieWorldViewportProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<ActiveGenieSession | null>(null);
  const heldKeysRef = useRef<Set<GenieMovementKey>>(new Set());

  const [status, setStatus] = useState<GenieConnectionStatus>('connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const onStatusRef = useRef(onStatusChange);
  const onRemainingRef = useRef(onRemainingSecondsChange);
  const onSteerFeedbackRef = useRef(onSteerFeedback);
  onStatusRef.current = onStatusChange;
  onRemainingRef.current = onRemainingSecondsChange;
  onSteerFeedbackRef.current = onSteerFeedback;

  // Sync audio mute state directly to the WebRTC video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = audioMuted;
    }
  }, [audioMuted]);

  // Connect & teardown Genie 4 session cleanly (always calls session.complete() on exit)
  useEffect(() => {
    let cancelled = false;
    let countdownTimer: number | null = null;
    let secondsLeft = MAX_SESSION_SECONDS;

    const updateStatus = (next: GenieConnectionStatus) => {
      setStatus(next);
      onStatusRef.current(next);
    };

    updateStatus('connecting');
    setErrorMessage(null);
    onRemainingRef.current(MAX_SESSION_SECONDS);

    const start = async () => {
      const videoEl = videoRef.current;
      if (!videoEl) return;

      try {
        const activeSession = await startGenieWorldSession({
          videoEl,
          imageUrl: activeWorld.previewUrl,
          worldPrompt: activeWorld.worldPrompt,
          onLive: () => {
            if (cancelled) return;
            updateStatus('live');
            countdownTimer = window.setInterval(() => {
              secondsLeft = Math.max(0, secondsLeft - 1);
              onRemainingRef.current(secondsLeft);
              if (secondsLeft === 0 && countdownTimer !== null) {
                window.clearInterval(countdownTimer);
                countdownTimer = null;
              }
            }, 1000);
          },
          onError: (msg) => {
            if (cancelled) return;
            setErrorMessage(msg);
            updateStatus('error');
          },
          onEnded: () => {
            if (cancelled) return;
            if (countdownTimer !== null) {
              window.clearInterval(countdownTimer);
              countdownTimer = null;
            }
            updateStatus('ended');
          },
        });

        if (cancelled) {
          await activeSession.stop();
          return;
        }
        sessionRef.current = activeSession;
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to start Genie 4 stream.';
        setErrorMessage(msg);
        updateStatus('error');
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (countdownTimer !== null) {
        window.clearInterval(countdownTimer);
      }
      const active = sessionRef.current;
      sessionRef.current = null;
      heldKeysRef.current.clear();
      if (active) {
        // Explicit server-side billing stop on unmount or world/mode switch
        void active.stop();
      }
    };
  }, [activeWorld.id, activeWorld.previewUrl, activeWorld.worldPrompt, retryCounter]);

  // Bind WASD + Arrow keys for real-time Genie 4 movement and camera look
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTyping(e.target)) return;
      const mapped = KEY_CODE_TO_GENIE[e.code];
      if (!mapped || !sessionRef.current) return;
      if (mapped.startsWith('arrow_')) {
        e.preventDefault();
      }
      heldKeysRef.current.add(mapped);
      void sessionRef.current.sendKey('key_down', mapped);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const mapped = KEY_CODE_TO_GENIE[e.code];
      if (!mapped) return;
      if (heldKeysRef.current.has(mapped)) {
        heldKeysRef.current.delete(mapped);
        void sessionRef.current?.sendKey('key_up', mapped);
      }
    };

    const handleBlur = () => {
      const active = sessionRef.current;
      if (!active) {
        heldKeysRef.current.clear();
        return;
      }
      heldKeysRef.current.forEach((key) => {
        void active.sendKey('key_up', key);
      });
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Dispatch live text steering impulses when triggered from HUD or hotkeys
  useEffect(() => {
    if (!steerRequest || !sessionRef.current || status !== 'live') return;
    const session = sessionRef.current;

    void (async () => {
      const sent = await session.steerWorld(steerRequest.text);
      if (!sent) {
        const waitSec = Math.ceil(session.getCooldownRemainingMs() / 1000);
        if (waitSec > 0) {
          onSteerFeedbackRef.current(`Steering cooldown (${waitSec}s)`);
        }
      } else {
        onSteerFeedbackRef.current('World event triggered');
      }
    })();
  }, [steerRequest, status]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0D11]">
      {/* Live Genie 4 720p WebRTC video + stereo audio output */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={audioMuted}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          status === 'live' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Atmospheric seed image backdrop while connecting, ended, or errored */}
      {status !== 'live' && (
        <div className="absolute inset-0">
          <img
            src={activeWorld.previewUrl}
            alt={activeWorld.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/75 to-[#0B0D11]/60" />
        </div>
      )}

      {/* Connecting state */}
      {status === 'connecting' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-400" />
            <p className="font-display text-base font-semibold tracking-wide text-slate-100">
              Starting Genie 4 Live World
            </p>
            <p className="max-w-sm text-sm text-slate-400">
              Compressing seed frame to 16:9 and establishing real-time WebRTC stream.
            </p>
          </div>
        </div>
      )}

      {/* Session ended (120s cap or completed) */}
      {status === 'ended' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#141820]/95 p-6 text-center">
            <h3 className="font-display text-xl font-semibold text-slate-100">
              Live World Session Complete
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Genie 4 live sessions run up to 120 seconds. Start a fresh run or continue exploring with unlimited time in Three.js 3D mode.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setRetryCounter((c) => c + 1)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-[#0B0D11] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                Start New Run
              </button>
              <button
                type="button"
                onClick={onSwitchToThreeJs}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1C212C] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-[#252B39] whitespace-nowrap shrink-0"
              >
                <Box className="h-4 w-4" />
                Switch to Three.js 3D
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Actionable error state (e.g., billing-enabled API key required) */}
      {status === 'error' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="max-w-lg rounded-xl border border-white/10 bg-[#141820]/95 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-100">
                  Genie 4 Live Stream Unavailable
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {errorMessage ||
                    'Genie 4 requires a billing-enabled Gemini API key in Settings > Secrets.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onSwitchToThreeJs}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-[#0B0D11] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                  >
                    <Box className="h-4 w-4" />
                    Play in Three.js 3D Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetryCounter((c) => c + 1)}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1C212C] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#252B39] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Retry Genie 4
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
