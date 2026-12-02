import type { GraphicsRenderContext } from "../graphics/GraphicsBackend";
import type { ColorPalette } from "../types/settings";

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

const MIN_DENSITY = 0.25;
const MAX_DENSITY = 2;

const POINTER_RADIUS = 150;
const POINTER_FORCE = 180;
const GOLDEN_ANGLE = 2.399963229728653;

const COLOR_PALETTES: Record<ColorPalette, readonly string[]> = {
  nebula: ["#829cff", "#a58bff", "#65c8ff", "#d1a2ff", "#ffffff"],
  aurora: ["#7df0c8", "#6ed6ff", "#a2a0ff", "#d7a7ff", "#f4ffff"],
  monochrome: ["#ffffff", "#d8dce8", "#aeb6c8", "#858fa6", "#f5f5f5"],
  solar: ["#ffd166", "#ff9f68", "#ff7b7b", "#f4d35e", "#fff3c4"],
};

export class ParticleSystem {
  private readonly baseCount: number;
  private readonly capacity: number;
  private speed: number;
  private brightness = 1;
  private palette: ColorPalette = "nebula";
  private readonly random: () => number;

  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly velocityX: Float32Array;
  private readonly velocityY: Float32Array;
  private readonly radius: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly colorIndex: Uint8Array;

  private activeCount: number;

  private width = 0;
  private height = 0;
  private initialized = false;
  private disposed = false;

  private pointerX: number | null = null;
  private pointerY: number | null = null;

  constructor(options: ParticleSystemOptions = {}) {
    this.baseCount = options.count ?? DEFAULT_PARTICLE_COUNT;
    this.speed = options.speed ?? DEFAULT_SPEED;
    this.random = options.random ?? Math.random;

    if (!Number.isInteger(this.baseCount) || this.baseCount <= 0) {
      throw new RangeError("Particle count must be a positive integer.");
    }

    if (!Number.isFinite(this.speed) || this.speed < 0) {
      throw new RangeError("Particle speed must be non-negative and finite.");
    }

    this.capacity = this.baseCount * MAX_DENSITY;
    this.activeCount = this.baseCount;

    this.x = new Float32Array(this.capacity);
    this.y = new Float32Array(this.capacity);
    this.velocityX = new Float32Array(this.capacity);
    this.velocityY = new Float32Array(this.capacity);
    this.radius = new Float32Array(this.capacity);
    this.life = new Float32Array(this.capacity);
    this.maxLife = new Float32Array(this.capacity);
    this.colorIndex = new Uint8Array(this.capacity);
  }

  initialize(width: number, height: number): void {
    this.assertNotDisposed();
    this.validateDimensions(width, height);

    if (this.initialized) {
      throw new Error("Particle system is already initialized.");
    }

    this.width = width;
    this.height = height;

    for (let index = 0; index < this.activeCount; index += 1) {
      this.resetParticle(index);
    }

    this.initialized = true;
  }

  resize(width: number, height: number): void {
    this.assertReady();
    this.validateDimensions(width, height);

    const scaleX = this.width > 0 ? width / this.width : 1;
    const scaleY = this.height > 0 ? height / this.height : 1;

    for (let index = 0; index < this.activeCount; index += 1) {
      this.x[index] *= scaleX;
      this.y[index] *= scaleY;
    }

    this.width = width;
    this.height = height;

    if (width === 0) {
      this.x.fill(0, 0, this.activeCount);
    }

    if (height === 0) {
      this.y.fill(0, 0, this.activeCount);
    }
  }

  setDensity(density: number): void {
    this.assertReady();

    if (
      !Number.isFinite(density) ||
      density < MIN_DENSITY ||
      density > MAX_DENSITY
    ) {
      throw new RangeError(
        `Particle density must be between ${MIN_DENSITY} and ${MAX_DENSITY}.`,
      );
    }

    const nextCount = Math.max(1, Math.round(this.baseCount * density));

    if (nextCount > this.activeCount) {
      for (let index = this.activeCount; index < nextCount; index += 1) {
        this.resetParticle(index);
      }
    }

    this.activeCount = nextCount;
  }

  setSpeed(speed: number): void {
    this.assertReady();

    if (!Number.isFinite(speed) || speed < 0) {
      throw new RangeError("Particle speed must be non-negative and finite.");
    }

    this.speed = speed;
  }

  setBrightness(brightness: number): void {
    this.assertReady();

    if (!Number.isFinite(brightness) || brightness <= 0) {
      throw new RangeError("Brightness must be positive and finite.");
    }

    this.brightness = brightness;
  }

  setPalette(palette: ColorPalette): void {
    this.assertReady();

    if (!Object.hasOwn(COLOR_PALETTES, palette)) {
      throw new RangeError("Invalid color palette.");
    }

    this.palette = palette;
  }

  setPointer(x: number, y: number): void {
    this.assertReady();

    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new RangeError("Pointer coordinates must be finite.");
    }

    this.pointerX = x;
    this.pointerY = y;
  }

  clearPointer(): void {
    this.assertReady();

    this.pointerX = null;
    this.pointerY = null;
  }

  update(deltaSeconds: number): void {
    this.assertReady();

    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("Delta time must be a non-negative finite number.");
    }

    if (deltaSeconds === 0) {
      return;
    }

    for (let index = 0; index < this.activeCount; index += 1) {
      this.x[index] += this.velocityX[index] * deltaSeconds * this.speed;
      this.y[index] += this.velocityY[index] * deltaSeconds * this.speed;

      this.life[index] -= deltaSeconds;

      if (this.life[index] <= 0) {
        this.resetParticle(index);
        continue;
      }

      this.applyPointerForce(index, deltaSeconds);
      this.wrapParticle(index);
    }
  }

  render(context: GraphicsRenderContext): void {
    this.assertReady();

    const colors = COLOR_PALETTES[this.palette];

    for (let index = 0; index < this.activeCount; index += 1) {
      const remainingLife = this.life[index] / this.maxLife[index];

      const alpha = Math.min(
        1,
        Math.max(0, remainingLife * 1.5 * this.brightness),
      );

      const color = colors[this.colorIndex[index]];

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

    if (!Number.isInteger(index) || index < 0 || index >= this.activeCount) {
      throw new RangeError("Particle index is out of range.");
    }

    return [this.x[index], this.y[index]];
  }

  getSnapshot(): ParticleSystemSnapshot {
    return Object.freeze({
      count: this.activeCount,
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
    this.pointerX = null;
    this.pointerY = null;
    this.disposed = true;
  }

  private applyPointerForce(index: number, deltaSeconds: number): void {
    if (this.pointerX === null || this.pointerY === null) {
      return;
    }

    let directionX = this.x[index] - this.pointerX;
    let directionY = this.y[index] - this.pointerY;

    const distanceSquared = directionX * directionX + directionY * directionY;

    const radiusSquared = POINTER_RADIUS * POINTER_RADIUS;

    if (distanceSquared >= radiusSquared) {
      return;
    }

    let distance = Math.sqrt(distanceSquared);

    if (distance < 0.0001) {
      const angle = index * GOLDEN_ANGLE;

      directionX = Math.cos(angle);
      directionY = Math.sin(angle);
      distance = 1;
    }

    const falloff = 1 - distance / POINTER_RADIUS;
    const force = POINTER_FORCE * falloff * falloff;
    const displacement = force * deltaSeconds;

    this.x[index] += (directionX / distance) * displacement;
    this.y[index] += (directionY / distance) * displacement;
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
      this.random() * COLOR_PALETTES[this.palette].length,
    );
  }

  private wrapParticle(index: number): void {
    if (this.width > 0) {
      this.x[index] = ((this.x[index] % this.width) + this.width) % this.width;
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
