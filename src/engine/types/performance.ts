export type PerformanceStatus = "warming" | "good" | "degraded" | "critical";

export interface PerformanceSnapshot {
  readonly fps: number;
  readonly frameTimeMs: number;
  readonly averageFrameTimeMs: number;
  readonly frameCount: number;
  readonly targetFps: number;
  readonly status: PerformanceStatus;
}

export interface PerformanceMonitorOptions {
  sampleSize?: number;
  targetFps?: number;
  degradedFps?: number;
  criticalFps?: number;
}

export type PerformanceListener = (
  snapshot: Readonly<PerformanceSnapshot>,
) => void;
