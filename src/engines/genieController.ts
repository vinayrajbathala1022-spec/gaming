import { GoogleGenAI } from '@google/genai';
import type { GenieMovementKey } from '../types/world';
import { prepareImageForGenie } from '../utils/imageProcessing';

export interface ActiveGenieSession {
  sendKey: (action: 'key_down' | 'key_up', input: GenieMovementKey) => Promise<void>;
  steerWorld: (text: string) => Promise<boolean>;
  stop: () => Promise<void>;
  getCooldownRemainingMs: () => number;
}

export interface StartGenieOptions {
  videoEl: HTMLVideoElement;
  imageUrl: string;
  worldPrompt: string;
  onLive: () => void;
  onError: (message: string) => void;
  onEnded: () => void;
}

/**
 * Starts a Genie 4 (models/genie-4) real-time interactive WebRTC world session.
 * Mints an ephemeral token on the Express backend, connects directly from the
 * browser over WebRTC, sends the compressed 16:9 reference_image + world_prompt,
 * and exposes WASD/Arrow key steering + cooldown-protected text steering.
 */
export async function startGenieWorldSession(
  options: StartGenieOptions,
): Promise<ActiveGenieSession> {
  const { videoEl, imageUrl, worldPrompt, onLive, onError, onEnded } = options;

  // 1. Compress reference image to <44 KB 16:9 JPEG before opening the WebRTC session
  const preparedImage = await prepareImageForGenie(imageUrl);

  // 2. Request server-side interaction & ephemeral token (never exposes GEMINI_API_KEY)
  const tokenResponse = await fetch('/api/genie/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!tokenResponse.ok) {
    let errMsg = 'Unable to create Genie 4 world session.';
    try {
      const payload = (await tokenResponse.json()) as { message?: string };
      if (payload.message) errMsg = payload.message;
    } catch {
      // keep default error
    }
    throw new Error(errMsg);
  }

  const { interactionId, authToken } = (await tokenResponse.json()) as {
    interactionId: string;
    authToken: string;
  };

  // 3. Connect browser client directly via WebRTC using ephemeral token (v1beta)
  const clientAi = new GoogleGenAI({
    apiKey: authToken,
    apiVersion: 'v1beta',
  });

  const session = await clientAi.interactions.connect(interactionId, {
    transport: 'webrtc',
  });
  session.transport.setVideoElement(videoEl);

  let closed = false;

  // 4. Always drain server events so safety/quota errors and 120s completion surface cleanly
  const ended = (async () => {
    try {
      for await (const event of session.receive()) {
        const evt = event as {
          event_type?: string;
          error?: { message?: string };
        };
        if (evt.event_type === 'error') {
          onError(evt.error?.message ?? 'Genie 4 session encountered an error.');
        } else if (evt.event_type === 'interaction.completed') {
          closed = true;
          onEnded();
        }
      }
    } catch (err) {
      if (!closed) {
        onError(err instanceof Error ? err.message : String(err));
      }
    }
  })();

  // 5. Mandatory first packet: world_setup (strict protobuf JSON schema: no "type" field)
  await session.send({
    event_type: 'world_setup',
    world_prompt: { text: worldPrompt.trim() },
    reference_image: {
      mime_type: 'image/jpeg',
      data: preparedImage.base64Jpeg,
    },
  });

  onLive();

  // 6. Trained keyboard controls (key_w/a/s/d + arrow keys)
  const sendKey = async (action: 'key_down' | 'key_up', input: GenieMovementKey) => {
    if (closed) return;
    try {
      await session.send({ event_type: 'user_action', action, input });
    } catch {
      // Ignore late key releases during teardown
    }
  };

  // 7. Mid-session text steering: repeat 10x at 150ms with 2s anti-collision cooldown
  let cooldownUntil = 0;
  const steerWorld = async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (!trimmed || closed || Date.now() < cooldownUntil) {
      return false;
    }
    cooldownUntil = Date.now() + 2000;
    for (let i = 0; i < 10; i++) {
      if (closed) break;
      try {
        await session.send(trimmed);
      } catch {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return true;
  };

  // 8. Explicit completion to halt server-side billing immediately
  const stop = async () => {
    if (closed) return;
    closed = true;
    try {
      await session.complete();
      await ended;
    } catch {
      try {
        session.detach();
      } catch {
        // already detached
      }
    }
  };

  return {
    sendKey,
    steerWorld,
    stop,
    getCooldownRemainingMs: () => Math.max(0, cooldownUntil - Date.now()),
  };
}
