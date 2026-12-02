import type {
  GraphicsRenderContext,
} from "../graphics/GraphicsBackend";

export type WorldId = "nebula" | "flow" | "void";

export interface World {
  initialize(): void;

  update(deltaSeconds: number, timestamp: number): void;

  render?(context: GraphicsRenderContext): void;

  dispose(): void;
}

export interface WorldDefinition {
  id: WorldId;
  name: string;
  description: string;
  create(): World;
}