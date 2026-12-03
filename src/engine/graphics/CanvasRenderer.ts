import type { CanvasRendererOptions } from "../types/graphics";

import {
  CIRCLE_INSTANCE_STRIDE,
  type GraphicsRenderContext,
  type GraphicsRenderer,
} from "./GraphicsBackend";

const DEFAULT_CLEAR_COLOR = "#05060a";
const DEFAULT_MAX_PIXEL_RATIO = 2;

export class CanvasRenderer implements GraphicsRenderer {
  readonly backend = "canvas2d" as const;

  private canvas: HTMLCanvasElement | null = null;
  private renderingContext: CanvasRenderingContext2D | null = null;

  private logicalWidth = 0;
  private logicalHeight = 0;

  private disposed = false;

  private readonly clearColor: string;
  private readonly maxPixelRatio: number;

  constructor(options: CanvasRendererOptions = {}) {
    this.clearColor = options.clearColor ?? DEFAULT_CLEAR_COLOR;

    const maxPixelRatio = options.maxPixelRatio ?? DEFAULT_MAX_PIXEL_RATIO;

    if (!Number.isFinite(maxPixelRatio) || maxPixelRatio <= 0) {
      throw new RangeError(
        "Maximum pixel ratio must be a positive finite number.",
      );
    }

    this.maxPixelRatio = maxPixelRatio;
  }

  get isInitialized(): boolean {
    return this.renderingContext !== null;
  }

  get width(): number {
    return this.logicalWidth;
  }

  get height(): number {
    return this.logicalHeight;
  }

  get context(): CanvasRenderingContext2D {
    this.assertInitialized();

    return this.renderingContext as CanvasRenderingContext2D;
  }

  getRenderContext(): GraphicsRenderContext {
    this.assertNotDisposed();
    this.assertInitialized();

    return this;
  }

  initialize(canvas: HTMLCanvasElement): void {
    this.assertNotDisposed();

    if (this.isInitialized) {
      throw new Error("Canvas renderer is already initialized.");
    }

    let context: CanvasRenderingContext2D | null;

    try {
      context = canvas.getContext("2d", { alpha: false });
    } catch {
      throw new Error("Failed to create a Canvas 2D rendering context.");
    }

    if (!context) {
      throw new Error("Canvas 2D is not supported by this environment.");
    }

    this.canvas = canvas;
    this.renderingContext = context;

    this.resize(canvas.width, canvas.height, 1);
  }

  resize(width: number, height: number, pixelRatio = 1): void {
    this.assertNotDisposed();
    this.assertInitialized();

    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < 0 ||
      height < 0
    ) {
      throw new RangeError(
        "Canvas dimensions must be finite non-negative numbers.",
      );
    }

    if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) {
      throw new RangeError("Pixel ratio must be a positive finite number.");
    }

    const effectivePixelRatio = Math.min(pixelRatio, this.maxPixelRatio);

    const canvas = this.canvas as HTMLCanvasElement;
    const context = this.context;

    this.logicalWidth = width;
    this.logicalHeight = height;

    canvas.width = Math.round(width * effectivePixelRatio);
    canvas.height = Math.round(height * effectivePixelRatio);

    context.setTransform(
      effectivePixelRatio,
      0,
      0,
      effectivePixelRatio,
      0,
      0,
    );
  }

  clear(): void {
    this.assertNotDisposed();

    const context = this.context;

    context.clearRect(0, 0, this.logicalWidth, this.logicalHeight);

    context.fillStyle = this.clearColor;

    context.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
  }

  drawCircle(
    x: number,
    y: number,
    radius: number,
    color: string,
    alpha = 1,
  ): void {
    this.assertNotDisposed();

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(radius) ||
      radius < 0
    ) {
      throw new RangeError("Circle coordinates and radius must be valid.");
    }

    if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) {
      throw new RangeError("Alpha must be between 0 and 1.");
    }

    const context = this.context;

    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.globalAlpha = alpha;
    context.fill();
    context.globalAlpha = 1;
  }

  drawCircles(instances: Float32Array, count: number): void {
    this.assertNotDisposed();

    if (
      !Number.isInteger(count) ||
      count < 0 ||
      instances.length < count * CIRCLE_INSTANCE_STRIDE
    ) {
      throw new RangeError("Circle instance data or count is invalid.");
    }

    const context = this.context;

    for (let index = 0; index < count; index += 1) {
      const offset = index * CIRCLE_INSTANCE_STRIDE;

      const x = instances[offset];
      const y = instances[offset + 1];
      const radius = instances[offset + 2];
      const red = instances[offset + 3];
      const green = instances[offset + 4];
      const blue = instances[offset + 5];
      const alpha = instances[offset + 6];

      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(radius) ||
        radius < 0 ||
        !Number.isFinite(red) ||
        !Number.isFinite(green) ||
        !Number.isFinite(blue) ||
        !Number.isFinite(alpha) ||
        red < 0 || red > 1 ||
        green < 0 || green > 1 ||
        blue < 0 || blue > 1 ||
        alpha < 0 || alpha > 1
      ) {
        throw new RangeError("Circle instance values are invalid.");
      }

      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle =
        `rgb(${red * 255} ${green * 255} ${blue * 255})`;
      context.globalAlpha = alpha;

      try {
        context.fill();
      } finally {
        context.globalAlpha = 1;
      }
    }
  }

  drawLine(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    color: string,
    lineWidth = 1,
    alpha = 1,
  ): void {
    this.assertNotDisposed();

    if (
      !Number.isFinite(startX) ||
      !Number.isFinite(startY) ||
      !Number.isFinite(endX) ||
      !Number.isFinite(endY) ||
      !Number.isFinite(lineWidth) ||
      lineWidth <= 0
    ) {
      throw new RangeError("Line coordinates and width must be valid.");
    }

    if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) {
      throw new RangeError("Alpha must be between 0 and 1.");
    }

    const context = this.context;

    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(endX, endY);
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.globalAlpha = alpha;
    context.stroke();
    context.globalAlpha = 1;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.renderingContext = null;
    this.canvas = null;

    this.logicalWidth = 0;
    this.logicalHeight = 0;

    this.disposed = true;
  }

  private assertInitialized(): void {
    if (!this.isInitialized) {
      throw new Error("Canvas renderer has not been initialized.");
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("Canvas renderer has been disposed.");
    }
  }
}