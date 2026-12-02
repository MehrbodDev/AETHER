
# AETHER

**An interactive generative art universe.**

A living digital universe shaped by light, motion, and interaction. An evolving canvas for generative art.

## Project Status

AETHER is under active development.

The current implementation includes **NEBULA**, an interactive particle environment powered by a modular graphics engine and Canvas 2D renderer.

NEBULA supports real-time particle simulation, mouse and touch interaction, and live environment controls.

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
- Modular graphics engine lifecycle
- World registration and selection
- Canvas 2D rendering
- Responsive canvas resizing
- Automatic pause and resume on browser visibility changes
- Graphics performance monitoring
- Graphics quality and environment settings infrastructure
- WebGL capability detection

### Development Infrastructure
- Automated unit tests
- TypeScript validation
- ESLint integration
- Production build pipeline

## Technology Stack

| Technology | Purpose |
|---|---|
| TypeScript | Application logic and type safety |
| React | User interface |
| Vite | Development server and build tooling |
| Canvas 2D | Particle rendering |
| Three.js | Planned advanced 3D rendering |
| Vitest | Unit testing |
| ESLint | Code quality |

## Architecture

```text
AETHER/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── engine/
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

## Design Principles

- **Modularity:** Independent and reusable engine components.
- **Performance:** Efficient rendering and simulation updates.
- **Interactivity:** Responsive experiences driven by user input.
- **Scalability:** Architecture designed for additional environments.
- **Maintainability:** Type-safe code and automated testing.

## Worlds

| World | Status | Description |
|---|---|---|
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
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run test` | Run tests in watch mode |
| `npm run test:run` | Run tests once |
| `npm run check` | Run project checks |

## Testing

AETHER uses Vitest for automated unit testing.

Run the complete test suite:

```bash
npm run test:run
```

Run TypeScript validation:

```bash
npm run typecheck
```

Run linting:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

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

### Graphics Engine
- [x] Modular engine lifecycle
- [x] World registration infrastructure
- [x] Responsive rendering
- [ ] Advanced rendering pipeline
- [ ] WebGL rendering implementation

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
