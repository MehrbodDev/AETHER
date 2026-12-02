export const GRAPHICS_QUALITIES = ["auto", "low", "medium", "high"] as const;

export type GraphicsQuality = (typeof GRAPHICS_QUALITIES)[number];

export const COLOR_PALETTES = [
  "nebula",
  "aurora",
  "monochrome",
  "solar",
] as const;

export type ColorPalette = (typeof COLOR_PALETTES)[number];

export interface EngineSettings {
  readonly graphicsQuality: GraphicsQuality;
  readonly particleDensity: number;
  readonly simulationSpeed: number;
  readonly brightness: number;
  readonly colorPalette: ColorPalette;
}

export type SettingsPatch = Partial<EngineSettings>;

export type SettingsListener = (settings: Readonly<EngineSettings>) => void;
