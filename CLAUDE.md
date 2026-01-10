# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Wall Enclosure Builder is a React application for designing wall assemblies with 2D/3D visualization and R-value calculation using building science principles (Parallel Path Method for thermal bridging).

## Commands

```bash
npm install       # Install dependencies
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Production build to dist/
npm run preview   # Preview production build
npm run lint      # ESLint
```

## Architecture

### Tech Stack
- React 19 + Vite 7
- Three.js (react-three-fiber/drei) for 3D visualization
- Zustand for state management
- SVG for 2D cross-section visualization

### State Management (`src/store/useWallStore.js`)
Single Zustand store managing:
- `layers[]` - Wall assembly layers ordered interior → exterior
- `settings` - Unit system, view mode, temperature settings
- Two layer types: simple materials (`materialId`) and framing assemblies (`framingTypeId` + `cavityInsulationId`)
- Lookup maps for O(1) access: `materialsMap`, `framingTypesMap`, `cavityInsulationsMap`

### Data Model (`src/data/materials.json`)
- `materials[]` - ~40 building materials with R-values and control layer properties
- `framingTypes[]` - 8 stud configurations (wood 2x4/2x6, steel, double stud) with framing factors
- `cavityInsulations[]` - 12 cavity insulation options with R-values
- `categories[]` - Material groupings for UI

### R-Value Calculation (`src/utils/rValueCalculator.js`)
**Parallel Path Method for framing assemblies:**
```
U_effective = (FF × U_framing) + ((1-FF) × U_cavity)
R_effective = 1 / U_effective
```

Framing factors: 25% (16" o.c.), 22% (24" o.c.), 18% (OVE), 12% (Double Stud)

**Steel stud correction:** 46% effectiveness factor applied to cavity R-value due to lateral thermal bridging.

### Visualizations
- `View2D.jsx` - SVG cross-section with hatch patterns, stud rendering, control layer indicators
- `View3D.jsx` - Three.js isometric view with individual stud meshes

## Known Patterns

**Temperature Gradient Objects:** `calculateTemperatureGradient()` returns objects with `.temp` property, not raw numbers:
```javascript
const temp = typeof point === 'object' ? point.temp : point;
```

**3D Stud Z-Fighting Prevention:** Cavity insulation is rendered only BETWEEN studs (not overlapping) to prevent z-fighting:
```javascript
const z1 = studPositions[i] + studWidth / 2;
const z2 = studPositions[i + 1] - studWidth / 2;
```

**Framing Assembly vs Simple Layer:** Check `layer.isFramingAssembly` to determine layer type. Framing layers have `framingTypeId` + `cavityInsulationId`; simple layers have `materialId`.

## Building Science Domain

**Control Layers** (from John Straube's CIVE 507):
| Layer | Function | Examples |
|-------|----------|----------|
| Water (WRB) | Bulk water management | Housewrap, building paper |
| Air | Air leakage control | Taped sheathing, 2"+ foam |
| Thermal | Heat flow control | Insulation |
| Vapor | Vapor diffusion control | Polyethylene, kraft paper |

**Important Corrections in Data:**
- Air gaps are NOT air barriers (intentionally ventilated)
- CMU (even grout-filled) needs parging for air barrier
- XPS is water-resistant but NOT a WRB (joints allow water)
- Mineral wool is water-draining, not water-blocking
