import {
  COLOR_PALETTES,
  GRAPHICS_QUALITIES,
  type EngineSettings,
  type SettingsListener,
  type SettingsPatch,
} from "../types/settings";

export const DEFAULT_ENGINE_SETTINGS: Readonly<EngineSettings> = Object.freeze({
  graphicsQuality: "auto",
  particleDensity: 1,
  simulationSpeed: 1,
  brightness: 1,
  colorPalette: "nebula",
});

const NUMERIC_LIMITS = {
  particleDensity: {
    min: 0.25,
    max: 2,
  },
  simulationSpeed: {
    min: 0.1,
    max: 3,
  },
  brightness: {
    min: 0.25,
    max: 2,
  },
} as const;

const ALLOWED_KEYS = new Set([
  "graphicsQuality",
  "particleDensity",
  "simulationSpeed",
  "brightness",
  "colorPalette",
]);

export class SettingsStore {
  private settings: Readonly<EngineSettings>;

  private readonly listeners = new Set<SettingsListener>();

  private disposed = false;

  constructor(initialSettings: SettingsPatch = {}) {
    this.validatePatch(initialSettings);

    this.settings = Object.freeze({
      ...DEFAULT_ENGINE_SETTINGS,
      ...initialSettings,
    });
  }

  getSnapshot(): Readonly<EngineSettings> {
    this.assertNotDisposed();

    return this.settings;
  }

  subscribe(listener: SettingsListener): () => void {
    this.assertNotDisposed();

    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  update(patch: SettingsPatch): Readonly<EngineSettings> {
    this.assertNotDisposed();
    this.validatePatch(patch);

    const nextSettings: EngineSettings = {
      ...this.settings,
      ...patch,
    };

    if (this.hasSameValues(nextSettings)) {
      return this.settings;
    }

    this.settings = Object.freeze(nextSettings);

    for (const listener of [...this.listeners]) {
      listener(this.settings);
    }

    return this.settings;
  }

  reset(): Readonly<EngineSettings> {
    return this.update(DEFAULT_ENGINE_SETTINGS);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.listeners.clear();
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  private validatePatch(patch: SettingsPatch): void {
    if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
      throw new TypeError("Settings patch must be an object.");
    }

    for (const [key, value] of Object.entries(patch)) {
      if (!ALLOWED_KEYS.has(key)) {
        throw new Error(`Unknown setting: ${key}`);
      }

      switch (key) {
        case "graphicsQuality": {
          if (
            !GRAPHICS_QUALITIES.includes(
              value as (typeof GRAPHICS_QUALITIES)[number],
            )
          ) {
            throw new RangeError("Invalid graphics quality.");
          }

          break;
        }

        case "colorPalette": {
          if (
            !COLOR_PALETTES.includes(value as (typeof COLOR_PALETTES)[number])
          ) {
            throw new RangeError("Invalid color palette.");
          }

          break;
        }

        case "particleDensity":
        case "simulationSpeed":
        case "brightness": {
          const limits = NUMERIC_LIMITS[key];

          if (
            typeof value !== "number" ||
            !Number.isFinite(value) ||
            value < limits.min ||
            value > limits.max
          ) {
            throw new RangeError(
              `${key} must be between ${limits.min} and ${limits.max}.`,
            );
          }

          break;
        }
      }
    }
  }

  private hasSameValues(next: EngineSettings): boolean {
    return (
      this.settings.graphicsQuality === next.graphicsQuality &&
      this.settings.particleDensity === next.particleDensity &&
      this.settings.simulationSpeed === next.simulationSpeed &&
      this.settings.brightness === next.brightness &&
      this.settings.colorPalette === next.colorPalette
    );
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("SettingsStore has been disposed.");
    }
  }
}
