import type { World, WorldDefinition } from "../types/world";

import { NebulaWorld } from "./NebulaWorld";

class PlaceholderWorld implements World {
  initialize(): void {
    // Placeholder initialization.
  }

  update(): void {
    // Intentionally empty until the world simulation is implemented.
  }

  dispose(): void {
    // Placeholder cleanup.
  }
}

export const defaultWorlds: WorldDefinition[] = [
  {
    id: "nebula",
    name: "NEBULA",
    description:
      "A luminous particle universe with fluid motion and interactive light.",
    create: (): World => new NebulaWorld(),
  },
  {
    id: "flow",
    name: "FLOW",
    description:
      "A dynamic environment shaped by energy streams and vector fields.",
    create: (): World => new PlaceholderWorld(),
  },
  {
    id: "void",
    name: "VOID",
    description:
      "An abstract gravitational environment with geometric structures.",
    create: (): World => new PlaceholderWorld(),
  },
];