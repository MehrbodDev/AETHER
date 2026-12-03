import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { WorldManager } from "../../engine/world/WorldManager";

function createCanvasContext(): CanvasRenderingContext2D {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    globalAlpha: 1,
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;
}

function createPointerEvent(
  type: string,
  options: {
    readonly clientX?: number;
    readonly clientY?: number;
    readonly pointerId?: number;
    readonly pointerType?: string;
  } = {},
): Event {
  const event = new Event(type, { bubbles: true });

  Object.defineProperties(event, {
    clientX: { value: options.clientX ?? 0 },
    clientY: { value: options.clientY ?? 0 },
    pointerId: { value: options.pointerId ?? 1 },
    pointerType: { value: options.pointerType ?? "mouse" },
  });

  return event;
}

describe("AETHER application", () => {
  let animationFrameId: number;
  let animationCallbacks: Map<number, FrameRequestCallback>;
  let setPointerSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    animationFrameId = 0;
    animationCallbacks = new Map();

    const context = createCanvasContext();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      ((contextId: string) =>
        contextId === "2d" ? context : null) as never,
    );

    vi.stubGlobal(
      "requestAnimationFrame",
      (callback: FrameRequestCallback): number => {
        animationFrameId += 1;
        animationCallbacks.set(animationFrameId, callback);
        return animationFrameId;
      },
    );

    vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
      animationCallbacks.delete(handle);
    });

    setPointerSpy = vi
      .spyOn(WorldManager.prototype, "setPointer")
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    animationCallbacks.clear();
  });

  it("renders the main experience heading", () => {
    render(<App />);

    const heading = screen.getByRole("heading", { level: 1 });

    expect(heading).toBeInTheDocument();
    expect(heading).toHaveTextContent(/Explore the\s*unseen\./i);
  });

  it("mounts the NEBULA canvas and starts the graphics engine", () => {
    render(<App />);

    expect(
      screen.getByRole("img", {
        name: /Interactive NEBULA particle universe/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("GRAPHICS ENGINE")).toBeInTheDocument();
    expect(screen.getByText("ONLINE", { selector: 'span[role="status"]' })).toBeInTheDocument();
    expect(animationCallbacks.size).toBe(1);
  });

  it("forwards mouse coordinates relative to the canvas", () => {
    render(<App />);

    const canvas = screen.getByRole("img", {
      name: /Interactive NEBULA particle universe/i,
    });

    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 50,
      right: 500,
      bottom: 350,
      width: 400,
      height: 300,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    } as DOMRect);

    canvas.dispatchEvent(
      createPointerEvent("pointermove", {
        clientX: 160,
        clientY: 90,
        pointerType: "mouse",
      }),
    );

    expect(setPointerSpy).toHaveBeenLastCalledWith({
      x: 60,
      y: 40,
    });
  });

  it("clears pointer influence when the pointer leaves the canvas", () => {
    render(<App />);

    const canvas = screen.getByRole("img", {
      name: /Interactive NEBULA particle universe/i,
    });

    canvas.dispatchEvent(
      createPointerEvent("pointermove", {
        clientX: 100,
        clientY: 100,
        pointerType: "mouse",
      }),
    );

    canvas.dispatchEvent(
      createPointerEvent("pointerleave", {
        pointerType: "mouse",
      }),
    );

    expect(setPointerSpy).toHaveBeenLastCalledWith(null);
  });

  it("tracks the active touch pointer and clears it on release", () => {
    render(<App />);

    const canvas = screen.getByRole("img", {
      name: /Interactive NEBULA particle universe/i,
    });

    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 400,
      bottom: 300,
      width: 400,
      height: 300,
      toJSON: () => ({}),
    } as DOMRect);

    canvas.dispatchEvent(
      createPointerEvent("pointerdown", {
        clientX: 120,
        clientY: 140,
        pointerId: 7,
        pointerType: "touch",
      }),
    );

    expect(setPointerSpy).toHaveBeenLastCalledWith({
      x: 120,
      y: 140,
    });

    const callsBeforeOtherTouch = setPointerSpy.mock.calls.length;

    canvas.dispatchEvent(
      createPointerEvent("pointermove", {
        clientX: 200,
        clientY: 200,
        pointerId: 8,
        pointerType: "touch",
      }),
    );

    expect(setPointerSpy).toHaveBeenCalledTimes(callsBeforeOtherTouch);

    canvas.dispatchEvent(
      createPointerEvent("pointermove", {
        clientX: 150,
        clientY: 160,
        pointerId: 7,
        pointerType: "touch",
      }),
    );

    expect(setPointerSpy).toHaveBeenLastCalledWith({
      x: 150,
      y: 160,
    });

    canvas.dispatchEvent(
      createPointerEvent("pointerup", {
        pointerId: 7,
        pointerType: "touch",
      }),
    );

    expect(setPointerSpy).toHaveBeenLastCalledWith(null);
  });

  it("clears pointer influence when the window loses focus", () => {
    render(<App />);

    const canvas = screen.getByRole("img", {
      name: /Interactive NEBULA particle universe/i,
    });

    canvas.dispatchEvent(
      createPointerEvent("pointermove", {
        clientX: 100,
        clientY: 100,
        pointerType: "mouse",
      }),
    );

    window.dispatchEvent(new Event("blur"));

    expect(setPointerSpy).toHaveBeenLastCalledWith(null);
  });

  it("cleans up the animation frame when the application unmounts", () => {
    const { unmount } = render(<App />);

    expect(animationCallbacks.size).toBe(1);

    unmount();

    expect(animationCallbacks.size).toBe(0);
  });
});