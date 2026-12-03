import { detectWebGLCapabilities } from "../core/WebGLCapabilities";

import type { GraphicsRenderer } from "./GraphicsBackend";
import { CanvasRenderer } from "./CanvasRenderer";
import {
  WebGL2Renderer,
  type WebGL2RendererOptions,
} from "./WebGL2Renderer";

import type {
  CanvasRendererOptions,
  WebGLCapabilitiesOptions,
} from "../types/graphics";

export interface RendererFactoryOptions {
  readonly canvasRenderer?: CanvasRendererOptions;
  readonly webgl2Renderer?: WebGL2RendererOptions;
  readonly webgl2RendererFactory?: () => GraphicsRenderer;
  readonly capabilities?: WebGLCapabilitiesOptions;
}

export function createGraphicsRenderer(
  options: RendererFactoryOptions = {},
): GraphicsRenderer {
  const capabilities = detectWebGLCapabilities(options.capabilities);

  if (capabilities.supported && capabilities.version === "webgl2") {
    if (options.webgl2RendererFactory) {
      return options.webgl2RendererFactory();
    }

    return new WebGL2Renderer(options.webgl2Renderer);
  }

  return new CanvasRenderer(options.canvasRenderer);
}