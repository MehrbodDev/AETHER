import { describe, expect, it, vi } from "vitest";

import { NebulaWorld } from "../../engine/world/NebulaWorld";

import {
  CIRCLE_INSTANCE_STRIDE,
  type GraphicsRenderContext,
} from "../../engine/graphics/GraphicsBackend";

function createContext(width = 800, height = 600): GraphicsRenderContext {
  return {
    width,
    height,
    drawCircle: vi.fn(),
    drawCircles: vi.fn(),
    drawLine: vi.fn(),
  };
}

describe("NebulaWorld", () => {
  it("initializes and updates its particle simulation", () => {
    const world = new NebulaWorld({
      particleCount: 50,
    });

    world.initialize();

    expect(() => world.update(0.016, 16)).not.toThrow();
  });

  it("renders particles through the generic render context in one batch", () => {
    const particleCount = 40;

    const world = new NebulaWorld({
      particleCount,
      random: () => 0.5,
    });

    const context = createContext();

    world.initialize();
    world.render(context);

    expect(context.drawCircles).toHaveBeenCalledTimes(1);
    expect(context.drawCircle).not.toHaveBeenCalled();

    const [instances, count] = vi.mocked(context.drawCircles).mock.calls[0];

    expect(count).toBe(particleCount);
    expect(instances).toBeInstanceOf(Float32Array);
    expect(instances.length).toBeGreaterThanOrEqual(
      particleCount * CIRCLE_INSTANCE_STRIDE,
    );
  });

  it("uses particle-specific radius, color and alpha values", () => {
    const particleCount = 20;

    const world = new NebulaWorld({
      particleCount,
      random: () => 0.5,
    });

    const context = createContext();

    world.initialize();
    world.render(context);

    const [instances, count] = vi.mocked(context.drawCircles).mock.calls[0];

    expect(count).toBe(particleCount);

    for (let index = 0; index < count; index += 1) {
      const offset = index * CIRCLE_INSTANCE_STRIDE;

      const x = instances[offset];
      const y = instances[offset + 1];
      const radius = instances[offset + 2];
      const red = instances[offset + 3];
      const green = instances[offset + 4];
      const blue = instances[offset + 5];
      const alpha = instances[offset + 6];

      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(radius).toBeGreaterThan(0);

      expect(red).toBeGreaterThanOrEqual(0);
      expect(red).toBeLessThanOrEqual(1);

      expect(green).toBeGreaterThanOrEqual(0);
      expect(green).toBeLessThanOrEqual(1);

      expect(blue).toBeGreaterThanOrEqual(0);
      expect(blue).toBeLessThanOrEqual(1);

      expect(alpha).toBeGreaterThan(0);
      expect(alpha).toBeLessThanOrEqual(1);
    }
  });

  it("adapts its simulation when the viewport changes", () => {
    const world = new NebulaWorld({
      particleCount: 20,
    });

    world.initialize();

    expect(() => {
      world.render(createContext(1200, 800));
      world.render(createContext(600, 400));
    }).not.toThrow();
  });

  it("rejects updates before initialization", () => {
    const world = new NebulaWorld();

    expect(() => world.update(0.016, 16)).toThrow(
      "NEBULA world has not been initialized.",
    );
  });

  it("rejects duplicate initialization", () => {
    const world = new NebulaWorld();

    world.initialize();

    expect(() => world.initialize()).toThrow(
      "NEBULA world is already initialized.",
    );
  });

  it("disposes safely", () => {
    const world = new NebulaWorld();

    world.initialize();
    world.dispose();

    expect(() => world.update(0.016, 16)).toThrow(
      "NEBULA world has been disposed.",
    );
  });

  it("supports repeated disposal", () => {
    const world = new NebulaWorld();

    world.initialize();

    expect(() => {
      world.dispose();
      world.dispose();
    }).not.toThrow();
  });
});
