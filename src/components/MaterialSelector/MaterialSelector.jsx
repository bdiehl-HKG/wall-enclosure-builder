import { useState } from 'react';
import useWallStore from '../../store/useWallStore';
import PresetSelector from '../PresetSelector';
import './MaterialSelector.css';

const MaterialSelector = () => {
  const {
    categories,
    materials,
    framingTypes,
    cavityInsulations,
    addLayer,
    addFramingAssembly,
    settings
  } = useWallStore();
  const [isExpanded, setIsExpanded] = useState(true);
  const [expandedCategories, setExpandedCategories] = useState(['framing', 'insulation']);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFramingType, setSelectedFramingType] = useState('wood_2x6_16oc');
  const [selectedCavityInsulation, setSelectedCavityInsulation] = useState('fiberglass_batt_r19');

  const toggleCategory = (categoryId) => {
    setExpandedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const getMaterialsByCategory = (categoryId) => {
    return materials.filter(
      (m) => m.category === categoryId && !m.isAirFilm
    );
  };

  const filteredMaterials = searchTerm
    ? materials.filter(
        (m) =>
          !m.isAirFilm &&
          (m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.nameKo.includes(searchTerm))
      )
    : null;

  const handleAddMaterial = (materialId) => {
    addLayer(materialId);
  };

  const handleAddFramingAssembly = () => {
    addFramingAssembly(selectedFramingType, selectedCavityInsulation);
  };

  // Get compatible cavity insulations for selected framing type
  const getCompatibleInsulations = () => {
    const framingType = framingTypes.find(ft => ft.id === selectedFramingType);
    if (!framingType) return cavityInsulations;

    const depth = framingType.studDepth.imperial;
    return cavityInsulations.filter(ci => {
      // Allow insulations that match the framing depth
      return Math.abs(ci.forDepth.imperial - depth) < 0.5;
    });
  };

  const compatibleInsulations = getCompatibleInsulations();

  // Calculate effective R-value for the selected framing assembly
  const getFramingAssemblyInfo = () => {
    const framingType = framingTypes.find(ft => ft.id === selectedFramingType);
    const cavityInsulation = cavityInsulations.find(ci => ci.id === selectedCavityInsulation);

    if (!framingType || !cavityInsulation) return null;

    const depth = framingType.studDepth.imperial;
    const framingFactor = framingType.framingFactor;

    let rFramingPath = framingType.studRValuePerInch * depth;
    let rCavityPath = cavityInsulation.rValueTotal;

    if (framingType.studMaterial === 'steel' && framingType.steelCorrectionFactor) {
      rCavityPath = cavityInsulation.rValueTotal * framingType.steelCorrectionFactor;
      rFramingPath = 0.5;
    }

    const uFraming = 1 / rFramingPath;
    const uCavity = 1 / rCavityPath;
    const uEffective = (framingFactor * uFraming) + ((1 - framingFactor) * uCavity);
    const effectiveR = 1 / uEffective;
    const thermalBridgingLoss = ((cavityInsulation.rValueTotal - effectiveR) / cavityInsulation.rValueTotal) * 100;

    return {
      effectiveR,
      nominalR: cavityInsulation.rValueTotal,
      thermalBridgingLoss: Math.max(0, thermalBridgingLoss),
      depth: framingType.studDepth,
      framingType,
      cavityInsulation
    };
  };

  const assemblyInfo = getFramingAssemblyInfo();

  return (
    <div className="material-selector">
      <PresetSelector />

      <button
        className={`selector-header ${isExpanded ? 'expanded' : ''}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span className="expand-icon">{isExpanded ? '🧱' : '🧱'}</span>
        <h2 className="selector-title">Materials</h2>
      </button>

      {isExpanded && (
        <>
          <div className="search-box">
        <input
          type="text"
          placeholder="Search materials..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        {searchTerm && (
          <button
            className="clear-search"
            onClick={() => setSearchTerm('')}
          >
            x
          </button>
        )}
      </div>

      {filteredMaterials ? (
        <div className="search-results">
          {filteredMaterials.map((material) => (
            <MaterialItem
              key={material.id}
              material={material}
              unitSystem={settings.unitSystem}
              onAdd={() => handleAddMaterial(material.id)}
            />
          ))}
          {filteredMaterials.length === 0 && (
            <div className="no-results">No materials found</div>
          )}
        </div>
      ) : (
        <div className="categories">
          {/* Framing Assembly Section - Special UI */}
          <div className="category">
            <button
              className={`category-header framing-header ${
                expandedCategories.includes('framing') ? 'expanded' : ''
              }`}
              onClick={() => toggleCategory('framing')}
            >
              <span className="category-icon">📦</span>
              <span className="category-name">Framing Assembly</span>
            </button>

            {expandedCategories.includes('framing') && (
              <div className="framing-assembly-section">
                <div className="framing-selector">
                  <label className="selector-label">Framing Type</label>
                  <select
                    value={selectedFramingType}
                    onChange={(e) => {
                      setSelectedFramingType(e.target.value);
                      // Reset cavity insulation to compatible default
                      const ft = framingTypes.find(f => f.id === e.target.value);
                      if (ft) setSelectedCavityInsulation(ft.defaultCavityInsulation);
                    }}
                    className="framing-select"
                  >
                    {framingTypes.map(ft => (
                      <option key={ft.id} value={ft.id}>
                        {ft.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="framing-selector">
                  <label className="selector-label">Cavity Insulation</label>
                  <select
                    value={selectedCavityInsulation}
                    onChange={(e) => setSelectedCavityInsulation(e.target.value)}
                    className="framing-select"
                  >
                    {compatibleInsulations.map(ci => (
                      <option key={ci.id} value={ci.id}>
                        {ci.name}
                      </option>
                    ))}
                  </select>
                </div>

                {assemblyInfo && (
                  <div className="assembly-preview">
                    <div className="assembly-visual">
                      <div
                        className="stud-preview"
                        style={{ backgroundColor: assemblyInfo.framingType.studColor }}
                      />
                      <div
                        className="cavity-preview"
                        style={{ backgroundColor: assemblyInfo.cavityInsulation.color }}
                      />
                      <div
                        className="stud-preview"
                        style={{ backgroundColor: assemblyInfo.framingType.studColor }}
                      />
                    </div>
                    <div className="assembly-stats">
                      <div className="stat-row">
                        <span className="stat-label">Depth:</span>
                        <span className="stat-value">
                          {settings.unitSystem === 'metric'
                            ? `${assemblyInfo.depth.metric} mm`
                            : `${assemblyInfo.depth.imperial}"`}
                        </span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-label">Nominal R:</span>
                        <span className="stat-value nominal">R-{assemblyInfo.nominalR.toFixed(1)}</span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-label">Effective R:</span>
                        <span className="stat-value effective">R-{assemblyInfo.effectiveR.toFixed(1)}</span>
                      </div>
                      <div className="stat-row thermal-loss">
                        <span className="stat-label">Thermal Bridging Loss:</span>
                        <span className="stat-value loss">-{assemblyInfo.thermalBridgingLoss.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  className="add-framing-btn"
                  onClick={handleAddFramingAssembly}
                >
                  + Add Framing Assembly
                </button>
              </div>
            )}
          </div>

          {/* Regular Material Categories */}
          {categories
            .filter((cat) => cat.id !== 'other' && cat.id !== 'support')
            .map((category) => {
              const icon = '📦';

              return (
              <div key={category.id} className="category">
                <button
                  className={`category-header ${
                    expandedCategories.includes(category.id) ? 'expanded' : ''
                  }`}
                  onClick={() => toggleCategory(category.id)}
                >
                  <span className="category-icon">{icon}</span>
                  <span className="category-name">{category.name}</span>
                </button>

                {expandedCategories.includes(category.id) && (
                  <div className="category-materials">
                    {getMaterialsByCategory(category.id).map((material) => (
                      <MaterialItem
                        key={material.id}
                        material={material}
                        unitSystem={settings.unitSystem}
                        onAdd={() => handleAddMaterial(material.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
              );
            })}
        </div>
          )}
        </>
      )}
    </div>
  );
};

const MaterialItem = ({ material, unitSystem, onAdd }) => {
  const thickness =
    unitSystem === 'metric'
      ? `${material.defaultThickness.metric.toFixed(1)} mm`
      : `${material.defaultThickness.imperial}" `;

  const rValue =
    unitSystem === 'metric'
      ? `RSI ${(material.rValuePerInch * material.defaultThickness.imperial * 0.17611).toFixed(2)}`
      : `R-${(material.rValuePerInch * material.defaultThickness.imperial).toFixed(1)}`;

  return (
    <div className="material-item" onClick={onAdd}>
      <div
        className="material-color"
        style={{ backgroundColor: material.color }}
      />
      <div className="material-info">
        <div className="material-name">{material.name}</div>
        <div className="material-details">
          <span className="material-thickness">{thickness}</span>
          <span className="material-rvalue">{rValue}</span>
        </div>
      </div>
      <button className="add-btn" title="Add to wall">
        +
      </button>
    </div>
  );
};

export default MaterialSelector;
