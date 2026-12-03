# AETHER

**An interactive generative art universe.**

A living digital universe shaped by light, motion, and interaction. An evolving canvas for generative art.

[![Live Demo](https://img.shields.io/badge/Live-Demo-8A2BE2?style=for-the-badge)](https://mehrboddev.github.io/AETHER/)

[![AETHER CI](https://github.com/MehrbodDev/AETHER/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MehrbodDev/AETHER/actions/workflows/ci.yml)

## Project Status

AETHER is under active development.

The current implementation includes **NEBULA**, an interactive particle environment powered by a modular graphics engine with automatic WebGL2 and Canvas 2D backend selection.

NEBULA supports real-time particle simulation, mouse and touch interaction, configurable environment controls, live graphics performance monitoring, and batched particle rendering.

## Implemented Features

### NEBULA Environment

- Real-time particle simulation
- Interactive particle behavior
- Mouse and touch pointer interaction
- Particle response to pointer movement
- Configurable particle density
- Adjustable simulation speed
- Adjustable brightness
- Multiple color palettes
- Live graphics quality controls
- Pause and resume simulation
- Reset environment settings

### Graphics Engine

- Modular engine lifecycle
- World registration and selection infrastructure
- **WebGL2 renderer** with shader-based drawing and GPU buffer management
- **Batched particle rendering** using packed instance data and WebGL2 instanced draw calls
- **Canvas 2D fallback** implementing the same batch-rendering interface
- Automatic renderer backend selection through `RendererFactory`
- WebGL capability detection
- Responsive canvas resizing and pixel-ratio handling
- Automatic pause and resume on browser visibility changes
- Real-time performance monitoring, including FPS, frame time, and target FPS
- Graphics quality and environment settings infrastructure
- Renderer resource cleanup and disposal

### Development Infrastructure

- Automated unit tests with Vitest
- TypeScript validation
- ESLint integration
- Production build pipeline
- GitHub Actions continuous integration

## Technology Stack

| Technology | Purpose |
| --- | --- |
| TypeScript | Application logic and type safety |
| React | User interface |
| Vite | Development server and build tooling |
| WebGL2 | GPU-accelerated rendering backend |
| Canvas 2D | Compatibility fallback renderer |
| Three.js | Planned advanced 3D rendering |
| Vitest | Unit testing |
| ESLint | Code quality |
| GitHub Actions | Continuous integration |

## Architecture

The application uses a renderer abstraction so the world and simulation code do not depend directly on a graphics API. Particle data is packed into a shared instance format and submitted through the renderer interface. WebGL2 uses instanced drawing, while Canvas 2D provides a compatible fallback implementation.

```text
AETHER/
├── .github/
│   └── workflows/
│       └── ci.yml
├── public/
├── src/
│   ├── engine/
│   │   ├── core/
│   │   ├── graphics/
│   │   │   ├── CanvasRenderer.ts
│   │   │   ├── GraphicsBackend.ts
│   │   │   ├── RendererFactory.ts
│   │   │   └── WebGL2Renderer.ts
│   │   ├── particles/
│   │   ├── world/
│   │   └── types/
│   ├── tests/
│   │   └── unit/
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

Renderer selection and rendering flow:

```text
                 AETHER APP
                     |
               RendererFactory
                     |
             Capability Detection
                /          \
             WebGL2       Canvas 2D
                \          /
              GraphicsRenderer
                     |
           GraphicsRenderContext
                     |
             Batched Particle Data
                     |
                WorldManager
                     |
                   NEBULA
```

## Design Principles

- **Modularity:** Independent and reusable engine components.
- **Performance:** GPU-accelerated rendering with a compatible fallback path and batched particle submission.
- **Interactivity:** Responsive experiences driven by user input.
- **Scalability:** Architecture designed for additional environments and rendering backends.
- **Maintainability:** Type-safe code, explicit resource lifecycle management, and automated testing.

## Worlds

| World | Status | Description |
| --- | --- | --- |
| NEBULA | Implemented | Interactive particle universe |
| FLOW | Planned | Flow-field generative environment |
| VOID | Planned | Minimal abstract environment |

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

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run test` | Run tests in watch mode |
| `npm run test:run` | Run tests once |
| `npm run check` | Run all project quality checks |

## Testing and Continuous Integration

Run the complete test suite:

```bash
npm run test:run
```

Run the full local quality pipeline:

```bash
npm run check
```

The `check` script runs TypeScript validation, ESLint, the unit test suite, and the production build.

The GitHub Actions workflow runs `npm run check` on pushes to `main`, pull requests targeting `main`, and manual dispatches. Check the [Actions page](https://github.com/MehrbodDev/AETHER/actions) for the latest workflow results.

## Roadmap

### NEBULA

- [x] Real-time particle simulation
- [x] Mouse interaction
- [x] Touch interaction
- [x] Interactive environment controls
- [x] Particle density control
- [x] Simulation speed control
- [x] Brightness control
- [x] Color palette selection
- [x] Graphics quality control
- [x] Pause and resume
- [x] Reset settings
- [x] Live performance monitoring

### Graphics Engine

- [x] Modular engine lifecycle
- [x] World registration infrastructure
- [x] Responsive rendering
- [x] Performance monitoring
- [x] WebGL2 renderer
- [x] Canvas 2D fallback
- [x] Automatic renderer backend selection
- [x] Batched particle rendering
- [ ] Advanced rendering pipeline

### Future Worlds

- [ ] FLOW environment
- [ ] VOID environment
- [ ] Additional generative systems

## Deployment

AETHER is configured for deployment through GitHub Pages.

The Vite base path is configured as:

```text
/AETHER/
```

Build the project before deployment:

```bash
npm run build
```

## License

This project is licensed under the MIT License.
