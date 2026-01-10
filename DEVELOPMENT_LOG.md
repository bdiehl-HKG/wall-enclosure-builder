# Wall Enclosure Builder - Development Log

## Project Overview
- **Purpose:** Wall assembly builder with 2D/3D visualization, R-value calculation, and control layer analysis
- **Stack:** React + Vite + Zustand + Three.js (react-three-fiber)
- **Location:** `C:\Users\A\Desktop\lab\claude_lab\AI Deep Deep Planner\wall-enclosure-builder`

---

## Implementation Summary

### 1. Framing Assembly System
**Problem:** Initial implementation showed materials as solid blocks, not realistic wall assemblies with stud spacing.

**Solution:**
- Added `framingTypes` array in `materials.json` with 8 configurations:
  - Wood Stud 2x4/2x6 @ 16"/24" o.c.
  - Steel Stud 3.5"/6" @ 16" o.c.
  - Double Stud Wall
  - Staggered Stud Wall
- Added `cavityInsulations` array with 12 options (Fiberglass, Mineral Wool, Cellulose, Spray Foam)
- Store action: `addFramingAssembly(framingTypeId, cavityInsulationId)`

### 2. Parallel Path Method (R-value Calculation)
**Formula:** `U_effective = (FF × U_framing) + ((1-FF) × U_cavity)`

**Implementation in `rValueCalculator.js`:**
```javascript
export const calculateFramingAssemblyRValue = (framingType, cavityInsulation) => {
  const depth = framingType.studDepth.imperial;
  const framingFactor = framingType.framingFactor;

  let rFramingPath = framingType.studRValuePerInch * depth;
  let rCavityPath = cavityInsulation.rValueTotal;

  // Steel stud correction (46% effectiveness)
  if (framingType.studMaterial === 'steel') {
    rCavityPath *= framingType.steelCorrectionFactor;
    rFramingPath = 0.5;
  }

  const uEffective = (framingFactor / rFramingPath) + ((1 - framingFactor) / rCavityPath);
  return 1 / uEffective;
};
```

**Framing Factors:**
- 16" o.c.: 25%
- 24" o.c.: 22%
- OVE/Advanced: 18%
- Double Stud: 12%

### 3. 2D Visualization (`View2D.jsx`)
- Studs rendered with wood grain pattern
- Cavity insulation with zigzag hatch pattern
- Spacing label (e.g., "16" o.c.")
- Removed blue outline to avoid confusion with water control layer

### 4. 3D Visualization (`View3D.jsx`)
- Individual stud meshes positioned along Z-axis
- Cavity insulation rendered BETWEEN studs (fixed z-fighting)
- Removed bounding box outline

### 5. RValuePanel Updates
- **Thermal Bridging Summary:** Nominal R → Effective R, Loss %
- **Layer Breakdown:** Shows framing factor, cavity insulation name
- **U-Value:** Both Imperial and SI units
- **Temperature Gradient:** Fixed to handle object array from `calculateTemperatureGradient`

---

## Control Layer Corrections

### Building Science Principles
| Control Layer | Function | Examples |
|---------------|----------|----------|
| **Water (WRB)** | Bulk water management | Housewrap, building paper, fluid-applied |
| **Air** | Air leakage control | Taped sheathing, membranes, 2"+ foam |
| **Thermal** | Heat flow control | Insulation (cavity, continuous) |
| **Vapor** | Vapor diffusion control | Polyethylene, kraft paper, foil facers |

### Data Corrections Made

#### Framing Assembly
- `water: false` (not WRB)
- `air: false` (not air barrier)
- `thermal: true` (provides thermal control)
- `vapor: false` (no vapor control)

#### CMU - Grout Filled
- Changed `air: true` → `air: false`
- Note: "Requires parging or coating for air barrier"
- Reason: Mortar joints still leak air even with grout fill

#### XPS Rigid Foam (all sizes)
- Changed `water: true` → `water: false`
- Reason: XPS is water-resistant but NOT a WRB. Joints allow water passage.

#### Mineral Wool Board
- Changed `water: true` → `water: false`
- Note: "Water-draining, requires separate WRB"
- Reason: Mineral wool drains water, doesn't block it

#### Air Gap / Drainage Cavity
- Correctly set as `air: false`
- Reason: Intentionally ventilated for drying and pressure equalization

---

## Bug Fixes

### 1. Temperature Gradient TypeError
**Error:** `temp.toFixed is not a function`
**Cause:** `calculateTemperatureGradient` returns `{temp: number}` objects, not raw numbers
**Fix:** `const temp = typeof point === 'object' ? point.temp : point;`

### 2. 3D Stud Z-Fighting
**Cause:** Cavity insulation bounding box overlapped with stud meshes
**Fix:** Render cavity sections only BETWEEN studs, slightly smaller (98% size)

### 3. Stud Positioning
**Cause:** Incorrect stud position calculation caused overlap
**Fix:** `const t = i / (studCount - 1); const zPos = -usableDepth/2 + (t * usableDepth);`

### 4. Blue Outline Confusion
**Cause:** Blue dashed outline on framing assembly looked like water control indicator
**Fix:** Removed outline entirely from 2D and 3D views

---

## Reference Materials
- **John Straube Lectures:** `john_straube_lectures/CIVE 507 - Winter 2025/`
- **Additional Readings:** `john_straube_lectures/Additional_readings/`
  - Building Science fundamentals
  - Heat Transfer
  - Water Vapor
  - Air Transport

---

## Key Files

| File | Purpose |
|------|---------|
| `src/data/materials.json` | All material data, framing types, cavity insulations |
| `src/utils/rValueCalculator.js` | Parallel Path Method, temperature gradient |
| `src/store/useWallStore.js` | Zustand store with framing assembly actions |
| `src/components/MaterialSelector/` | Framing assembly selection UI |
| `src/components/LayerList/` | Layer management with cavity selector |
| `src/components/View2D/` | SVG-based 2D section visualization |
| `src/components/View3D/` | Three.js 3D isometric view |
| `src/components/RValuePanel/` | R-value summary with thermal bridging |

---

## Future Considerations
- Condensation risk analysis (dew point calculation exists)
- Control layer continuity warnings
- More framing configurations (I-joists, trusses)
- Export/save wall assemblies
- Code compliance checking (IECC, ASHRAE 90.1)

---

*Last Updated: 2026-01-09*
