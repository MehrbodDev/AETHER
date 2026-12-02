import { describe, expect, it, vi } from "vitest";
import { CanvasRenderer } from "../../engine/graphics/CanvasRenderer";

function createMockCanvas(
  context: CanvasRenderingContext2D | null = createMockContext(),
) {
  const canvas = {
    width: 800,
    height: 600,
    getContext: vi.fn(() => context),
  } as unknown as HTMLCanvasElement;

  return canvas;
}

function createMockContext() {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    setTransform: vi.fn(),
    fillStyle: "",
  } as unknown as CanvasRenderingContext2D;
}

describe("CanvasRenderer", () => {
  it("initializes with a Canvas 2D context", () => {
    const canvas = createMockCanvas();
    const renderer = new CanvasRenderer();

    renderer.initialize(canvas);

    expect(renderer.isInitialized).toBe(true);
    expect(renderer.backend).toBe("canvas2d");
    expect(canvas.getContext).toHaveBeenCalledWith("2d", { alpha: false });
  });

  it("throws when Canvas 2D is unavailable", () => {
    const canvas = createMockCanvas(null);
    const renderer = new CanvasRenderer();

    expect(() => renderer.initialize(canvas)).toThrow(
      "Canvas 2D is not supported",
    );

    expect(renderer.isInitialized).toBe(false);
  });

  it("handles context creation errors", () => {
    const canvas = {
      width: 800,
      height: 600,
      getContext: vi.fn(() => {
        throw new Error("Context creation failed.");
      }),
    } as unknown as HTMLCanvasElement;

    const renderer = new CanvasRenderer();

    expect(() => renderer.initialize(canvas)).toThrow(
      "Failed to create a Canvas 2D rendering context.",
    );
  });

  it("prevents duplicate initialization", () => {
    const canvas = createMockCanvas();
    const renderer = new CanvasRenderer();

    renderer.initialize(canvas);

    expect(() => renderer.initialize(canvas)).toThrow(
      "Canvas renderer is already initialized.",
    );
  });

  it("sets the initial canvas dimensions", () => {
    const canvas = createMockCanvas();
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const renderer = new CanvasRenderer();

    renderer.initialize(canvas);

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(context.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);
  });

  it("resizes the canvas using the requested pixel ratio", () => {
    const canvas = createMockCanvas();
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const renderer = new CanvasRenderer();

    renderer.initialize(canvas);
    renderer.resize(400, 300, 1.5);

    expect(canvas.width).toBe(600);
    expect(canvas.height).toBe(450);
    expect(context.setTransform).toHaveBeenLastCalledWith(1.5, 0, 0, 1.5, 0, 0);
  });

  it("limits the pixel ratio to the configured maximum", () => {
    const canvas = createMockCanvas();
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const renderer = new CanvasRenderer({
      maxPixelRatio: 2,
    });

    renderer.initialize(canvas);
    renderer.resize(400, 300, 4);

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(context.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0);
  });

  it("clears and fills the logical canvas dimensions", () => {
    const canvas = createMockCanvas();
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const renderer = new CanvasRenderer({
      clearColor: "#101020",
    });

    renderer.initialize(canvas);
    renderer.resize(400, 300, 2);
    renderer.clear();

    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 400, 300);

    expect(context.fillStyle).toBe("#101020");

    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 400, 300);
  });

  it("rejects invalid dimensions", () => {
    const renderer = new CanvasRenderer();
    renderer.initialize(createMockCanvas());

    expect(() => renderer.resize(-1, 300)).toThrow(
      "Canvas dimensions must be finite non-negative numbers.",
    );

    expect(() => renderer.resize(300, Number.NaN)).toThrow(
      "Canvas dimensions must be finite non-negative numbers.",
    );

    expect(() => renderer.resize(Number.POSITIVE_INFINITY, 300)).toThrow(
      "Canvas dimensions must be finite non-negative numbers.",
    );
  });

  it("rejects invalid pixel ratios", () => {
    const renderer = new CanvasRenderer();
    renderer.initialize(createMockCanvas());

    expect(() => renderer.resize(300, 200, 0)).toThrow(
      "Pixel ratio must be a positive finite number.",
    );

    expect(() => renderer.resize(300, 200, Number.NaN)).toThrow(
      "Pixel ratio must be a positive finite number.",
    );
  });

  it("rejects invalid maximum pixel ratios", () => {
    expect(
      () =>
        new CanvasRenderer({
          maxPixelRatio: 0,
        }),
    ).toThrow("Maximum pixel ratio must be a positive finite number.");
  });

  it("requires initialization before rendering", () => {
    const renderer = new CanvasRenderer();

    expect(() => renderer.clear()).toThrow(
      "Canvas renderer has not been initialized.",
    );

    expect(() => renderer.resize(100, 100)).toThrow(
      "Canvas renderer has not been initialized.",
    );
  });

  it("disposes safely and prevents further use", () => {
    const renderer = new CanvasRenderer();

    renderer.initialize(createMockCanvas());
    renderer.dispose();

    expect(renderer.isInitialized).toBe(false);

    expect(() => renderer.clear()).toThrow(
      "Canvas renderer has been disposed.",
    );

    expect(() => renderer.initialize(createMockCanvas())).toThrow(
      "Canvas renderer has been disposed.",
    );
  });

  it("supports repeated disposal", () => {
    const renderer = new CanvasRenderer();

    renderer.initialize(createMockCanvas());

    expect(() => {
      renderer.dispose();
      renderer.dispose();
    }).not.toThrow();
  });

  it("exposes the active rendering context", () => {
    const context = createMockContext();
    const renderer = new CanvasRenderer();

    renderer.initialize(createMockCanvas(context));

    expect(renderer.context).toBe(context);
  });
});
