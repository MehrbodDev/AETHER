export type GraphicsBackend = "webgl2" | "canvas2d";

export const CIRCLE_INSTANCE_STRIDE = 7;

export interface RendererSize {
  readonly width: number;
  readonly height: number;
}

export interface GraphicsRenderContext {
  readonly width: number;
  readonly height: number;

  drawCircle(
    x: number,
    y: number,
    radius: number,
    color: string,
    alpha?: number,
  ): void;

  /**
   * Draws packed circle instances.
   * Each instance contains [x, y, radius, red, green, blue, alpha].
   * RGB and alpha values are normalized to the range 0..1.
   */
  drawCircles(instances: Float32Array, count: number): void;

  drawLine(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    color: string,
    lineWidth?: number,
    alpha?: number,
  ): void;
}

export interface GraphicsRenderer {
  readonly backend: GraphicsBackend;
  readonly isInitialized: boolean;

  initialize(canvas: HTMLCanvasElement): void;

  resize(width: number, height: number, pixelRatio?: number): void;

  clear(): void;

  getRenderContext(): GraphicsRenderContext;

  dispose(): void;
}