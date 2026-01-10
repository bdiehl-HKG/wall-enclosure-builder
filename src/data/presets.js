// Wall assembly preset templates
// Each preset defines a complete wall assembly from interior to exterior

const presets = [
  {
    id: "standard_2x6",
    name: "Standard 2x6 Wall",
    nameKo: "표준 2x6 벽체",
    description: "Common residential wall with R-19 fiberglass",
    descriptionKo: "일반적인 주거용 벽체, R-19 유리섬유",
    estimatedR: 20,
    climate: "Zones 3-5",
    climateKo: "온대 기후",
    layers: [
      { materialId: "gypsum_board_half" },
      { isFramingAssembly: true, framingTypeId: "wood_2x6_16oc", cavityInsulationId: "fiberglass_batt_r19" },
      { materialId: "osb_sheathing" },
      { materialId: "house_wrap" },
      { materialId: "wood_siding" }
    ]
  },
  {
    id: "exterior_ci",
    name: "2x4 + Exterior Insulation",
    nameKo: "2x4 + 외단열",
    description: "Compact wall with continuous exterior insulation",
    descriptionKo: "외부 연속단열로 열교 최소화",
    estimatedR: 27,
    climate: "Zones 4-6",
    climateKo: "한랭 기후",
    layers: [
      { materialId: "gypsum_board_half" },
      { isFramingAssembly: true, framingTypeId: "wood_2x4_24oc", cavityInsulationId: "fiberglass_batt_r13" },
      { materialId: "plywood_sheathing" },
      { materialId: "xps_2" },
      { materialId: "house_wrap" },
      { materialId: "vinyl_siding" }
    ]
  },
  {
    id: "double_stud",
    name: "Double Stud Wall",
    nameKo: "이중 스터드 벽체",
    description: "High-performance wall with minimal thermal bridging",
    descriptionKo: "고성능 벽체, 열교 최소화",
    estimatedR: 38,
    climate: "Zones 5-8",
    climateKo: "한랭/극한 기후",
    layers: [
      { materialId: "gypsum_board_5_8" },
      { isFramingAssembly: true, framingTypeId: "double_stud", cavityInsulationId: "cellulose_dense_r20" },
      { materialId: "plywood_sheathing" },
      { materialId: "house_wrap" },
      { materialId: "fiber_cement" }
    ]
  },
  {
    id: "steel_commercial",
    name: "Steel Stud Commercial",
    nameKo: "철골 스터드 상업용",
    description: "Fire-rated commercial wall assembly",
    descriptionKo: "내화 등급 상업용 벽체",
    estimatedR: 10,
    climate: "All Zones",
    climateKo: "전 기후대",
    layers: [
      { materialId: "gypsum_board_type_x" },
      { isFramingAssembly: true, framingTypeId: "steel_3_5_16oc", cavityInsulationId: "fiberglass_batt_r13" },
      { materialId: "osb_sheathing" },
      { materialId: "house_wrap" },
      { materialId: "metal_panel" }
    ]
  },
  {
    id: "ove_optimized",
    name: "OVE + Exterior CI",
    nameKo: "OVE + 외단열",
    description: "Optimized Value Engineering with continuous insulation",
    descriptionKo: "효율적인 프레이밍 + 연속단열",
    estimatedR: 30,
    climate: "Zones 4-6",
    climateKo: "한랭 기후",
    layers: [
      { materialId: "gypsum_board_5_8" },
      { isFramingAssembly: true, framingTypeId: "wood_2x6_24oc", cavityInsulationId: "fiberglass_batt_r19" },
      { materialId: "osb_sheathing" },
      { materialId: "xps_1_5" },
      { materialId: "house_wrap" },
      { materialId: "wood_siding" }
    ]
  }
];

export default presets;
