import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Engine } from "./engine/core/Engine";
import { CanvasRenderer } from "./engine/graphics/CanvasRenderer";
import { WorldManager } from "./engine/world/WorldManager";
import { defaultWorlds } from "./engine/world/defaultWorlds";

import "./App.css";

type ApplicationStatus = "INITIALIZING" | "ONLINE" | "PAUSED" | "ERROR";

function createStatusStore() {
  let status: ApplicationStatus = "INITIALIZING";
  const listeners = new Set<() => void>();

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },

    getSnapshot(): ApplicationStatus {
      return status;
    },

    set(nextStatus: ApplicationStatus): void {
      if (status === nextStatus) {
        return;
      }

      status = nextStatus;

      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [statusStore] = useState(createStatusStore);

  const engineStatus = useSyncExternalStore(
    statusStore.subscribe,
    statusStore.getSnapshot,
    statusStore.getSnapshot,
  );

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      statusStore.set("ERROR");
      return;
    }

    const renderer = new CanvasRenderer({
      clearColor: "#05060a",
      maxPixelRatio: 2,
    });

    const worldManager = new WorldManager();

    let engine: Engine | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let pausedByVisibility = false;

    const resizeCanvas = (): void => {
      if (!renderer.isInitialized) {
        return;
      }

      const bounds = canvas.getBoundingClientRect();

      const fallbackWidth = Math.max(
        1,
        Math.min(window.innerWidth * 0.48, 620),
      );

      const width = bounds.width || canvas.clientWidth || fallbackWidth;
      const height = bounds.height || canvas.clientHeight || width;

      renderer.resize(width, height, window.devicePixelRatio || 1);
    };

    const handleVisibilityChange = (): void => {
      if (!engine) {
        return;
      }

      if (document.hidden && engine.getState() === "running") {
        engine.pause();
        pausedByVisibility = true;
        statusStore.set("PAUSED");
        return;
      }

      if (
        !document.hidden &&
        pausedByVisibility &&
        engine.getState() === "paused"
      ) {
        engine.resume();
        pausedByVisibility = false;
        statusStore.set("ONLINE");
      }
    };

    try {
      for (const definition of defaultWorlds) {
        worldManager.register(definition);
      }

      worldManager.select("nebula");

      engine = new Engine({
        renderer,

        update: (deltaSeconds, timestamp) => {
          worldManager.update(deltaSeconds, timestamp);
        },

        render: (activeRenderer) => {
          const context = activeRenderer.getRenderContext?.();

          if (!context) {
            throw new Error(
              "The active renderer does not provide a render context.",
            );
          }

          worldManager.render(context);
        },

        onError: () => {
          pausedByVisibility = false;
          statusStore.set("ERROR");
        },
      });

      engine.initialize(canvas);

      resizeCanvas();

      window.addEventListener("resize", resizeCanvas);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resizeCanvas);
        resizeObserver.observe(canvas);
      }

      engine.start();
      statusStore.set("ONLINE");
    } catch {
      engine?.dispose();

      if (!engine) {
        renderer.dispose();
      }

      worldManager.dispose();
      statusStore.set("ERROR");
    }

    return () => {
      resizeObserver?.disconnect();

      window.removeEventListener("resize", resizeCanvas);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      engine?.dispose();
      worldManager.dispose();
    };
  }, [statusStore]);

  return (
    <main className="aether-app">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="AETHER home">
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span>AETHER</span>
        </a>

        <div className="system-status">
          <span
            className={`status-indicator status-${engineStatus.toLowerCase()}`}
          />
          SYSTEM {engineStatus}
        </div>

        <span className="version-label">EXPERIENCE 01</span>
      </header>

      <section className="hero-section" id="home">
        <div className="hero-content">
          <p className="eyebrow">INTERACTIVE GENERATIVE UNIVERSE</p>

          <h1>
            Explore the
            <br />
            <span>unseen.</span>
          </h1>

          <p className="hero-description">
            A living digital universe shaped by light, motion and interaction.
            An evolving canvas for generative art.
          </p>

          <div className="engine-state">
            <span className="engine-state-line" />
            <span>GRAPHICS ENGINE</span>
            <span
              className={`engine-state-value engine-state-${engineStatus.toLowerCase()}`}
              role="status"
              aria-live="polite"
            >
              {engineStatus}
            </span>
          </div>
        </div>

        <div className="visual-stage">
          <canvas
            ref={canvasRef}
            className="visual-canvas"
            role="img"
            aria-label="Animated NEBULA particle universe"
          >
            Your browser does not support Canvas 2D.
          </canvas>

          <div className="visual-label" aria-hidden="true">
            AETHER / 001
          </div>
        </div>

        <div className="hero-footer">
          <span>GENERATIVE ART EXPERIENCE</span>
          <span>BUILT FOR EXPLORATION</span>
        </div>
      </section>

      <footer className="footer">
        <span>© 2026 AETHER PROJECT</span>
        <span>AN INTERACTIVE DIGITAL UNIVERSE</span>
      </footer>
    </main>
  );
}

export default App;