# AETHER

**An interactive generative art universe.**

AETHER is a web-based generative art experience focused on real-time particle simulation, light, motion, and immersive digital environments.

The project uses a modular architecture that separates simulation and rendering systems from the React presentation layer.

## Project Status

AETHER is under active development.

The current implementation includes a working NEBULA particle environment, a Canvas 2D renderer, an application engine, and supporting engine infrastructure.

## Implemented Features

- Real-time NEBULA particle simulation
- Canvas 2D rendering
- Modular graphics engine lifecycle
- World registration and selection
- Responsive canvas resizing
- Automatic pause and resume on browser visibility changes
- Graphics performance monitoring
- Graphics quality and environment settings infrastructure
- WebGL capability detection
- Automated unit tests
- TypeScript validation and ESLint
- Production build pipeline

## Technology Stack

- TypeScript
- React
- Vite
- Canvas 2D
- Three.js (planned for future 3D rendering development)
- Vitest
- ESLint

## Architecture

```text
src/
├── engine/
│   ├── core/
│   │   ├── Engine.ts
│   │   ├── PerformanceMonitor.ts
│   │   ├── SettingsStore.ts
│   │   └── WebGLCapabilities.ts
│   ├── graphics/
│   │   ├── CanvasRenderer.ts
│   │   └── GraphicsBackend.ts
│   ├── particles/
│   │   └── ParticleSystem.ts
│   ├── types/
│   └── world/
│       ├── NebulaWorld.ts
│       ├── WorldManager.ts
│       └── defaultWorlds.ts
├── tests/
│   └── unit/
├── App.tsx
├── App.css
└── main.tsx
```

### Design Principles

- Keep simulation logic independent of React.
- Separate presentation from engine responsibilities.
- Build reusable graphics components.
- Manage resources and lifecycle explicitly.
- Validate core behavior with automated tests.

## Worlds

| World  | Status      | Description                                                       |
| ------ | ----------- | ----------------------------------------------------------------- |
| NEBULA | Implemented | A luminous particle environment with continuous motion.           |
| FLOW   | Planned     | Energy streams and vector-field-inspired motion.                  |
| VOID   | Planned     | A geometric environment centered around a visual gravity concept. |

## Getting Started

### Requirements

- Node.js
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/MehrbodDev/AETHER.git
cd AETHER
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Vite will display the local development URL in the terminal.

## Available Scripts

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Start the development server.                            |
| `npm run build`     | Type-check and create a production build.                |
| `npm run preview`   | Preview the production build locally.                    |
| `npm run lint`      | Run ESLint.                                              |
| `npm run typecheck` | Run TypeScript checks.                                   |
| `npm run test`      | Start Vitest in watch mode.                              |
| `npm run test:run`  | Run all tests once.                                      |
| `npm run check`     | Run type-checking, linting, tests, and production build. |

## Testing

Run the complete validation pipeline:

```bash
npm run check
```

This runs:

1. TypeScript validation
2. ESLint
3. Unit tests
4. Production build

## Roadmap

- [x] Project foundation
- [x] Engine lifecycle management
- [x] World management
- [x] Settings infrastructure
- [x] Performance monitoring
- [x] WebGL capability detection
- [x] Canvas 2D renderer
- [x] Particle system
- [x] NEBULA world
- [x] React and engine integration
- [ ] Mouse interaction
- [ ] Touch interaction
- [ ] Interactive environment controls
- [ ] Image export
- [ ] Advanced 3D rendering
- [ ] FLOW world
- [ ] VOID world
- [ ] Further performance optimization

## Deployment

The Vite configuration uses `/AETHER/` as its base path, making the project suitable for deployment to GitHub Pages under the repository name.

Build the project:

```bash
npm run build
```

The production files are generated in the `dist/` directory.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
