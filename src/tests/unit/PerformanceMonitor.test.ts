import { describe, expect, it, vi } from "vitest";
import { PerformanceMonitor } from "../../engine/core/PerformanceMonitor";

describe("PerformanceMonitor", () => {
  it("starts with an empty snapshot", () => {
    const monitor = new PerformanceMonitor();

    expect(monitor.getSnapshot()).toEqual({
      fps: 0,
      frameTimeMs: 0,
      averageFrameTimeMs: 0,
      frameCount: 0,
      targetFps: 60,
      status: "warming",
    });
  });

  it("records the first frame without calculating FPS", () => {
    const monitor = new PerformanceMonitor();

    const snapshot = monitor.recordFrame(100);

    expect(snapshot.fps).toBe(0);
    expect(snapshot.frameTimeMs).toBe(0);
    expect(snapshot.status).toBe("warming");
  });

  it("calculates frame time correctly", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(100);
    const snapshot = monitor.recordFrame(116);

    expect(snapshot.frameTimeMs).toBe(16);
  });

  it("calculates FPS correctly", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(0);
    const snapshot = monitor.recordFrame(20);

    expect(snapshot.fps).toBe(50);
  });

  it("counts recorded frames", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(0);
    monitor.recordFrame(16);
    monitor.recordFrame(32);
    monitor.recordFrame(48);

    expect(monitor.getSnapshot().frameCount).toBe(4);
  });

  it("classifies good performance", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(0);

    const snapshot = monitor.recordFrame(16);

    expect(snapshot.status).toBe("good");
  });

  it("classifies degraded performance", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(0);

    const snapshot = monitor.recordFrame(20);

    expect(snapshot.status).toBe("degraded");
  });

  it("classifies critical performance", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(0);

    const snapshot = monitor.recordFrame(40);

    expect(snapshot.status).toBe("critical");
  });

  it("uses the configured degraded FPS threshold", () => {
    const monitor = new PerformanceMonitor({
      targetFps: 60,
      degradedFps: 50,
    });

    monitor.recordFrame(0);

    const snapshot = monitor.recordFrame(22);

    expect(snapshot.fps).toBeCloseTo(45.45, 1);
    expect(snapshot.status).toBe("critical");
  });

  it("classifies FPS at the degraded threshold correctly", () => {
    const monitor = new PerformanceMonitor({
      targetFps: 60,
      degradedFps: 50,
    });

    monitor.recordFrame(0);

    const snapshot = monitor.recordFrame(20);

    expect(snapshot.fps).toBe(50);
    expect(snapshot.status).toBe("degraded");
  });

  it("uses a configurable sample size", () => {
    const monitor = new PerformanceMonitor({
      sampleSize: 2,
    });

    monitor.recordFrame(0);
    monitor.recordFrame(10);
    monitor.recordFrame(30);
    const snapshot = monitor.recordFrame(60);

    expect(snapshot.averageFrameTimeMs).toBe(25);
    expect(snapshot.fps).toBeCloseTo(40, 5);
  });

  it("removes old samples when the sample limit is reached", () => {
    const monitor = new PerformanceMonitor({
      sampleSize: 2,
    });

    monitor.recordFrame(0);
    monitor.recordFrame(10);
    monitor.recordFrame(20);
    monitor.recordFrame(50);

    expect(monitor.getSnapshot().averageFrameTimeMs).toBe(20);
  });

  it("ignores zero-duration samples", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(100);
    monitor.recordFrame(100);

    expect(monitor.getSnapshot().status).toBe("warming");
  });

  it("rejects negative timestamps", () => {
    const monitor = new PerformanceMonitor();

    expect(() => monitor.recordFrame(-1)).toThrow(RangeError);
  });

  it("rejects non-finite timestamps", () => {
    const monitor = new PerformanceMonitor();

    expect(() => monitor.recordFrame(Number.NaN)).toThrow(RangeError);
    expect(() => monitor.recordFrame(Number.POSITIVE_INFINITY)).toThrow(
      RangeError,
    );
  });

  it("rejects timestamps that move backwards", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(100);

    expect(() => monitor.recordFrame(90)).toThrow(RangeError);
  });

  it("returns immutable snapshots", () => {
    const monitor = new PerformanceMonitor();

    const snapshot = monitor.recordFrame(100);

    expect(Object.isFrozen(snapshot)).toBe(true);
  });

  it("notifies listeners when a frame is recorded", () => {
    const monitor = new PerformanceMonitor();
    const listener = vi.fn();

    monitor.subscribe(listener);
    monitor.recordFrame(100);

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(monitor.getSnapshot());
  });

  it("stops notifying after unsubscribe", () => {
    const monitor = new PerformanceMonitor();
    const listener = vi.fn();

    const unsubscribe = monitor.subscribe(listener);

    unsubscribe();
    monitor.recordFrame(100);

    expect(listener).not.toHaveBeenCalled();
  });

  it("resets all performance measurements", () => {
    const monitor = new PerformanceMonitor();

    monitor.recordFrame(100);
    monitor.recordFrame(116);
    monitor.recordFrame(132);

    monitor.reset();

    expect(monitor.getSnapshot()).toEqual({
      fps: 0,
      frameTimeMs: 0,
      averageFrameTimeMs: 0,
      frameCount: 0,
      targetFps: 60,
      status: "warming",
    });
  });

  it("notifies listeners after reset", () => {
    const monitor = new PerformanceMonitor();
    const listener = vi.fn();

    monitor.subscribe(listener);
    monitor.recordFrame(100);

    listener.mockClear();
    monitor.reset();

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(monitor.getSnapshot());
  });

  it("rejects invalid sample sizes", () => {
    expect(() => new PerformanceMonitor({ sampleSize: 0 })).toThrow(RangeError);

    expect(() => new PerformanceMonitor({ sampleSize: 1001 })).toThrow(
      RangeError,
    );
  });

  it("rejects invalid FPS thresholds", () => {
    expect(() => new PerformanceMonitor({ targetFps: 0 })).toThrow(RangeError);

    expect(() => new PerformanceMonitor({ degradedFps: 0 })).toThrow(
      RangeError,
    );

    expect(
      () =>
        new PerformanceMonitor({
          targetFps: 60,
          degradedFps: 60,
        }),
    ).toThrow(RangeError);

    expect(
      () =>
        new PerformanceMonitor({
          targetFps: 60,
          degradedFps: 61,
        }),
    ).toThrow(RangeError);
  });

  it("disposes safely and idempotently", () => {
    const monitor = new PerformanceMonitor();

    monitor.dispose();
    monitor.dispose();

    expect(monitor.isDisposed()).toBe(true);
  });

  it("rejects operations after disposal", () => {
    const monitor = new PerformanceMonitor();

    monitor.dispose();

    expect(() => monitor.recordFrame(100)).toThrow();
    expect(() => monitor.getSnapshot()).toThrow();
    expect(() => monitor.reset()).toThrow();
    expect(() => monitor.subscribe(vi.fn())).toThrow();
  });
});