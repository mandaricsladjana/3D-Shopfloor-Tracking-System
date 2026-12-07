// Master data for the synthetic plant: lines, shifts, defect categories,
// workstations, issue catalogue and quality targets.

export const PLANT_NAME = 'Plant North · Vehicle & Components'
export const DATA_END = '2026-12-04' // last production day in the dataset
export const DATA_DAYS = 182 // 26 weeks of history (lets 90D compare with prior 90D)

export const SHIFTS = [
  { id: 'A', label: 'Shift A', hours: '06:00–14:00', volumeFactor: 1.0, defectFactor: 1.0 },
  { id: 'B', label: 'Shift B', hours: '14:00–22:00', volumeFactor: 0.97, defectFactor: 1.08 },
  { id: 'C', label: 'Shift C', hours: '22:00–06:00', volumeFactor: 0.86, defectFactor: 1.27 },
]

// scrapProb = probability that a defective unit whose primary defect is in this
// category cannot be repaired and is scrapped (otherwise it is reworked).
export const CATEGORIES = [
  { id: 'dimensional', label: 'Dimensional deviations', short: 'Dimensional', scrapProb: 0.38 },
  { id: 'surface', label: 'Surface defects', short: 'Surface', scrapProb: 0.1 },
  { id: 'assembly', label: 'Assembly errors', short: 'Assembly', scrapProb: 0.07 },
  { id: 'missing', label: 'Missing components', short: 'Missing comp.', scrapProb: 0.04 },
  { id: 'positioning', label: 'Incorrect positioning', short: 'Positioning', scrapProb: 0.15 },
  { id: 'welding', label: 'Welding defects', short: 'Welding', scrapProb: 0.55 },
  { id: 'material', label: 'Material defects', short: 'Material', scrapProb: 0.72 },
  { id: 'functional', label: 'Functional failures', short: 'Functional', scrapProb: 0.28 },
]
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))

// [description, category, workstation index, weight, supplier?]
export const LINE_TYPES = {
  assembly: {
    label: 'Assembly',
    workstations: ['OP10 Component Loading', 'OP20 Press-Fit Station', 'OP30 Screwdriving Cell', 'OP40 Clip & Connector Assy', 'OP50 Vision Inspection'],
    issues: [
      ['Torque out of tolerance on M8 fastener', 'assembly', 2, 14],
      ['Missing retaining clip', 'missing', 3, 12],
      ['Connector not fully seated', 'assembly', 3, 12],
      ['Bracket mis-located on fixture', 'positioning', 0, 10],
      ['Missing O-ring seal', 'missing', 0, 9],
      ['Bushing press depth deviation', 'dimensional', 1, 6],
      ['Wrong part variant loaded', 'assembly', 0, 6],
      ['Scratches on visible surface', 'surface', 4, 6],
      ['Cracked plastic housing', 'material', 0, 5, 'Polytec Components'],
      ['Sensor signal fault at EOL check', 'functional', 4, 4, 'Voltix Electronics'],
    ],
  },
  machining: {
    label: 'Machining',
    workstations: ['OP10 CNC Turning', 'OP20 CNC Milling', 'OP30 Drilling & Tapping', 'OP40 Deburr & Wash', 'OP50 CMM Inspection'],
    issues: [
      ['Bore diameter out of tolerance', 'dimensional', 1, 18],
      ['Flatness deviation on sealing face', 'dimensional', 1, 10],
      ['Thread depth undersize', 'dimensional', 2, 10],
      ['Surface roughness Ra above spec', 'surface', 0, 9],
      ['Burrs on cross-drilled holes', 'surface', 3, 9],
      ['Casting porosity exposed after machining', 'material', 1, 8, 'Alucast Foundry'],
      ['Hole position offset', 'positioning', 2, 8],
      ['Tool chatter marks', 'surface', 0, 5],
      ['Hardness below spec (raw material)', 'material', 0, 3, 'SteelForm Supply'],
    ],
  },
  welding: {
    label: 'Welding',
    workstations: ['OP10 Part Loading & Clamping', 'OP20 Robotic MIG Cell 1', 'OP30 Robotic MIG Cell 2', 'OP40 Spot Welding', 'OP50 Weld Inspection'],
    issues: [
      ['Weld porosity', 'welding', 1, 16],
      ['Insufficient weld penetration', 'welding', 2, 12],
      ['Spot weld nugget undersize', 'welding', 3, 12],
      ['Part distortion after welding', 'dimensional', 4, 9],
      ['Weld seam position offset', 'positioning', 0, 9],
      ['Weld spatter on surface', 'surface', 1, 8],
      ['Burn-through on thin sheet', 'welding', 2, 7],
      ['Sheet coating contamination', 'material', 0, 5, 'Nordic Steel Coils'],
      ['Missing weld nut', 'missing', 3, 4],
    ],
  },
  painting: {
    label: 'Painting',
    workstations: ['OP10 Pre-treatment', 'OP20 E-Coat', 'OP30 Primer Booth', 'OP40 Top Coat Booth', 'OP50 Paint Audit'],
    issues: [
      ['Dirt / dust inclusions', 'surface', 3, 20],
      ['Paint runs and sags', 'surface', 3, 12],
      ['Orange peel texture', 'surface', 2, 10],
      ['Low film thickness', 'dimensional', 1, 8],
      ['Craters (silicone contamination)', 'material', 0, 7],
      ['Colour shade deviation (paint batch)', 'material', 3, 5, 'ChromaCoat Paints'],
      ['Masking residue', 'surface', 4, 5],
      ['Poor adhesion (cross-hatch fail)', 'functional', 4, 4],
    ],
  },
  final: {
    label: 'Final Assembly',
    workstations: ['OP10 Marriage Station', 'OP20 Interior Trim', 'OP30 Electrical Harness', 'OP40 Fluids Fill', 'OP50 Final Inspection'],
    issues: [
      ['Harness connector not latched', 'assembly', 2, 14],
      ['Trim panel gap / flush out of spec', 'positioning', 1, 12],
      ['Missing fastener or clip', 'missing', 1, 10],
      ['Scratch on painted body', 'surface', 4, 8],
      ['Wrong option content fitted', 'assembly', 0, 6],
      ['Fluid level outside spec', 'functional', 3, 6],
      ['Water leak at door seal', 'functional', 4, 6],
      ['ECU software fault', 'functional', 2, 5, 'Voltix Electronics'],
      ['Windscreen misalignment', 'positioning', 0, 5],
    ],
  },
  testing: {
    label: 'Testing',
    workstations: ['OP10 Leak Test', 'OP20 Electrical EOL Test', 'OP30 Roller Dyno', 'OP40 ADAS Calibration', 'OP50 Audit Station'],
    issues: [
      ['Leak rate above limit', 'functional', 0, 16],
      ['Electrical continuity failure', 'functional', 1, 14],
      ['Abnormal NVH on roller dyno', 'functional', 2, 10],
      ['ADAS camera calibration failure', 'functional', 3, 9],
      ['Loose connector found at test', 'assembly', 1, 8],
      ['Sensor out of range', 'material', 1, 7, 'Voltix Electronics'],
      ['Wheel alignment out of spec', 'dimensional', 2, 6],
      ['Brake force imbalance', 'functional', 2, 5],
    ],
  },
  packaging: {
    label: 'Packaging',
    workstations: ['OP10 Final Labelling', 'OP20 Dunnage Loading', 'OP30 Packing', 'OP40 Stretch Wrap', 'OP50 Shipping Audit'],
    issues: [
      ['Missing parts in box (count error)', 'missing', 2, 16],
      ['Label misplaced / unreadable', 'positioning', 0, 14],
      ['Transport damage – dents / scratches', 'surface', 1, 12],
      ['Part orientation wrong in dunnage', 'positioning', 1, 10],
      ['Wrong part number packed', 'assembly', 2, 7],
      ['Damaged packaging material', 'material', 3, 5, 'PackPro Logistics'],
    ],
  },
}

// Line master data. baseRate = expected defective-unit rate (fraction).
// trend = shape of the quality development over the 26-week history.
// targets: ppm (defective units per million), scrapRate %, reworkRate %, copqPerUnit €.
// FPY target is derived from the PPM target: FPY = 100 − PPM/10,000.
export const LINES = [
  { id: 'L01', no: 1, name: 'Assembly', type: 'assembly', product: 'Door module sub-assembly', shiftVolume: 1400, baseRate: 0.0082, scrapUnitCost: 42, reworkUnitCost: 8, escape: 0.0016, trend: 'flat', hotIssue: 1, slowCA: false, targets: { ppm: 9000, scrapRate: 0.15, reworkRate: 0.85, copqPerUnit: 0.2 } },
  { id: 'L02', no: 2, name: 'Assembly', type: 'assembly', product: 'Instrument panel module', shiftVolume: 1350, baseRate: 0.0098, scrapUnitCost: 38, reworkUnitCost: 7, escape: 0.0016, trend: 'creeping', hotIssue: 2, slowCA: false, targets: { ppm: 10000, scrapRate: 0.14, reworkRate: 0.95, copqPerUnit: 0.16 } },
  { id: 'L03', no: 3, name: 'Machining', type: 'machining', product: 'Steering knuckle', shiftVolume: 900, baseRate: 0.0215, scrapUnitCost: 65, reworkUnitCost: 18, escape: 0.0012, trend: 'improving', hotIssue: 0, slowCA: true, targets: { ppm: 15000, scrapRate: 0.6, reworkRate: 1.0, copqPerUnit: 0.6 } },
  { id: 'L04', no: 4, name: 'Machining', type: 'machining', product: 'Brake caliper housing', shiftVolume: 950, baseRate: 0.0112, scrapUnitCost: 58, reworkUnitCost: 16, escape: 0.0012, trend: 'flat', hotIssue: 0, slowCA: false, targets: { ppm: 15000, scrapRate: 0.6, reworkRate: 1.0, copqPerUnit: 0.55 } },
  { id: 'L05', no: 5, name: 'Welding', type: 'welding', product: 'Rear subframe', shiftVolume: 700, baseRate: 0.0158, scrapUnitCost: 145, reworkUnitCost: 28, escape: 0.0014, trend: 'deteriorating', hotIssue: 0, slowCA: true, targets: { ppm: 15000, scrapRate: 0.7, reworkRate: 0.9, copqPerUnit: 1.25 } },
  { id: 'L06', no: 6, name: 'Welding', type: 'welding', product: 'Body side panel', shiftVolume: 720, baseRate: 0.0118, scrapUnitCost: 120, reworkUnitCost: 26, escape: 0.0014, trend: 'seasonal', hotIssue: 2, slowCA: false, targets: { ppm: 15000, scrapRate: 0.7, reworkRate: 0.9, copqPerUnit: 1.1 } },
  { id: 'L07', no: 7, name: 'Painting', type: 'painting', product: 'Body top coat', shiftVolume: 800, baseRate: 0.0365, scrapUnitCost: 85, reworkUnitCost: 32, escape: 0.0005, trend: 'seasonal', hotIssue: 0, slowCA: false, targets: { ppm: 25000, scrapRate: 0.6, reworkRate: 2.0, copqPerUnit: 1.2 } },
  { id: 'L08', no: 8, name: 'Final Assembly', type: 'final', product: 'Vehicle trim & chassis', shiftVolume: 560, baseRate: 0.0142, scrapUnitCost: 210, reworkUnitCost: 24, escape: 0.0024, trend: 'incident', hotIssue: 0, slowCA: true, targets: { ppm: 12000, scrapRate: 0.25, reworkRate: 1.0, copqPerUnit: 0.9 } },
  { id: 'L09', no: 9, name: 'Testing', type: 'testing', product: 'End-of-line vehicle test', shiftVolume: 560, baseRate: 0.0088, scrapUnitCost: 180, reworkUnitCost: 20, escape: 0.0024, trend: 'flat', hotIssue: 1, slowCA: false, targets: { ppm: 10000, scrapRate: 0.3, reworkRate: 0.75, copqPerUnit: 0.75 } },
  { id: 'L10', no: 10, name: 'Packaging', type: 'packaging', product: 'Service parts & CKD packing', shiftVolume: 1500, baseRate: 0.0029, scrapUnitCost: 12, reworkUnitCost: 4, escape: 0.006, trend: 'flat', hotIssue: 0, slowCA: false, targets: { ppm: 3500, scrapRate: 0.045, reworkRate: 0.3, copqPerUnit: 0.08 } },
]

export const LINE_BY_ID = Object.fromEntries(LINES.map((l) => [l.id, l]))
export const lineCode = (l) => `LINE ${String(l.no).padStart(2, '0')}`
export const fpyTarget = (l) => 100 - l.targets.ppm / 10000

// Build the issue catalogue for every line: code -> issue
export const ISSUES = {}
for (const l of LINES) {
  const t = LINE_TYPES[l.type]
  l.workstations = t.workstations
  l.issues = t.issues.map(([desc, category, ws, weight, supplier], i) => {
    const issue = {
      code: `${l.id}-${String(i + 1).padStart(2, '0')}`,
      lineId: l.id,
      desc,
      category,
      workstation: t.workstations[ws],
      weight,
      supplier: supplier || null,
    }
    ISSUES[issue.code] = issue
    return issue
  })
}

export const CUSTOMERS = ['Customer A · Vehicle Plant North', 'Customer B · Vehicle Plant South', 'Customer C · Aftermarket', 'Customer D · Export CKD']
export const CA_OWNERS = ['Process Engineering', 'Quality Engineering', 'Maintenance', 'Production', 'Supplier Quality']
export const CA_ACTIONS = {
  dimensional: 'Adjust tool offset compensation & add SPC on characteristic',
  surface: 'Improve cleanliness controls & update visual standard',
  assembly: 'Implement poka-yoke & update work instruction',
  missing: 'Add presence-detection sensor & error-proof kitting',
  positioning: 'Re-qualify fixture locators & add vision check',
  welding: 'Optimise weld parameters & tip-dress frequency',
  material: 'Supplier containment, incoming inspection & SCAR',
  functional: 'Root-cause analysis & test-limit review',
}
