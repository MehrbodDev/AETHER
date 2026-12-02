import { describe, expect, it, vi } from "vitest";

import { Engine } from "../../engine/core/Engine";

import type { FrameCallback, FrameScheduler } from "../../engine/types/engine";

class TestScheduler implements FrameScheduler {
  private nextHandle = 1;
  private readonly callbacks = new Map<number, FrameCallback>();

  request(callback: FrameCallback): number {
    const handle = this.nextHandle++;

    this.callbacks.set(handle, callback);

    return handle;
  }

  cancel(handle: number): void {
    this.callbacks.delete(handle);
  }

  step(timestamp: number): void {
    const entry = this.callbacks.entries().next().value as
      | [number, FrameCallback]
      | undefined;

    if (!entry) {
      return;
    }

    const [handle, callback] = entry;

    this.callbacks.delete(handle);
    callback(timestamp);
  }

  get pendingCount(): number {
    return this.callbacks.size;
  }
}

describe("Engine", () => {
  it("starts in idle state", () => {
    const engine = new Engine({
      update: vi.fn(),
      scheduler: new TestScheduler(),
    });

    expect(engine.getState()).toBe("idle");
  });

  it("initializes and starts correctly", () => {
    const engine = new Engine({
      update: vi.fn(),
      scheduler: new TestScheduler(),
    });

    engine.initialize();

    expect(engine.getState()).toBe("initialized");

    engine.start();

    expect(engine.getState()).toBe("running");
  });

  it("rejects invalid state transitions", () => {
    const engine = new Engine({
      update: vi.fn(),
      scheduler: new TestScheduler(),
    });

    expect(() => engine.start()).toThrow();
    expect(() => engine.pause()).toThrow();
    expect(() => engine.resume()).toThrow();
  });

  it("executes updates using frame delta time", () => {
    const scheduler = new TestScheduler();
    const update = vi.fn();

    const engine = new Engine({
      update,
      scheduler,
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);
    scheduler.step(1016);

    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenNthCalledWith(1, 0, 1000);
    expect(update).toHaveBeenNthCalledWith(2, 0.016, 1016);
  });

  it("clamps large frame delta values", () => {
    const scheduler = new TestScheduler();
    const update = vi.fn();

    const engine = new Engine({
      update,
      scheduler,
      maxDeltaSeconds: 0.05,
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);
    scheduler.step(2000);

    expect(update).toHaveBeenLastCalledWith(0.05, 2000);
  });

  it("pauses and resumes without duplicate frame loops", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    engine.initialize();
    engine.start();

    expect(scheduler.pendingCount).toBe(1);

    engine.pause();

    expect(engine.getState()).toBe("paused");
    expect(scheduler.pendingCount).toBe(0);

    engine.resume();

    expect(engine.getState()).toBe("running");
    expect(scheduler.pendingCount).toBe(1);
  });

  it("stops and cancels scheduled frames", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    engine.initialize();
    engine.start();
    engine.stop();

    expect(engine.getState()).toBe("stopped");
    expect(scheduler.pendingCount).toBe(0);
  });

  it("disposes idempotently", () => {
    const engine = new Engine({
      update: vi.fn(),
      scheduler: new TestScheduler(),
    });

    engine.initialize();
    engine.start();
    engine.dispose();
    engine.dispose();

    expect(engine.getState()).toBe("disposed");
  });

  it("rejects operations after disposal", () => {
    const engine = new Engine({
      update: vi.fn(),
      scheduler: new TestScheduler(),
    });

    engine.dispose();

    expect(() => engine.initialize()).toThrow();
    expect(() => engine.start()).toThrow();
  });

  it("handles update errors and stops the engine", () => {
    const scheduler = new TestScheduler();
    const error = new Error("Update failed");
    const onError = vi.fn();

    const engine = new Engine({
      update: () => {
        throw error;
      },
      scheduler,
      onError,
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);

    expect(onError).toHaveBeenCalledWith(error);
    expect(engine.getState()).toBe("stopped");
    expect(scheduler.pendingCount).toBe(0);
  });

  it("rejects invalid maximum delta values", () => {
    expect(
      () =>
        new Engine({
          update: vi.fn(),
          maxDeltaSeconds: 0,
        }),
    ).toThrow(RangeError);
  });

  it("starts with a warming performance snapshot", () => {
    const engine = new Engine({
      update: vi.fn(),
      scheduler: new TestScheduler(),
    });

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      fps: 0,
      frameTimeMs: 0,
      averageFrameTimeMs: 0,
      frameCount: 0,
      targetFps: 60,
      status: "warming",
    });
  });

  it("records frame performance through the engine loop", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      fps: 0,
      frameTimeMs: 0,
      frameCount: 1,
      status: "warming",
    });

    scheduler.step(1016);

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      fps: 62.5,
      frameTimeMs: 16,
      averageFrameTimeMs: 16,
      frameCount: 2,
      status: "good",
    });
  });

  it("publishes performance snapshots to subscribers", () => {
    const scheduler = new TestScheduler();
    const listener = vi.fn();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    const unsubscribe = engine.subscribePerformance(listener);

    engine.initialize();
    engine.start();

    scheduler.step(1000);
    scheduler.step(1016);

    expect(listener).toHaveBeenCalled();
    expect(listener).toHaveBeenLastCalledWith(engine.getPerformanceSnapshot());

    unsubscribe();

    listener.mockClear();

    scheduler.step(1032);

    expect(listener).not.toHaveBeenCalled();
  });

  it("uses custom performance monitor options", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
      performanceMonitor: {
        sampleSize: 2,
        targetFps: 120,
        degradedFps: 60,
      },
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);
    scheduler.step(1016);

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      targetFps: 120,
      fps: 62.5,
      status: "degraded",
    });
  });

  it("resets performance measurements when paused", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);
    scheduler.step(1016);

    expect(engine.getPerformanceSnapshot().frameCount).toBe(2);

    engine.pause();

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      fps: 0,
      frameTimeMs: 0,
      frameCount: 0,
      status: "warming",
    });
  });

  it("starts a fresh performance measurement after resume", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    engine.initialize();
    engine.start();

    scheduler.step(1000);
    scheduler.step(1016);

    engine.pause();
    engine.resume();

    scheduler.step(5000);

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      fps: 0,
      frameTimeMs: 0,
      frameCount: 1,
      status: "warming",
    });

    scheduler.step(5016);

    expect(engine.getPerformanceSnapshot()).toMatchObject({
      fps: 62.5,
      frameTimeMs: 16,
      frameCount: 2,
      status: "good",
    });
  });

  it("disposes the performance monitor with the engine", () => {
    const scheduler = new TestScheduler();

    const engine = new Engine({
      update: vi.fn(),
      scheduler,
    });

    engine.initialize();
    engine.start();
    engine.dispose();

    expect(() => engine.getPerformanceSnapshot()).toThrow(
      "PerformanceMonitor has been disposed.",
    );

    expect(() => engine.subscribePerformance(vi.fn())).toThrow(
      "PerformanceMonitor has been disposed.",
    );
  });
});
