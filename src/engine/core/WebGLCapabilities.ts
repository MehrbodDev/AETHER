import type {
  GraphicsCapabilityReport,
  WebGLCapabilitiesOptions,
  WebGLVersion,
  ViewportDimensions,
} from "../types/graphics";

type WebGLContext = WebGLRenderingContext | WebGL2RenderingContext;

function createUnavailableReport(
  status: "unsupported" | "unavailable",
): Readonly<GraphicsCapabilityReport> {
  return Object.freeze({
    status,
    supported: false,
    version: "none",
    maxTextureSize: null,
    maxCubeMapTextureSize: null,
    maxTextureImageUnits: null,
    maxVertexTextureImageUnits: null,
    maxCombinedTextureImageUnits: null,
    maxViewportDimensions: null,
  });
}

function getDefaultCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") {
    return null;
  }

  return document.createElement("canvas");
}

function getNumericParameter(
  context: WebGLContext,
  parameter: number,
): number | null {
  try {
    const value: unknown = context.getParameter(parameter);

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    return null;
  } catch {
    return null;
  }
}

function getViewportDimensions(
  context: WebGLContext,
): ViewportDimensions | null {
  try {
    const value: unknown = context.getParameter(context.MAX_VIEWPORT_DIMS);

    if (!Array.isArray(value) && !ArrayBuffer.isView(value)) {
      return null;
    }

    const dimensions = value as {
      readonly length: number;
      readonly [index: number]: unknown;
    };

    if (dimensions.length < 2) {
      return null;
    }

    const width = Number(dimensions[0]);
    const height = Number(dimensions[1]);

    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      return null;
    }

    return Object.freeze([width, height]) as ViewportDimensions;
  } catch {
    return null;
  }
}

function getWebGLContext(
  canvas: HTMLCanvasElement,
  version: Exclude<WebGLVersion, "none">,
): WebGLContext | null {
  try {
    if (version === "webgl2") {
      return canvas.getContext("webgl2");
    }

    return (canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
  } catch {
    return null;
  }
}

function createSupportedReport(
  context: WebGLContext,
  version: Exclude<WebGLVersion, "none">,
): Readonly<GraphicsCapabilityReport> {
  return Object.freeze({
    status: "supported",
    supported: true,
    version,
    maxTextureSize: getNumericParameter(context, context.MAX_TEXTURE_SIZE),
    maxCubeMapTextureSize: getNumericParameter(
      context,
      context.MAX_CUBE_MAP_TEXTURE_SIZE,
    ),
    maxTextureImageUnits: getNumericParameter(
      context,
      context.MAX_TEXTURE_IMAGE_UNITS,
    ),
    maxVertexTextureImageUnits: getNumericParameter(
      context,
      context.MAX_VERTEX_TEXTURE_IMAGE_UNITS,
    ),
    maxCombinedTextureImageUnits: getNumericParameter(
      context,
      context.MAX_COMBINED_TEXTURE_IMAGE_UNITS,
    ),
    maxViewportDimensions: getViewportDimensions(context),
  });
}

export function detectWebGLCapabilities(
  options: WebGLCapabilitiesOptions = {},
): Readonly<GraphicsCapabilityReport> {
  let canvas: HTMLCanvasElement | null;

  try {
    const canvasFactory = options.canvasFactory ?? getDefaultCanvas;
    canvas = canvasFactory();
  } catch {
    return createUnavailableReport("unavailable");
  }

  if (!canvas) {
    return createUnavailableReport("unavailable");
  }

  const webgl2Context = getWebGLContext(canvas, "webgl2");

  if (webgl2Context) {
    return createSupportedReport(webgl2Context, "webgl2");
  }

  const webgl1Context = getWebGLContext(canvas, "webgl1");

  if (webgl1Context) {
    return createSupportedReport(webgl1Context, "webgl1");
  }

  return createUnavailableReport("unsupported");
}
