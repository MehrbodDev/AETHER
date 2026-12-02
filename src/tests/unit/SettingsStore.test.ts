import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_ENGINE_SETTINGS,
  SettingsStore,
} from "../../engine/core/SettingsStore";

describe("SettingsStore", () => {
  it("starts with default settings", () => {
    const store = new SettingsStore();

    expect(store.getSnapshot()).toEqual(DEFAULT_ENGINE_SETTINGS);
  });

  it("accepts valid initial settings", () => {
    const store = new SettingsStore({
      graphicsQuality: "high",
      particleDensity: 1.5,
      simulationSpeed: 2,
      brightness: 1.25,
      colorPalette: "aurora",
    });

    expect(store.getSnapshot()).toEqual({
      graphicsQuality: "high",
      particleDensity: 1.5,
      simulationSpeed: 2,
      brightness: 1.25,
      colorPalette: "aurora",
    });
  });

  it("returns an immutable snapshot", () => {
    const store = new SettingsStore();

    expect(Object.isFrozen(store.getSnapshot())).toBe(true);
  });

  it("updates settings correctly", () => {
    const store = new SettingsStore();

    store.update({
      graphicsQuality: "high",
      brightness: 1.5,
    });

    expect(store.getSnapshot().graphicsQuality).toBe("high");
    expect(store.getSnapshot().brightness).toBe(1.5);
  });

  it("preserves settings not included in a partial update", () => {
    const store = new SettingsStore({
      particleDensity: 1.5,
      colorPalette: "solar",
    });

    store.update({
      simulationSpeed: 2,
    });

    expect(store.getSnapshot()).toEqual({
      graphicsQuality: "auto",
      particleDensity: 1.5,
      simulationSpeed: 2,
      brightness: 1,
      colorPalette: "solar",
    });
  });

  it("rejects invalid graphics quality", () => {
    const store = new SettingsStore();

    expect(() => {
      store.update({
        graphicsQuality: "ultra" as never,
      });
    }).toThrow("Invalid graphics quality.");
  });

  it("rejects invalid color palettes", () => {
    const store = new SettingsStore();

    expect(() => {
      store.update({
        colorPalette: "rainbow" as never,
      });
    }).toThrow("Invalid color palette.");
  });

  it("rejects values outside numeric limits", () => {
    const store = new SettingsStore();

    expect(() => store.update({ particleDensity: 3 })).toThrow(RangeError);

    expect(() => store.update({ simulationSpeed: 0 })).toThrow(RangeError);

    expect(() => store.update({ brightness: 2.5 })).toThrow(RangeError);
  });

  it("rejects NaN and infinite values", () => {
    const store = new SettingsStore();

    expect(() => store.update({ particleDensity: Number.NaN })).toThrow(
      RangeError,
    );

    expect(() =>
      store.update({ simulationSpeed: Number.POSITIVE_INFINITY }),
    ).toThrow(RangeError);
  });

  it("rejects unknown setting keys", () => {
    const store = new SettingsStore();

    expect(() => {
      store.update({
        unknownSetting: true,
      } as never);
    }).toThrow("Unknown setting: unknownSetting");
  });

  it("does not notify listeners when values are unchanged", () => {
    const store = new SettingsStore();
    const listener = vi.fn();

    store.subscribe(listener);

    store.update({
      graphicsQuality: "auto",
      brightness: 1,
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it("notifies listeners after a valid update", () => {
    const store = new SettingsStore();
    const listener = vi.fn();

    store.subscribe(listener);

    store.update({
      graphicsQuality: "high",
    });

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(store.getSnapshot());
  });

  it("stops notifying after unsubscribe", () => {
    const store = new SettingsStore();
    const listener = vi.fn();

    const unsubscribe = store.subscribe(listener);

    unsubscribe();

    store.update({
      brightness: 1.5,
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it("resets settings to defaults", () => {
    const store = new SettingsStore({
      graphicsQuality: "high",
      particleDensity: 1.75,
      simulationSpeed: 2,
      brightness: 1.5,
      colorPalette: "solar",
    });

    store.reset();

    expect(store.getSnapshot()).toEqual(DEFAULT_ENGINE_SETTINGS);
  });

  it("does not notify listeners when resetting default settings", () => {
    const store = new SettingsStore();
    const listener = vi.fn();

    store.subscribe(listener);
    store.reset();

    expect(listener).not.toHaveBeenCalled();
  });

  it("disposes safely and idempotently", () => {
    const store = new SettingsStore();

    store.dispose();
    store.dispose();

    expect(store.isDisposed()).toBe(true);
  });

  it("rejects operations after disposal", () => {
    const store = new SettingsStore();

    store.dispose();

    expect(() => store.getSnapshot()).toThrow(
      "SettingsStore has been disposed.",
    );

    expect(() => store.update({ brightness: 1.5 })).toThrow(
      "SettingsStore has been disposed.",
    );

    expect(() => store.subscribe(vi.fn())).toThrow(
      "SettingsStore has been disposed.",
    );
  });
});
