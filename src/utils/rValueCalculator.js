// R-value calculation utilities with Parallel Path Method
import { rToRsi } from './unitConverter';

/**
 * Calculate R-value for a simple (non-framing) layer
 */
export const calculateSimpleLayerRValue = (material, thickness) => {
  if (material.rValueFixed !== undefined) {
    return material.rValueFixed;
  }
  return material.rValuePerInch * thickness.imperial;
};

/**
 * Calculate effective R-value for a framing assembly using Parallel Path Method
 *
 * Formula: R_effective = 1 / U_effective
 * U_effective = (FF * U_framing) + ((1 - FF) * U_cavity)
 *
 * Where:
 * - FF = Framing Factor (percentage of wall that is framing)
 * - U_framing = 1 / R_framing_path
 * - U_cavity = 1 / R_cavity_path
 *
 * @param {Object} framingType - Framing type configuration
 * @param {Object} cavityInsulation - Cavity insulation configuration
 * @returns {Object} { effectiveR, nominalR, rFramingPath, rCavityPath, thermalBridgingLoss }
 */
export const calculateFramingAssemblyRValue = (framingType, cavityInsulation) => {
  const depth = framingType.studDepth.imperial;
  const framingFactor = framingType.framingFactor;

  // R-value through framing path (studs)
  let rFramingPath = framingType.studRValuePerInch * depth;

  // R-value through cavity path (insulation)
  let rCavityPath = cavityInsulation.rValueTotal;

  // For steel studs, apply correction factor to cavity insulation
  // Steel studs conduct heat laterally, reducing effective cavity R-value
  if (framingType.studMaterial === 'steel' && framingType.steelCorrectionFactor) {
    // The cavity R-value is severely reduced due to steel thermal bridging
    // Using the zone method approximation
    rCavityPath = cavityInsulation.rValueTotal * framingType.steelCorrectionFactor;
    rFramingPath = 0.5; // Steel path has almost no R-value
  }

  // Parallel path calculation
  const uFraming = 1 / rFramingPath;
  const uCavity = 1 / rCavityPath;
  const uEffective = (framingFactor * uFraming) + ((1 - framingFactor) * uCavity);
  const effectiveR = 1 / uEffective;

  // Nominal R-value (what you'd expect without thermal bridging)
  const nominalR = cavityInsulation.rValueTotal;

  // Thermal bridging loss percentage
  const thermalBridgingLoss = ((nominalR - effectiveR) / nominalR) * 100;

  return {
    effectiveR,
    nominalR,
    rFramingPath,
    rCavityPath,
    framingFactor,
    thermalBridgingLoss: Math.max(0, thermalBridgingLoss),
    isFramingAssembly: true,
    studMaterial: framingType.studMaterial,
    depth: framingType.studDepth
  };
};

/**
 * Calculate total R-value for entire wall assembly
 * Handles both simple layers and framing assemblies
 */
export const calculateTotalRValue = (
  layers,
  materialsMap,
  framingTypesMap,
  cavityInsulationsMap,
  includeAirFilms = true
) => {
  const layerDetails = [];
  let totalR = 0;
  let totalRNominal = 0; // Without thermal bridging effects

  // Add interior air film
  if (includeAirFilms) {
    const interiorFilm = materialsMap['interior_air_film'];
    if (interiorFilm) {
      const rValue = interiorFilm.rValueFixed || 0.68;
      layerDetails.push({
        id: 'interior_air_film',
        name: interiorFilm.name,
        nameKo: interiorFilm.nameKo,
        rValue,
        rValueNominal: rValue,
        rsi: rToRsi(rValue),
        isAirFilm: true,
        color: interiorFilm.color
      });
      totalR += rValue;
      totalRNominal += rValue;
    }
  }

  // Process each layer
  layers.forEach((layer) => {
    // Check if this is a framing assembly layer
    if (layer.isFramingAssembly && layer.framingTypeId && layer.cavityInsulationId) {
      const framingType = framingTypesMap[layer.framingTypeId];
      const cavityInsulation = cavityInsulationsMap[layer.cavityInsulationId];

      if (framingType && cavityInsulation) {
        const framingResult = calculateFramingAssemblyRValue(framingType, cavityInsulation);

        layerDetails.push({
          id: layer.id,
          name: `${framingType.name} + ${cavityInsulation.name}`,
          nameKo: `${framingType.nameKo} + ${cavityInsulation.nameKo}`,
          rValue: framingResult.effectiveR,
          rValueNominal: framingResult.nominalR,
          rsi: rToRsi(framingResult.effectiveR),
          rsiNominal: rToRsi(framingResult.nominalR),
          thickness: framingType.studDepth,
          isFramingAssembly: true,
          framingType,
          cavityInsulation,
          framingFactor: framingResult.framingFactor,
          thermalBridgingLoss: framingResult.thermalBridgingLoss,
          studMaterial: framingResult.studMaterial,
          color: cavityInsulation.color,
          studColor: framingType.studColor
        });

        totalR += framingResult.effectiveR;
        totalRNominal += framingResult.nominalR;
      }
    } else {
      // Simple layer (continuous insulation, sheathing, finish, etc.)
      const material = materialsMap[layer.materialId];
      if (!material) return;

      const rValue = calculateSimpleLayerRValue(material, layer.thickness);

      layerDetails.push({
        id: layer.id,
        materialId: layer.materialId,
        name: material.name,
        nameKo: material.nameKo,
        thickness: layer.thickness,
        rValue,
        rValueNominal: rValue,
        rsi: rToRsi(rValue),
        isAirFilm: false,
        isFramingAssembly: false,
        isContinuousInsulation: material.isContinuousInsulation || false,
        controlLayers: material.controlLayers,
        color: material.color,
        hatchPattern: material.hatchPattern
      });

      totalR += rValue;
      totalRNominal += rValue;
    }
  });

  // Add exterior air film
  if (includeAirFilms) {
    const exteriorFilm = materialsMap['exterior_air_film'];
    if (exteriorFilm) {
      const rValue = exteriorFilm.rValueFixed || 0.17;
      layerDetails.push({
        id: 'exterior_air_film',
        name: exteriorFilm.name,
        nameKo: exteriorFilm.nameKo,
        rValue,
        rValueNominal: rValue,
        rsi: rToRsi(rValue),
        isAirFilm: true,
        color: exteriorFilm.color
      });
      totalR += rValue;
      totalRNominal += rValue;
    }
  }

  // Calculate overall thermal bridging impact
  const overallThermalBridgingLoss = totalRNominal > 0
    ? ((totalRNominal - totalR) / totalRNominal) * 100
    : 0;

  return {
    totalR,
    totalRSI: rToRsi(totalR),
    totalRNominal,
    totalRSINominal: rToRsi(totalRNominal),
    overallThermalBridgingLoss: Math.max(0, overallThermalBridgingLoss),
    layerDetails
  };
};

/**
 * Calculate temperature at each layer boundary
 */
export const calculateTemperatureGradient = (layerDetails, totalR, indoorTemp, outdoorTemp) => {
  const tempDiff = indoorTemp - outdoorTemp;
  const temperatures = [{ position: 'interior', temp: indoorTemp }];

  let cumulativeR = 0;

  layerDetails.forEach((layer, index) => {
    cumulativeR += layer.rValue;
    const temp = indoorTemp - (cumulativeR / totalR) * tempDiff;
    temperatures.push({
      position: index,
      layerId: layer.id,
      layerName: layer.name,
      temp,
      rCumulative: cumulativeR
    });
  });

  return temperatures;
};

/**
 * Calculate dew point temperature
 */
export const calculateDewPoint = (temp, relativeHumidity) => {
  const a = 17.27;
  const b = 237.7;
  const alpha = ((a * temp) / (b + temp)) + Math.log(relativeHumidity / 100);
  return (b * alpha) / (a - alpha);
};

/**
 * Analyze condensation risk at each layer boundary
 */
export const analyzeCondensationRisk = (temperatures, indoorHumidity) => {
  const dewPoint = calculateDewPoint(temperatures[0].temp, indoorHumidity);

  const risks = temperatures.map((point) => {
    const isBelowDewPoint = point.temp < dewPoint;
    const margin = point.temp - dewPoint;

    return {
      ...point,
      dewPoint,
      isBelowDewPoint,
      margin,
      riskLevel: isBelowDewPoint ? 'high' : margin < 3 ? 'medium' : 'low'
    };
  });

  const hasCondensationRisk = risks.some(r => r.isBelowDewPoint);

  return {
    dewPoint,
    risks,
    hasCondensationRisk,
    firstCondensationPoint: risks.find(r => r.isBelowDewPoint)
  };
};

/**
 * Analyze control layer continuity and provide warnings
 */
export const analyzeControlLayers = (layerDetails) => {
  const controlLayerStatus = {
    water: { present: false, continuous: false, layers: [] },
    air: { present: false, continuous: false, layers: [] },
    thermal: { present: false, continuous: false, layers: [], totalR: 0 },
    vapor: { present: false, continuous: false, layers: [], position: null }
  };

  const warnings = [];

  layerDetails.forEach((layer, index) => {
    if (layer.isAirFilm) return;

    const controls = layer.controlLayers || {};

    // Check each control layer type
    Object.keys(controls).forEach(controlType => {
      if (controls[controlType]) {
        controlLayerStatus[controlType].present = true;
        controlLayerStatus[controlType].layers.push({
          index,
          name: layer.name,
          layer
        });

        if (controlType === 'thermal') {
          controlLayerStatus.thermal.totalR += layer.rValue;
        }

        if (controlType === 'vapor' && !controlLayerStatus.vapor.position) {
          controlLayerStatus.vapor.position = index < layerDetails.length / 2 ? 'interior' : 'exterior';
        }
      }
    });
  });

  // Generate warnings
  if (!controlLayerStatus.water.present) {
    warnings.push({
      type: 'error',
      category: 'water',
      message: 'No water control layer (WRB) detected. Rain penetration risk.',
      messageKo: '방수층(WRB)이 없습니다. 빗물 침투 위험.'
    });
  }

  if (!controlLayerStatus.air.present) {
    warnings.push({
      type: 'warning',
      category: 'air',
      message: 'No dedicated air barrier detected. Air leakage may occur.',
      messageKo: '기밀층이 없습니다. 공기 누출이 발생할 수 있습니다.'
    });
  }

  if (controlLayerStatus.vapor.position === 'exterior') {
    warnings.push({
      type: 'warning',
      category: 'vapor',
      message: 'Vapor barrier on exterior side may trap moisture. Consider smart vapor retarder.',
      messageKo: '방습층이 외부에 있어 습기가 갇힐 수 있습니다. 스마트 방습층을 고려하세요.'
    });
  }

  // Check for double vapor barrier (moisture trap)
  if (controlLayerStatus.vapor.layers.length >= 2) {
    warnings.push({
      type: 'error',
      category: 'vapor',
      message: 'Multiple vapor barriers detected. Moisture may be trapped in wall.',
      messageKo: '다중 방습층이 감지되었습니다. 벽체 내 습기가 갇힐 수 있습니다.'
    });
  }

  return {
    status: controlLayerStatus,
    warnings,
    hasErrors: warnings.some(w => w.type === 'error'),
    hasWarnings: warnings.length > 0
  };
};

/**
 * Calculate U-factor (inverse of R-value)
 */
export const calculateUFactor = (rValue) => {
  return rValue > 0 ? 1 / rValue : Infinity;
};

/**
 * Format R-value comparison between nominal and effective
 */
export const formatRValueComparison = (effectiveR, nominalR, unitSystem) => {
  if (unitSystem === 'metric') {
    return {
      effective: `RSI ${rToRsi(effectiveR).toFixed(2)}`,
      nominal: `RSI ${rToRsi(nominalR).toFixed(2)}`,
      loss: `${((nominalR - effectiveR) / nominalR * 100).toFixed(1)}%`
    };
  }
  return {
    effective: `R-${effectiveR.toFixed(1)}`,
    nominal: `R-${nominalR.toFixed(1)}`,
    loss: `${((nominalR - effectiveR) / nominalR * 100).toFixed(1)}%`
  };
};
