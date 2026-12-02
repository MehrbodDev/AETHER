import type { GraphicsRenderContext } from "../graphics/GraphicsBackend";
import type { EngineSettings } from "./settings";

export type WorldId = "nebula" | "flow" | "void";

export interface WorldPointer {
  readonly x: number;
  readonly y: number;
}

export interface World {
  initialize(): void;

  update(deltaSeconds: number, timestamp: number): void;

  render?(context: GraphicsRenderContext): void;

  setPointer?(pointer: WorldPointer | null): void;

  setSettings?(settings: Readonly<EngineSettings>): void;

  dispose(): void;
}

export interface WorldDefinition {
  id: WorldId;
  name: string;
  description: string;
  create(): World;
}
