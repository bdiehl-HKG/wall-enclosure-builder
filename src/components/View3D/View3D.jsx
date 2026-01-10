import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Html } from '@react-three/drei';
import * as THREE from 'three';
import useWallStore from '../../store/useWallStore';
import './View3D.css';

// Single wall layer component
const WallLayer = ({ position, size, color, material, showLabel }) => {
  return (
    <group position={position}>
      {/* Main box */}
      <mesh>
        <boxGeometry args={size} />
        <meshStandardMaterial
          color={color}
          roughness={0.8}
          metalness={0.1}
        />
      </mesh>

      {/* Edge lines for definition */}
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(...size)]} />
        <lineBasicMaterial color="#333" linewidth={1} />
      </lineSegments>

      {/* Label */}
      {showLabel && (
        <Html
          position={[0, size[1] / 2 + 0.3, 0]}
          center
          style={{
            color: '#fff',
            fontSize: '10px',
            background: 'rgba(0,0,0,0.7)',
            padding: '2px 6px',
            borderRadius: '3px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {material.name}
        </Html>
      )}
    </group>
  );
};

// Framing assembly component with studs
const FramingAssembly = ({ position, size, framingType, cavityInsulation, showLabel }) => {
  const studCount = 5;
  const studWidth = size[2] * 0.08; // 8% of depth for stud width

  // Calculate positions for studs evenly distributed
  const getStudPositions = () => {
    const positions = [];
    const usableDepth = size[2] - studWidth;

    for (let i = 0; i < studCount; i++) {
      const t = studCount > 1 ? i / (studCount - 1) : 0.5;
      const zPos = -usableDepth / 2 + (t * usableDepth);
      positions.push(zPos);
    }
    return positions;
  };

  const studPositions = getStudPositions();

  // Generate cavity sections between studs
  const getCavitySections = () => {
    const sections = [];
    for (let i = 0; i < studPositions.length - 1; i++) {
      const z1 = studPositions[i] + studWidth / 2;
      const z2 = studPositions[i + 1] - studWidth / 2;
      const centerZ = (z1 + z2) / 2;
      const depth = z2 - z1;
      if (depth > 0.01) {
        sections.push({ centerZ, depth });
      }
    }
    return sections;
  };

  const cavitySections = getCavitySections();

  return (
    <group position={position}>
      {/* Draw cavity insulation BETWEEN studs only */}
      {cavitySections.map((section, i) => (
        <mesh key={`cavity-${i}`} position={[0, 0, section.centerZ]}>
          <boxGeometry args={[size[0] * 0.98, size[1] * 0.98, section.depth]} />
          <meshStandardMaterial
            color={cavityInsulation?.color || '#F5E6A3'}
            roughness={0.9}
            metalness={0}
          />
        </mesh>
      ))}

      {/* Draw individual studs */}
      {studPositions.map((zPos, i) => (
        <group key={i}>
          {/* Stud */}
          <mesh position={[0, 0, zPos]}>
            <boxGeometry args={[size[0], size[1], studWidth]} />
            <meshStandardMaterial
              color={framingType.studColor}
              roughness={0.6}
              metalness={0}
            />
          </mesh>

          {/* Stud edge */}
          <lineSegments position={[0, 0, zPos]}>
            <edgesGeometry args={[new THREE.BoxGeometry(size[0], size[1], studWidth)]} />
            <lineBasicMaterial color="#5D4037" linewidth={1} />
          </lineSegments>
        </group>
      ))}


      {/* Label */}
      {showLabel && (
        <Html
          position={[0, size[1] / 2 + 0.3, 0]}
          center
          style={{
            color: '#4ade80',
            fontSize: '10px',
            background: 'rgba(0,0,0,0.8)',
            padding: '2px 6px',
            borderRadius: '3px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            border: '1px solid #4ade80',
          }}
        >
          {framingType.name}
        </Html>
      )}

      {/* Spacing indicator */}
      <Html
        position={[0, -0.3, size[2] / 2 + 0.2]}
        center
        style={{
          color: '#888',
          fontSize: '8px',
          pointerEvents: 'none',
        }}
      >
        {framingType.spacing}" o.c.
      </Html>
    </group>
  );
};

// Wall assembly scene
const WallScene = () => {
  const {
    layers,
    materialsMap,
    framingTypesMap,
    cavityInsulationsMap,
    settings
  } = useWallStore();

  // Calculate layer positions
  const layerMeshes = useMemo(() => {
    const meshes = [];
    const wallHeight = 3;  // Height of wall section
    const wallDepth = 2;   // Depth of wall section (for section cut look)

    // Scale factor for thickness visualization
    const thicknessScale = 0.5;

    let currentX = 0;

    layers.forEach((layer) => {
      // Handle framing assembly
      if (layer.isFramingAssembly) {
        const framingType = framingTypesMap[layer.framingTypeId];
        const cavityInsulation = cavityInsulationsMap[layer.cavityInsulationId];

        if (!framingType) return;

        const thickness = layer.thickness.imperial * thicknessScale;
        const minThickness = 0.1;
        const displayThickness = Math.max(thickness, minThickness);

        meshes.push({
          id: layer.id,
          position: [currentX + displayThickness / 2, wallHeight / 2, 0],
          size: [displayThickness, wallHeight, wallDepth],
          isFramingAssembly: true,
          framingType,
          cavityInsulation,
        });

        currentX += displayThickness;
        return;
      }

      // Handle regular material
      const material = materialsMap[layer.materialId];
      if (!material) return;

      // Convert thickness to 3D scale
      const thickness = layer.thickness.imperial * thicknessScale;
      const minThickness = 0.05; // Minimum visible thickness
      const displayThickness = Math.max(thickness, minThickness);

      meshes.push({
        id: layer.id,
        position: [currentX + displayThickness / 2, wallHeight / 2, 0],
        size: [displayThickness, wallHeight, wallDepth],
        color: material.color,
        material,
      });

      currentX += displayThickness;
    });

    // Center the entire assembly
    const totalWidth = currentX;
    meshes.forEach((mesh) => {
      mesh.position[0] -= totalWidth / 2;
    });

    return { meshes, totalWidth, wallHeight, wallDepth };
  }, [layers, materialsMap, framingTypesMap, cavityInsulationsMap]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 10, 5]} intensity={0.8} castShadow />
      <directionalLight position={[-5, 5, -5]} intensity={0.3} />

      {/* Wall layers */}
      {layerMeshes.meshes.map((layer) =>
        layer.isFramingAssembly ? (
          <FramingAssembly
            key={layer.id}
            position={layer.position}
            size={layer.size}
            framingType={layer.framingType}
            cavityInsulation={layer.cavityInsulation}
            showLabel={settings.showLabels}
          />
        ) : (
          <WallLayer
            key={layer.id}
            position={layer.position}
            size={layer.size}
            color={layer.color}
            material={layer.material}
            showLabel={settings.showLabels}
          />
        )
      )}

      {/* Ground plane for reference */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>

      {/* Grid helper */}
      <gridHelper args={[10, 20, '#333', '#222']} position={[0, 0.01, 0]} />

      {/* Interior/Exterior labels */}
      {layers.length > 0 && (
        <>
          <Html
            position={[-layerMeshes.totalWidth / 2 - 0.5, 1.5, 0]}
            center
            style={{
              color: '#667eea',
              fontSize: '12px',
              fontWeight: 'bold',
              pointerEvents: 'none',
            }}
          >
            INTERIOR
          </Html>
          <Html
            position={[layerMeshes.totalWidth / 2 + 0.5, 1.5, 0]}
            center
            style={{
              color: '#ff6b6b',
              fontSize: '12px',
              fontWeight: 'bold',
              pointerEvents: 'none',
            }}
          >
            EXTERIOR
          </Html>
        </>
      )}

      {/* Empty state */}
      {layers.length === 0 && (
        <Html center style={{ color: '#666', fontSize: '14px' }}>
          Add materials to view 3D wall assembly
        </Html>
      )}
    </>
  );
};

const View3D = () => {
  return (
    <div className="view-3d">
      <Canvas shadows>
        <PerspectiveCamera
          makeDefault
          position={[4, 3, 4]}
          fov={50}
        />
        <OrbitControls
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={2}
          maxDistance={15}
          target={[0, 1.5, 0]}
        />
        <WallScene />
      </Canvas>

      {/* Controls hint */}
      <div className="controls-hint">
        <span>Drag to rotate</span>
        <span>Scroll to zoom</span>
      </div>
    </div>
  );
};

export default View3D;
