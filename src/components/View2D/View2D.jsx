import { useMemo, useState, useRef } from 'react';
import useWallStore from '../../store/useWallStore';
import { formatThickness } from '../../utils/unitConverter';
import {
  calculateTotalRValue,
  calculateTemperatureGradient,
  calculateDewPoint
} from '../../utils/rValueCalculator';
import './View2D.css';

const View2D = () => {
  const {
    layers,
    materialsMap,
    framingTypesMap,
    cavityInsulationsMap,
    settings
  } = useWallStore();

  const [hoveredLayer, setHoveredLayer] = useState(null);
  const [hoveredTempPoint, setHoveredTempPoint] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef(null);

  // Calculate dimensions for rendering
  const viewConfig = useMemo(() => {
    const padding = 60;
    const labelWidth = 80;
    const viewWidth = 600;
    const wallHeight = 220; // Fixed wall height
    const graphHeight = 120; // Temperature graph height (increased for hover labels)
    const graphPadding = 30;

    // Calculate total thickness for scaling
    let totalThickness = 0;
    layers.forEach((layer) => {
      totalThickness += layer.thickness.imperial;
    });

    // Minimum thickness for visibility
    const minThicknessDisplay = 8;

    // Scale factor
    const availableWidth = viewWidth - padding * 2 - labelWidth;
    const scale = totalThickness > 0 ? availableWidth / totalThickness : 1;

    // No legend - graph directly after wall
    const graphTop = padding + wallHeight + graphPadding;
    const viewHeight = graphTop + graphHeight + 30; // Total height

    return {
      padding,
      labelWidth,
      viewWidth,
      viewHeight,
      wallHeight,
      wallTop: padding, // Top of wall
      graphTop,
      graphHeight,
      totalThickness,
      scale,
      minThicknessDisplay,
      availableWidth,
    };
  }, [layers]);

  // Generate layer rectangles including framing assemblies
  // REVERSED: Exterior (left) → Interior (right)
  const layerRects = useMemo(() => {
    const rects = [];
    let currentX = viewConfig.padding;

    // Reverse layers so exterior is on left
    const reversedLayers = [...layers].reverse();

    reversedLayers.forEach((layer, reversedIndex) => {
      const originalIndex = layers.length - 1 - reversedIndex;

      // Handle framing assembly
      if (layer.isFramingAssembly) {
        const framingType = framingTypesMap[layer.framingTypeId];
        const cavityInsulation = cavityInsulationsMap[layer.cavityInsulationId];

        if (!framingType) return;

        let width = layer.thickness.imperial * viewConfig.scale;
        width = Math.max(width, viewConfig.minThicknessDisplay);

        rects.push({
          id: layer.id,
          index: originalIndex,
          reversedIndex,
          x: currentX,
          width,
          isFramingAssembly: true,
          framingType,
          cavityInsulation,
          thickness: layer.thickness,
        });

        currentX += width;
        return;
      }

      // Handle regular material
      const material = materialsMap[layer.materialId];
      if (!material) return;

      let width = layer.thickness.imperial * viewConfig.scale;
      width = Math.max(width, viewConfig.minThicknessDisplay);

      rects.push({
        id: layer.id,
        index: originalIndex,
        reversedIndex,
        x: currentX,
        width,
        material,
        thickness: layer.thickness,
      });

      currentX += width;
    });

    return rects;
  }, [layers, materialsMap, framingTypesMap, cavityInsulationsMap, viewConfig]);

  // Calculate temperature gradient data
  // REVERSED: Exterior (left) → Interior (right)
  const temperatureData = useMemo(() => {
    if (layers.length === 0) return null;

    const rValueResult = calculateTotalRValue(
      layers,
      materialsMap,
      framingTypesMap,
      cavityInsulationsMap,
      true
    );

    const { layerDetails, totalR } = rValueResult;
    const indoorTemp = settings.indoorTemp;
    const outdoorTemp = settings.outdoorTemp;

    const temperatures = calculateTemperatureGradient(
      layerDetails,
      totalR,
      indoorTemp,
      outdoorTemp
    );

    // Calculate dew point
    const dewPoint = calculateDewPoint(indoorTemp, settings.indoorHumidity);

    // Filter out air film points - only show actual wall layers
    const wallTemps = temperatures.filter(point =>
      !point.layerName || !point.layerName.toLowerCase().includes('air film')
    );

    // Reverse temperature points (exterior first on left)
    const reversedTemps = [...wallTemps].reverse();

    // Find max temperature drop between consecutive points (in reversed order)
    let maxDropIndex = 0;
    let maxDrop = 0;
    for (let i = 1; i < reversedTemps.length; i++) {
      // Now it's rising from outdoor to indoor
      const rise = reversedTemps[i].temp - reversedTemps[i - 1].temp;
      if (rise > maxDrop) {
        maxDrop = rise;
        maxDropIndex = i;
      }
    }

    // Map temperature points to X positions (aligned with reversed wall layers)
    const tempPoints = reversedTemps.map((point, i) => {
      let x;
      if (i === 0) {
        // Exterior - left edge
        x = viewConfig.padding;
      } else if (i === reversedTemps.length - 1) {
        // Interior - right edge of last layer
        const lastRect = layerRects[layerRects.length - 1];
        x = lastRect ? lastRect.x + lastRect.width : viewConfig.padding + viewConfig.availableWidth;
      } else {
        // Between layers - at layer boundary
        const rect = layerRects[i - 1];
        x = rect ? rect.x + rect.width : viewConfig.padding;
      }

      // Find corresponding layerRect for hover linking
      const correspondingRect = i > 0 && i <= layerRects.length ? layerRects[i - 1] : null;

      return {
        ...point,
        x,
        index: i,
        layerRect: correspondingRect
      };
    });

    return {
      points: tempPoints,
      dewPoint,
      maxDropIndex,
      maxDrop,
      indoorTemp,
      outdoorTemp
    };
  }, [layers, materialsMap, framingTypesMap, cavityInsulationsMap, settings, viewConfig, layerRects]);

  // Format temperature for display
  const formatTemp = (tempC) => {
    if (settings.unitSystem === 'imperial') {
      return `${Math.round(tempC * 9/5 + 32)}°F`;
    }
    return `${Math.round(tempC)}°C`;
  };

  // Get hatch pattern for material
  const getHatchPattern = (hatchType) => {
    switch (hatchType) {
      case 'insulation':
        return 'url(#hatch-insulation)';
      case 'concrete':
        return 'url(#hatch-concrete)';
      case 'brick':
        return 'url(#hatch-brick)';
      case 'wood':
        return 'url(#hatch-wood)';
      default:
        return null;
    }
  };

  // Generate studs pattern for framing assembly
  const generateStudsPattern = (rect, wallHeight, wallTop) => {
    const framingType = rect.framingType;
    const cavityInsulation = rect.cavityInsulation;
    const studCount = 5; // Visible studs in section view
    const studWidth = rect.width * 0.15; // 15% of layer width for each stud
    const elements = [];

    // Cavity background
    elements.push(
      <rect
        key={`${rect.id}-cavity`}
        x={rect.x}
        y={wallTop}
        width={rect.width}
        height={wallHeight}
        fill={cavityInsulation?.color || '#F5E6A3'}
      />
    );

    // Add insulation hatch pattern
    elements.push(
      <rect
        key={`${rect.id}-cavity-hatch`}
        x={rect.x}
        y={wallTop}
        width={rect.width}
        height={wallHeight}
        fill="url(#hatch-insulation)"
        opacity="0.4"
      />
    );

    // Draw studs
    const studSpacing = rect.width / (studCount - 1);
    for (let i = 0; i < studCount; i++) {
      const studX = rect.x + (i * studSpacing) - (studWidth / 2);
      // Don't let studs go outside the layer bounds
      const clampedX = Math.max(rect.x, Math.min(studX, rect.x + rect.width - studWidth));

      elements.push(
        <rect
          key={`${rect.id}-stud-${i}`}
          x={clampedX}
          y={wallTop}
          width={studWidth}
          height={wallHeight}
          fill={framingType.studColor}
          stroke="#333"
          strokeWidth="0.5"
        />
      );

      // Wood grain pattern on studs
      elements.push(
        <rect
          key={`${rect.id}-stud-grain-${i}`}
          x={clampedX}
          y={wallTop}
          width={studWidth}
          height={wallHeight}
          fill="url(#hatch-wood)"
          opacity="0.3"
        />
      );
    }

    return elements;
  };

  // Get layer name for legend
  const getLayerName = (rect) => {
    if (rect.isFramingAssembly) {
      const cavityName = rect.cavityInsulation?.name || 'No Insulation';
      return `${rect.framingType.name} + ${cavityName}`;
    }
    return rect.material.name;
  };

  // Handle mouse events for tooltip
  const handleMouseEnter = (e, rect) => {
    if (containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      setTooltipPos({
        x: e.clientX - containerRect.left,
        y: e.clientY - containerRect.top
      });
    }
    setHoveredLayer(rect);
  };

  const handleMouseMove = (e) => {
    if (hoveredLayer && containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      setTooltipPos({
        x: e.clientX - containerRect.left,
        y: e.clientY - containerRect.top
      });
    }
  };

  const handleMouseLeave = () => {
    setHoveredLayer(null);
  };

  return (
    <div className="view-2d" ref={containerRef} onMouseMove={handleMouseMove}>
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${viewConfig.viewWidth} ${viewConfig.viewHeight}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Pattern definitions */}
        <defs>
          {/* Insulation pattern (zigzag) */}
          <pattern
            id="hatch-insulation"
            patternUnits="userSpaceOnUse"
            width="20"
            height="20"
          >
            <path
              d="M0,10 L5,5 L10,10 L15,5 L20,10"
              fill="none"
              stroke="#333"
              strokeWidth="1"
            />
            <path
              d="M0,20 L5,15 L10,20 L15,15 L20,20"
              fill="none"
              stroke="#333"
              strokeWidth="1"
            />
          </pattern>

          {/* Concrete pattern (dots) */}
          <pattern
            id="hatch-concrete"
            patternUnits="userSpaceOnUse"
            width="10"
            height="10"
          >
            <circle cx="2" cy="2" r="1" fill="#666" />
            <circle cx="7" cy="7" r="1" fill="#666" />
          </pattern>

          {/* Brick pattern */}
          <pattern
            id="hatch-brick"
            patternUnits="userSpaceOnUse"
            width="30"
            height="20"
          >
            <rect width="30" height="20" fill="none" />
            <line x1="0" y1="10" x2="30" y2="10" stroke="#8B4513" strokeWidth="1" />
            <line x1="15" y1="0" x2="15" y2="10" stroke="#8B4513" strokeWidth="1" />
            <line x1="0" y1="10" x2="0" y2="20" stroke="#8B4513" strokeWidth="1" />
            <line x1="30" y1="10" x2="30" y2="20" stroke="#8B4513" strokeWidth="1" />
          </pattern>

          {/* Wood pattern */}
          <pattern
            id="hatch-wood"
            patternUnits="userSpaceOnUse"
            width="8"
            height="20"
          >
            <line x1="2" y1="0" x2="2" y2="20" stroke="#5D4037" strokeWidth="1" opacity="0.5" />
            <line x1="6" y1="0" x2="6" y2="20" stroke="#5D4037" strokeWidth="0.5" opacity="0.3" />
          </pattern>

          {/* Steel stud pattern */}
          <pattern
            id="hatch-steel"
            patternUnits="userSpaceOnUse"
            width="4"
            height="4"
          >
            <line x1="0" y1="0" x2="4" y2="4" stroke="#555" strokeWidth="0.5" />
          </pattern>

          {/* Temperature gradient for line */}
          <linearGradient id="temp-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#667eea" />
            <stop offset="50%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ff6b6b" />
          </linearGradient>
        </defs>

        {/* Background */}
        <rect
          x="0"
          y="0"
          width={viewConfig.viewWidth}
          height={viewConfig.viewHeight}
          fill="#1a1a2e"
        />

        {/* Exterior label (now on left) */}
        <text
          x={viewConfig.padding - 10}
          y={viewConfig.wallTop + viewConfig.wallHeight / 2}
          fill="#ff6b6b"
          fontSize="12"
          textAnchor="end"
          dominantBaseline="middle"
          transform={`rotate(-90, ${viewConfig.padding - 10}, ${viewConfig.wallTop + viewConfig.wallHeight / 2})`}
        >
          EXTERIOR
        </text>

        {/* Draw layers */}
        {layerRects.map((rect) => (
          <g
            key={rect.id}
            onMouseEnter={(e) => handleMouseEnter(e, rect)}
            onMouseLeave={handleMouseLeave}
            style={{ cursor: 'pointer' }}
          >
            {rect.isFramingAssembly ? (
              // Framing assembly with studs
              <>
                {generateStudsPattern(rect, viewConfig.wallHeight, viewConfig.wallTop)}

                {/* Hover highlight */}
                <rect
                  x={rect.x}
                  y={viewConfig.wallTop}
                  width={rect.width}
                  height={viewConfig.wallHeight}
                  fill="transparent"
                  stroke={hoveredLayer?.id === rect.id ? '#667eea' : 'transparent'}
                  strokeWidth="2"
                />

                {/* Minimal dot indicator */}
                {settings.showLabels && (
                  <g>
                    {hoveredLayer?.id === rect.id ? (
                      <>
                        <circle
                          cx={rect.x + rect.width / 2}
                          cy={viewConfig.wallTop - 14}
                          r="12"
                          fill="#667eea"
                          className="dot-expanded"
                        />
                        <text
                          x={rect.x + rect.width / 2}
                          y={viewConfig.wallTop - 10}
                          fill="#fff"
                          fontSize="11"
                          fontWeight="600"
                          textAnchor="middle"
                        >
                          {rect.reversedIndex + 1}
                        </text>
                      </>
                    ) : (
                      <circle
                        cx={rect.x + rect.width / 2}
                        cy={viewConfig.wallTop - 14}
                        r="4"
                        fill="#fff"
                        className="dot-minimal"
                      />
                    )}
                  </g>
                )}
              </>
            ) : (
              // Regular material layer
              <>
                {/* Main layer rectangle */}
                <rect
                  x={rect.x}
                  y={viewConfig.wallTop}
                  width={rect.width}
                  height={viewConfig.wallHeight}
                  fill={rect.material.color}
                  stroke={hoveredLayer?.id === rect.id ? '#667eea' : '#444'}
                  strokeWidth={hoveredLayer?.id === rect.id ? 2 : 1}
                />

                {/* Hatch pattern overlay */}
                {getHatchPattern(rect.material.hatchPattern) && (
                  <rect
                    x={rect.x}
                    y={viewConfig.wallTop}
                    width={rect.width}
                    height={viewConfig.wallHeight}
                    fill={getHatchPattern(rect.material.hatchPattern)}
                    opacity="0.5"
                    pointerEvents="none"
                  />
                )}

                {/* Minimal dot indicator */}
                {settings.showLabels && (
                  <g>
                    {hoveredLayer?.id === rect.id ? (
                      <>
                        <circle
                          cx={rect.x + rect.width / 2}
                          cy={viewConfig.wallTop - 14}
                          r="12"
                          fill="#667eea"
                          className="dot-expanded"
                        />
                        <text
                          x={rect.x + rect.width / 2}
                          y={viewConfig.wallTop - 10}
                          fill="#fff"
                          fontSize="11"
                          fontWeight="600"
                          textAnchor="middle"
                        >
                          {rect.reversedIndex + 1}
                        </text>
                      </>
                    ) : (
                      <circle
                        cx={rect.x + rect.width / 2}
                        cy={viewConfig.wallTop - 14}
                        r="4"
                        fill="#fff"
                        className="dot-minimal"
                      />
                    )}
                  </g>
                )}
              </>
            )}
          </g>
        ))}

        {/* Interior label (now on right) */}
        {layerRects.length > 0 && (
          <text
            x={layerRects[layerRects.length - 1]?.x + layerRects[layerRects.length - 1]?.width + 20 || viewConfig.viewWidth - viewConfig.padding + 10}
            y={viewConfig.wallTop + viewConfig.wallHeight / 2}
            fill="#667eea"
            fontSize="12"
            textAnchor="start"
            dominantBaseline="middle"
            transform={`rotate(90, ${layerRects[layerRects.length - 1]?.x + layerRects[layerRects.length - 1]?.width + 20 || viewConfig.viewWidth - viewConfig.padding + 10}, ${viewConfig.wallTop + viewConfig.wallHeight / 2})`}
          >
            INTERIOR
          </text>
        )}

        {/* Temperature Line Graph */}
        {temperatureData && temperatureData.points.length > 1 && (
          <g className="temperature-graph">
            {/* Graph background */}
            <rect
              x={viewConfig.padding - 10}
              y={viewConfig.graphTop - 10}
              width={viewConfig.viewWidth - viewConfig.padding * 2 + 20}
              height={viewConfig.graphHeight + 20}
              fill="#16162a"
              rx="6"
            />

            {/* Graph title */}
            <text
              x={viewConfig.padding}
              y={viewConfig.graphTop + 6}
              fill="#888"
              fontSize="10"
              fontWeight="500"
            >
              TEMPERATURE GRADIENT (Exterior → Interior)
            </text>

            {/* Temperature range for scaling */}
            {(() => {
              const tempRange = temperatureData.indoorTemp - temperatureData.outdoorTemp;
              const graphAreaTop = viewConfig.graphTop + 25;
              const graphAreaHeight = viewConfig.graphHeight - 50;

              // Convert temperature to Y position
              const tempToY = (temp) => {
                const ratio = (temperatureData.indoorTemp - temp) / tempRange;
                return graphAreaTop + ratio * graphAreaHeight;
              };

              // Get X range for the graph
              const xStart = viewConfig.padding;
              const xEnd = layerRects.length > 0
                ? layerRects[layerRects.length - 1].x + layerRects[layerRects.length - 1].width
                : viewConfig.padding + viewConfig.availableWidth;

              // Build the line path
              const pathD = temperatureData.points.map((point, i) => {
                const y = tempToY(point.temp);
                return `${i === 0 ? 'M' : 'L'} ${point.x} ${y}`;
              }).join(' ');

              // Dew point Y position
              const dewPointY = tempToY(temperatureData.dewPoint);
              const dewPointInRange = temperatureData.dewPoint >= temperatureData.outdoorTemp &&
                                      temperatureData.dewPoint <= temperatureData.indoorTemp;

              return (
                <>
                  {/* Dew point line */}
                  {dewPointInRange && (
                    <>
                      <line
                        x1={xStart}
                        y1={dewPointY}
                        x2={xEnd}
                        y2={dewPointY}
                        stroke="#f59e0b"
                        strokeWidth="1"
                        strokeDasharray="6,3"
                      />
                      <text
                        x={xEnd + 5}
                        y={dewPointY + 4}
                        fill="#f59e0b"
                        fontSize="9"
                      >
                        Dew {formatTemp(temperatureData.dewPoint)}
                      </text>
                    </>
                  )}

                  {/* Temperature line */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="url(#temp-gradient)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Temperature points with hover */}
                  {temperatureData.points.map((point, i) => {
                    const y = tempToY(point.temp);
                    const isHovered = hoveredTempPoint?.index === i || hoveredLayer?.id === point.layerRect?.id;

                    // Calculate gradient color based on X position
                    const progress = (point.x - xStart) / (xEnd - xStart);
                    // Gradient: blue (#667eea) -> purple (#a855f7) -> red (#ff6b6b)
                    const getGradientColor = (t) => {
                      const colors = [
                        { r: 102, g: 126, b: 234 }, // #667eea
                        { r: 168, g: 85, b: 247 },  // #a855f7
                        { r: 255, g: 107, b: 107 }  // #ff6b6b
                      ];
                      let c1, c2, localT;
                      if (t < 0.5) {
                        c1 = colors[0]; c2 = colors[1]; localT = t * 2;
                      } else {
                        c1 = colors[1]; c2 = colors[2]; localT = (t - 0.5) * 2;
                      }
                      const r = Math.round(c1.r + (c2.r - c1.r) * localT);
                      const g = Math.round(c1.g + (c2.g - c1.g) * localT);
                      const b = Math.round(c1.b + (c2.b - c1.b) * localT);
                      return `rgb(${r}, ${g}, ${b})`;
                    };
                    const fillColor = getGradientColor(Math.max(0, Math.min(1, progress)));

                    return (
                      <g
                        key={i}
                        onMouseEnter={() => {
                          setHoveredTempPoint(point);
                          if (point.layerRect) setHoveredLayer(point.layerRect);
                        }}
                        onMouseLeave={() => {
                          setHoveredTempPoint(null);
                          setHoveredLayer(null);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {/* Larger hit area */}
                        <circle
                          cx={point.x}
                          cy={y}
                          r="12"
                          fill="transparent"
                        />
                        {/* Visible circle */}
                        <circle
                          cx={point.x}
                          cy={y}
                          r={isHovered ? 8 : 5}
                          fill={fillColor}
                          stroke={isHovered ? '#fff' : '#1a1a2e'}
                          strokeWidth="2"
                        />
                        {/* Temperature label - always show on endpoints, hover for others */}
                        {(i === 0 || i === temperatureData.points.length - 1 || isHovered) && (
                          <text
                            x={point.x}
                            y={y - 14}
                            fill="#fff"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="middle"
                          >
                            {formatTemp(point.temp)}
                          </text>
                        )}
                        {/* Layer name on hover */}
                        {isHovered && point.layerName && (
                          <text
                            x={point.x}
                            y={y + 20}
                            fill="#aaa"
                            fontSize="9"
                            textAnchor="middle"
                          >
                            {point.layerName.length > 25 ? point.layerName.substring(0, 23) + '...' : point.layerName}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Max rise indicator (biggest temperature gain) */}
                  {temperatureData.maxDrop > 0 && temperatureData.maxDropIndex > 0 && (
                    <g className="max-rise-indicator">
                      {(() => {
                        const prevPoint = temperatureData.points[temperatureData.maxDropIndex - 1];
                        const currPoint = temperatureData.points[temperatureData.maxDropIndex];
                        const midX = (prevPoint.x + currPoint.x) / 2;

                        return (
                          <text
                            x={midX}
                            y={viewConfig.graphTop + viewConfig.graphHeight + 5}
                            fill="#4ade80"
                            fontSize="9"
                            fontWeight="600"
                            textAnchor="middle"
                          >
                            ▲ +{formatTemp(temperatureData.maxDrop).replace('-', '')}
                          </text>
                        );
                      })()}
                    </g>
                  )}
                </>
              );
            })()}
          </g>
        )}

        {/* Empty state */}
        {layers.length === 0 && (
          <text
            x={viewConfig.viewWidth / 2}
            y={viewConfig.wallTop + viewConfig.wallHeight / 2}
            fill="#666"
            fontSize="14"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            Add materials to build your wall assembly
          </text>
        )}

      </svg>

      {/* Hover Tooltip */}
      {hoveredLayer && (
        <div
          className="layer-tooltip"
          style={{
            left: tooltipPos.x + 15,
            top: tooltipPos.y - 10,
          }}
        >
          <div className="tooltip-title">{getLayerName(hoveredLayer)}</div>
          <div className="tooltip-row">
            <span>Thickness:</span>
            <span>{formatThickness(hoveredLayer.thickness.imperial, hoveredLayer.thickness.metric, settings.unitSystem)}</span>
          </div>
          {hoveredLayer.isFramingAssembly ? (
            <>
              <div className="tooltip-row">
                <span>Spacing:</span>
                <span>{hoveredLayer.framingType.spacing}" o.c.</span>
              </div>
            </>
          ) : (
            <div className="tooltip-row">
              <span>R-value/in:</span>
              <span>{(hoveredLayer.material.rValuePerInch || 0).toFixed(2)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default View2D;
