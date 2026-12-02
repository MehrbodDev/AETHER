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
});
