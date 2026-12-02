export type GraphicsBackend = "webgl2" | "canvas2d";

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

  getRenderContext?(): GraphicsRenderContext;

  dispose(): void;
}