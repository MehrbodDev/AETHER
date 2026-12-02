import type { GraphicsRenderContext } from "../graphics/GraphicsBackend";
import type { EngineSettings } from "../types/settings";

import type {
  World,
  WorldDefinition,
  WorldId,
  WorldPointer,
} from "../types/world";

interface ActiveWorld {
  id: WorldId;
  instance: World;
}

export class WorldManager {
  private readonly definitions = new Map<WorldId, WorldDefinition>();
  private activeWorld: ActiveWorld | null = null;
  private disposed = false;

  register(definition: WorldDefinition): void {
    this.assertNotDisposed();

    if (!definition.id.trim()) {
      throw new Error("World ID cannot be empty.");
    }

    if (this.definitions.has(definition.id)) {
      throw new Error(`World "${definition.id}" is already registered.`);
    }

    this.definitions.set(definition.id, definition);
  }

  unregister(id: WorldId): boolean {
    this.assertNotDisposed();

    if (!this.definitions.has(id)) {
      return false;
    }

    if (this.activeWorld?.id === id) {
      const activeWorld = this.activeWorld;

      this.activeWorld = null;
      activeWorld.instance.dispose();
    }

    return this.definitions.delete(id);
  }

  select(id: WorldId): void {
    this.assertNotDisposed();

    const definition = this.definitions.get(id);

    if (!definition) {
      throw new Error(`World "${id}" is not registered.`);
    }

    if (this.activeWorld?.id === id) {
      return;
    }

    const nextWorld = definition.create();

    try {
      nextWorld.initialize();
    } catch (error) {
      try {
        nextWorld.dispose();
      } catch {
        // Preserve the original initialization error.
      }

      throw error;
    }

    const previousWorld = this.activeWorld;

    this.activeWorld = {
      id,
      instance: nextWorld,
    };

    previousWorld?.instance.dispose();
  }

  update(deltaSeconds: number, timestamp: number): void {
    this.assertNotDisposed();

    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError(
        "deltaSeconds must be a non-negative finite number.",
      );
    }

    if (!Number.isFinite(timestamp)) {
      throw new RangeError("timestamp must be a finite number.");
    }

    this.activeWorld?.instance.update(deltaSeconds, timestamp);
  }

  render(context: GraphicsRenderContext): void {
    this.assertNotDisposed();

    if (
      !Number.isFinite(context.width) ||
      !Number.isFinite(context.height) ||
      context.width < 0 ||
      context.height < 0
    ) {
      throw new RangeError("Render context dimensions must be valid.");
    }

    this.activeWorld?.instance.render?.(context);
  }

  setPointer(pointer: WorldPointer | null): void {
    this.assertNotDisposed();

    if (
      pointer !== null &&
      (!Number.isFinite(pointer.x) || !Number.isFinite(pointer.y))
    ) {
      throw new RangeError("Pointer coordinates must be finite.");
    }

    this.activeWorld?.instance.setPointer?.(
      pointer === null
        ? null
        : {
            x: pointer.x,
            y: pointer.y,
          },
    );
  }

  setSettings(settings: Readonly<EngineSettings>): void {
    this.assertNotDisposed();
    this.activeWorld?.instance.setSettings?.(settings);
  }

  getActiveWorldId(): WorldId | null {
    return this.activeWorld?.id ?? null;
  }

  getRegisteredWorldIds(): WorldId[] {
    return [...this.definitions.keys()];
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    const activeWorld = this.activeWorld;

    this.activeWorld = null;
    this.disposed = true;
    this.definitions.clear();

    activeWorld?.instance.dispose();
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("WorldManager has already been disposed.");
    }
  }
}
