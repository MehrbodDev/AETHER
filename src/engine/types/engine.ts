import type { GraphicsRenderer } from "../graphics/GraphicsBackend";
import type { PerformanceMonitorOptions } from "./performance";

export type EngineStatus =
  | "idle"
  | "initialized"
  | "running"
  | "paused"
  | "stopped"
  | "disposed";

export type FrameCallback = (timestamp: number) => void;

export interface FrameScheduler {
  request(callback: FrameCallback): number;
  cancel(handle: number): void;
}

export type EngineRenderCallback = (
  renderer: GraphicsRenderer,
  deltaSeconds: number,
  timestamp: number,
) => void;

export interface EngineOptions {
  update: (deltaSeconds: number, timestamp: number) => void;
  render?: EngineRenderCallback;
  renderer?: GraphicsRenderer;
  scheduler?: FrameScheduler;
  maxDeltaSeconds?: number;
  performanceMonitor?: PerformanceMonitorOptions;
  onError?: (error: unknown) => void;
}
