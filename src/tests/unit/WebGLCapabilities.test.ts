import { describe, expect, it, vi } from "vitest";
import { detectWebGLCapabilities } from "../../engine/core/WebGLCapabilities";

function createMockContext() {
  const parameters = new Map<number, unknown>([
    [1, 8192],
    [2, 4096],
    [3, 16],
    [4, 16],
    [5, 32],
    [6, [4096, 4096]],
  ]);

  const context = {
    MAX_TEXTURE_SIZE: 1,
    MAX_CUBE_MAP_TEXTURE_SIZE: 2,
    MAX_TEXTURE_IMAGE_UNITS: 3,
    MAX_VERTEX_TEXTURE_IMAGE_UNITS: 4,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 5,
    MAX_VIEWPORT_DIMS: 6,
    getParameter: vi.fn((parameter: number) => {
      return parameters.get(parameter) ?? null;
    }),
  };

  return context as unknown as WebGLRenderingContext;
}

function createMockCanvas(
  webgl2: WebGLRenderingContext | null,
  webgl1: WebGLRenderingContext | null,
) {
  const getContext = vi.fn((type: string) => {
    if (type === "webgl2") {
      return webgl2;
    }

    if (type === "webgl" || type === "experimental-webgl") {
      return webgl1;
    }

    return null;
  });

  return {
    canvas: {
      getContext,
    } as unknown as HTMLCanvasElement,
    getContext,
  };
}

describe("WebGLCapabilities", () => {
  it("detects WebGL 2 when available", () => {
    const context = createMockContext();
    const { canvas } = createMockCanvas(context, null);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(report.supported).toBe(true);
    expect(report.status).toBe("supported");
    expect(report.version).toBe("webgl2");
  });

  it("prefers WebGL 2 over WebGL 1", () => {
    const webgl2 = createMockContext();
    const webgl1 = createMockContext();
    const { canvas, getContext } = createMockCanvas(webgl2, webgl1);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(report.version).toBe("webgl2");
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(getContext).toHaveBeenCalledWith("webgl2");
  });

  it("falls back to WebGL 1 when WebGL 2 is unavailable", () => {
    const context = createMockContext();
    const { canvas } = createMockCanvas(null, context);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(report.supported).toBe(true);
    expect(report.version).toBe("webgl1");
  });

  it("reports unsupported when no WebGL context is available", () => {
    const { canvas } = createMockCanvas(null, null);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(report).toEqual({
      status: "unsupported",
      supported: false,
      version: "none",
      maxTextureSize: null,
      maxCubeMapTextureSize: null,
      maxTextureImageUnits: null,
      maxVertexTextureImageUnits: null,
      maxCombinedTextureImageUnits: null,
      maxViewportDimensions: null,
    });
  });

  it("reports unavailable when the canvas factory returns null", () => {
    const report = detectWebGLCapabilities({
      canvasFactory: () => null,
    });

    expect(report.status).toBe("unavailable");
    expect(report.supported).toBe(false);
  });

  it("handles canvas factory errors", () => {
    const report = detectWebGLCapabilities({
      canvasFactory: () => {
        throw new Error("Canvas creation failed.");
      },
    });

    expect(report.status).toBe("unavailable");
    expect(report.version).toBe("none");
  });

  it("reads graphics hardware limits", () => {
    const context = createMockContext();
    const { canvas } = createMockCanvas(context, null);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(report.maxTextureSize).toBe(8192);
    expect(report.maxCubeMapTextureSize).toBe(4096);
    expect(report.maxTextureImageUnits).toBe(16);
    expect(report.maxVertexTextureImageUnits).toBe(16);
    expect(report.maxCombinedTextureImageUnits).toBe(32);
    expect(report.maxViewportDimensions).toEqual([4096, 4096]);
  });

  it("handles parameter errors without failing detection", () => {
    const context = {
      MAX_TEXTURE_SIZE: 1,
      MAX_CUBE_MAP_TEXTURE_SIZE: 2,
      MAX_TEXTURE_IMAGE_UNITS: 3,
      MAX_VERTEX_TEXTURE_IMAGE_UNITS: 4,
      MAX_COMBINED_TEXTURE_IMAGE_UNITS: 5,
      MAX_VIEWPORT_DIMS: 6,
      getParameter: vi.fn(() => {
        throw new Error("Parameter unavailable.");
      }),
    } as unknown as WebGLRenderingContext;

    const { canvas } = createMockCanvas(context, null);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(report.supported).toBe(true);
    expect(report.version).toBe("webgl2");
    expect(report.maxTextureSize).toBeNull();
    expect(report.maxViewportDimensions).toBeNull();
  });

  it("returns an immutable report", () => {
    const context = createMockContext();
    const { canvas } = createMockCanvas(context, null);

    const report = detectWebGLCapabilities({
      canvasFactory: () => canvas,
    });

    expect(Object.isFrozen(report)).toBe(true);
    expect(Object.isFrozen(report.maxViewportDimensions)).toBe(true);
  });

  it("does not create a canvas when the factory is unavailable", () => {
    const canvasFactory = vi.fn(() => null);

    detectWebGLCapabilities({ canvasFactory });

    expect(canvasFactory).toHaveBeenCalledOnce();
  });
});
