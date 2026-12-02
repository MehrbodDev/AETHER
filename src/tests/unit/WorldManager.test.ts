import { describe, expect, it, vi } from "vitest";
import { WorldManager } from "../../engine/world/WorldManager";
import type { World, WorldDefinition, WorldId } from "../../engine/types/world";

function createWorldMock() {
  return {
    initialize: vi.fn(),
    update: vi.fn(),
    dispose: vi.fn(),
  } satisfies World;
}

function createDefinition(
  id: WorldId,
  world: World = createWorldMock(),
): WorldDefinition {
  return {
    id,
    name: id.toUpperCase(),
    description: `Test world: ${id}`,
    create: () => world,
  };
}

describe("WorldManager", () => {
  it("registers world definitions", () => {
    const manager = new WorldManager();

    manager.register(createDefinition("nebula"));

    expect(manager.getRegisteredWorldIds()).toEqual(["nebula"]);
  });

  it("rejects duplicate world registrations", () => {
    const manager = new WorldManager();

    manager.register(createDefinition("nebula"));

    expect(() => {
      manager.register(createDefinition("nebula"));
    }).toThrow(/already registered/);
  });

  it("creates and initializes a selected world", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition("nebula", world));
    manager.select("nebula");

    expect(world.initialize).toHaveBeenCalledOnce();
    expect(manager.getActiveWorldId()).toBe("nebula");
  });

  it("does not recreate an already active world", () => {
    const manager = new WorldManager();
    const world = createWorldMock();
    const definition = createDefinition("nebula", world);

    const createSpy = vi.spyOn(definition, "create");

    manager.register(definition);
    manager.select("nebula");
    manager.select("nebula");

    expect(createSpy).toHaveBeenCalledOnce();
    expect(world.initialize).toHaveBeenCalledOnce();
  });

  it("disposes the previous world when switching", () => {
    const manager = new WorldManager();
    const nebula = createWorldMock();
    const flow = createWorldMock();

    manager.register(createDefinition("nebula", nebula));
    manager.register(createDefinition("flow", flow));

    manager.select("nebula");
    manager.select("flow");

    expect(nebula.dispose).toHaveBeenCalledOnce();
    expect(flow.initialize).toHaveBeenCalledOnce();
    expect(manager.getActiveWorldId()).toBe("flow");
  });

  it("updates the active world", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition("nebula", world));
    manager.select("nebula");
    manager.update(0.016, 1000);

    expect(world.update).toHaveBeenCalledWith(0.016, 1000);
  });

  it("does nothing when no world is active", () => {
    const manager = new WorldManager();

    expect(() => manager.update(0.016, 1000)).not.toThrow();
  });

  it("rejects invalid update values", () => {
    const manager = new WorldManager();

    expect(() => manager.update(-1, 1000)).toThrow(RangeError);
    expect(() => manager.update(0.016, Number.NaN)).toThrow(RangeError);
  });

  it("unregisters and disposes the active world", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition("nebula", world));
    manager.select("nebula");

    expect(manager.unregister("nebula")).toBe(true);
    expect(world.dispose).toHaveBeenCalledOnce();
    expect(manager.getActiveWorldId()).toBeNull();
    expect(manager.getRegisteredWorldIds()).toEqual([]);
  });

  it("returns false when unregistering an unknown world", () => {
    const manager = new WorldManager();

    expect(manager.unregister("nebula")).toBe(false);
  });

  it("preserves the active world if the next world fails to initialize", () => {
    const manager = new WorldManager();
    const currentWorld = createWorldMock();
    const failedWorld = createWorldMock();

    failedWorld.initialize.mockImplementation(() => {
      throw new Error("Initialization failed");
    });

    manager.register(createDefinition("nebula", currentWorld));
    manager.register(createDefinition("flow", failedWorld));

    manager.select("nebula");

    expect(() => manager.select("flow")).toThrow("Initialization failed");

    expect(manager.getActiveWorldId()).toBe("nebula");
    expect(currentWorld.dispose).not.toHaveBeenCalled();
    expect(failedWorld.dispose).toHaveBeenCalledOnce();
  });

  it("disposes all manager resources idempotently", () => {
    const manager = new WorldManager();
    const world = createWorldMock();

    manager.register(createDefinition("nebula", world));
    manager.select("nebula");

    manager.dispose();
    manager.dispose();

    expect(world.dispose).toHaveBeenCalledOnce();
    expect(manager.isDisposed()).toBe(true);
    expect(manager.getRegisteredWorldIds()).toEqual([]);
  });

  it("rejects operations after disposal", () => {
    const manager = new WorldManager();

    manager.dispose();

    expect(() => manager.register(createDefinition("nebula"))).toThrow();
    expect(() => manager.select("nebula")).toThrow();
    expect(() => manager.update(0.016, 1000)).toThrow();
    expect(() => manager.unregister("nebula")).toThrow();
  });
});
