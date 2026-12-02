export type WebGLVersion = "webgl2" | "webgl1" | "none";

export type GraphicsCapabilityStatus =
  | "supported"
  | "unsupported"
  | "unavailable";

export type ViewportDimensions = readonly [number, number];

export interface GraphicsCapabilityReport {
  readonly status: GraphicsCapabilityStatus;
  readonly supported: boolean;
  readonly version: WebGLVersion;
  readonly maxTextureSize: number | null;
  readonly maxCubeMapTextureSize: number | null;
  readonly maxTextureImageUnits: number | null;
  readonly maxVertexTextureImageUnits: number | null;
  readonly maxCombinedTextureImageUnits: number | null;
  readonly maxViewportDimensions: ViewportDimensions | null;
}

export interface WebGLCapabilitiesOptions {
  readonly canvasFactory?: () => HTMLCanvasElement | null;
}

export interface CanvasRendererOptions {
  readonly clearColor?: string;
  readonly maxPixelRatio?: number;
}
