import type {
  PerformanceListener,
  PerformanceMonitorOptions,
  PerformanceSnapshot,
  PerformanceStatus,
} from "../types/performance";

const DEFAULT_OPTIONS = {
  sampleSize: 60,
  targetFps: 60,
  degradedFps: 45,
  criticalFps: 30,
} as const;

export class PerformanceMonitor {
  private readonly sampleSize: number;

  private readonly targetFps: number;

  private readonly criticalFps: number;

  private readonly frameTimes: number[] = [];

  private readonly listeners = new Set<PerformanceListener>();

  private lastTimestamp: number | null = null;

  private totalFrameTime = 0;

  private frameCount = 0;

  private disposed = false;

  private snapshot: Readonly<PerformanceSnapshot>;

  constructor(options: PerformanceMonitorOptions = {}) {
    const config = {
      ...DEFAULT_OPTIONS,
      ...options,
    };

    this.validateOptions(config);

    this.sampleSize = config.sampleSize;
    this.targetFps = config.targetFps;
    this.criticalFps = config.criticalFps;

    this.snapshot = this.createSnapshot(0, 0, 0, "warming");
  }

  recordFrame(timestampMs: number): Readonly<PerformanceSnapshot> {
    this.assertNotDisposed();

    if (!Number.isFinite(timestampMs) || timestampMs < 0) {
      throw new RangeError(
        "Frame timestamp must be a finite non-negative number.",
      );
    }

    if (this.lastTimestamp !== null && timestampMs < this.lastTimestamp) {
      throw new RangeError("Frame timestamp cannot move backwards.");
    }

    this.frameCount++;

    let frameTimeMs = 0;

    if (this.lastTimestamp !== null) {
      frameTimeMs = timestampMs - this.lastTimestamp;

      if (frameTimeMs > 0) {
        this.addSample(frameTimeMs);
      }
    }

    this.lastTimestamp = timestampMs;

    const averageFrameTimeMs =
      this.frameTimes.length > 0
        ? this.totalFrameTime / this.frameTimes.length
        : 0;

    const fps = averageFrameTimeMs > 0 ? 1000 / averageFrameTimeMs : 0;

    const status = this.getStatus(fps);

    this.snapshot = this.createSnapshot(
      fps,
      frameTimeMs,
      averageFrameTimeMs,
      status,
    );

    this.notifyListeners();

    return this.snapshot;
  }

  getSnapshot(): Readonly<PerformanceSnapshot> {
    this.assertNotDisposed();

    return this.snapshot;
  }

  subscribe(listener: PerformanceListener): () => void {
    this.assertNotDisposed();

    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  reset(): void {
    this.assertNotDisposed();

    this.frameTimes.length = 0;
    this.totalFrameTime = 0;
    this.frameCount = 0;
    this.lastTimestamp = null;

    this.snapshot = this.createSnapshot(0, 0, 0, "warming");

    this.notifyListeners();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;

    this.frameTimes.length = 0;
    this.totalFrameTime = 0;
    this.listeners.clear();
    this.lastTimestamp = null;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  private addSample(frameTimeMs: number): void {
    this.frameTimes.push(frameTimeMs);
    this.totalFrameTime += frameTimeMs;

    if (this.frameTimes.length > this.sampleSize) {
      const removedSample = this.frameTimes.shift();

      if (removedSample !== undefined) {
        this.totalFrameTime -= removedSample;
      }
    }
  }

  private getStatus(fps: number): PerformanceStatus {
    if (this.frameTimes.length === 0) {
      return "warming";
    }

    if (fps >= this.targetFps) {
      return "good";
    }

    if (fps >= this.criticalFps) {
      return "degraded";
    }

    return "critical";
  }

  private createSnapshot(
    fps: number,
    frameTimeMs: number,
    averageFrameTimeMs: number,
    status: PerformanceStatus,
  ): Readonly<PerformanceSnapshot> {
    return Object.freeze({
      fps,
      frameTimeMs,
      averageFrameTimeMs,
      frameCount: this.frameCount,
      targetFps: this.targetFps,
      status,
    });
  }

  private notifyListeners(): void {
    for (const listener of [...this.listeners]) {
      listener(this.snapshot);
    }
  }

  private validateOptions(options: Required<PerformanceMonitorOptions>): void {
    if (
      !Number.isInteger(options.sampleSize) ||
      options.sampleSize < 1 ||
      options.sampleSize > 1000
    ) {
      throw new RangeError(
        "Sample size must be an integer between 1 and 1000.",
      );
    }

    if (!Number.isFinite(options.targetFps) || options.targetFps <= 0) {
      throw new RangeError("Target FPS must be a positive finite number.");
    }

    if (
      !Number.isFinite(options.degradedFps) ||
      !Number.isFinite(options.criticalFps) ||
      options.criticalFps <= 0 ||
      options.degradedFps <= options.criticalFps ||
      options.degradedFps > options.targetFps
    ) {
      throw new RangeError(
        "FPS thresholds must satisfy: 0 < critical < degraded <= target.",
      );
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("PerformanceMonitor has been disposed.");
    }
  }
}
