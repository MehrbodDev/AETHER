import { describe, expect, it, vi } from "vitest";

import { NebulaWorld } from "../../engine/world/NebulaWorld";

import type { GraphicsRenderContext } from "../../engine/graphics/GraphicsBackend";

function createContext(
  width = 800,
  height = 600,
): GraphicsRenderContext {
  return {
    width,
    height,
    drawCircle: vi.fn(),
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

  it("renders particles through the generic render context", () => {
    const world = new NebulaWorld({
      particleCount: 40,
      random: () => 0.5,
    });

    const context = createContext();

    world.initialize();
    world.render(context);

    expect(context.drawCircle).toHaveBeenCalledTimes(40);
  });

  it("uses particle-specific radius, color and alpha values", () => {
    const world = new NebulaWorld({
      particleCount: 20,
      random: () => 0.5,
    });

    const context = createContext();

    world.initialize();
    world.render(context);

    const calls = vi.mocked(context.drawCircle).mock.calls;

    expect(calls[0][2]).toBeGreaterThan(0);
    expect(calls[0][3]).toMatch(/^#[0-9a-f]{6}$/i);
    expect(calls[0][4]).toBeGreaterThan(0);
    expect(calls[0][4]).toBeLessThanOrEqual(1);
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