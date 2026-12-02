import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Engine } from "./engine/core/Engine";
import { SettingsStore } from "./engine/core/SettingsStore";
import { CanvasRenderer } from "./engine/graphics/CanvasRenderer";
import {
  COLOR_PALETTES,
  GRAPHICS_QUALITIES,
  type ColorPalette,
  type GraphicsQuality,
} from "./engine/types/settings";
import { WorldManager } from "./engine/world/WorldManager";
import { defaultWorlds } from "./engine/world/defaultWorlds";
import type { PerformanceSnapshot } from "./engine/types/performance";

import "./App.css";

type ApplicationStatus = "INITIALIZING" | "ONLINE" | "PAUSED" | "ERROR";

const PALETTE_LABELS: Record<ColorPalette, string> = {
  nebula: "NEBULA",
  aurora: "AURORA",
  monochrome: "MONOCHROME",
  solar: "SOLAR",
};

const GRAPHICS_PIXEL_RATIO_CAPS: Record<GraphicsQuality, number> = {
  auto: 2,
  low: 1,
  medium: 1.5,
  high: 2,
};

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
  const engineRef = useRef<Engine | null>(null);
  const pausedByVisibilityRef = useRef(false);

  const [statusStore] = useState(createStatusStore);
  const [settingsStore] = useState(() => new SettingsStore());
  const [performanceSnapshot, setPerformanceSnapshot] =
    useState<Readonly<PerformanceSnapshot>>({
      fps: 0,
      frameTimeMs: 0,
      averageFrameTimeMs: 0,
      frameCount: 0,
      targetFps: 60,
      status: "warming",
    });

  const engineStatus = useSyncExternalStore(
    statusStore.subscribe,
    statusStore.getSnapshot,
    statusStore.getSnapshot,
  );

  const subscribeToSettings = useCallback(
    (listener: () => void) =>
      settingsStore.subscribe(() => {
        listener();
      }),
    [settingsStore],
  );

  const getSettingsSnapshot = useCallback(
    () => settingsStore.getSnapshot(),
    [settingsStore],
  );

  const settings = useSyncExternalStore(
    subscribeToSettings,
    getSettingsSnapshot,
    getSettingsSnapshot,
  );

  const toggleEngine = (): void => {
    const engine = engineRef.current;

    if (!engine || engineStatus === "ERROR") {
      return;
    }

    if (engine.getState() === "running") {
      engine.pause();
      pausedByVisibilityRef.current = false;
      statusStore.set("PAUSED");
      return;
    }

    if (engine.getState() === "paused" && !document.hidden) {
      engine.resume();
      pausedByVisibilityRef.current = false;
      statusStore.set("ONLINE");
    }
  };

  const resetSettings = (): void => {
    settingsStore.reset();
  };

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
    let unsubscribeSettings: (() => void) | null = null;
    let unsubscribePerformance: (() => void) | null = null;
    let activeTouchPointerId: number | null = null;

    const clearPointer = (): void => {
      activeTouchPointerId = null;
      worldManager.setPointer(null);
    };

    const updatePointer = (event: PointerEvent): void => {
      const bounds = canvas.getBoundingClientRect();

      if (bounds.width <= 0 || bounds.height <= 0) {
        clearPointer();
        return;
      }

      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;

      if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) {
        clearPointer();
        return;
      }

      worldManager.setPointer({ x, y });
    };

    const handlePointerDown = (event: PointerEvent): void => {
      if (event.pointerType === "touch") {
        activeTouchPointerId = event.pointerId;
      }

      updatePointer(event);
    };

    const handlePointerMove = (event: PointerEvent): void => {
      if (
        event.pointerType === "touch" &&
        event.pointerId !== activeTouchPointerId
      ) {
        return;
      }

      updatePointer(event);
    };

    const handlePointerUp = (event: PointerEvent): void => {
      if (
        event.pointerType === "touch" &&
        event.pointerId === activeTouchPointerId
      ) {
        clearPointer();
      }
    };

    const handlePointerCancel = (event: PointerEvent): void => {
      if (
        event.pointerType !== "touch" ||
        event.pointerId === activeTouchPointerId
      ) {
        clearPointer();
      }
    };

    const handlePointerLeave = (event: PointerEvent): void => {
      if (
        event.pointerType !== "touch" ||
        event.pointerId === activeTouchPointerId
      ) {
        clearPointer();
      }
    };

    const handleWindowBlur = (): void => {
      clearPointer();
    };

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

      const quality = settingsStore.getSnapshot().graphicsQuality;
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        GRAPHICS_PIXEL_RATIO_CAPS[quality],
      );

      renderer.resize(width, height, pixelRatio);
      clearPointer();
    };

    const handleVisibilityChange = (): void => {
      if (!engine) {
        return;
      }

      if (document.hidden && engine.getState() === "running") {
        engine.pause();
        pausedByVisibilityRef.current = true;
        clearPointer();
        statusStore.set("PAUSED");
        return;
      }

      if (
        !document.hidden &&
        pausedByVisibilityRef.current &&
        engine.getState() === "paused"
      ) {
        engine.resume();
        pausedByVisibilityRef.current = false;
        statusStore.set("ONLINE");
      }
    };

    const addPointerListeners = (): void => {
      canvas.addEventListener("pointerdown", handlePointerDown);
      canvas.addEventListener("pointermove", handlePointerMove);
      canvas.addEventListener("pointerup", handlePointerUp);
      canvas.addEventListener("pointercancel", handlePointerCancel);
      canvas.addEventListener("pointerleave", handlePointerLeave);
      window.addEventListener("blur", handleWindowBlur);
    };

    const removePointerListeners = (): void => {
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerCancel);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handleWindowBlur);
    };

    try {
      for (const definition of defaultWorlds) {
        worldManager.register(definition);
      }

      worldManager.select("nebula");

      worldManager.setSettings(settingsStore.getSnapshot());

      let currentGraphicsQuality =
        settingsStore.getSnapshot().graphicsQuality;

      unsubscribeSettings = settingsStore.subscribe((nextSettings) => {
        worldManager.setSettings(nextSettings);

        if (nextSettings.graphicsQuality !== currentGraphicsQuality) {
          currentGraphicsQuality = nextSettings.graphicsQuality;
          resizeCanvas();
        }
      });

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
          pausedByVisibilityRef.current = false;
          clearPointer();
          statusStore.set("ERROR");
        },
      });

      engineRef.current = engine;

      setPerformanceSnapshot(engine.getPerformanceSnapshot());

      let lastPerformanceUpdate = 0;
      let lastPerformanceStatus: PerformanceSnapshot["status"] = "warming";

      unsubscribePerformance = engine.subscribePerformance((snapshot) => {
        const now = performance.now();
        const statusChanged = snapshot.status !== lastPerformanceStatus;

        if (
          statusChanged ||
          snapshot.frameCount === 0 ||
          now - lastPerformanceUpdate >= 250
        ) {
          lastPerformanceUpdate = now;
          lastPerformanceStatus = snapshot.status;
          setPerformanceSnapshot(snapshot);
        }
      });

      engine.initialize(canvas);

      resizeCanvas();
      addPointerListeners();

      window.addEventListener("resize", resizeCanvas);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resizeCanvas);
        resizeObserver.observe(canvas);
      }

      engine.start();
      statusStore.set("ONLINE");
    } catch {
      unsubscribeSettings?.();
      unsubscribeSettings = null;

      unsubscribePerformance?.();
      unsubscribePerformance = null;

      removePointerListeners();

      engine?.dispose();

      if (!engine) {
        renderer.dispose();
      }

      engineRef.current = null;
      pausedByVisibilityRef.current = false;

      worldManager.dispose();
      statusStore.set("ERROR");
    }

    return () => {
      resizeObserver?.disconnect();

      unsubscribeSettings?.();
      unsubscribePerformance?.();

      removePointerListeners();
      window.removeEventListener("resize", resizeCanvas);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      engine?.dispose();
      worldManager.dispose();

      engineRef.current = null;
      pausedByVisibilityRef.current = false;
    };
  }, [settingsStore, statusStore]);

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
            aria-label="Interactive NEBULA particle universe. Move your pointer or touch the canvas to repel particles."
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

      <section className="controls-section" aria-label="NEBULA controls">
        <div className="controls-panel">
          <div className="controls-heading">
            <div>
              <p className="controls-eyebrow">ENGINE CONFIGURATION</p>
              <h2>NEBULA controls</h2>
            </div>

            <button
              className="engine-toggle"
              type="button"
              onClick={toggleEngine}
              disabled={
                engineStatus === "INITIALIZING" || engineStatus === "ERROR"
              }
            >
              <span className="toggle-indicator" />
              {engineStatus === "PAUSED" ? "RESUME ENGINE" : "PAUSE ENGINE"}
            </button>
          </div>

          <div
            className="performance-panel"
            aria-label="Engine performance"
            aria-live="off"
          >
            <div className="performance-heading">
              <span>REAL-TIME PERFORMANCE</span>
              <span
                className={`performance-status performance-${performanceSnapshot.status}`}
                role="status"
              >
                {performanceSnapshot.status.toUpperCase()}
              </span>
            </div>

            <div className="performance-metrics">
              <div className="performance-metric">
                <span className="performance-value">
                  {performanceSnapshot.fps.toFixed(0)}
                </span>
                <span className="performance-label">FPS</span>
              </div>

              <div className="performance-metric">
                <span className="performance-value">
                  {performanceSnapshot.frameTimeMs.toFixed(1)}
                  <span className="performance-unit"> ms</span>
                </span>
                <span className="performance-label">FRAME TIME</span>
              </div>

              <div className="performance-metric">
                <span className="performance-value">
                  {performanceSnapshot.targetFps}
                </span>
                <span className="performance-label">TARGET FPS</span>
              </div>
            </div>
          </div>

          <div className="controls-grid">
            <div className="control-group">
              <div className="control-label-row">
                <label htmlFor="particle-density">Particle density</label>
                <output htmlFor="particle-density">
                  {settings.particleDensity.toFixed(2)}×
                </output>
              </div>

              <input
                id="particle-density"
                type="range"
                min="0.25"
                max="2"
                step="0.05"
                value={settings.particleDensity}
                onChange={(event) =>
                  settingsStore.update({
                    particleDensity: Number(event.currentTarget.value),
                  })
                }
              />

              <div className="range-hints">
                <span>LOW</span>
                <span>HIGH</span>
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <label htmlFor="simulation-speed">Simulation speed</label>
                <output htmlFor="simulation-speed">
                  {settings.simulationSpeed.toFixed(1)}×
                </output>
              </div>

              <input
                id="simulation-speed"
                type="range"
                min="0.1"
                max="3"
                step="0.1"
                value={settings.simulationSpeed}
                onChange={(event) =>
                  settingsStore.update({
                    simulationSpeed: Number(event.currentTarget.value),
                  })
                }
              />

              <div className="range-hints">
                <span>SLOW</span>
                <span>FAST</span>
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <label htmlFor="brightness">Brightness</label>
                <output htmlFor="brightness">
                  {settings.brightness.toFixed(2)}×
                </output>
              </div>

              <input
                id="brightness"
                type="range"
                min="0.25"
                max="2"
                step="0.05"
                value={settings.brightness}
                onChange={(event) =>
                  settingsStore.update({
                    brightness: Number(event.currentTarget.value),
                  })
                }
              />

              <div className="range-hints">
                <span>DIM</span>
                <span>BRIGHT</span>
              </div>
            </div>

            <div className="control-group palette-control">
              <div className="control-label-row">
                <label htmlFor="color-palette">Color palette</label>
                <output>{PALETTE_LABELS[settings.colorPalette]}</output>
              </div>

              <select
                id="color-palette"
                value={settings.colorPalette}
                onChange={(event) =>
                  settingsStore.update({
                    colorPalette: event.currentTarget.value as ColorPalette,
                  })
                }
              >
                {COLOR_PALETTES.map((palette) => (
                  <option key={palette} value={palette}>
                    {PALETTE_LABELS[palette]}
                  </option>
                ))}
              </select>
            </div>

            <div className="control-group palette-control">
              <div className="control-label-row">
                <label htmlFor="graphics-quality">Graphics quality</label>
                <output>{settings.graphicsQuality.toUpperCase()}</output>
              </div>

              <select
                id="graphics-quality"
                value={settings.graphicsQuality}
                onChange={(event) =>
                  settingsStore.update({
                    graphicsQuality: event.currentTarget.value as GraphicsQuality,
                  })
                }
              >
                {GRAPHICS_QUALITIES.map((quality) => (
                  <option key={quality} value={quality}>
                    {quality.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="controls-footer">
            <span>CHANGES APPLY IN REAL TIME</span>

            <button
              className="reset-settings"
              type="button"
              onClick={resetSettings}
            >
              RESET SETTINGS
            </button>
          </div>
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
