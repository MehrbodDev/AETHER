import { describe, expect, it, vi } from "vitest";

import { CanvasRenderer } from "../../engine/graphics/CanvasRenderer";
import type { GraphicsRenderer } from "../../engine/graphics/GraphicsBackend";
import { createGraphicsRenderer } from "../../engine/graphics/RendererFactory";
import { WebGL2Renderer } from "../../engine/graphics/WebGL2Renderer";

function createWebGL2Context(): WebGL2RenderingContext {
  const values = new Map<number, unknown>([
    [1, 8192],
    [2, 8192],
    [3, 16],
    [4, 16],
    [5, 32],
    [6, new Uint32Array([4096, 4096])],
  ]);

  return {
    MAX_TEXTURE_SIZE: 1,
    MAX_CUBE_MAP_TEXTURE_SIZE: 2,
    MAX_TEXTURE_IMAGE_UNITS: 3,
    MAX_VERTEX_TEXTURE_IMAGE_UNITS: 4,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 5,
    MAX_VIEWPORT_DIMS: 6,
    getParameter: vi.fn((parameter: number) => values.get(parameter)),
  } as unknown as WebGL2RenderingContext;
}

function createWebGL2Canvas(): HTMLCanvasElement {
  const context = createWebGL2Context();

  return {
    getContext: vi.fn((type: string) =>
      type === "webgl2" ? context : null,
    ),
  } as unknown as HTMLCanvasElement;
}

function createRenderer(): GraphicsRenderer {
  return {
    backend: "webgl2",
    isInitialized: false,
    initialize: vi.fn(),
    resize: vi.fn(),
    clear: vi.fn(),
    getRenderContext: vi.fn(() => ({
      width: 800,
      height: 600,
      drawCircle: vi.fn(),
    drawCircles: vi.fn(),
      drawLine: vi.fn(),
    })),
    dispose: vi.fn(),
  };
}

describe("RendererFactory", () => {
  it("selects WebGL2 when supported and a WebGL2 renderer is provided", () => {
    const webglRenderer = createRenderer();
    const webgl2RendererFactory = vi.fn(() => webglRenderer);

    const renderer = createGraphicsRenderer({
      webgl2RendererFactory,
      capabilities: {
        canvasFactory: createWebGL2Canvas,
      },
    });

    expect(renderer).toBe(webglRenderer);
    expect(renderer.backend).toBe("webgl2");
    expect(webgl2RendererFactory).toHaveBeenCalledOnce();
  });

  it("creates the default WebGL2 renderer when WebGL2 is supported", () => {
    const renderer = createGraphicsRenderer({
      capabilities: {
        canvasFactory: createWebGL2Canvas,
      },
    });

    expect(renderer).toBeInstanceOf(WebGL2Renderer);
    expect(renderer.backend).toBe("webgl2");
  });

  it("uses Canvas2D when WebGL2 is unavailable", () => {
    const webgl2RendererFactory = vi.fn(() => createRenderer());

    const renderer = createGraphicsRenderer({
      webgl2RendererFactory,
      capabilities: {
        canvasFactory: () =>
          ({
            getContext: vi.fn(() => null),
          }) as unknown as HTMLCanvasElement,
      },
    });

    expect(renderer).toBeInstanceOf(CanvasRenderer);
    expect(renderer.backend).toBe("canvas2d");
    expect(webgl2RendererFactory).not.toHaveBeenCalled();
  });

  it("uses Canvas2D by default when WebGL2 is unavailable", () => {
    const renderer = createGraphicsRenderer();

    expect(renderer).toBeInstanceOf(CanvasRenderer);
    expect(renderer.backend).toBe("canvas2d");
  });
});