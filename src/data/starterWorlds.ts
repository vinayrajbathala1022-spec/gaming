import type { AtmospherePreset, WorldItem, WorldTrigger } from '../types/world';

const STORAGE_KEY = 'vantage_world_overrides_v1';

export function createDefaultTriggers(worldTitle: string): WorldTrigger[] {
  return [
    {
      id: 'storm',
      label: 'Sudden Storm',
      hotkey: '1',
      steerPrompt: `Dark storm clouds sweep rapidly across ${worldTitle} with wind-driven rain spattering onto stone and earth.`,
      weatherEffect: 'storm',
    },
    {
      id: 'golden',
      label: 'Golden Sunburst',
      hotkey: '2',
      steerPrompt: `Low golden-hour sunlight breaks intensely through the horizon, casting long warm amber shadows and floating dust motes.`,
      weatherEffect: 'golden',
    },
    {
      id: 'twilight',
      label: 'Twilight Mist',
      hotkey: '3',
      steerPrompt: `Deep cobalt dusk settles over the landscape as luminous cool mist rises from the ground and distant lanterns ignite.`,
      weatherEffect: 'twilight',
    },
    {
      id: 'pulse',
      label: 'Wildlife & Gust',
      hotkey: '4',
      steerPrompt: `A flock of birds bursts into flight across the sky as a crisp gust of wind sweeps leaves and grit past the camera.`,
      weatherEffect: 'pulse',
    },
  ];
}

export const STARTER_WORLDS: WorldItem[] = [
  {
    id: 'cbit-campus-3d',
    title: 'CBIT 3D Campus',
    subtitle: 'Full Architectural 3D Build · 3-Story Walkable Block-A & Grounds',
    source: 'starter',
    kind: 'campus-architectural',
    previewUrl: '/assets/aistudio/Screenshot_2026-12-15_133227_2b57a61e.png',
    atmosphere: 'day',
    worldPrompt:
      'Continuous first-person walking camera moving down the tree-lined curbed campus avenue of Chaitanya Bharathi Institute of Technology toward the cream and maroon 3-story Block-A academic complex, entering the polished granite corridor and climbing the central staircase to sunlit classrooms. Crisp footsteps on asphalt and granite tiles, rustling shade trees, and faint ceiling fan breeze.',
    triggers: [
      {
        id: 'cbit-storm',
        label: 'Monsoon Squall',
        hotkey: '1',
        steerPrompt: 'Heavy monsoon clouds and rain sweep over the CBIT campus grounds and curbed avenues, slicking the asphalt.',
        weatherEffect: 'storm',
      },
      {
        id: 'cbit-golden',
        label: 'Golden Hour',
        hotkey: '2',
        steerPrompt: 'Warm late-afternoon golden sunlight stretches across the Main Ground and pours through Block-A classroom windows.',
        weatherEffect: 'golden',
      },
      {
        id: 'cbit-evening',
        label: 'Evening Campus',
        hotkey: '3',
        steerPrompt: 'Deep twilight settles across campus as corridor fluorescent lights, classrooms, and avenue street lamps illuminate warmly.',
        weatherEffect: 'twilight',
      },
      {
        id: 'cbit-midday',
        label: 'Clear Midday',
        hotkey: '4',
        steerPrompt: 'Bright clear midday sunshine fills the entire CBIT campus, basketball court, and ornamental circular park.',
        weatherEffect: 'pulse',
      },
    ],
    createdAt: 1730000000,
  },
  {
    id: 'alpine-sanctuary',
    title: 'Alpine Sanctuary',
    subtitle: 'Highland Valley · Ancient Stone Arches',
    source: 'starter',
    previewUrl: '/src/assets/images/world_alpine_sanctuary_1797324689984.jpg',
    atmosphere: 'golden',
    worldPrompt:
      'Continuous first-person walking camera stepping steadily forward along a mossy cobblestone highland path passing beneath weathered carved stone archways overlooking a misty pine valley and winding glacial stream. Crisp gravel crunching underfoot, light mountain breeze rustling spruce needles, and distant rushing water.',
    triggers: [
      {
        id: 'alpine-storm',
        label: 'Mountain Squall',
        hotkey: '1',
        steerPrompt: 'Heavy alpine mist and driving rain sweep down from the snowy peaks, slicking the mossy cobblestones.',
        weatherEffect: 'storm',
      },
      {
        id: 'alpine-gold',
        label: 'Sunbeam Break',
        hotkey: '2',
        steerPrompt: 'Brilliant golden morning sunbeams pierce the clouds, illuminating every wet stone arch and pine ridge.',
        weatherEffect: 'golden',
      },
      {
        id: 'alpine-dusk',
        label: 'Blue Twilight',
        hotkey: '3',
        steerPrompt: 'Cool twilight descends on the valley as glowing torches flicker to life along the carved stone archways.',
        weatherEffect: 'twilight',
      },
      {
        id: 'alpine-gust',
        label: 'Eagle Flight',
        hotkey: '4',
        steerPrompt: 'Two mountain eagles soar low through the stone archway as a crisp gust lifts pine needles across the trail.',
        weatherEffect: 'pulse',
      },
    ],
    createdAt: 1730000001,
  },
  {
    id: 'redrock-citadel',
    title: 'Redrock Citadel',
    subtitle: 'Sandstone Canyon · Cliffside Bridge',
    source: 'starter',
    previewUrl: '/src/assets/images/world_redrock_citadel_1797324691323.jpg',
    atmosphere: 'golden',
    worldPrompt:
      'Continuous first-person exploration walking forward up carved sandstone steps along a dramatic cliffside ledge toward a weathered timber bridge overlooking vast red-rock canyon mesas at sunset. Crunchy sand and stone footsteps, dry canyon wind brushing rock ledges, and creaking wooden bridge planks.',
    triggers: [
      {
        id: 'redrock-storm',
        label: 'Dust Squall',
        hotkey: '1',
        steerPrompt: 'A fierce desert wind whips swirling ochre dust and thunderheads across the vast sandstone canyon.',
        weatherEffect: 'storm',
      },
      {
        id: 'redrock-gold',
        label: 'Blazing Sunset',
        hotkey: '2',
        steerPrompt: 'Deep fiery sunset light turns the distant sandstone mesas vivid copper and amber with dramatic long shadows.',
        weatherEffect: 'golden',
      },
      {
        id: 'redrock-dusk',
        label: 'Starlit Canyon',
        hotkey: '3',
        steerPrompt: 'The desert sky shifts to deep indigo twilight as warm hanging lanterns illuminate the carved cliff walkway.',
        weatherEffect: 'twilight',
      },
      {
        id: 'redrock-gust',
        label: 'Rockfall Echo',
        hotkey: '4',
        steerPrompt: 'Loose pebbles clatter down the cliffside as a sudden warm updraft sweeps across the timber canyon bridge.',
        weatherEffect: 'pulse',
      },
    ],
    createdAt: 1730000002,
  },
  {
    id: 'tidal-grotto',
    title: 'Tidal Grotto',
    subtitle: 'Basalt Sea Cavern · Emerald Cove',
    source: 'starter',
    previewUrl: '/src/assets/images/world_tidal_grotto_1797324696973.jpg',
    atmosphere: 'day',
    worldPrompt:
      'Continuous first-person walking camera stepping carefully forward across wet dark basalt ledges inside a towering coastal sea cavern looking out toward bright turquoise ocean swells and sunlit tide pools. Wet bootsteps on slick stone, echoing ocean surf crashing against sea arches, and dripping cavern water.',
    triggers: [
      {
        id: 'grotto-storm',
        label: 'High Surge',
        hotkey: '1',
        steerPrompt: 'Crashing storm waves surge dramatically into the basalt sea cavern, sending white sea spray across the tide pools.',
        weatherEffect: 'storm',
      },
      {
        id: 'grotto-gold',
        label: 'Skylight Shafts',
        hotkey: '2',
        steerPrompt: 'Warm golden sunbeams pour steeply through the cavern skylight, lighting up shimmering emerald ripples across the ceiling.',
        weatherEffect: 'golden',
      },
      {
        id: 'grotto-dusk',
        label: 'Bioluminescent Tide',
        hotkey: '3',
        steerPrompt: 'Twilight darkens the sea cave while cool electric-teal bioluminescent ripples glow gently across the shallow tide pools.',
        weatherEffect: 'twilight',
      },
      {
        id: 'grotto-gust',
        label: 'Seabird Rush',
        hotkey: '4',
        steerPrompt: 'Coastal seabirds glide swiftly through the sea arch as ocean mist drifts inward over the wet mossy columns.',
        weatherEffect: 'pulse',
      },
    ],
    createdAt: 1730000003,
  },
];

export interface PersistedWorldOverride {
  title?: string;
  worldPrompt?: string;
  atmosphere?: AtmospherePreset;
  triggers?: WorldTrigger[];
}

export function loadPersistedOverrides(): Record<string, PersistedWorldOverride> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, PersistedWorldOverride>;
  } catch {
    return {};
  }
}

export function savePersistedOverride(worldId: string, override: PersistedWorldOverride): void {
  try {
    const current = loadPersistedOverrides();
    current[worldId] = { ...current[worldId], ...override };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
