import type {
  EngineOptions,
  EngineStatus,
  FrameCallback,
  FrameScheduler,
} from "../types/engine";

import type { GraphicsRenderer } from "../graphics/GraphicsBackend";

const browserScheduler: FrameScheduler = {
  request(callback: FrameCallback): number {
    return requestAnimationFrame(callback);
  },

  cancel(handle: number): void {
    cancelAnimationFrame(handle);
  },
};

export class Engine {
  private status: EngineStatus = "idle";
  private frameHandle: number | null = null;
  private lastTimestamp: number | null = null;

  private readonly scheduler: FrameScheduler;
  private readonly updateCallback: EngineOptions["update"];
  private readonly renderCallback: EngineOptions["render"];
  private readonly renderer?: GraphicsRenderer;
  private readonly maxDeltaSeconds: number;
  private readonly onError?: EngineOptions["onError"];

  constructor(options: EngineOptions) {
    this.scheduler = options.scheduler ?? browserScheduler;
    this.updateCallback = options.update;
    this.renderCallback = options.render;
    this.renderer = options.renderer;
    this.maxDeltaSeconds = options.maxDeltaSeconds ?? 0.05;
    this.onError = options.onError;

    if (!Number.isFinite(this.maxDeltaSeconds) || this.maxDeltaSeconds <= 0) {
      throw new RangeError("maxDeltaSeconds must be a positive finite number.");
    }

    if (this.renderCallback && !this.renderer) {
      throw new Error(
        "A renderer is required when a render callback is provided.",
      );
    }
  }

  getState(): EngineStatus {
    return this.status;
  }

  initialize(canvas?: HTMLCanvasElement): void {
    this.assertNotDisposed();

    if (this.status !== "idle" && this.status !== "stopped") {
      throw new Error(`Cannot initialize engine from "${this.status}" state.`);
    }

    this.cancelScheduledFrame();
    this.lastTimestamp = null;

    if (this.renderer && !this.renderer.isInitialized) {
      if (!canvas) {
        throw new Error(
          "A canvas element is required to initialize the renderer.",
        );
      }

      this.renderer.initialize(canvas);
    }

    this.status = "initialized";
  }

  start(): void {
    if (this.status !== "initialized") {
      throw new Error(`Cannot start engine from "${this.status}" state.`);
    }

    this.status = "running";
    this.lastTimestamp = null;
    this.scheduleNextFrame();
  }

  pause(): void {
    if (this.status !== "running") {
      throw new Error(`Cannot pause engine from "${this.status}" state.`);
    }

    this.cancelScheduledFrame();
    this.lastTimestamp = null;
    this.status = "paused";
  }

  resume(): void {
    if (this.status !== "paused") {
      throw new Error(`Cannot resume engine from "${this.status}" state.`);
    }

    this.status = "running";
    this.lastTimestamp = null;
    this.scheduleNextFrame();
  }

  stop(): void {
    this.assertNotDisposed();

    if (this.status === "stopped") {
      return;
    }

    this.cancelScheduledFrame();
    this.lastTimestamp = null;
    this.status = "stopped";
  }

  dispose(): void {
    if (this.status === "disposed") {
      return;
    }

    this.cancelScheduledFrame();
    this.lastTimestamp = null;
    this.status = "disposed";

    this.renderer?.dispose();
  }

  private scheduleNextFrame(): void {
    if (this.status !== "running" || this.frameHandle !== null) {
      return;
    }

    this.frameHandle = this.scheduler.request(this.handleFrame);
  }

  private readonly handleFrame: FrameCallback = (timestamp) => {
    this.frameHandle = null;

    if (this.status !== "running") {
      return;
    }

    const deltaSeconds =
      this.lastTimestamp === null
        ? 0
        : Math.min(
            Math.max((timestamp - this.lastTimestamp) / 1000, 0),
            this.maxDeltaSeconds,
          );

    this.lastTimestamp = timestamp;

    try {
      this.updateCallback(deltaSeconds, timestamp);

      if (this.renderer) {
        this.renderer.clear();

        this.renderCallback?.(this.renderer, deltaSeconds, timestamp);
      }
    } catch (error) {
      this.cancelScheduledFrame();
      this.lastTimestamp = null;
      this.status = "stopped";

      if (this.onError) {
        this.onError(error);
        return;
      }

      throw error;
    }

    this.scheduleNextFrame();
  };

  private cancelScheduledFrame(): void {
    if (this.frameHandle === null) {
      return;
    }

    this.scheduler.cancel(this.frameHandle);
    this.frameHandle = null;
  }

  private assertNotDisposed(): void {
    if (this.status === "disposed") {
      throw new Error("Engine has already been disposed.");
    }
  }
}
