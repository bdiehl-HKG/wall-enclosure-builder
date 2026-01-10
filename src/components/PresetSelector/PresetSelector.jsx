import { useState } from 'react';
import useWallStore from '../../store/useWallStore';
import presets from '../../data/presets';
import './PresetSelector.css';

const PresetSelector = () => {
  const { loadPreset, materialsMap, framingTypesMap, layers } = useWallStore();
  const [isExpanded, setIsExpanded] = useState(false);
  const [pendingPreset, setPendingPreset] = useState(null);

  const handlePresetClick = (preset) => {
    // If there are existing layers, ask for confirmation
    if (layers.length > 0) {
      setPendingPreset(preset.id);
    } else {
      handleLoadPreset(preset);
    }
  };

  const handleConfirmPreset = (preset) => {
    handleLoadPreset(preset);
    setPendingPreset(null);
  };

  const handleLoadPreset = (preset) => {
    // Convert preset layers to full layer objects with unique IDs
    const layers = preset.layers.map((layerDef) => {
      const id = `layer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      if (layerDef.isFramingAssembly) {
        const framingType = framingTypesMap[layerDef.framingTypeId];
        return {
          id,
          isFramingAssembly: true,
          framingTypeId: layerDef.framingTypeId,
          cavityInsulationId: layerDef.cavityInsulationId,
          thickness: framingType ? { ...framingType.studDepth } : { imperial: 5.5, metric: 140 }
        };
      } else {
        const material = materialsMap[layerDef.materialId];
        return {
          id,
          isFramingAssembly: false,
          materialId: layerDef.materialId,
          thickness: material ? { ...material.defaultThickness } : { imperial: 0.5, metric: 12.7 }
        };
      }
    });

    loadPreset(layers);
  };

  return (
    <div className="preset-selector">
      <button
        className={`preset-header ${isExpanded ? 'expanded' : ''}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span className="preset-icon">{isExpanded ? '📂' : '📁'}</span>
        <span className="preset-title">Start from Preset</span>
      </button>

      {isExpanded && (
        <div className="preset-list">
          {presets.map((preset) => (
            <div
              key={preset.id}
              className={`preset-card ${pendingPreset === preset.id ? 'pending' : ''}`}
              onClick={() => pendingPreset !== preset.id && handlePresetClick(preset)}
            >
              <div className="preset-info">
                <div className="preset-name">{preset.name}</div>
                <div className="preset-description">
                  {preset.description}
                </div>
              </div>
              <div className="preset-meta">
                <span className="preset-rvalue">~R-{preset.estimatedR}</span>
                <span className="preset-climate">{preset.climate}</span>
              </div>
              {pendingPreset === preset.id && (
                <div className="preset-confirm">
                  <span className="confirm-message">Replace current layers?</span>
                  <button
                    className="confirm-btn"
                    onClick={(e) => { e.stopPropagation(); handleConfirmPreset(preset); }}
                  >
                    Confirm
                  </button>
                  <button
                    className="cancel-btn"
                    onClick={(e) => { e.stopPropagation(); setPendingPreset(null); }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PresetSelector;
