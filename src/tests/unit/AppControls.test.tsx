import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { WorldManager } from "../../engine/world/WorldManager";

function createCanvasContext(): CanvasRenderingContext2D {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    globalAlpha: 1,
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;
}

describe("AETHER application controls", () => {
  let animationFrameId: number;
  let animationCallbacks: Map<number, FrameRequestCallback>;
  let setSettingsSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    animationFrameId = 0;
    animationCallbacks = new Map();

    const context = createCanvasContext();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      ((contextId: string) =>
        contextId === "2d" ? context : null) as never,
    );

    vi.stubGlobal(
      "requestAnimationFrame",
      (callback: FrameRequestCallback): number => {
        animationFrameId += 1;
        animationCallbacks.set(animationFrameId, callback);
        return animationFrameId;
      },
    );

    vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
      animationCallbacks.delete(handle);
    });

    setSettingsSpy = vi.spyOn(WorldManager.prototype, "setSettings");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    animationCallbacks.clear();
  });

  it("renders the default NEBULA settings", () => {
    render(<App />);

    expect(screen.getByLabelText("Particle density")).toHaveValue("1");
    expect(screen.getByLabelText("Simulation speed")).toHaveValue("1");
    expect(screen.getByLabelText("Brightness")).toHaveValue("1");
    expect(screen.getByLabelText("Color palette")).toHaveValue("nebula");
    expect(screen.getByLabelText("Graphics quality")).toHaveValue("auto");

    expect(setSettingsSpy).toHaveBeenCalled();

    const latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings).toMatchObject({
      particleDensity: 1,
      simulationSpeed: 1,
      brightness: 1,
      colorPalette: "nebula",
    });
  });

  it("forwards slider and palette changes to the active world", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Particle density"), {
      target: { value: "1.5" },
    });

    let latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings?.particleDensity).toBe(1.5);

    fireEvent.change(screen.getByLabelText("Simulation speed"), {
      target: { value: "2.2" },
    });

    latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings?.simulationSpeed).toBe(2.2);

    fireEvent.change(screen.getByLabelText("Brightness"), {
      target: { value: "1.75" },
    });

    latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings?.brightness).toBe(1.75);

    fireEvent.change(screen.getByLabelText("Color palette"), {
      target: { value: "aurora" },
    });

    latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings?.colorPalette).toBe("aurora");

    fireEvent.change(screen.getByLabelText("Graphics quality"), {
      target: { value: "medium" },
    });

    latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings?.graphicsQuality).toBe("medium");
  });

  it("applies graphics quality to the canvas pixel ratio", () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "devicePixelRatio",
    );

    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      value: 2,
    });

    try {
      render(<App />);

      const canvas = document.querySelector("canvas");

      expect(canvas).not.toBeNull();

      const autoWidth = canvas!.width;

      expect(autoWidth).toBeGreaterThan(0);

      fireEvent.change(screen.getByLabelText("Graphics quality"), {
        target: { value: "low" },
      });

      const lowWidth = canvas!.width;

      expect(lowWidth).toBeLessThan(autoWidth);

      fireEvent.change(screen.getByLabelText("Graphics quality"), {
        target: { value: "medium" },
      });

      const mediumWidth = canvas!.width;

      expect(mediumWidth).toBeGreaterThan(lowWidth);
      expect(mediumWidth).toBeLessThan(autoWidth);

      fireEvent.change(screen.getByLabelText("Graphics quality"), {
        target: { value: "high" },
      });

      expect(canvas!.width).toBe(autoWidth);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(
          window,
          "devicePixelRatio",
          originalDescriptor,
        );
      } else {
        Reflect.deleteProperty(window, "devicePixelRatio");
      }
    }
  });

  it("resets all settings to their defaults", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Particle density"), {
      target: { value: "1.5" },
    });

    fireEvent.change(screen.getByLabelText("Simulation speed"), {
      target: { value: "2.2" },
    });

    fireEvent.change(screen.getByLabelText("Brightness"), {
      target: { value: "1.75" },
    });

    fireEvent.change(screen.getByLabelText("Color palette"), {
      target: { value: "solar" },
    });

    fireEvent.change(screen.getByLabelText("Graphics quality"), {
      target: { value: "high" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "RESET SETTINGS" }),
    );

    expect(screen.getByLabelText("Particle density")).toHaveValue("1");
    expect(screen.getByLabelText("Simulation speed")).toHaveValue("1");
    expect(screen.getByLabelText("Brightness")).toHaveValue("1");
    expect(screen.getByLabelText("Color palette")).toHaveValue("nebula");
    expect(screen.getByLabelText("Graphics quality")).toHaveValue("auto");

    const latestSettings =
      setSettingsSpy.mock.calls[setSettingsSpy.mock.calls.length - 1]?.[0];

    expect(latestSettings).toMatchObject({
      particleDensity: 1,
      simulationSpeed: 1,
      brightness: 1,
      colorPalette: "nebula",
    });
  });

  it("pauses and resumes the graphics engine", () => {
    render(<App />);

    expect(
      screen.getByText("ONLINE", {
        selector: 'span[role="status"]',
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "PAUSE ENGINE" }),
    );

    expect(
      screen.getByText("PAUSED", {
        selector: 'span[role="status"]',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "RESUME ENGINE" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "RESUME ENGINE" }),
    );

    expect(
      screen.getByText("ONLINE", {
        selector: 'span[role="status"]',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "PAUSE ENGINE" }),
    ).toBeInTheDocument();
  });
});