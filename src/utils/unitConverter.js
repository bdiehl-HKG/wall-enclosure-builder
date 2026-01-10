// Unit conversion utilities

// R-value (Imperial) to RSI (Metric) conversion factor
// 1 R = 0.176110 RSI (m²·K/W)
const R_TO_RSI = 0.176110;

// Inch to mm conversion
const INCH_TO_MM = 25.4;

export const rToRsi = (rValue) => {
  return rValue * R_TO_RSI;
};

export const rsiToR = (rsi) => {
  return rsi / R_TO_RSI;
};

export const inchToMm = (inches) => {
  return inches * INCH_TO_MM;
};

export const mmToInch = (mm) => {
  return mm / INCH_TO_MM;
};

export const formatRValue = (value, unitSystem) => {
  if (unitSystem === 'metric') {
    const rsi = rToRsi(value);
    return `RSI ${rsi.toFixed(2)}`;
  }
  return `R-${value.toFixed(1)}`;
};

export const formatThickness = (imperial, metric, unitSystem) => {
  if (unitSystem === 'metric') {
    return `${metric.toFixed(1)} mm`;
  }

  // Format imperial as fraction or decimal
  if (imperial < 1) {
    // Common fractions
    const fractions = {
      0.5: '1/2"',
      0.625: '5/8"',
      0.75: '3/4"',
      0.4375: '7/16"',
      0.25: '1/4"',
      0.125: '1/8"',
    };

    // Check for common fractions
    for (const [decimal, fraction] of Object.entries(fractions)) {
      if (Math.abs(imperial - parseFloat(decimal)) < 0.01) {
        return fraction;
      }
    }
  }

  return `${imperial.toFixed(2)}"`;
};

export const convertThickness = (value, fromUnit, toUnit) => {
  if (fromUnit === toUnit) return value;

  if (fromUnit === 'imperial' && toUnit === 'metric') {
    return inchToMm(value);
  }

  if (fromUnit === 'metric' && toUnit === 'imperial') {
    return mmToInch(value);
  }

  return value;
};
