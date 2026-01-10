import { useState } from 'react';
import useWallStore from '../../store/useWallStore';
import './LayerList.css';

const LayerList = () => {
  const {
    layers,
    materials,
    materialsMap,
    framingTypes,
    framingTypesMap,
    cavityInsulationsMap,
    cavityInsulations,
    settings,
    removeLayer,
    updateLayerThickness,
    updateLayerMaterial,
    updateFramingType,
    updateFramingCavityInsulation,
    reorderLayers,
    clearAllLayers,
  } = useWallStore();

  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleDragStart = (e, index) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    setDragOverIndex(index);
  };

  const handleDragEnd = () => {
    if (dragIndex !== null && dragOverIndex !== null && dragIndex !== dragOverIndex) {
      reorderLayers(dragIndex, dragOverIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleThicknessChange = (layerId, value, unit) => {
    const numValue = parseFloat(value) || 0;
    const layer = layers.find((l) => l.id === layerId);
    if (!layer) return;

    if (unit === 'imperial') {
      updateLayerThickness(layerId, {
        imperial: numValue,
        metric: numValue * 25.4,
      });
    } else {
      updateLayerThickness(layerId, {
        imperial: numValue / 25.4,
        metric: numValue,
      });
    }
  };

  // Get compatible cavity insulations for a framing type
  const getCompatibleInsulations = (framingType) => {
    if (!framingType) return [];
    const depth = framingType.studDepth.imperial;
    return cavityInsulations.filter(ci => Math.abs(ci.forDepth.imperial - depth) < 0.5);
  };

  // Get materials in the same category
  const getMaterialsInCategory = (categoryId) => {
    return materials.filter(m => m.category === categoryId && !m.isAirFilm);
  };

  const handleClearAll = () => {
    if (showClearConfirm) {
      clearAllLayers();
      setShowClearConfirm(false);
    } else {
      setShowClearConfirm(true);
    }
  };

  return (
    <div className="layer-list">
      <button
        className={`layer-list-header ${isExpanded ? 'expanded' : ''}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span className="expand-icon">🧱</span>
        <h3>Wall Assembly</h3>
        <span className="layer-count">{layers.length} layers</span>
      </button>

      {isExpanded && (
        <>
          {layers.length === 0 ? (
        <div className="empty-state">
          <p>No layers added yet.</p>
          <p className="hint">Select materials from the left panel to build your wall assembly.</p>
        </div>
      ) : (
        <>
          {/* Interior label at top */}
          <div className="direction-label-row">
            <span className="direction-label interior">Interior ↓</span>
          </div>

          <div className="layers">
          {layers.map((layer, index) => {
            const isDragging = dragIndex === index;
            const isDragOver = dragOverIndex === index;

            // Framing Assembly Layer
            if (layer.isFramingAssembly) {
              const framingType = framingTypesMap[layer.framingTypeId];
              const cavityInsulation = cavityInsulationsMap[layer.cavityInsulationId];

              if (!framingType) return null;

              const compatibleInsulations = getCompatibleInsulations(framingType);

              return (
                <div
                  key={layer.id}
                  className={`layer-item framing-layer ${isDragging ? 'dragging' : ''} ${
                    isDragOver ? 'drag-over' : ''
                  }`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={handleDragEnd}
                >
                  <div className="layer-drag-handle">⋮⋮</div>

                  <div className="framing-color-preview">
                    <div
                      className="stud-color"
                      style={{ backgroundColor: framingType.studColor }}
                    />
                    <div
                      className="cavity-color"
                      style={{ backgroundColor: cavityInsulation?.color || '#F5E6A3' }}
                    />
                    <div
                      className="stud-color"
                      style={{ backgroundColor: framingType.studColor }}
                    />
                  </div>

                  <div className="layer-info framing-info">
                    <select
                      value={layer.framingTypeId}
                      onChange={(e) => updateFramingType(layer.id, e.target.value)}
                      className="framing-select"
                    >
                      {framingTypes.map(ft => (
                        <option key={ft.id} value={ft.id}>
                          {ft.name}
                        </option>
                      ))}
                    </select>
                    <div className="cavity-selector">
                      <select
                        value={layer.cavityInsulationId}
                        onChange={(e) => updateFramingCavityInsulation(layer.id, e.target.value)}
                        className="cavity-select"
                      >
                        {compatibleInsulations.map(ci => (
                          <option key={ci.id} value={ci.id}>
                            {ci.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="layer-thickness framing-thickness">
                    <span className="thickness-value">
                      {settings.unitSystem === 'imperial'
                        ? layer.thickness.imperial.toFixed(2)
                        : layer.thickness.metric.toFixed(1)}
                    </span>
                    <span className="thickness-unit">
                      {settings.unitSystem === 'imperial' ? 'in' : 'mm'}
                    </span>
                  </div>

                  <button
                    className="remove-btn"
                    onClick={() => removeLayer(layer.id)}
                    title="Remove layer"
                  >
                    ×
                  </button>
                </div>
              );
            }

            // Regular Material Layer
            const material = materialsMap[layer.materialId];
            if (!material) return null;

            return (
              <div
                key={layer.id}
                className={`layer-item ${isDragging ? 'dragging' : ''} ${
                  isDragOver ? 'drag-over' : ''
                }`}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={handleDragEnd}
              >
                <div className="layer-drag-handle">⋮⋮</div>

                <div
                  className="layer-color"
                  style={{ backgroundColor: material.color }}
                />

                <div className="layer-info">
                  <select
                    value={layer.materialId}
                    onChange={(e) => updateLayerMaterial(layer.id, e.target.value)}
                    className="material-select"
                  >
                    {getMaterialsInCategory(material.category).map(m => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="layer-thickness">
                  <input
                    type="number"
                    className="thickness-input"
                    value={
                      settings.unitSystem === 'imperial'
                        ? layer.thickness.imperial.toFixed(3)
                        : layer.thickness.metric.toFixed(1)
                    }
                    onChange={(e) =>
                      handleThicknessChange(layer.id, e.target.value, settings.unitSystem)
                    }
                    onWheel={(e) => e.target.blur()}
                    step={settings.unitSystem === 'imperial' ? 0.125 : 1}
                    min={0}
                  />
                  <span className="thickness-unit">
                    {settings.unitSystem === 'imperial' ? 'in' : 'mm'}
                  </span>
                </div>

                <button
                  className="remove-btn"
                  onClick={() => removeLayer(layer.id)}
                  title="Remove layer"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>

          {/* Exterior label at bottom */}
          <div className="direction-label-row">
            <span className="direction-label exterior">Exterior</span>
          </div>

          {/* Clear All button at bottom */}
          <div className="clear-all-row">
            <button
              className="clear-all-btn"
              onClick={handleClearAll}
            >
              Clear All
            </button>
            {showClearConfirm && (
              <>
                <button
                  className="confirm-btn"
                  onClick={handleClearAll}
                >
                  Confirm
                </button>
                <button
                  className="cancel-btn"
                  onClick={() => setShowClearConfirm(false)}
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </>
          )}
        </>
      )}
    </div>
  );
};

export default LayerList;
