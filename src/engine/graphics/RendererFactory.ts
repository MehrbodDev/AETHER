import { CanvasRenderer } from "./CanvasRenderer";
import type { GraphicsRenderer } from "./GraphicsBackend";

import { detectWebGLCapabilities } from "../core/WebGLCapabilities";

import type {
  CanvasRendererOptions,
  WebGLCapabilitiesOptions,
} from "../types/graphics";

export interface RendererFactoryOptions {
  readonly canvasRenderer?: CanvasRendererOptions;
  readonly webgl2RendererFactory?: () => GraphicsRenderer;
  readonly capabilities?: WebGLCapabilitiesOptions;
}

export function createGraphicsRenderer(
  options: RendererFactoryOptions = {},
): GraphicsRenderer {
  if (options.webgl2RendererFactory) {
    const capabilities = detectWebGLCapabilities(options.capabilities);

    if (capabilities.supported && capabilities.version === "webgl2") {
      return options.webgl2RendererFactory();
    }
  }

  return new CanvasRenderer(options.canvasRenderer);
}