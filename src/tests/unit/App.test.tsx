import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../../App";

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

describe("AETHER application", () => {
  let animationFrameId: number;
  let animationCallbacks: Map<number, FrameRequestCallback>;

  beforeEach(() => {
    animationFrameId = 0;
    animationCallbacks = new Map();

    const context = createCanvasContext();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context as never,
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
        name: "Animated NEBULA particle universe",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("GRAPHICS ENGINE")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("ONLINE");
    expect(animationCallbacks.size).toBe(1);
  });

  it("cleans up the animation frame when the application unmounts", () => {
    const { unmount } = render(<App />);

    expect(animationCallbacks.size).toBe(1);

    unmount();

    expect(animationCallbacks.size).toBe(0);
  });
});