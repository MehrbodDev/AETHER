import { describe, expect, it, vi } from "vitest";

import { Engine } from "../../engine/core/Engine";

import type { FrameCallback, FrameScheduler } from "../../engine/types/engine";

import type { GraphicsRenderer } from "../../engine/graphics/GraphicsBackend";

function createScheduler() {
  let nextHandle = 1;

  const callbacks = new Map<number, FrameCallback>();

  const scheduler: FrameScheduler = {
    request: vi.fn((callback: FrameCallback) => {
      const handle = nextHandle++;

      callbacks.set(handle, callback);

      return handle;
    }),

    cancel: vi.fn((handle: number) => {
      callbacks.delete(handle);
    }),
  };

  function flush(timestamp: number): void {
    const entry = callbacks.entries().next().value as
      | [number, FrameCallback]
      | undefined;

    if (!entry) {
      throw new Error("No scheduled frame is available.");
    }

    const [handle, callback] = entry;

    callbacks.delete(handle);
    callback(timestamp);
  }

  return {
    scheduler,
    flush,
    callbacks,
  };
}

function createRenderer() {
  let initialized = false;

  const renderer: GraphicsRenderer = {
    backend: "canvas2d",

    get isInitialized() {
      return initialized;
    },

    initialize: vi.fn(() => {
      initialized = true;
    }),

    resize: vi.fn(),

    clear: vi.fn(),

    getRenderContext: vi.fn(() => ({
      width: 800,
      height: 600,
      drawCircle: vi.fn(),
    drawCircles: vi.fn(),
      drawLine: vi.fn(),
    })),

    dispose: vi.fn(() => {
      initialized = false;
    }),
  };

  return renderer;
}

function createCanvas(): HTMLCanvasElement {
  return {
    width: 800,
    height: 600,
  } as HTMLCanvasElement;
}

describe("Engine renderer integration", () => {
  it("requires a canvas when an uninitialized renderer is provided", () => {
    const renderer = createRenderer();

    const engine = new Engine({
      update: vi.fn(),
      renderer,
    });

    expect(() => engine.initialize()).toThrow(
      "A canvas element is required to initialize the renderer.",
    );

    expect(engine.getState()).toBe("idle");
    expect(renderer.initialize).not.toHaveBeenCalled();
  });

  it("initializes the renderer with the supplied canvas", () => {
    const renderer = createRenderer();
    const canvas = createCanvas();

    const engine = new Engine({
      update: vi.fn(),
      renderer,
    });

    engine.initialize(canvas);

    expect(renderer.initialize).toHaveBeenCalledWith(canvas);
    expect(renderer.isInitialized).toBe(true);
    expect(engine.getState()).toBe("initialized");
  });

  it("updates, clears and renders each scheduled frame", () => {
    const renderer = createRenderer();
    const update = vi.fn();
    const render = vi.fn();

    const { scheduler, flush } = createScheduler();

    const engine = new Engine({
      update,
      render,
      renderer,
      scheduler,
    });

    engine.initialize(createCanvas());
    engine.start();

    flush(100);
    flush(116);

    expect(update).toHaveBeenNthCalledWith(1, 0, 100);
    expect(update).toHaveBeenNthCalledWith(2, 0.016, 116);

    expect(renderer.clear).toHaveBeenCalledTimes(2);

    expect(render).toHaveBeenNthCalledWith(1, renderer, 0, 100);

    expect(render).toHaveBeenNthCalledWith(2, renderer, 0.016, 116);
  });

  it("clears the renderer even without a render callback", () => {
    const renderer = createRenderer();

    const { scheduler, flush } = createScheduler();

    const engine = new Engine({
      update: vi.fn(),
      renderer,
      scheduler,
    });

    engine.initialize(createCanvas());
    engine.start();

    flush(100);

    expect(renderer.clear).toHaveBeenCalledOnce();
  });

  it("does not dispose the renderer when paused or stopped", () => {
    const renderer = createRenderer();
    const { scheduler } = createScheduler();

    const engine = new Engine({
      update: vi.fn(),
      renderer,
      scheduler,
    });

    engine.initialize(createCanvas());
    engine.start();
    engine.pause();

    expect(renderer.dispose).not.toHaveBeenCalled();
    expect(engine.getState()).toBe("paused");

    engine.resume();
    engine.stop();

    expect(renderer.dispose).not.toHaveBeenCalled();
    expect(engine.getState()).toBe("stopped");
  });

  it("disposes the renderer when the engine is disposed", () => {
    const renderer = createRenderer();

    const engine = new Engine({
      update: vi.fn(),
      renderer,
      scheduler: createScheduler().scheduler,
    });

    engine.initialize(createCanvas());
    engine.dispose();

    expect(renderer.dispose).toHaveBeenCalledOnce();
    expect(renderer.isInitialized).toBe(false);
    expect(engine.getState()).toBe("disposed");
  });

  it("routes rendering errors to the error handler", () => {
    const renderer = createRenderer();
    const onError = vi.fn();
    const renderError = new Error("Rendering failed.");

    const { scheduler, flush, callbacks } = createScheduler();

    const engine = new Engine({
      update: vi.fn(),
      render: () => {
        throw renderError;
      },
      renderer,
      scheduler,
      onError,
    });

    engine.initialize(createCanvas());
    engine.start();

    flush(100);

    expect(onError).toHaveBeenCalledWith(renderError);
    expect(engine.getState()).toBe("stopped");
    expect(callbacks.size).toBe(0);
  });

  it("routes renderer clear errors to the error handler", () => {
    const renderer = createRenderer();
    const clearError = new Error("Clear failed.");
    const onError = vi.fn();

    renderer.clear = vi.fn(() => {
      throw clearError;
    });

    const { scheduler, flush, callbacks } = createScheduler();

    const engine = new Engine({
      update: vi.fn(),
      renderer,
      scheduler,
      onError,
    });

    engine.initialize(createCanvas());
    engine.start();

    flush(100);

    expect(onError).toHaveBeenCalledWith(clearError);
    expect(engine.getState()).toBe("stopped");
    expect(callbacks.size).toBe(0);
  });

  it("preserves compatibility with engines without a renderer", () => {
    const update = vi.fn();

    const { scheduler, flush } = createScheduler();

    const engine = new Engine({
      update,
      scheduler,
    });

    engine.initialize();
    engine.start();

    flush(100);

    expect(update).toHaveBeenCalledWith(0, 100);
    expect(engine.getState()).toBe("running");
  });

  it("rejects a render callback without a renderer", () => {
    expect(
      () =>
        new Engine({
          update: vi.fn(),
          render: vi.fn(),
        }),
    ).toThrow("A renderer is required when a render callback is provided.");
  });
});
