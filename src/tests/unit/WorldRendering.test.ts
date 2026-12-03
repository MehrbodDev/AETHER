import { describe, expect, it, vi } from "vitest";

import { WorldManager } from "../../engine/world/WorldManager";

import type { GraphicsRenderContext } from "../../engine/graphics/GraphicsBackend";
import type { World, WorldDefinition, WorldId } from "../../engine/types/world";

function createContext(
  width = 800,
  height = 600,
): GraphicsRenderContext {
  return {
    width,
    height,
    drawCircle: vi.fn(),
    drawCircles: vi.fn(),
    drawLine: vi.fn(),
  };
}

function createWorld(
  options: {
    update?: World["update"];
    render?: NonNullable<World["render"]>;
    initialize?: World["initialize"];
    dispose?: World["dispose"];
  } = {},
): World {
  return {
    initialize: options.initialize ?? vi.fn(),
    update: options.update ?? vi.fn(),
    render: options.render,
    dispose: options.dispose ?? vi.fn(),
  };
}

function createDefinition(
  id: WorldId,
  world: World,
): WorldDefinition {
  return {
    id,
    name: id.toUpperCase(),
    description: `${id} test world`,
    create: () => world,
  };
}

describe("World rendering integration", () => {
  it("renders the active world through the supplied context", () => {
    const manager = new WorldManager();
    const context = createContext();
    const render = vi.fn();
    const world = createWorld({ render });

    manager.register(createDefinition("nebula", world));
    manager.select("nebula");
    manager.render(context);

    expect(render).toHaveBeenCalledOnce();
    expect(render).toHaveBeenCalledWith(context);
  });

  it("does not render when no world is active", () => {
    const manager = new WorldManager();

    expect(() => manager.render(createContext())).not.toThrow();
  });

  it("does not require a render method on existing worlds", () => {
    const manager = new WorldManager();
    const world = createWorld();

    manager.register(createDefinition("nebula", world));
    manager.select("nebula");

    expect(() => manager.render(createContext())).not.toThrow();
  });

  it("rejects invalid context dimensions", () => {
    const manager = new WorldManager();

    expect(() =>
      manager.render(createContext(Number.NaN, 600)),
    ).toThrow("Render context dimensions must be valid.");
  });

  it("updates only the active world", () => {
    const manager = new WorldManager();
    const firstUpdate = vi.fn();
    const secondUpdate = vi.fn();

    manager.register(
      createDefinition("nebula", createWorld({ update: firstUpdate })),
    );

    manager.register(
      createDefinition("flow", createWorld({ update: secondUpdate })),
    );

    manager.select("nebula");
    manager.update(0.016, 100);

    expect(firstUpdate).toHaveBeenCalledWith(0.016, 100);
    expect(secondUpdate).not.toHaveBeenCalled();
  });

  it("renders only the currently selected world", () => {
    const manager = new WorldManager();
    const context = createContext();
    const firstRender = vi.fn();
    const secondRender = vi.fn();

    manager.register(
      createDefinition("nebula", createWorld({ render: firstRender })),
    );

    manager.register(
      createDefinition("flow", createWorld({ render: secondRender })),
    );

    manager.select("nebula");
    manager.select("flow");
    manager.render(context);

    expect(firstRender).not.toHaveBeenCalled();
    expect(secondRender).toHaveBeenCalledWith(context);
  });

  it("propagates rendering errors to the caller", () => {
    const manager = new WorldManager();
    const error = new Error("World rendering failed.");

    manager.register(
      createDefinition(
        "nebula",
        createWorld({
          render: () => {
            throw error;
          },
        }),
      ),
    );

    manager.select("nebula");

    expect(() => manager.render(createContext())).toThrow(error);
  });

  it("rejects rendering after disposal", () => {
    const manager = new WorldManager();

    manager.dispose();

    expect(() => manager.render(createContext())).toThrow(
      "WorldManager has already been disposed.",
    );
  });
});