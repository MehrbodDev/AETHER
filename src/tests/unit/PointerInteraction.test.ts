import { describe, expect, it, vi } from "vitest";

import { ParticleSystem } from "../../engine/particles/ParticleSystem";
import { NebulaWorld } from "../../engine/world/NebulaWorld";
import { WorldManager } from "../../engine/world/WorldManager";

import type { World, WorldDefinition } from "../../engine/types/world";

function createRandom(): () => number {
  return () => 0.5;
}

function createWorldMock(): World {
  return {
    initialize: vi.fn(),
    update: vi.fn(),
    render: vi.fn(),
    setPointer: vi.fn(),
    dispose: vi.fn(),
  };
}

function createDefinition(world: World): WorldDefinition {
  return {
    id: "nebula",
    name: "NEBULA",
    description: "Test NEBULA world",
    create: () => world,
  };
}

describe("Pointer interaction", () => {
  it("repels particles away from the pointer", () => {
    const baseline = new ParticleSystem({
      count: 1,
      random: createRandom(),
    });

    const interactive = new ParticleSystem({
      count: 1,
      random: createRandom(),
    });

    baseline.initialize(100, 100);
    interactive.initialize(100, 100);

    interactive.setPointer(60, 50);

    baseline.update(0.1);
    interactive.update(0.1);

    const [baselineX] = baseline.getParticlePosition(0);
    const [interactiveX] = interactive.getParticlePosition(0);

    expect(interactiveX).toBeLessThan(baselineX);
  });

  it("rejects non-finite pointer coordinates", () => {
    const particles = new ParticleSystem({
      count: 1,
      random: createRandom(),
    });

    particles.initialize(100, 100);

    expect(() => particles.setPointer(Number.NaN, 50)).toThrow(
      "Pointer coordinates must be finite.",
    );

    expect(() => particles.setPointer(50, Number.POSITIVE_INFINITY)).toThrow(
      "Pointer coordinates must be finite.",
    );
  });

  it("clears pointer influence", () => {
    const particles = new ParticleSystem({
      count: 1,
      random: createRandom(),
    });

    particles.initialize(100, 100);

    expect(() => {
      particles.setPointer(60, 50);
      particles.clearPointer();
      particles.update(0.1);
    }).not.toThrow();
  });

  it("forwards pointer updates to the active world", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition(world));
    manager.select("nebula");

    manager.setPointer({ x: 120, y: 80 });

    expect(world.setPointer).toHaveBeenCalledWith({
      x: 120,
      y: 80,
    });
  });

  it("forwards pointer clearing to the active world", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition(world));
    manager.select("nebula");

    manager.setPointer(null);

    expect(world.setPointer).toHaveBeenCalledWith(null);
  });

  it("rejects invalid pointer coordinates in the world manager", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition(world));
    manager.select("nebula");

    expect(() => {
      manager.setPointer({
        x: Number.NaN,
        y: 50,
      });
    }).toThrow("Pointer coordinates must be finite.");
  });

  it("supports worlds without pointer interaction", () => {
    const manager = new WorldManager();

    manager.register({
      id: "nebula",
      name: "NEBULA",
      description: "World without pointer support",
      create: () => ({
        initialize: vi.fn(),
        update: vi.fn(),
        dispose: vi.fn(),
      }),
    });

    manager.select("nebula");

    expect(() => {
      manager.setPointer({ x: 20, y: 30 });
      manager.setPointer(null);
    }).not.toThrow();
  });

  it("connects pointer input to the NEBULA world", () => {
    const world = new NebulaWorld({
      particleCount: 20,
      random: createRandom(),
    });

    world.initialize();

    expect(() => {
      world.setPointer({ x: 400, y: 300 });
      world.update(0.016, 16);
      world.setPointer(null);
    }).not.toThrow();
  });
});
