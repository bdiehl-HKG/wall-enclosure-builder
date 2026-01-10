import { create } from 'zustand';
import materialsData from '../data/materials.json';

// Create maps for quick lookup
const materialsMap = {};
materialsData.materials.forEach((material) => {
  materialsMap[material.id] = material;
});

const framingTypesMap = {};
materialsData.framingTypes.forEach((ft) => {
  framingTypesMap[ft.id] = ft;
});

const cavityInsulationsMap = {};
materialsData.cavityInsulations.forEach((ci) => {
  cavityInsulationsMap[ci.id] = ci;
});

const useWallStore = create((set, get) => ({
  // Materials data
  categories: materialsData.categories,
  materials: materialsData.materials,
  materialsMap,

  // Framing data
  framingTypes: materialsData.framingTypes,
  framingTypesMap,
  cavityInsulations: materialsData.cavityInsulations,
  cavityInsulationsMap,

  // Wall assembly layers (from interior to exterior)
  layers: [],

  // Settings
  settings: {
    unitSystem: 'imperial',
    showLabels: true,
    includeAirFilms: true,
    indoorTemp: 21,
    outdoorTemp: -19,
    indoorHumidity: 40,
    viewMode: '2d',
  },

  // Add a simple material layer
  addLayer: (materialId) => {
    const material = get().materialsMap[materialId];
    if (!material) return;

    const newLayer = {
      id: `layer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      materialId,
      thickness: { ...material.defaultThickness },
      isFramingAssembly: false,
    };

    set((state) => ({
      layers: [...state.layers, newLayer],
    }));
  },

  // Add a framing assembly layer (stud + cavity insulation)
  addFramingAssembly: (framingTypeId, cavityInsulationId) => {
    const framingType = get().framingTypesMap[framingTypeId];
    if (!framingType) return;

    const cavityId = cavityInsulationId || framingType.defaultCavityInsulation;

    const newLayer = {
      id: `layer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      isFramingAssembly: true,
      framingTypeId,
      cavityInsulationId: cavityId,
      thickness: { ...framingType.studDepth },
    };

    set((state) => ({
      layers: [...state.layers, newLayer],
    }));
  },

  // Update framing assembly's cavity insulation
  updateFramingCavityInsulation: (layerId, cavityInsulationId) => {
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId && layer.isFramingAssembly
          ? { ...layer, cavityInsulationId }
          : layer
      ),
    }));
  },

  // Update framing type
  updateFramingType: (layerId, framingTypeId) => {
    const framingType = get().framingTypesMap[framingTypeId];
    if (!framingType) return;

    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId && layer.isFramingAssembly
          ? {
              ...layer,
              framingTypeId,
              thickness: { ...framingType.studDepth },
              cavityInsulationId: framingType.defaultCavityInsulation,
            }
          : layer
      ),
    }));
  },

  removeLayer: (layerId) => {
    set((state) => ({
      layers: state.layers.filter((layer) => layer.id !== layerId),
    }));
  },

  updateLayerThickness: (layerId, thickness) => {
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId
          ? { ...layer, thickness }
          : layer
      ),
    }));
  },

  // Update material for a regular (non-framing) layer
  updateLayerMaterial: (layerId, materialId) => {
    const material = get().materialsMap[materialId];
    if (!material) return;

    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId && !layer.isFramingAssembly
          ? { ...layer, materialId, thickness: { ...material.defaultThickness } }
          : layer
      ),
    }));
  },

  reorderLayers: (startIndex, endIndex) => {
    set((state) => {
      const newLayers = [...state.layers];
      const [removed] = newLayers.splice(startIndex, 1);
      newLayers.splice(endIndex, 0, removed);
      return { layers: newLayers };
    });
  },

  clearAllLayers: () => {
    set({ layers: [] });
  },

  // Load a preset wall assembly
  loadPreset: (presetLayers) => {
    set({ layers: presetLayers });
  },

  // Settings actions
  setUnitSystem: (unitSystem) => {
    set((state) => ({
      settings: { ...state.settings, unitSystem },
    }));
  },

  setViewMode: (viewMode) => {
    set((state) => ({
      settings: { ...state.settings, viewMode },
    }));
  },

  toggleShowLabels: () => {
    set((state) => ({
      settings: { ...state.settings, showLabels: !state.settings.showLabels },
    }));
  },

  toggleIncludeAirFilms: () => {
    set((state) => ({
      settings: { ...state.settings, includeAirFilms: !state.settings.includeAirFilms },
    }));
  },

  setIndoorTemp: (temp) => {
    set((state) => ({
      settings: { ...state.settings, indoorTemp: temp },
    }));
  },

  setOutdoorTemp: (temp) => {
    set((state) => ({
      settings: { ...state.settings, outdoorTemp: temp },
    }));
  },

  setIndoorHumidity: (humidity) => {
    set((state) => ({
      settings: { ...state.settings, indoorHumidity: humidity },
    }));
  },

  updateSettings: (newSettings) => {
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
    }));
  },

  // Helper to get layer display info
  getLayerDisplayInfo: (layer) => {
    if (layer.isFramingAssembly) {
      const framingType = get().framingTypesMap[layer.framingTypeId];
      const cavityInsulation = get().cavityInsulationsMap[layer.cavityInsulationId];
      return {
        name: `${framingType?.name || 'Unknown'} + ${cavityInsulation?.name || 'Unknown'}`,
        nameKo: `${framingType?.nameKo || ''} + ${cavityInsulation?.nameKo || ''}`,
        color: cavityInsulation?.color || '#CCC',
        studColor: framingType?.studColor || '#999',
        framingType,
        cavityInsulation,
      };
    } else {
      const material = get().materialsMap[layer.materialId];
      return {
        name: material?.name || 'Unknown',
        nameKo: material?.nameKo || '',
        color: material?.color || '#CCC',
        material,
      };
    }
  },
}));

export default useWallStore;
