import type { GraphicsRenderContext } from "../graphics/GraphicsBackend";
import type { EngineSettings } from "../types/settings";
import type { World, WorldPointer } from "../types/world";

import { ParticleSystem } from "../particles/ParticleSystem";

export interface NebulaWorldOptions {
  readonly particleCount?: number;
  readonly particleSpeed?: number;
  readonly random?: () => number;
}

export class NebulaWorld implements World {
  private readonly particles: ParticleSystem;
  private initialized = false;
  private disposed = false;

  constructor(options: NebulaWorldOptions = {}) {
    this.particles = new ParticleSystem({
      count: options.particleCount,
      speed: options.particleSpeed,
      random: options.random,
    });
  }

  initialize(): void {
    this.assertNotDisposed();

    if (this.initialized) {
      throw new Error("NEBULA world is already initialized.");
    }

    this.particles.initialize(1, 1);
    this.initialized = true;
  }

  update(deltaSeconds: number, timestamp: number): void {
    this.assertReady();

    if (!Number.isFinite(timestamp)) {
      throw new RangeError("Timestamp must be a finite number.");
    }

    this.particles.update(deltaSeconds);
  }

  render(context: GraphicsRenderContext): void {
    this.assertReady();

    const snapshot = this.particles.getSnapshot();

    if (
      snapshot.width !== context.width ||
      snapshot.height !== context.height
    ) {
      this.particles.resize(context.width, context.height);
    }

    this.particles.render(context);
  }

  setPointer(pointer: WorldPointer | null): void {
    this.assertReady();

    if (pointer === null) {
      this.particles.clearPointer();
      return;
    }

    this.particles.setPointer(pointer.x, pointer.y);
  }

  setSettings(settings: Readonly<EngineSettings>): void {
    this.assertReady();

    this.particles.setDensity(settings.particleDensity);
    this.particles.setSpeed(settings.simulationSpeed);
    this.particles.setBrightness(settings.brightness);
    this.particles.setPalette(settings.colorPalette);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.particles.dispose();
    this.initialized = false;
    this.disposed = true;
  }

  private assertReady(): void {
    this.assertNotDisposed();

    if (!this.initialized) {
      throw new Error("NEBULA world has not been initialized.");
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("NEBULA world has been disposed.");
    }
  }
}
