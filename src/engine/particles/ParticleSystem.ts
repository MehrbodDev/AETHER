import type { GraphicsRenderContext } from "../graphics/GraphicsBackend";

export interface ParticleSystemOptions {
  readonly count?: number;
  readonly speed?: number;
  readonly random?: () => number;
}

export interface ParticleSystemSnapshot {
  readonly count: number;
  readonly width: number;
  readonly height: number;
  readonly initialized: boolean;
}

const DEFAULT_PARTICLE_COUNT = 240;
const DEFAULT_SPEED = 1;

export class ParticleSystem {
  private readonly count: number;
  private readonly speed: number;
  private readonly random: () => number;

  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly velocityX: Float32Array;
  private readonly velocityY: Float32Array;
  private readonly radius: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly colorIndex: Uint8Array;

  private width = 0;
  private height = 0;
  private initialized = false;
  private disposed = false;

  private static readonly COLORS = [
    "#829cff",
    "#a58bff",
    "#65c8ff",
    "#d1a2ff",
    "#ffffff",
  ] as const;

  constructor(options: ParticleSystemOptions = {}) {
    this.count = options.count ?? DEFAULT_PARTICLE_COUNT;
    this.speed = options.speed ?? DEFAULT_SPEED;
    this.random = options.random ?? Math.random;

    if (!Number.isInteger(this.count) || this.count <= 0) {
      throw new RangeError("Particle count must be a positive integer.");
    }

    if (!Number.isFinite(this.speed) || this.speed < 0) {
      throw new RangeError("Particle speed must be non-negative and finite.");
    }

    this.x = new Float32Array(this.count);
    this.y = new Float32Array(this.count);
    this.velocityX = new Float32Array(this.count);
    this.velocityY = new Float32Array(this.count);
    this.radius = new Float32Array(this.count);
    this.life = new Float32Array(this.count);
    this.maxLife = new Float32Array(this.count);
    this.colorIndex = new Uint8Array(this.count);
  }

  initialize(width: number, height: number): void {
    this.assertNotDisposed();
    this.validateDimensions(width, height);

    if (this.initialized) {
      throw new Error("Particle system is already initialized.");
    }

    this.width = width;
    this.height = height;

    for (let index = 0; index < this.count; index += 1) {
      this.resetParticle(index);
    }

    this.initialized = true;
  }

  resize(width: number, height: number): void {
    this.assertReady();
    this.validateDimensions(width, height);

    const scaleX = this.width > 0 ? width / this.width : 1;
    const scaleY = this.height > 0 ? height / this.height : 1;

    for (let index = 0; index < this.count; index += 1) {
      this.x[index] *= scaleX;
      this.y[index] *= scaleY;
    }

    this.width = width;
    this.height = height;

    if (width === 0) {
      this.x.fill(0);
    }

    if (height === 0) {
      this.y.fill(0);
    }
  }

  update(deltaSeconds: number): void {
    this.assertReady();

    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError(
        "Delta time must be a non-negative finite number.",
      );
    }

    if (deltaSeconds === 0) {
      return;
    }

    for (let index = 0; index < this.count; index += 1) {
      this.x[index] += this.velocityX[index] * deltaSeconds * this.speed;
      this.y[index] += this.velocityY[index] * deltaSeconds * this.speed;

      this.life[index] -= deltaSeconds;

      if (this.life[index] <= 0) {
        this.resetParticle(index);
        continue;
      }

      this.wrapParticle(index);
    }
  }

  render(context: GraphicsRenderContext): void {
    this.assertReady();

    for (let index = 0; index < this.count; index += 1) {
      const remainingLife = this.life[index] / this.maxLife[index];
      const alpha = Math.min(1, Math.max(0, remainingLife * 1.5));
      const color = ParticleSystem.COLORS[this.colorIndex[index]];

      context.drawCircle(
        this.x[index],
        this.y[index],
        this.radius[index],
        color,
        alpha,
      );
    }
  }

  getParticlePosition(index: number): readonly [number, number] {
    this.assertReady();

    if (!Number.isInteger(index) || index < 0 || index >= this.count) {
      throw new RangeError("Particle index is out of range.");
    }

    return [this.x[index], this.y[index]];
  }

  getSnapshot(): ParticleSystemSnapshot {
    return Object.freeze({
      count: this.count,
      width: this.width,
      height: this.height,
      initialized: this.initialized,
    });
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.initialized = false;
    this.width = 0;
    this.height = 0;
    this.disposed = true;
  }

  private resetParticle(index: number): void {
    this.x[index] = this.random() * this.width;
    this.y[index] = this.random() * this.height;

    const angle = this.random() * Math.PI * 2;
    const velocity = 5 + this.random() * 18;

    this.velocityX[index] = Math.cos(angle) * velocity;
    this.velocityY[index] = Math.sin(angle) * velocity;

    this.radius[index] = 0.6 + this.random() * 1.8;

    const lifetime = 4 + this.random() * 12;

    this.life[index] = lifetime;
    this.maxLife[index] = lifetime;

    this.colorIndex[index] = Math.floor(
      this.random() * ParticleSystem.COLORS.length,
    );
  }

  private wrapParticle(index: number): void {
    if (this.width > 0) {
      this.x[index] =
        ((this.x[index] % this.width) + this.width) % this.width;
    } else {
      this.x[index] = 0;
    }

    if (this.height > 0) {
      this.y[index] =
        ((this.y[index] % this.height) + this.height) % this.height;
    } else {
      this.y[index] = 0;
    }
  }

  private validateDimensions(width: number, height: number): void {
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < 0 ||
      height < 0
    ) {
      throw new RangeError(
        "Particle system dimensions must be non-negative and finite.",
      );
    }
  }

  private assertReady(): void {
    this.assertNotDisposed();

    if (!this.initialized) {
      throw new Error("Particle system has not been initialized.");
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("Particle system has been disposed.");
    }
  }
}