import { describe, expect, it, vi } from "vitest";

import { ParticleSystem } from "../../engine/particles/ParticleSystem";
import type { GraphicsRenderContext } from "../../engine/graphics/GraphicsBackend";

function createRandom(): () => number {
  let value = 0;

  return () => {
    value = (value + 0.137) % 1;
    return value;
  };
}

function createContext(): GraphicsRenderContext {
  return {
    width: 800,
    height: 600,
    drawCircle: vi.fn(),
    drawLine: vi.fn(),
  };
}

describe("ParticleSystem", () => {
  it("initializes the requested number of particles", () => {
    const system = new ParticleSystem({
      count: 100,
      random: createRandom(),
    });

    system.initialize(800, 600);

    expect(system.getSnapshot()).toEqual({
      count: 100,
      width: 800,
      height: 600,
      initialized: true,
    });
  });

  it("rejects invalid particle counts", () => {
    expect(() => new ParticleSystem({ count: 0 })).toThrow(
      "Particle count must be a positive integer.",
    );

    expect(() => new ParticleSystem({ count: 1.5 })).toThrow(
      "Particle count must be a positive integer.",
    );
  });

  it("rejects invalid speed", () => {
    expect(() => new ParticleSystem({ speed: -1 })).toThrow(
      "Particle speed must be non-negative and finite.",
    );
  });

  it("requires initialization before update", () => {
    const system = new ParticleSystem();

    expect(() => system.update(0.016)).toThrow(
      "Particle system has not been initialized.",
    );
  });

  it("updates particle positions", () => {
    const system = new ParticleSystem({
      count: 10,
      random: createRandom(),
    });

    system.initialize(800, 600);

    const before = system.getParticlePosition(0);

    system.update(0.5);

    const after = system.getParticlePosition(0);

    expect(after).not.toEqual(before);
  });

  it("keeps particles within the simulation bounds", () => {
    const system = new ParticleSystem({
      count: 20,
      speed: 10,
      random: createRandom(),
    });

    system.initialize(100, 100);

    for (let frame = 0; frame < 100; frame += 1) {
      system.update(0.1);
    }

    for (let index = 0; index < 20; index += 1) {
      const [x, y] = system.getParticlePosition(index);

      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });

  it("scales positions when the simulation is resized", () => {
    const system = new ParticleSystem({
      count: 10,
      random: createRandom(),
    });

    system.initialize(100, 100);

    const [beforeX, beforeY] = system.getParticlePosition(0);

    system.resize(200, 300);

    const [afterX, afterY] = system.getParticlePosition(0);

    expect(afterX).toBeCloseTo(beforeX * 2);
    expect(afterY).toBeCloseTo(beforeY * 3);
  });

  it("renders all particles using their visual properties", () => {
    const system = new ParticleSystem({
      count: 12,
      random: createRandom(),
    });

    const context = createContext();

    system.initialize(800, 600);
    system.render(context);

    expect(context.drawCircle).toHaveBeenCalledTimes(12);

    const firstCall = vi.mocked(context.drawCircle).mock.calls[0];

    expect(firstCall).toHaveLength(5);
    expect(firstCall[2]).toBeGreaterThan(0);
    expect(firstCall[3]).toMatch(/^#[0-9a-f]{6}$/i);
    expect(firstCall[4]).toBeGreaterThan(0);
    expect(firstCall[4]).toBeLessThanOrEqual(1);
  });

  it("requires initialization before rendering", () => {
    const system = new ParticleSystem();

    expect(() => system.render(createContext())).toThrow(
      "Particle system has not been initialized.",
    );
  });

  it("rejects invalid delta time", () => {
    const system = new ParticleSystem();
    system.initialize(100, 100);

    expect(() => system.update(-1)).toThrow(
      "Delta time must be a non-negative finite number.",
    );

    expect(() => system.update(Number.NaN)).toThrow(
      "Delta time must be a non-negative finite number.",
    );
  });

  it("rejects invalid particle indexes", () => {
    const system = new ParticleSystem({ count: 5 });
    system.initialize(100, 100);

    expect(() => system.getParticlePosition(-1)).toThrow(
      "Particle index is out of range.",
    );

    expect(() => system.getParticlePosition(5)).toThrow(
      "Particle index is out of range.",
    );
  });

  it("disposes safely and prevents further updates", () => {
    const system = new ParticleSystem();
    system.initialize(100, 100);
    system.dispose();

    expect(() => system.update(0.016)).toThrow(
      "Particle system has been disposed.",
    );
  });

  it("supports repeated disposal", () => {
    const system = new ParticleSystem();
    system.initialize(100, 100);

    expect(() => {
      system.dispose();
      system.dispose();
    }).not.toThrow();
  });
});