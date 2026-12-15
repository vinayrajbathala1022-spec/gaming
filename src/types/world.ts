export type EngineMode = 'threejs' | 'genie4';

export type AtmospherePreset = 'day' | 'golden' | 'storm' | 'twilight';

export type WeatherTriggerEffect = 'storm' | 'golden' | 'twilight' | 'pulse';

export interface WorldTrigger {
  id: string;
  label: string;
  hotkey: '1' | '2' | '3' | '4';
  steerPrompt: string;
  weatherEffect: WeatherTriggerEffect;
}

export interface WorldItem {
  id: string;
  title: string;
  subtitle: string;
  source: 'starter' | 'upload';
  kind?: 'campus-architectural' | 'image-terrain';
  previewUrl: string;
  worldPrompt: string;
  atmosphere: AtmospherePreset;
  triggers: WorldTrigger[];
  createdAt: number;
}

export type GenieConnectionStatus = 'idle' | 'connecting' | 'live' | 'ended' | 'error';

export type GenieMovementKey =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';
