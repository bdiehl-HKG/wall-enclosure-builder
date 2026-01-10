import { useMemo, useState } from 'react';
import useWallStore from '../../store/useWallStore';
import {
  calculateTemperatureGradient,
  calculateFramingAssemblyRValue,
  analyzeCondensationRisk
} from '../../utils/rValueCalculator';
import './RValuePanel.css';

const RValuePanel = () => {
  const {
    layers,
    materialsMap,
    framingTypesMap,
    cavityInsulationsMap,
    settings,
    setIndoorTemp,
    setOutdoorTemp,
    setIndoorHumidity
  } = useWallStore();

  // Local state for temperature inputs (only used while editing)
  const [indoorTempInput, setIndoorTempInput] = useState(null);
  const [outdoorTempInput, setOutdoorTempInput] = useState(null);

  // Compute displayed value from store (used when not editing)
  const getIndoorDisplayValue = () => {
    return settings.unitSystem === 'imperial'
      ? String(Math.round(settings.indoorTemp * 9/5 + 32))
      : String(settings.indoorTemp);
  };

  const getOutdoorDisplayValue = () => {
    return settings.unitSystem === 'imperial'
      ? String(Math.round(settings.outdoorTemp * 9/5 + 32))
      : String(settings.outdoorTemp);
  };

  // Calculate R-value data including framing assemblies
  const rValueData = useMemo(() => {
    const layerDetails = [];
    let totalR = 0;

    // Add interior air film if enabled
    if (settings.includeAirFilms) {
      const interiorAirFilm = { rValue: 0.68, name: 'Interior Air Film', isAirFilm: true };
      layerDetails.push({
        id: 'air-film-interior',
        name: interiorAirFilm.name,
        rValue: interiorAirFilm.rValue,
        rsi: interiorAirFilm.rValue * 0.17611,
        isAirFilm: true,
      });
      totalR += interiorAirFilm.rValue;
    }

    // Process each layer
    layers.forEach((layer) => {
      if (layer.isFramingAssembly) {
        // Handle framing assembly with Parallel Path Method
        const framingType = framingTypesMap[layer.framingTypeId];
        const cavityInsulation = cavityInsulationsMap[layer.cavityInsulationId];

        if (!framingType || !cavityInsulation) return;

        const assemblyR = calculateFramingAssemblyRValue(framingType, cavityInsulation);

        layerDetails.push({
          id: layer.id,
          name: `${framingType.name}`,
          nameKo: framingType.nameKo,
          rValue: assemblyR.effectiveR,
          rsi: assemblyR.effectiveR * 0.17611,
          thickness: layer.thickness,
          isFramingAssembly: true,
          nominalR: assemblyR.nominalR,
          thermalBridgingLoss: assemblyR.thermalBridgingLoss,
          framingType,
          cavityInsulation,
          framingFactor: framingType.framingFactor,
          color: cavityInsulation.color,
        });

        totalR += assemblyR.effectiveR;
      } else {
        // Handle regular material
        const material = materialsMap[layer.materialId];
        if (!material) return;

        const rValue = material.rValuePerInch * layer.thickness.imperial;

        layerDetails.push({
          id: layer.id,
          name: material.name,
          nameKo: material.nameKo,
          rValue,
          rsi: rValue * 0.17611,
          thickness: layer.thickness,
          color: material.color,
        });

        totalR += rValue;
      }
    });

    // Add exterior air film if enabled
    if (settings.includeAirFilms) {
      const exteriorAirFilm = { rValue: 0.17, name: 'Exterior Air Film', isAirFilm: true };
      layerDetails.push({
        id: 'air-film-exterior',
        name: exteriorAirFilm.name,
        rValue: exteriorAirFilm.rValue,
        rsi: exteriorAirFilm.rValue * 0.17611,
        isAirFilm: true,
      });
      totalR += exteriorAirFilm.rValue;
    }

    return {
      layerDetails,
      totalR,
      totalRSI: totalR * 0.17611,
    };
  }, [layers, materialsMap, framingTypesMap, cavityInsulationsMap, settings.includeAirFilms]);

  const temperatures = useMemo(() => {
    if (rValueData.totalR === 0) return [];
    return calculateTemperatureGradient(
      rValueData.layerDetails,
      rValueData.totalR,
      settings.indoorTemp,
      settings.outdoorTemp
    );
  }, [rValueData, settings.indoorTemp, settings.outdoorTemp]);

  // Calculate condensation risk
  const condensationAnalysis = useMemo(() => {
    if (temperatures.length === 0) return null;
    return analyzeCondensationRisk(temperatures, settings.indoorHumidity);
  }, [temperatures, settings.indoorHumidity]);

  // Calculate bar width for visual representation
  const getBarWidth = (rValue) => {
    if (rValueData.totalR === 0) return 0;
    return Math.max((rValue / rValueData.totalR) * 100, 2);
  };

  // Format temperature based on unit system (internal is always Celsius)
  const formatTemp = (tempC) => {
    if (settings.unitSystem === 'imperial') {
      return `${Math.round(tempC * 9/5 + 32)}°F`;
    }
    return `${tempC.toFixed(1)}°C`;
  };

  return (
    <div className="rvalue-panel">
      <h3 className="panel-title">R-Value Summary</h3>

      {layers.length === 0 ? (
        <div className="empty-state">
          <p>Add layers to see R-value calculation</p>
        </div>
      ) : (
        <>
          {/* Total R-value display */}
          <div className="total-rvalue">
            <div className="total-label">Effective Assembly R-Value</div>
            <div className="total-display">
              {settings.unitSystem === 'metric' ? (
                <>
                  <span className="total-value">RSI {rValueData.totalRSI.toFixed(2)}</span>
                  <span className="total-alt">(R-{rValueData.totalR.toFixed(1)})</span>
                </>
              ) : (
                <>
                  <span className="total-value">R-{rValueData.totalR.toFixed(1)}</span>
                  <span className="total-alt">(RSI {rValueData.totalRSI.toFixed(2)})</span>
                </>
              )}
            </div>
          </div>

          {/* U-Value */}
          <div className="uvalue-section">
            <div className="uvalue-row">
              <span>U-Value:</span>
              <span className="uvalue">
                {rValueData.totalR > 0
                  ? `${(1 / rValueData.totalR).toFixed(3)} BTU/(h·ft²·°F)`
                  : '-'}
              </span>
            </div>
            <div className="uvalue-row metric">
              <span>U-Value (SI):</span>
              <span className="uvalue">
                {rValueData.totalRSI > 0
                  ? `${(1 / rValueData.totalRSI).toFixed(3)} W/(m²·K)`
                  : '-'}
              </span>
            </div>
          </div>

          {/* Layer breakdown */}
          <div className="layer-breakdown">
            <div className="breakdown-header">
              <span>Layer</span>
              <span>R-Value</span>
            </div>

            <div className="breakdown-list">
              {rValueData.layerDetails.map((layer) => (
                <div
                  key={layer.id}
                  className={`breakdown-item ${layer.isAirFilm ? 'air-film' : ''} ${layer.isFramingAssembly ? 'framing-assembly' : ''}`}
                >
                  <div className="breakdown-info">
                    <div className="breakdown-name-row">
                      <span className="breakdown-name">
                        {layer.isAirFilm ? `[${layer.name}]` : layer.name}
                      </span>
                      <span className="breakdown-rvalue">
                        <span className="value-text">
                          {settings.unitSystem === 'metric'
                            ? layer.rsi.toFixed(2)
                            : layer.rValue.toFixed(2)}
                        </span>
                      </span>
                    </div>
                    {!layer.isAirFilm && layer.thickness && (
                      <span className="breakdown-thickness">
                        {settings.unitSystem === 'metric'
                          ? `${layer.thickness.metric.toFixed(1)} mm`
                          : `${layer.thickness.imperial.toFixed(2)}"`}
                      </span>
                    )}
                    {layer.isFramingAssembly && (
                      <div className="framing-detail">
                        <span className="cavity-name">{layer.cavityInsulation?.name}</span>
                        <span className="framing-factor">FF: {(layer.framingFactor * 100).toFixed(0)}%</span>
                      </div>
                    )}
                    {/* R-value proportion bar */}
                    {!layer.isAirFilm && (
                      <div className="rvalue-bar-container">
                        <div
                          className="rvalue-bar"
                          style={{
                            width: `${getBarWidth(layer.rValue)}%`,
                            backgroundColor: layer.isFramingAssembly ? '#4ade80' : (layer.color || '#667eea')
                          }}
                        />
                        <span className="rvalue-percent">{getBarWidth(layer.rValue).toFixed(1)}%</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Temperature & Condensation Analysis */}
          <div className="temp-gradient-section">
            <h4 className="section-title">Temperature & Condensation</h4>

            <div className="temp-inputs">
              <div className="temp-input-group">
                <label>Indoor</label>
                <div className="input-with-unit">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={indoorTempInput !== null ? indoorTempInput : getIndoorDisplayValue()}
                    onFocus={() => setIndoorTempInput(getIndoorDisplayValue())}
                    onChange={(e) => setIndoorTempInput(e.target.value)}
                    onBlur={() => {
                      const num = parseFloat(indoorTempInput || '');
                      if (!isNaN(num)) {
                        const celsius = settings.unitSystem === 'imperial'
                          ? (num - 32) * 5/9
                          : num;
                        setIndoorTemp(Math.round(celsius * 10) / 10);
                      }
                      setIndoorTempInput(null);
                    }}
                    className="temp-input"
                  />
                  <span className="unit">{settings.unitSystem === 'imperial' ? '°F' : '°C'}</span>
                </div>
              </div>
              <div className="temp-input-group">
                <label>Outdoor</label>
                <div className="input-with-unit">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={outdoorTempInput !== null ? outdoorTempInput : getOutdoorDisplayValue()}
                    onFocus={() => setOutdoorTempInput(getOutdoorDisplayValue())}
                    onChange={(e) => setOutdoorTempInput(e.target.value)}
                    onBlur={() => {
                      const num = parseFloat(outdoorTempInput || '');
                      if (!isNaN(num)) {
                        const celsius = settings.unitSystem === 'imperial'
                          ? (num - 32) * 5/9
                          : num;
                        setOutdoorTemp(Math.round(celsius * 10) / 10);
                      }
                      setOutdoorTempInput(null);
                    }}
                    className="temp-input"
                  />
                  <span className="unit">{settings.unitSystem === 'imperial' ? '°F' : '°C'}</span>
                </div>
              </div>
            </div>

            {/* Humidity Presets */}
            <div className="humidity-section">
              <label className="humidity-label">Humidity</label>
              <div className="humidity-presets">
                <button
                  className={`humidity-btn ${settings.indoorHumidity === 30 ? 'active' : ''}`}
                  onClick={() => setIndoorHumidity(30)}
                >
                  Dry 30%
                </button>
                <button
                  className={`humidity-btn ${settings.indoorHumidity === 40 ? 'active' : ''}`}
                  onClick={() => setIndoorHumidity(40)}
                >
                  Normal 40%
                </button>
                <button
                  className={`humidity-btn ${settings.indoorHumidity === 60 ? 'active' : ''}`}
                  onClick={() => setIndoorHumidity(60)}
                >
                  Humid 60%
                </button>
              </div>
            </div>

            {/* Dew Point Display */}
            {condensationAnalysis && (
              <div className="dewpoint-display">
                <span className="dewpoint-label">Dew Point:</span>
                <span className="dewpoint-value">{formatTemp(condensationAnalysis.dewPoint)}</span>
              </div>
            )}

            {/* Condensation Warning */}
            {condensationAnalysis?.hasCondensationRisk && (
              <div className="condensation-warning">
                <span className="warning-icon">⚠</span>
                <div className="warning-content">
                  <span className="warning-title">Condensation Risk</span>
                  <span className="warning-detail">
                    Temperature drops below dew point ({formatTemp(condensationAnalysis.dewPoint)})
                    {condensationAnalysis.firstCondensationPoint?.layerName &&
                      ` at ${condensationAnalysis.firstCondensationPoint.layerName}`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default RValuePanel;
