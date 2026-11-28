import { WorkshopCatalogSku } from "@/types/autto";

/**
 * Indian Two-Wheeler, Auto-Rickshaw & Workshop Spare-Parts & Labour Catalog
 * 26 high-frequency SKUs mapped across 160+ colloquial Hinglish and regional trade aliases,
 * with exact HSN/SAC codes and Indian GST tax slabs (18% / 28%).
 */
export const WORKSHOP_CATALOG: WorkshopCatalogSku[] = [
  // --- BRAKING SYSTEM ---
  {
    skuId: "SKU-BRK-001",
    canonicalName: "Rear Brake Shoe Set",
    category: "PART",
    slangAliases: [
      "rear brake shoe",
      "brake shoe",
      "pichla brake shoe",
      "drum brake shoe",
      "brake liner",
      "liner set",
      "back brake shoe"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 280,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-BRK-002",
    canonicalName: "Front Disc Brake Pad Set",
    category: "PART",
    slangAliases: [
      "guddi pad",
      "gudi pad",
      "disc pad",
      "disk pad",
      "front brake pad",
      "brake pad",
      "caliper pad",
      "agla brake pad"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 340,
    applicableVehicles: ["TWO_WHEELER", "FOUR_WHEELER"]
  },
  {
    skuId: "SKU-BRK-003",
    canonicalName: "DOT 4 Brake Fluid Top-Up & Bleed",
    category: "CONSUMABLE",
    slangAliases: [
      "brake oil",
      "dot 4 oil",
      "disc oil",
      "brake fluid",
      "master cylinder oil",
      "brake bleeding"
    ],
    hsnSacCode: "3819",
    gstRatePercent: 18,
    defaultUnitPriceInr: 120,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW", "FOUR_WHEELER"]
  },

  // --- LUBRICANTS & FILTERS ---
  {
    skuId: "SKU-LUB-001",
    canonicalName: "4T Engine Oil (20W40 / 10W30 - 1L)",
    category: "CONSUMABLE",
    slangAliases: [
      "mobil oil",
      "mobil",
      "mublai",
      "engine oil",
      "4t oil",
      "castrol oil",
      "motul oil",
      "oil change",
      "oil badla",
      "oil daala"
    ],
    hsnSacCode: "2710",
    gstRatePercent: 18,
    defaultUnitPriceInr: 420,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-LUB-002",
    canonicalName: "Scooter / Auto Gear Oil (120ml)",
    category: "CONSUMABLE",
    slangAliases: [
      "gear oil",
      "gearbox oil",
      "transmission oil",
      "differential oil",
      "garari oil",
      "scooter gear oil"
    ],
    hsnSacCode: "2710",
    gstRatePercent: 18,
    defaultUnitPriceInr: 140,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-FLT-001",
    canonicalName: "Air Filter Foam / Paper Element",
    category: "PART",
    slangAliases: [
      "air filter",
      "hawa filter",
      "foam filter",
      "filter element",
      "cleaner element",
      "air cleaner"
    ],
    hsnSacCode: "8421",
    gstRatePercent: 18,
    defaultUnitPriceInr: 190,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW", "FOUR_WHEELER"]
  },
  {
    skuId: "SKU-FLT-002",
    canonicalName: "Engine Oil Filter Cartridge",
    category: "PART",
    slangAliases: [
      "oil filter",
      "mobil filter",
      "paper oil filter",
      "oil jali",
      "filter cartridge",
      "oil strainer"
    ],
    hsnSacCode: "8421",
    gstRatePercent: 18,
    defaultUnitPriceInr: 95,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW", "FOUR_WHEELER"]
  },

  // --- CABLES & CONTROLS ---
  {
    skuId: "SKU-CBL-001",
    canonicalName: "Clutch Cable Assembly",
    category: "PART",
    slangAliases: [
      "klach taar",
      "clutch taar",
      "clutch wire",
      "clutch cable",
      "klach cable",
      "klach wire"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 150,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-CBL-002",
    canonicalName: "Accelerator / Throttle Cable",
    category: "PART",
    slangAliases: [
      "race taar",
      "race wire",
      "race cable",
      "accelerator cable",
      "accelerator wire",
      "throttle cable",
      "excelerator taar"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 140,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-CBL-003",
    canonicalName: "Speedometer / Front Brake Cable",
    category: "PART",
    slangAliases: [
      "meter taar",
      "meter wire",
      "speedometer cable",
      "brake taar",
      "brake wire",
      "brake cable"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 130,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },

  // --- SUSPENSION & STEERING ---
  {
    skuId: "SKU-SUS-001",
    canonicalName: "Front Fork / Shocker Oil Seal Pair",
    category: "PART",
    slangAliases: [
      "shocker seal",
      "kaali seal",
      "kali seal",
      "fork oil seal",
      "fork seal",
      "shocker oil seal",
      "front fork seal"
    ],
    hsnSacCode: "4016",
    gstRatePercent: 18,
    defaultUnitPriceInr: 220,
    applicableVehicles: ["TWO_WHEELER"]
  },
  {
    skuId: "SKU-SUS-002",
    canonicalName: "Front Fork Hydraulic Oil (175ml x2)",
    category: "CONSUMABLE",
    slangAliases: [
      "fork oil",
      "shocker oil",
      "front shocker oil",
      "hydraulic fork oil",
      "suspension oil"
    ],
    hsnSacCode: "2710",
    gstRatePercent: 18,
    defaultUnitPriceInr: 160,
    applicableVehicles: ["TWO_WHEELER"]
  },
  {
    skuId: "SKU-SUS-003",
    canonicalName: "Steering Cone Set (Ball Racer Kit)",
    category: "PART",
    slangAliases: [
      "cone set",
      "handle cone set",
      "ball racer",
      "handle goli",
      "steering bearing",
      "handle bearing"
    ],
    hsnSacCode: "8482",
    gstRatePercent: 18,
    defaultUnitPriceInr: 380,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },

  // --- TRANSMISSION & DRIVETRAIN ---
  {
    skuId: "SKU-TRN-001",
    canonicalName: "Clutch Friction Plate Assembly",
    category: "PART",
    slangAliases: [
      "clutch plate",
      "klach plate",
      "clutch assembly",
      "clutch kit",
      "friction plate",
      "pressure plate"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 680,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-TRN-002",
    canonicalName: "Drive Chain & Sprocket Kit",
    category: "PART",
    slangAliases: [
      "chain sprocket",
      "chain kit",
      "chain set",
      "sprocket kit",
      "garari set",
      "drive chain"
    ],
    hsnSacCode: "8714",
    gstRatePercent: 28,
    defaultUnitPriceInr: 1350,
    applicableVehicles: ["TWO_WHEELER"]
  },
  {
    skuId: "SKU-TRN-003",
    canonicalName: "CVT Variator Drive Belt & Rollers",
    category: "PART",
    slangAliases: [
      "v belt",
      "drive belt",
      "clutch belt",
      "scooter belt",
      "activa belt",
      "variator roller",
      "roller weight"
    ],
    hsnSacCode: "4010",
    gstRatePercent: 18,
    defaultUnitPriceInr: 520,
    applicableVehicles: ["TWO_WHEELER"]
  },
  {
    skuId: "SKU-TRN-004",
    canonicalName: "Rear Wheel Bearing Set (6202 / 6301)",
    category: "PART",
    slangAliases: [
      "wheel bearing",
      "chakka bearing",
      "hub bearing",
      "rim bearing",
      "pichla bearing",
      "front bearing"
    ],
    hsnSacCode: "8482",
    gstRatePercent: 18,
    defaultUnitPriceInr: 240,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },

  // --- ELECTRICAL & IGNITION ---
  {
    skuId: "SKU-ELC-001",
    canonicalName: "Spark Plug (NGK / Bosch Standard)",
    category: "PART",
    slangAliases: [
      "spark plug",
      "plug",
      "ngk plug",
      "bosch plug",
      "ignition plug",
      "plag"
    ],
    hsnSacCode: "8511",
    gstRatePercent: 28,
    defaultUnitPriceInr: 160,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-ELC-002",
    canonicalName: "Voltage Regulator Rectifier (RR Unit)",
    category: "PART",
    slangAliases: [
      "katout",
      "cutout",
      "cut out",
      "rr unit",
      "regulator rectifier",
      "charging unit",
      "rectifier"
    ],
    hsnSacCode: "8504",
    gstRatePercent: 18,
    defaultUnitPriceInr: 340,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-ELC-003",
    canonicalName: "Self-Starter One-Way Clutch / Bendix",
    category: "PART",
    slangAliases: [
      "sulpha garari",
      "self garari",
      "one way clutch",
      "starter clutch",
      "bendix gear",
      "self carbon",
      "self motor"
    ],
    hsnSacCode: "8511",
    gstRatePercent: 28,
    defaultUnitPriceInr: 490,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-ELC-004",
    canonicalName: "Headlight Halogen / LED Bulb (12V 35W)",
    category: "PART",
    slangAliases: [
      "headlight bulb",
      "head light bulb",
      "indicator bulb",
      "tail light bulb",
      "back light bulb",
      "halogen bulb",
      "bulb"
    ],
    hsnSacCode: "8539",
    gstRatePercent: 18,
    defaultUnitPriceInr: 140,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW", "FOUR_WHEELER"]
  },
  {
    skuId: "SKU-ELC-005",
    canonicalName: "12V Maintenance-Free Battery (4Ah / 5Ah)",
    category: "PART",
    slangAliases: [
      "battery",
      "amaron battery",
      "exide battery",
      "12v battery",
      "self battery",
      "nayi battery"
    ],
    hsnSacCode: "8507",
    gstRatePercent: 28,
    defaultUnitPriceInr: 1350,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },

  // --- WORKSHOP LABOUR & DIAGNOSTIC OPERATIONS (SAC 9987) ---
  {
    skuId: "SKU-LAB-001",
    canonicalName: "Carburettor Ultrasonic Clean & Tune",
    category: "LABOUR",
    slangAliases: [
      "carburettor clean",
      "carburetor clean",
      "carburettor saaf",
      "carburetor saaf",
      "carburettor tune",
      "carburettor overhaul",
      "throttle body clean"
    ],
    hsnSacCode: "9987",
    gstRatePercent: 18,
    defaultUnitPriceInr: 180,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-LAB-002",
    canonicalName: "Tappet Valve Clearance Setting",
    category: "LABOUR",
    slangAliases: [
      "tapit setting",
      "tappet setting",
      "tappet tune",
      "tapit set",
      "valve clearance",
      "valve setting"
    ],
    hsnSacCode: "9987",
    gstRatePercent: 18,
    defaultUnitPriceInr: 150,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-LAB-003",
    canonicalName: "General Periodic Service & Wash Labour",
    category: "LABOUR",
    slangAliases: [
      "general service",
      "full service",
      "service charge",
      "labour charge",
      "majdoori",
      "washing service",
      "chain tight"
    ],
    hsnSacCode: "9987",
    gstRatePercent: 18,
    defaultUnitPriceInr: 300,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW"]
  },
  {
    skuId: "SKU-LAB-004",
    canonicalName: "Tubeless Tyre Puncture & Wheel Alignment",
    category: "LABOUR",
    slangAliases: [
      "puncture",
      "panchar",
      "tubeless puncture",
      "tyre tube",
      "wheel alignment",
      "rim truing"
    ],
    hsnSacCode: "9987",
    gstRatePercent: 18,
    defaultUnitPriceInr: 100,
    applicableVehicles: ["TWO_WHEELER", "AUTO_RICKSHAW", "FOUR_WHEELER"]
  }
];