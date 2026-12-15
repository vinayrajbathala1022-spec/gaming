import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

/**
 * GET /api/horror-assets
 * Scans public/textures/ and public/models/ so the Three.js loader automatically
 * loads any user-supplied textures or .glb models without firing 404 requests
 * for missing files.
 */
app.get('/api/horror-assets', (_req, res) => {
  const publicDir = path.resolve(__dirname, 'public');
  const texDir = path.join(publicDir, 'textures');
  const modelDir = path.join(publicDir, 'models');

  const expectedTextures = ['asphalt', 'concrete', 'corridor_floor', 'ground', 'wall_plaster'];
  const expectedModels = ['pine_tree.glb', 'pistol.glb', 'shotgun.glb'];
  const imgExts = ['.png', '.jpg', '.jpeg', '.webp'];

  const textures: Record<
    string,
    { map: string | null; normalMap: string | null; roughnessMap: string | null }
  > = {};
  const models: Record<string, string | null> = {};

  let texEntries: string[] = [];
  if (fs.existsSync(texDir)) {
    try {
      texEntries = fs.readdirSync(texDir);
    } catch {
      texEntries = [];
    }
  }

  for (const key of expectedTextures) {
    const slot = { map: null as string | null, normalMap: null as string | null, roughnessMap: null as string | null };
    const folderPath = path.join(texDir, key);

    if (fs.existsSync(folderPath) && fs.statSync(folderPath).isDirectory()) {
      const files = fs.readdirSync(folderPath).filter((f) =>
        imgExts.some((ext) => f.toLowerCase().endsWith(ext)),
      );
      for (const f of files) {
        const low = f.toLowerCase();
        const url = `/textures/${key}/${f}`;
        if (/(nor|normal|nrm|bump)/.test(low)) {
          slot.normalMap = slot.normalMap || url;
        } else if (/(rough|rgh|arm|orm)/.test(low)) {
          slot.roughnessMap = slot.roughnessMap || url;
        } else if (/(diff|albedo|col|color|base)/.test(low)) {
          slot.map = slot.map || url;
        }
      }
      if (!slot.map && files.length > 0) {
        const fallbackImg = files.find((f) => !/(nor|normal|nrm|rough|rgh|disp|ao)/.test(f.toLowerCase()));
        if (fallbackImg) slot.map = `/textures/${key}/${fallbackImg}`;
      }
    } else {
      for (const entry of texEntries) {
        const lower = entry.toLowerCase();
        if (imgExts.some((ext) => lower === `${key}${ext}`)) {
          slot.map = `/textures/${entry}`;
          break;
        }
      }
    }
    textures[key] = slot;
  }

  for (const file of expectedModels) {
    const full = path.join(modelDir, file);
    models[file] = fs.existsSync(full) ? `/models/${file}` : null;
  }

  res.json({ textures, models });
});

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('permission denied')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message:
        'Genie 4 Live AI Worlds require a billing-enabled Gemini API key. Open Settings > Secrets to select a paid key, or play immediately in Three.js 3D mode.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'Quota exhausted or free-tier key detected. Genie 4 requires a paid API key in Settings > Secrets, or you can explore right now in Three.js 3D mode.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('invalid api key') || lower.includes('401')) {
    return {
      status: 401,
      code: 'API_KEY_INVALID',
      message:
        'Your Gemini API key appears invalid or missing. Check Settings > Secrets, or continue exploring locally in Three.js 3D mode.',
    };
  }
  return {
    status: 500,
    code: 'UPSTREAM_ERROR',
    message: raw || 'Unable to reach Gemini service right now.',
  };
}

/**
 * POST /api/genie/session
 * Creates a server-side Genie 4 interaction (v1beta) and mints a short-lived
 * ephemeral auth token so the browser can establish a direct WebRTC world stream
 * without ever receiving GEMINI_API_KEY.
 */
app.post('/api/genie/session', async (_req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      message:
        'No Gemini API key is configured on the server. Add a billing-enabled key in Settings > Secrets to stream Genie 4, or launch Three.js 3D mode immediately.',
    });
    return;
  }

  try {
    const serverAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const interaction = await serverAi.interactions.create({
      model: 'models/genie-4',
      api_version: 'v1beta',
    });

    const tokenResp = await serverAi.interactions.authTokens.create(interaction.id, {
      api_version: 'v1beta',
    });

    res.json({
      interactionId: interaction.id,
      authToken: tokenResp.auth_token,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({
      code: formatted.code,
      message: formatted.message,
    });
  }
});

/**
 * POST /api/worlds/analyze
 * Uses Gemini 4 Flash (gemini-4-hydrogen) via Interactions API to analyze an
 * uploaded image and craft a continuous first-person POV world prompt + 4 live
 * exploration triggers tailored to the environment.
 */
app.post('/api/worlds/analyze', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      message: 'No Gemini API key is configured. You can still write or edit the world prompt manually.',
    });
    return;
  }

  const { imageBase64, mimeType } = req.body as {
    imageBase64?: string;
    mimeType?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ code: 'BAD_REQUEST', message: 'Missing imageBase64 payload.' });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are a 3D world director designing first-person playable exploration scenes. ' +
        'Return ONLY valid JSON matching the requested schema. Never include markdown fences or extra text. ' +
        'For worldPrompt: describe a continuous first-person walking POV starting immediately from this scene with visible ground/trail movement, rich environmental depth, and physical contact Foley audio (footsteps, wind, water, gravel). Never mention camera cuts, background music, hums, or drones.',
      input: [
        {
          type: 'image',
          data: imageBase64,
          mime_type: mimeType || 'image/jpeg',
        },
        {
          type: 'text',
          text:
            'Analyze this image as a playable first-person 3D world. Return JSON with: ' +
            'title (2-3 words), ' +
            'worldPrompt (2-3 sentences continuous first-person POV prompt), ' +
            'atmosphere (one of: "day", "golden", "storm", "twilight"), ' +
            'and triggers (array of exactly 4 objects, each with label (2 words max), steerPrompt (short vivid world event sentence), and weatherEffect (one of: "storm", "golden", "twilight", "pulse")).',
        },
      ],
      response_format: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          worldPrompt: { type: 'string' },
          atmosphere: { type: 'string', enum: ['day', 'golden', 'storm', 'twilight'] },
          triggers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                steerPrompt: { type: 'string' },
                weatherEffect: { type: 'string', enum: ['storm', 'golden', 'twilight', 'pulse'] },
              },
              required: ['label', 'steerPrompt', 'weatherEffect'],
            },
          },
        },
        required: ['title', 'worldPrompt', 'atmosphere', 'triggers'],
      },
    });

    const rawText = interaction.output_text || '';
    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({
      code: formatted.code,
      message: formatted.message,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vantage server listening on http://localhost:${PORT}`);
  });
}

startServer();
