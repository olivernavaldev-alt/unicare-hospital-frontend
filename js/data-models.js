/**
 * UNICARE — Relational Data Models, Ward/Bed Topology & Seed State
 */
/* ============================================================================
   1. NORMALIZED RELATIONAL DATA MODELS (ROOMS, BEDS, MEDS, VISITS/LEDGERS)
   ============================================================================ */
let ILLNESS_BY_CONTAGIOUS = {
    "Contagious": [
        "Infectious / Respiratory",
        "Isolation Critical",
        "Vector-Borne (Dengue/Viral)"
    ],
    "Non-Contagious": [
        "Cardiovascular Disease",
        "General Surgery",
        "Internal Medicine",
        "Pediatric Care",
        "OB-GYN / Maternity"
    ]
};

// 11 MULTI-BED & PRIVATE ROOMS (26 TOTAL BEDS: 21 OCCUPIED, 5 AVAILABLE) SEGREGATED BY CONTAGIOUS STATUS, ILLNESS WING & RA 9439 COVERAGE
let rooms = [
    {
        roomId: "A1", room: "Room A1", type: "Isolation ICU", roomTier: "Isolation ICU", ra9439Covered: true, contagiousStatus: "Contagious",
        allowedIllnesses: ["Infectious / Respiratory","Isolation Critical"], rate: 6500,
        beds: [
            { id: 101, label: "Bed A1-1", status: "Occupied", patient: "Jasmine Lazaro", illness: "Isolation Critical" },
            { id: 102, label: "Bed A1-2", status: "Occupied", patient: "Roberto Natividad", illness: "Infectious / Respiratory" }
        ]
    },
    {
        roomId: "A2", room: "Room A2", type: "Isolation ICU", roomTier: "Isolation ICU", ra9439Covered: true, contagiousStatus: "Contagious",
        allowedIllnesses: ["Infectious / Respiratory","Isolation Critical"], rate: 6500,
        beds: [
            { id: 103, label: "Bed A2-1", status: "Occupied", patient: "Josefina Espiritu", illness: "Isolation Critical" },
            { id: 104, label: "Bed A2-2", status: "Available", patient: null, illness: null }
        ]
    },
    {
        roomId: "B1", room: "Room B1", type: "Infectious Isolation Ward", roomTier: "Isolation Ward", ra9439Covered: true, contagiousStatus: "Contagious",
        allowedIllnesses: ["Infectious / Respiratory","Vector-Borne (Dengue/Viral)"], rate: 3200,
        beds: [
            { id: 201, label: "Bed B1-1", status: "Occupied", patient: "Pablo Umali", illness: "Vector-Borne (Dengue/Viral)" },
            { id: 202, label: "Bed B1-2", status: "Occupied", patient: "Genevieve Villanueva", illness: "Infectious / Respiratory" },
            { id: 203, label: "Bed B1-3", status: "Available", patient: null, illness: null }
        ]
    },
    {
        roomId: "B2", room: "Room B2", type: "Infectious Isolation Ward", roomTier: "Isolation Ward", ra9439Covered: true, contagiousStatus: "Contagious",
        allowedIllnesses: ["Infectious / Respiratory","Vector-Borne (Dengue/Viral)"], rate: 3200,
        beds: [
            { id: 204, label: "Bed B2-1", status: "Occupied", patient: "Shiela Espiritu", illness: "Vector-Borne (Dengue/Viral)" },
            { id: 205, label: "Bed B2-2", status: "Occupied", patient: "Bayani Buenaventura", illness: "Infectious / Respiratory" },
            { id: 206, label: "Bed B2-3", status: "Occupied", patient: "Bernadette Fernandez", illness: "Vector-Borne (Dengue/Viral)" }
        ]
    },
    {
        roomId: "C1", room: "Room C1", type: "General Medical & Surgical", roomTier: "General Ward", ra9439Covered: true, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Cardiovascular Disease","General Surgery","Internal Medicine"], rate: 1800,
        beds: [
            { id: 301, label: "Bed C1-1", status: "Occupied", patient: "Herminio Katigbak", illness: "Cardiovascular Disease" },
            { id: 302, label: "Bed C1-2", status: "Occupied", patient: "Ricardo Espiritu", illness: "General Surgery" },
            { id: 303, label: "Bed C1-3", status: "Occupied", patient: "Virgilio Gatchalian", illness: "Internal Medicine" }
        ]
    },
    {
        roomId: "C2", room: "Room C2", type: "General Medical & Surgical", roomTier: "General Ward", ra9439Covered: true, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Cardiovascular Disease","General Surgery","Internal Medicine"], rate: 1800,
        beds: [
            { id: 304, label: "Bed C2-1", status: "Occupied", patient: "Liza Lim", illness: "Cardiovascular Disease" },
            { id: 305, label: "Bed C2-2", status: "Occupied", patient: "Ernesto Lazaro", illness: "Internal Medicine" },
            { id: 306, label: "Bed C2-3", status: "Occupied", patient: "Bayani Mercado", illness: "General Surgery" }
        ]
    },
    {
        roomId: "C3", room: "Room C3", type: "General Medical & Surgical", roomTier: "General Ward", ra9439Covered: true, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Cardiovascular Disease","General Surgery","Internal Medicine"], rate: 1800,
        beds: [
            { id: 307, label: "Bed C3-1", status: "Occupied", patient: "Emmanuel Panganiban", illness: "Cardiovascular Disease" },
            { id: 308, label: "Bed C3-2", status: "Occupied", patient: "Christian Buenaventura", illness: "Internal Medicine" },
            { id: 309, label: "Bed C3-3", status: "Available", patient: null, illness: null }
        ]
    },
    {
        roomId: "D1", room: "Room D1", type: "Pediatrics & Maternity Ward", roomTier: "Semi-Private", ra9439Covered: true, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Pediatric Care","OB-GYN / Maternity"], rate: 1600,
        beds: [
            { id: 401, label: "Bed D1-1", status: "Occupied", patient: "Baby Manuel Nicolas", illness: "Pediatric Care" },
            { id: 402, label: "Bed D1-2", status: "Occupied", patient: "Nenita Zamora", illness: "OB-GYN / Maternity" }
        ]
    },
    {
        roomId: "D2", room: "Room D2", type: "Pediatrics & Maternity Ward", roomTier: "Semi-Private", ra9439Covered: true, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Pediatric Care","OB-GYN / Maternity"], rate: 1600,
        beds: [
            { id: 403, label: "Bed D2-1", status: "Occupied", patient: "Baby Lourdes Trinidad", illness: "Pediatric Care" },
            { id: 404, label: "Bed D2-2", status: "Available", patient: null, illness: null }
        ]
    },
    {
        roomId: "D3", room: "Room D3", type: "Pediatrics & Maternity Ward", roomTier: "Semi-Private", ra9439Covered: true, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Pediatric Care","OB-GYN / Maternity"], rate: 1600,
        beds: [
            { id: 405, label: "Bed D3-1", status: "Occupied", patient: "Trinidad Soriano", illness: "OB-GYN / Maternity" },
            { id: 406, label: "Bed D3-2", status: "Occupied", patient: "Baby Remedios Lopez", illness: "Pediatric Care" }
        ]
    },
    {
        roomId: "E1", room: "Room E1", type: "Private Single Suite", roomTier: "Private Room", ra9439Covered: false, contagiousStatus: "Non-Contagious",
        allowedIllnesses: ["Cardiovascular Disease","General Surgery","Internal Medicine","Pediatric Care","OB-GYN / Maternity"], rate: 3800,
        beds: [
            { id: 501, label: "Bed E1-1", status: "Available", patient: null, illness: null }
        ]
    }
];

function getAllBedsFlat() {
    return rooms.flatMap(r => r.beds.map(b => ({ ...b, roomObj: r })));
}

function findBedAndRoom(bedId) {
    for (const r of rooms) {
        const b = r.beds.find(x => x.id === bedId);
        if (b) return { room: r, bed: b };
    }
    return null;
}

function occupyBed(bed, patientName, illness) {
    if (!bed) return;
    bed.status = 'Occupied';
    bed.patient = patientName;
    bed.illness = illness;
}

function releaseBed(bed, toHousekeeping = false) {
    if (!bed) return;
    bed.status = toHousekeeping ? 'Housekeeping' : 'Available';
    bed.patient = null;
    bed.illness = null;
}

function markBedAvailable(bed) {
    if (!bed) return;
    bed.status = 'Available';
    bed.patient = null;
    bed.illness = null;
}

function getTodayPlainDateParts() {
    if (typeof Temporal !== 'undefined' && Temporal.Now && typeof Temporal.Now.plainDateISO === 'function') {
        const pd = Temporal.Now.plainDateISO();
        return { year: pd.year, month: pd.month, day: pd.day };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function addDaysToTodayIso(offsetDays) {
    if (typeof Temporal !== 'undefined' && Temporal.Now && typeof Temporal.Now.plainDateISO === 'function') {
        return Temporal.Now.plainDateISO().add({ days: offsetDays }).toString();
    }
    const { year, month, day } = getTodayPlainDateParts();
    const dt = new Date(Date.UTC(year, month - 1, day + offsetDays));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatSettlementDate(dateObj = new Date()) {
    const d = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const t = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${d} • ${t}`;
}

function formatOrDateStamp(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}${d}`;
}

function formatSeedTimestamp(hour, minute) {
    const { year, month, day } = getTodayPlainDateParts();
    return formatSettlementDate(new Date(year, month - 1, day, hour, minute, 0, 0));
}

function makeSeedIso(dayOffset, hour = 9, minute = 0) {
    const { year, month, day } = getTodayPlainDateParts();
    return new Date(year, month - 1, day + dayOffset, hour, minute, 0, 0).toISOString();
}

// Seed-time helpers (past-dated timestamps & OR numbers)
function seedTs(dayOffset, hour, minute) {
    const { year, month, day } = getTodayPlainDateParts();
    return formatSettlementDate(new Date(year, month - 1, day + dayOffset, hour, minute, 0, 0));
}
function orNo(dayOffset, n) {
    const { year, month, day } = getTodayPlainDateParts();
    return `OR-${formatOrDateStamp(new Date(year, month - 1, day + dayOffset))}-${String(n).padStart(2, '0')}`;
}

// REALISTIC 67-LOT HOSPITAL FORMULARY (2026 DOH DPRI BENCHMARKED + CREATE VAT-EXEMPT FLAGS + MULTI-LOT FEFO LOTS)
let medications = [
    { id: "DRUG-001", batch: "B2026-01B", name: "Paracetamol", form: "500mg tablet", price: 5.00, stock: 300, lowLimit: 100, expiry: addDaysToTodayIso(75), isDisposed: false, fdaCpr: "DRP-4821" },
    { id: "DRUG-001", batch: "B2026-01", name: "Paracetamol", form: "500mg tablet", price: 5.00, stock: 820, lowLimit: 100, expiry: "2027-05-15", isDisposed: false, fdaCpr: "DRP-4821" },
    { id: "DRUG-002", batch: "B2026-02", name: "Paracetamol", form: "IV 1g/100mL bottle", price: 120.00, stock: 45, lowLimit: 10, expiry: addDaysToTodayIso(48), isDisposed: false },
    { id: "DRUG-003", batch: "B2026-03B", name: "Amoxicillin", form: "500mg capsule", price: 15.00, stock: 220, lowLimit: 80, expiry: addDaysToTodayIso(95), isDisposed: false, fdaCpr: "DRP-5109" },
    { id: "DRUG-003", batch: "B2026-03", name: "Amoxicillin", form: "500mg capsule", price: 15.00, stock: 640, lowLimit: 80, expiry: addDaysToTodayIso(185), isDisposed: false, fdaCpr: "DRP-5109" },
    { id: "DRUG-004", batch: "B2026-04", name: "Amoxicillin-Clavulanate", form: "625mg tablet", price: 32.00, stock: 12, lowLimit: 40, expiry: "2027-08-11", isDisposed: false },
    { id: "DRUG-005", batch: "B2026-05", name: "Ceftriaxone", form: "1g vial (IV)", price: 280.00, stock: 160, lowLimit: 40, expiry: addDaysToTodayIso(18), isDisposed: false },
    { id: "DRUG-006", batch: "B2026-06", name: "Metronidazole", form: "500mg IV bottle", price: 35.00, stock: 88, lowLimit: 20, expiry: "2027-03-12", isDisposed: false },
    { id: "DRUG-007", batch: "B2026-07", name: "Ciprofloxacin", form: "500mg tablet", price: 7.50, stock: 310, lowLimit: 50, expiry: "2027-11-01", isDisposed: false },
    { id: "DRUG-008", batch: "B2026-08", name: "Omeprazole", form: "40mg vial (IV)", price: 220.00, stock: 74, lowLimit: 20, expiry: "2027-04-18", isDisposed: false },
    { id: "DRUG-009", batch: "B2026-09", name: "Ranitidine / Famotidine", form: "20mg injection ampule", price: 15.00, stock: 120, lowLimit: 30, expiry: "2027-02-22", isDisposed: false },
    { id: "DRUG-010", batch: "B2026-10", name: "Metformin", form: "500mg tablet", price: 6.50, stock: 900, lowLimit: 120, expiry: "2028-01-01", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-011", batch: "B2026-11", name: "Losartan", form: "50mg tablet", price: 12.00, stock: 760, lowLimit: 100, expiry: "2027-09-14", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-012", batch: "B2026-12", name: "Amlodipine", form: "5mg tablet", price: 8.00, stock: 690, lowLimit: 100, expiry: "2027-06-30", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-013", batch: "B2026-13", name: "Furosemide", form: "20mg/2mL ampule", price: 11.00, stock: 142, lowLimit: 30, expiry: "2027-07-19", isDisposed: false },
    { id: "DRUG-014", batch: "B2026-14", name: "Insulin Regular", form: "100IU/mL 10mL vial", price: 350.00, stock: 15, lowLimit: 10, expiry: addDaysToTodayIso(38), isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-015", batch: "B2026-15", name: "Insulin NPH", form: "100IU/mL 10mL vial", price: 350.00, stock: 7, lowLimit: 10, expiry: "2027-03-01", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-016", batch: "B2026-16", name: "Salbutamol", form: "Nebule 2.5mg/2.5mL", price: 35.00, stock: 380, lowLimit: 60, expiry: "2027-10-05", isDisposed: false },
    { id: "DRUG-017", batch: "B2026-17", name: "Hydrocortisone", form: "100mg vial (IV)", price: 60.00, stock: 64, lowLimit: 15, expiry: "2027-05-20", isDisposed: false },
    { id: "DRUG-018", batch: "B2026-18", name: "Dexamethasone", form: "4mg/mL ampule", price: 15.00, stock: 210, lowLimit: 40, expiry: "2027-08-08", isDisposed: false },
    { id: "DRUG-019", batch: "B2026-19", name: "Tramadol", form: "50mg/mL ampule", price: 22.00, stock: 96, lowLimit: 20, expiry: "2027-12-12", isDisposed: false },
    { id: "DRUG-020", batch: "B2026-20", name: "Morphine Sulfate", form: "10mg/mL ampule", price: 45.00, stock: 34, lowLimit: 15, expiry: "2027-04-04", isDisposed: false },
    { id: "DRUG-021", batch: "B2026-21", name: "Diazepam", form: "5mg/mL ampule", price: 20.00, stock: 30, lowLimit: 10, expiry: addDaysToTodayIso(-5), isDisposed: false },
    { id: "DRUG-022", batch: "B2026-22", name: "Epinephrine (Adrenaline)", form: "1mg/mL ampule", price: 37.00, stock: 92, lowLimit: 25, expiry: "2027-02-14", isDisposed: false },
    { id: "DRUG-023", batch: "B2026-23", name: "0.9% NaCl (PNSS)", form: "1L IV fluid bottle", price: 145.00, stock: 420, lowLimit: 80, expiry: "2028-02-01", isDisposed: false },
    { id: "DRUG-024", batch: "B2026-24", name: "D5W", form: "1L IV fluid bottle", price: 155.00, stock: 260, lowLimit: 60, expiry: "2028-02-01", isDisposed: false },
    { id: "DRUG-025", batch: "B2026-25", name: "Lactated Ringer's", form: "1L IV fluid bottle", price: 155.00, stock: 340, lowLimit: 70, expiry: "2028-02-01", isDisposed: false },
    { id: "DRUG-026", batch: "B2026-26", name: "Tranexamic Acid", form: "500mg/5mL ampule", price: 140.00, stock: 118, lowLimit: 25, expiry: "2027-09-09", isDisposed: false },
    { id: "DRUG-027", batch: "B2026-27", name: "Vancomycin", form: "500mg vial (IV)", price: 350.00, stock: 5, lowLimit: 12, expiry: addDaysToTodayIso(215), isDisposed: false },
    { id: "DRUG-028", batch: "B2026-28", name: "Meropenem", form: "1g vial (IV)", price: 600.00, stock: 4, lowLimit: 12, expiry: "2027-06-15", isDisposed: false },
    { id: "DRUG-029", batch: "B2026-29", name: "Oxytocin", form: "10IU/mL ampule", price: 22.00, stock: 86, lowLimit: 20, expiry: "2027-03-30", isDisposed: false },
    { id: "DRUG-030", batch: "B2026-30", name: "Magnesium Sulfate", form: "50% 2mL ampule", price: 22.00, stock: 104, lowLimit: 25, expiry: "2027-10-10", isDisposed: false },
    { id: "DRUG-031", batch: "B2026-31", name: "Azithromycin", form: "500mg tablet", price: 65.00, stock: 140, lowLimit: 30, expiry: "2027-07-02", isDisposed: false },
    { id: "DRUG-032", batch: "B2026-32", name: "Cefazolin", form: "1g vial (IV)", price: 55.00, stock: 96, lowLimit: 25, expiry: "2027-05-28", isDisposed: false },
    { id: "DRUG-033", batch: "B2026-33", name: "Ketorolac", form: "30mg/mL ampule", price: 120.00, stock: 110, lowLimit: 25, expiry: "2027-09-21", isDisposed: false },
    { id: "DRUG-034", batch: "B2026-34", name: "Aspirin", form: "80mg tablet", price: 2.50, stock: 540, lowLimit: 80, expiry: "2028-03-15", isDisposed: false },
    { id: "DRUG-035", batch: "B2026-35", name: "Atorvastatin", form: "40mg tablet", price: 28.00, stock: 360, lowLimit: 60, expiry: "2027-11-30", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-036", batch: "B2026-36", name: "Clopidogrel", form: "75mg tablet", price: 14.00, stock: 18, lowLimit: 40, expiry: "2027-08-19", isDisposed: false },
    { id: "DRUG-037", batch: "B2026-37", name: "Heparin", form: "5000IU/mL vial", price: 180.00, stock: 0, lowLimit: 10, expiry: addDaysToTodayIso(-21), isDisposed: true, disposedAt: seedTs(-3, 14, 20), disposedByRole: "Hospital Pharmacist" },
    { id: "DRUG-038", batch: "B2026-38", name: "Paracetamol", form: "250mg/5mL suspension 60mL", price: 65.00, stock: 120, lowLimit: 25, expiry: "2027-06-04", isDisposed: false },
    { id: "DRUG-039", batch: "B2026-39", name: "Amoxicillin", form: "250mg/5mL suspension 60mL", price: 85.00, stock: 74, lowLimit: 20, expiry: "2027-04-27", isDisposed: false },
    { id: "DRUG-040", batch: "B2026-40", name: "Oral Rehydration Salts", form: "21g sachet", price: 12.00, stock: 310, lowLimit: 60, expiry: "2028-01-20", isDisposed: false },
    { id: "DRUG-041", batch: "B2026-41", name: "Ferrous Sulfate", form: "325mg tablet", price: 2.00, stock: 480, lowLimit: 80, expiry: "2028-02-12", isDisposed: false },
    { id: "DRUG-042", batch: "B2026-42", name: "Cefuroxime", form: "500mg tablet", price: 48.00, stock: 86, lowLimit: 25, expiry: "2027-10-22", isDisposed: false },
    { id: "DRUG-043", batch: "B2026-43", name: "Co-trimoxazole", form: "800/160mg tablet", price: 6.50, stock: 230, lowLimit: 40, expiry: "2027-12-01", isDisposed: false },
    { id: "DRUG-044", batch: "B2026-44", name: "Cetirizine", form: "10mg tablet", price: 10.00, stock: 150, lowLimit: 30, expiry: addDaysToTodayIso(-12), isDisposed: false },
    { id: "DRUG-045", batch: "B2026-45", name: "Loperamide", form: "2mg capsule", price: 4.50, stock: 95, lowLimit: 25, expiry: addDaysToTodayIso(55), isDisposed: false },
    { id: "DRUG-046", batch: "B2026-46", name: "Mefenamic Acid", form: "500mg capsule", price: 5.50, stock: 420, lowLimit: 60, expiry: "2027-09-03", isDisposed: false },
    { id: "DRUG-047", batch: "B2026-47", name: "Ibuprofen", form: "400mg tablet", price: 4.50, stock: 380, lowLimit: 60, expiry: "2027-10-15", isDisposed: false },
    { id: "DRUG-048", batch: "B2026-48", name: "Carvedilol", form: "6.25mg tablet", price: 9.00, stock: 22, lowLimit: 30, expiry: "2027-07-26", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-049", batch: "B2026-49", name: "Isosorbide Dinitrate", form: "10mg tablet", price: 8.00, stock: 130, lowLimit: 25, expiry: "2027-11-11", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-050", batch: "B2026-50", name: "Gliclazide", form: "80mg tablet", price: 9.50, stock: 175, lowLimit: 35, expiry: "2027-12-20", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-051", batch: "B2026-51", name: "Simvastatin", form: "20mg tablet", price: 6.50, stock: 260, lowLimit: 50, expiry: "2028-01-08", isDisposed: false, isVatExemptCreate: true },
    { id: "DRUG-052", batch: "B2026-52", name: "Vitamin C", form: "500mg tablet", price: 2.50, stock: 1200, lowLimit: 150, expiry: "2028-04-01", isDisposed: false },
    { id: "DRUG-053", batch: "B2026-53", name: "Zinc Sulfate", form: "20mg/5mL syrup 60mL", price: 95.00, stock: 0, lowLimit: 15, expiry: addDaysToTodayIso(-40), isDisposed: true, disposedAt: seedTs(-1, 10, 5), disposedByRole: "Hospital Administrator" },
    { id: "DRUG-054", batch: "B2026-54", name: "Lagundi", form: "600mg tablet", price: 8.00, stock: 240, lowLimit: 40, expiry: "2027-08-30", isDisposed: false },
    { id: "DRUG-055", batch: "B2026-55", name: "Ambroxol", form: "30mg tablet", price: 6.00, stock: 310, lowLimit: 50, expiry: "2027-09-18", isDisposed: false },
    { id: "DRUG-056", batch: "B2026-56", name: "Fentanyl", form: "50mcg/mL ampule", price: 95.00, stock: 28, lowLimit: 10, expiry: "2027-05-06", isDisposed: false },
    { id: "DRUG-057", batch: "B2026-57", name: "Midazolam", form: "5mg/mL ampule", price: 75.00, stock: 26, lowLimit: 10, expiry: "2027-06-09", isDisposed: false },
    { id: "DRUG-058", batch: "B2026-58", name: "Atropine", form: "1mg/mL ampule", price: 30.00, stock: 3, lowLimit: 10, expiry: "2027-03-22", isDisposed: false },
    { id: "DRUG-059", batch: "B2026-59", name: "Naloxone", form: "0.4mg/mL ampule", price: 150.00, stock: 6, lowLimit: 10, expiry: "2027-04-30", isDisposed: false },
    { id: "DRUG-060", batch: "B2026-60", name: "Oseltamivir", form: "75mg capsule", price: 85.00, stock: 64, lowLimit: 20, expiry: addDaysToTodayIso(25), isDisposed: false },
    { id: "DRUG-061", batch: "B2026-61", name: "Hepatitis B Vaccine", form: "20mcg/mL vial", price: 480.00, stock: 14, lowLimit: 6, expiry: "2027-02-05", isDisposed: false },
    { id: "DRUG-062", batch: "B2026-62", name: "Tetanus Toxoid", form: "0.5mL ampule", price: 120.00, stock: 5, lowLimit: 10, expiry: "2027-01-28", isDisposed: false },
    { id: "DRUG-063", batch: "B2026-63", name: "Dextrose 50%", form: "50mL vial", price: 65.00, stock: 8, lowLimit: 15, expiry: "2027-07-07", isDisposed: false },
    { id: "DRUG-064", batch: "B2026-64", name: "Potassium Chloride", form: "40mEq/20mL ampule", price: 40.00, stock: 70, lowLimit: 20, expiry: "2027-12-09", isDisposed: false },
    { id: "DRUG-065", batch: "B2026-65", name: "Sodium Bicarbonate", form: "8.4% 50mL vial", price: 75.00, stock: 32, lowLimit: 10, expiry: "2027-08-24", isDisposed: false }
];

// UNIFIED LEDGERS: 21 Active IPD | 66 Active OPD | 6 Active OTC | 25 Paid | 7 Unpaid Promissory Notes (IPD only)
let ledgers = [
    {"createdAt":makeSeedIso(-6, 12, 0),"visitType":"Inpatient","name":"Jasmine Lazaro","contagiousStatus":"Contagious","illnessCategory":"Isolation Critical","bedId":101,"originLabel":"Room A1 • Bed A1-1","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":10,"price":48,"subtotal":480},{"drugId":"DRUG-056","name":"Fentanyl (50mcg/mL ampule)","qty":3,"price":95,"subtotal":285},{"drugId":"DRUG-057","name":"Midazolam (5mg/mL ampule)","qty":4,"price":75,"subtotal":300},{"drugId":"DRUG-027","name":"Vancomycin (500mg vial (IV))","qty":9,"price":350,"subtotal":3150}],"status":"Active","id":1},
    {"createdAt":makeSeedIso(-5, 16, 30),"visitType":"Inpatient","name":"Roberto Natividad","contagiousStatus":"Contagious","illnessCategory":"Infectious / Respiratory","bedId":102,"originLabel":"Room A1 • Bed A1-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":5,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":24,"price":11,"subtotal":264},{"drugId":"DRUG-002","name":"Paracetamol (IV 1g/100mL bottle)","qty":2,"price":120,"subtotal":240},{"drugId":"DRUG-055","name":"Ambroxol (30mg tablet)","qty":12,"price":6,"subtotal":72},{"drugId":"DRUG-060","name":"Oseltamivir (75mg capsule)","qty":5,"price":85,"subtotal":425},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":3,"price":48,"subtotal":144}],"status":"Active","id":2},
    {"createdAt":makeSeedIso(-3, 6, 45),"visitType":"Inpatient","name":"Josefina Espiritu","contagiousStatus":"Contagious","illnessCategory":"Isolation Critical","bedId":103,"originLabel":"Room A2 • Bed A2-1","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":3,"pharmacyItems":[{"drugId":"DRUG-064","name":"Potassium Chloride (40mEq/20mL ampule)","qty":3,"price":40,"subtotal":120},{"drugId":"DRUG-027","name":"Vancomycin (500mg vial (IV))","qty":6,"price":350,"subtotal":2100},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":8,"price":48,"subtotal":384},{"drugId":"DRUG-017","name":"Hydrocortisone (100mg vial (IV))","qty":2,"price":60,"subtotal":120},{"drugId":"DRUG-028","name":"Meropenem (1g vial (IV))","qty":8,"price":600,"subtotal":4800}],"status":"Active","id":3},
    {"createdAt":makeSeedIso(-3, 16, 30),"visitType":"Inpatient","name":"Pablo Umali","contagiousStatus":"Contagious","illnessCategory":"Vector-Borne (Dengue/Viral)","bedId":201,"originLabel":"Room B1 • Bed B1-1","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":3,"pharmacyItems":[{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":12,"price":12,"subtotal":144},{"drugId":"DRUG-025","name":"Lactated Ringer's (1L IV fluid bottle)","qty":3,"price":48,"subtotal":144},{"drugId":"DRUG-008","name":"Omeprazole (40mg vial (IV))","qty":2,"price":90,"subtotal":180}],"status":"Active","id":4},
    {"createdAt":makeSeedIso(-6, 16, 50),"visitType":"Inpatient","name":"Genevieve Villanueva","contagiousStatus":"Contagious","illnessCategory":"Infectious / Respiratory","bedId":202,"originLabel":"Room B1 • Bed B1-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-002","name":"Paracetamol (IV 1g/100mL bottle)","qty":5,"price":120,"subtotal":600},{"drugId":"DRUG-018","name":"Dexamethasone (4mg/mL ampule)","qty":5,"price":15,"subtotal":75},{"drugId":"DRUG-055","name":"Ambroxol (30mg tablet)","qty":14,"price":6,"subtotal":84},{"drugId":"DRUG-031","name":"Azithromycin (500mg tablet)","qty":4,"price":28,"subtotal":112},{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":12,"price":11,"subtotal":132}],"status":"Active","id":5},
    {"createdAt":makeSeedIso(-2, 14, 0),"visitType":"Inpatient","name":"Shiela Espiritu","contagiousStatus":"Contagious","illnessCategory":"Vector-Borne (Dengue/Viral)","bedId":204,"originLabel":"Room B2 • Bed B2-1","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":2,"pharmacyItems":[{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":5,"price":48,"subtotal":240},{"drugId":"DRUG-001","name":"Paracetamol (500mg tablet)","qty":12,"price":1.75,"subtotal":21}],"status":"Active","id":6},
    {"createdAt":makeSeedIso(-3, 19, 45),"visitType":"Inpatient","name":"Bayani Buenaventura","contagiousStatus":"Contagious","illnessCategory":"Infectious / Respiratory","bedId":205,"originLabel":"Room B2 • Bed B2-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":3,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":12,"price":11,"subtotal":132},{"drugId":"DRUG-060","name":"Oseltamivir (75mg capsule)","qty":10,"price":85,"subtotal":850},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":6,"price":48,"subtotal":288},{"drugId":"DRUG-002","name":"Paracetamol (IV 1g/100mL bottle)","qty":6,"price":120,"subtotal":720},{"drugId":"DRUG-005","name":"Ceftriaxone (1g vial (IV))","qty":2,"price":65,"subtotal":130}],"status":"Active","id":7},
    {"createdAt":makeSeedIso(-4, 7, 0),"visitType":"Inpatient","name":"Bernadette Fernandez","contagiousStatus":"Contagious","illnessCategory":"Vector-Borne (Dengue/Viral)","bedId":206,"originLabel":"Room B2 • Bed B2-3","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":4,"pharmacyItems":[{"drugId":"DRUG-025","name":"Lactated Ringer's (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192},{"drugId":"DRUG-009","name":"Ranitidine / Famotidine (20mg injection ampule)","qty":3,"price":15,"subtotal":45},{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":11,"price":12,"subtotal":132}],"status":"Active","id":8},
    {"createdAt":makeSeedIso(-2, 16, 20),"visitType":"Inpatient","name":"Herminio Katigbak","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":301,"originLabel":"Room C1 • Bed C1-1","doctorName":"Dr. Emily Santos","doctorFee":600,"days":2,"pharmacyItems":[],"status":"Active","id":9},
    {"createdAt":makeSeedIso(-5, 8, 20),"visitType":"Inpatient","name":"Ricardo Espiritu","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery","bedId":302,"originLabel":"Room C1 • Bed C1-2","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":5,"pharmacyItems":[{"drugId":"DRUG-019","name":"Tramadol (50mg/mL ampule)","qty":6,"price":22,"subtotal":132},{"drugId":"DRUG-006","name":"Metronidazole (500mg IV bottle)","qty":8,"price":35,"subtotal":280},{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":5,"price":28,"subtotal":140}],"status":"Active","id":10},
    {"createdAt":makeSeedIso(-6, 20, 10),"visitType":"Inpatient","name":"Virgilio Gatchalian","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine","bedId":303,"originLabel":"Room C1 • Bed C1-3","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-007","name":"Ciprofloxacin (500mg tablet)","qty":13,"price":7.5,"subtotal":97.5},{"drugId":"DRUG-050","name":"Gliclazide (80mg tablet)","qty":14,"price":9.5,"subtotal":133},{"drugId":"DRUG-014","name":"Insulin Regular (100IU/mL 10mL vial)","qty":1,"price":350,"subtotal":350}],"status":"Active","id":11},
    {"createdAt":makeSeedIso(-5, 8, 30),"visitType":"Inpatient","name":"Liza Lim","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":304,"originLabel":"Room C2 • Bed C2-1","doctorName":"Dr. Emily Santos","doctorFee":600,"days":5,"pharmacyItems":[{"drugId":"DRUG-048","name":"Carvedilol (6.25mg tablet)","qty":16,"price":9,"subtotal":144},{"drugId":"DRUG-036","name":"Clopidogrel (75mg tablet)","qty":20,"price":14,"subtotal":280},{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":13,"price":6,"subtotal":78}],"status":"Active","id":12},
    {"createdAt":makeSeedIso(-6, 14, 20),"visitType":"Inpatient","name":"Ernesto Lazaro","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine","bedId":305,"originLabel":"Room C2 • Bed C2-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-024","name":"D5W (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192},{"drugId":"DRUG-050","name":"Gliclazide (80mg tablet)","qty":23,"price":9.5,"subtotal":218.5},{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":21,"price":3,"subtotal":63}],"status":"Active","id":13},
    {"createdAt":makeSeedIso(-4, 13, 50),"visitType":"Inpatient","name":"Bayani Mercado","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery","bedId":306,"originLabel":"Room C2 • Bed C2-3","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":4,"pharmacyItems":[{"drugId":"DRUG-032","name":"Cefazolin (1g vial (IV))","qty":9,"price":55,"subtotal":495},{"drugId":"DRUG-062","name":"Tetanus Toxoid (0.5mL ampule)","qty":1,"price":120,"subtotal":120},{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":7,"price":28,"subtotal":196},{"drugId":"DRUG-026","name":"Tranexamic Acid (500mg/5mL ampule)","qty":2,"price":35,"subtotal":70}],"status":"Active","id":14},
    {"createdAt":makeSeedIso(-6, 17, 20),"visitType":"Inpatient","name":"Emmanuel Panganiban","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":307,"originLabel":"Room C3 • Bed C3-1","doctorName":"Dr. Emily Santos","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-035","name":"Atorvastatin (40mg tablet)","qty":6,"price":12,"subtotal":72},{"drugId":"DRUG-013","name":"Furosemide (20mg/2mL ampule)","qty":10,"price":11,"subtotal":110},{"drugId":"DRUG-048","name":"Carvedilol (6.25mg tablet)","qty":12,"price":9,"subtotal":108},{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":13,"price":2.5,"subtotal":32.5},{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":17,"price":6,"subtotal":102}],"status":"Active","id":15},
    {"createdAt":makeSeedIso(-6, 11, 15),"visitType":"Inpatient","name":"Christian Buenaventura","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine","bedId":308,"originLabel":"Room C3 • Bed C3-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-024","name":"D5W (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192},{"drugId":"DRUG-008","name":"Omeprazole (40mg vial (IV))","qty":1,"price":90,"subtotal":90},{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":19,"price":3,"subtotal":57}],"status":"Active","id":16},
    {"createdAt":makeSeedIso(-5, 17, 15),"visitType":"Inpatient","name":"Baby Manuel Nicolas","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Care","bedId":401,"originLabel":"Room D1 • Bed D1-1","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":5,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":7,"price":11,"subtotal":77},{"drugId":"DRUG-024","name":"D5W (1L IV fluid bottle)","qty":3,"price":48,"subtotal":144}],"status":"Active","id":17},
    {"createdAt":makeSeedIso(-3, 11, 15),"visitType":"Inpatient","name":"Nenita Zamora","contagiousStatus":"Non-Contagious","illnessCategory":"OB-GYN / Maternity","bedId":402,"originLabel":"Room D1 • Bed D1-2","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":3,"pharmacyItems":[],"status":"Active","id":18},
    {"createdAt":makeSeedIso(-2, 8, 50),"visitType":"Inpatient","name":"Baby Lourdes Trinidad","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Care","bedId":403,"originLabel":"Room D2 • Bed D2-1","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":2,"pharmacyItems":[{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":4,"price":12,"subtotal":48},{"drugId":"DRUG-038","name":"Paracetamol (250mg/5mL suspension 60mL)","qty":2,"price":65,"subtotal":130},{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":2,"price":85,"subtotal":170}],"status":"Active","id":19},
    {"createdAt":makeSeedIso(-3, 14, 45),"visitType":"Inpatient","name":"Trinidad Soriano","contagiousStatus":"Non-Contagious","illnessCategory":"OB-GYN / Maternity","bedId":405,"originLabel":"Room D3 • Bed D3-1","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":3,"pharmacyItems":[{"drugId":"DRUG-041","name":"Ferrous Sulfate (325mg tablet)","qty":23,"price":2,"subtotal":46},{"drugId":"DRUG-029","name":"Oxytocin (10IU/mL ampule)","qty":4,"price":22,"subtotal":88},{"drugId":"DRUG-026","name":"Tranexamic Acid (500mg/5mL ampule)","qty":2,"price":35,"subtotal":70},{"drugId":"DRUG-030","name":"Magnesium Sulfate (50% 2mL ampule)","qty":5,"price":22,"subtotal":110}],"status":"Active","id":20},
    {"createdAt":makeSeedIso(-4, 6, 10),"visitType":"Inpatient","name":"Baby Remedios Lopez","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Care","bedId":406,"originLabel":"Room D3 • Bed D3-2","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":4,"pharmacyItems":[{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":9,"price":12,"subtotal":108},{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":2,"price":85,"subtotal":170},{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":8,"price":11,"subtotal":88},{"drugId":"DRUG-038","name":"Paracetamol (250mg/5mL suspension 60mL)","qty":1,"price":65,"subtotal":65}],"status":"Active","id":21},
    {"createdAt":makeSeedIso(0, 6, 15),"visitType":"Outpatient","name":"Esperanza Oliveros","contagiousStatus":"Non-Contagious","illnessCategory":"Chest Pain Evaluation","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-049","name":"Isosorbide Dinitrate (10mg tablet)","qty":20,"price":8,"subtotal":160}],"status":"Active","id":22},
    {"createdAt":makeSeedIso(0, 8, 8),"visitType":"Outpatient","name":"Katrina Ignacio","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":23},
    {"createdAt":makeSeedIso(0, 8, 17),"visitType":"Outpatient","name":"Fernando Aquino","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":24},
    {"createdAt":makeSeedIso(0, 9, 15),"visitType":"Outpatient","name":"Jaime Flores","contagiousStatus":"Non-Contagious","illnessCategory":"Pre-operative Cardiac Clearance","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":25},
    {"createdAt":makeSeedIso(0, 6, 50),"visitType":"Outpatient","name":"Rolando Lim","contagiousStatus":"Non-Contagious","illnessCategory":"Chest Pain Evaluation","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":30,"price":2.5,"subtotal":75}],"status":"Active","id":26},
    {"createdAt":makeSeedIso(0, 8, 19),"visitType":"Outpatient","name":"Vilma Espiritu","contagiousStatus":"Non-Contagious","illnessCategory":"Pre-operative Cardiac Clearance","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":30,"price":3.5,"subtotal":105}],"status":"Active","id":27},
    {"createdAt":makeSeedIso(0, 8, 30),"visitType":"Outpatient","name":"Divina Manalo","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":30,"price":2.5,"subtotal":75},{"drugId":"DRUG-035","name":"Atorvastatin (40mg tablet)","qty":30,"price":12,"subtotal":360}],"status":"Active","id":28},
    {"createdAt":makeSeedIso(0, 9, 50),"visitType":"Outpatient","name":"Rosario Palma","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":29},
    {"createdAt":makeSeedIso(0, 7, 43),"visitType":"Outpatient","name":"Thelma Dimaculangan","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":30},
    {"createdAt":makeSeedIso(0, 9, 8),"visitType":"Outpatient","name":"Eduardo Dizon","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":30,"price":6,"subtotal":180}],"status":"Active","id":31},
    {"createdAt":makeSeedIso(0, 6, 59),"visitType":"Outpatient","name":"Bernadette Panganiban","contagiousStatus":"Non-Contagious","illnessCategory":"Pre-operative Cardiac Clearance","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":32},
    {"createdAt":makeSeedIso(0, 6, 38),"visitType":"Outpatient","name":"Teodoro Magno","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":30,"price":3.5,"subtotal":105}],"status":"Active","id":33},
    {"createdAt":makeSeedIso(0, 9, 45),"visitType":"Outpatient","name":"Quirino Corpuz","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":34},
    {"createdAt":makeSeedIso(0, 6, 27),"visitType":"Outpatient","name":"Kevin Ramos","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":30,"price":2.5,"subtotal":75}],"status":"Active","id":35},
    {"createdAt":makeSeedIso(0, 6, 43),"visitType":"Outpatient","name":"Virgilio Ignacio","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":30,"price":6,"subtotal":180},{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":30,"price":3.5,"subtotal":105}],"status":"Active","id":36},
    {"createdAt":makeSeedIso(0, 7, 36),"visitType":"Outpatient","name":"Felicidad Natividad","contagiousStatus":"Non-Contagious","illnessCategory":"Hernia Evaluation","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[],"status":"Active","id":37},
    {"createdAt":makeSeedIso(0, 9, 3),"visitType":"Outpatient","name":"Benjamin Nery","contagiousStatus":"Non-Contagious","illnessCategory":"Wound Care & Dressing","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-062","name":"Tetanus Toxoid (0.5mL ampule)","qty":1,"price":120,"subtotal":120}],"status":"Active","id":38},
    {"createdAt":makeSeedIso(0, 9, 32),"visitType":"Outpatient","name":"Rolando Oliveros","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery Consultation","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-046","name":"Mefenamic Acid (500mg capsule)","qty":20,"price":5.5,"subtotal":110}],"status":"Active","id":39},
    {"createdAt":makeSeedIso(0, 9, 0),"visitType":"Outpatient","name":"Virgilio Aquino","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery Consultation","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-003","name":"Amoxicillin (500mg capsule)","qty":21,"price":6,"subtotal":126}],"status":"Active","id":40},
    {"createdAt":makeSeedIso(0, 7, 1),"visitType":"Outpatient","name":"Rhea Cabrera","contagiousStatus":"Non-Contagious","illnessCategory":"Wound Care & Dressing","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-047","name":"Ibuprofen (400mg tablet)","qty":15,"price":4.5,"subtotal":67.5}],"status":"Active","id":41},
    {"createdAt":makeSeedIso(0, 7, 52),"visitType":"Outpatient","name":"Remedios Feliciano","contagiousStatus":"Non-Contagious","illnessCategory":"Wound Care & Dressing","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-062","name":"Tetanus Toxoid (0.5mL ampule)","qty":1,"price":120,"subtotal":120}],"status":"Active","id":42},
    {"createdAt":makeSeedIso(0, 6, 30),"visitType":"Outpatient","name":"Zenaida Villanueva","contagiousStatus":"Non-Contagious","illnessCategory":"Lump / Mass Evaluation","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-047","name":"Ibuprofen (400mg tablet)","qty":15,"price":4.5,"subtotal":67.5}],"status":"Active","id":43},
    {"createdAt":makeSeedIso(0, 8, 20),"visitType":"Outpatient","name":"Luzviminda Lacson","contagiousStatus":"Non-Contagious","illnessCategory":"Post-operative Check-up","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-047","name":"Ibuprofen (400mg tablet)","qty":15,"price":4.5,"subtotal":67.5},{"drugId":"DRUG-019","name":"Tramadol (50mg/mL ampule)","qty":3,"price":22,"subtotal":66}],"status":"Active","id":44},
    {"createdAt":makeSeedIso(0, 8, 51),"visitType":"Outpatient","name":"Emmanuel Santos","contagiousStatus":"Non-Contagious","illnessCategory":"Wound Care & Dressing","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-047","name":"Ibuprofen (400mg tablet)","qty":15,"price":4.5,"subtotal":67.5},{"drugId":"DRUG-046","name":"Mefenamic Acid (500mg capsule)","qty":20,"price":5.5,"subtotal":110}],"status":"Active","id":45},
    {"createdAt":makeSeedIso(0, 9, 8),"visitType":"Outpatient","name":"Ana Jimenez","contagiousStatus":"Non-Contagious","illnessCategory":"Lump / Mass Evaluation","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-046","name":"Mefenamic Acid (500mg capsule)","qty":20,"price":5.5,"subtotal":110}],"status":"Active","id":46},
    {"createdAt":makeSeedIso(0, 8, 4),"visitType":"Outpatient","name":"Esperanza Dimaculangan","contagiousStatus":"Non-Contagious","illnessCategory":"Wound Care & Dressing","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[],"status":"Active","id":47},
    {"createdAt":makeSeedIso(0, 6, 58),"visitType":"Outpatient","name":"Nenita Palma","contagiousStatus":"Non-Contagious","illnessCategory":"Post-operative Check-up","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-003","name":"Amoxicillin (500mg capsule)","qty":21,"price":6,"subtotal":126}],"status":"Active","id":48},
    {"createdAt":makeSeedIso(0, 9, 31),"visitType":"Outpatient","name":"Orlando Zamora","contagiousStatus":"Non-Contagious","illnessCategory":"Post-operative Check-up","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-003","name":"Amoxicillin (500mg capsule)","qty":21,"price":6,"subtotal":126}],"status":"Active","id":49},
    {"createdAt":makeSeedIso(0, 6, 39),"visitType":"Outpatient","name":"Virgilio Macaraeg","contagiousStatus":"Non-Contagious","illnessCategory":"Lump / Mass Evaluation","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":3,"price":28,"subtotal":84}],"status":"Active","id":50},
    {"createdAt":makeSeedIso(0, 7, 27),"visitType":"Outpatient","name":"Zenaida Dimaculangan","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery Consultation","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":3,"price":28,"subtotal":84}],"status":"Active","id":51},
    {"createdAt":makeSeedIso(0, 6, 25),"visitType":"Outpatient","name":"Pablo Macapagal","contagiousStatus":"Non-Contagious","illnessCategory":"Lump / Mass Evaluation","bedId":null,"originLabel":"Triage • 04:00 PM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-062","name":"Tetanus Toxoid (0.5mL ampule)","qty":1,"price":120,"subtotal":120},{"drugId":"DRUG-003","name":"Amoxicillin (500mg capsule)","qty":21,"price":6,"subtotal":126}],"status":"Active","id":52},
    {"createdAt":makeSeedIso(0, 7, 40),"visitType":"Outpatient","name":"Baby Renato Roque","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Nutrition Counseling","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":1,"price":85,"subtotal":85}],"status":"Active","id":53},
    {"createdAt":makeSeedIso(0, 6, 10),"visitType":"Outpatient","name":"Quirino Trinidad","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":6,"price":12,"subtotal":72},{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":1,"price":85,"subtotal":85}],"status":"Active","id":54},
    {"createdAt":makeSeedIso(0, 8, 48),"visitType":"Outpatient","name":"Benjamin De Guzman","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Nutrition Counseling","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":1,"price":85,"subtotal":85}],"status":"Active","id":55},
    {"createdAt":makeSeedIso(0, 9, 36),"visitType":"Outpatient","name":"Eduardo Ong","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-044","name":"Cetirizine (10mg tablet)","qty":10,"price":5,"subtotal":50}],"status":"Active","id":56},
    {"createdAt":makeSeedIso(0, 9, 43),"visitType":"Outpatient","name":"Lourdes Padilla","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Nutrition Counseling","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":57},
    {"createdAt":makeSeedIso(0, 8, 1),"visitType":"Outpatient","name":"Eleanor Bautista","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":58},
    {"createdAt":makeSeedIso(0, 6, 22),"visitType":"Outpatient","name":"Vilma Bautista","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":59},
    {"createdAt":makeSeedIso(0, 8, 36),"visitType":"Outpatient","name":"Eleanor Vergara","contagiousStatus":"Non-Contagious","illnessCategory":"Childhood Fever / Cough","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":60},
    {"createdAt":makeSeedIso(0, 9, 56),"visitType":"Outpatient","name":"Jocelyn Del Rosario","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Nutrition Counseling","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":61},
    {"createdAt":makeSeedIso(0, 9, 12),"visitType":"Outpatient","name":"Baby Thelma Quizon","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-038","name":"Paracetamol (250mg/5mL suspension 60mL)","qty":1,"price":65,"subtotal":65},{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":6,"price":12,"subtotal":72}],"status":"Active","id":62},
    {"createdAt":makeSeedIso(0, 6, 59),"visitType":"Outpatient","name":"Baby Marlon Francisco","contagiousStatus":"Non-Contagious","illnessCategory":"Immunization Visit","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":63},
    {"createdAt":makeSeedIso(0, 7, 1),"visitType":"Outpatient","name":"Herminio Domingo","contagiousStatus":"Non-Contagious","illnessCategory":"Well-Baby Check-up","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":6,"price":11,"subtotal":66}],"status":"Active","id":64},
    {"createdAt":makeSeedIso(0, 9, 1),"visitType":"Outpatient","name":"Baby Mark Anthony Policarpio","contagiousStatus":"Non-Contagious","illnessCategory":"Immunization Visit","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":1,"price":85,"subtotal":85}],"status":"Active","id":65},
    {"createdAt":makeSeedIso(0, 7, 56),"visitType":"Outpatient","name":"Efren Quizon","contagiousStatus":"Non-Contagious","illnessCategory":"Immunization Visit","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-044","name":"Cetirizine (10mg tablet)","qty":10,"price":5,"subtotal":50}],"status":"Active","id":66},
    {"createdAt":makeSeedIso(0, 6, 27),"visitType":"Outpatient","name":"Baby Genevieve Valdez","contagiousStatus":"Non-Contagious","illnessCategory":"Childhood Fever / Cough","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":6,"price":11,"subtotal":66}],"status":"Active","id":67},
    {"createdAt":makeSeedIso(0, 7, 13),"visitType":"Outpatient","name":"Baby Kristine De Guzman","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Nutrition Counseling","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":1,"price":85,"subtotal":85}],"status":"Active","id":68},
    {"createdAt":makeSeedIso(0, 6, 35),"visitType":"Outpatient","name":"Gilbert Sy","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 04:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[],"status":"Active","id":69},
    {"createdAt":makeSeedIso(0, 9, 23),"visitType":"Outpatient","name":"Efren Palma","contagiousStatus":"Non-Contagious","illnessCategory":"Annual Executive Check-up","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":60,"price":3,"subtotal":180},{"drugId":"DRUG-031","name":"Azithromycin (500mg tablet)","qty":3,"price":28,"subtotal":84}],"status":"Active","id":70},
    {"createdAt":makeSeedIso(0, 9, 22),"visitType":"Outpatient","name":"Cristina Trinidad","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":71},
    {"createdAt":makeSeedIso(0, 7, 47),"visitType":"Outpatient","name":"Genevieve Domingo","contagiousStatus":"Non-Contagious","illnessCategory":"Gastritis / Hyperacidity","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":72},
    {"createdAt":makeSeedIso(0, 8, 55),"visitType":"Outpatient","name":"Jericho Zamora","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine Consultation","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-050","name":"Gliclazide (80mg tablet)","qty":30,"price":9.5,"subtotal":285}],"status":"Active","id":73},
    {"createdAt":makeSeedIso(0, 9, 41),"visitType":"Outpatient","name":"Rolando Policarpio","contagiousStatus":"Non-Contagious","illnessCategory":"Diabetes Follow-up","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-052","name":"Vitamin C (500mg tablet)","qty":30,"price":2.5,"subtotal":75}],"status":"Active","id":74},
    {"createdAt":makeSeedIso(0, 9, 30),"visitType":"Outpatient","name":"Leonora Roque","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":75},
    {"createdAt":makeSeedIso(0, 9, 35),"visitType":"Outpatient","name":"Nestor Tolentino","contagiousStatus":"Non-Contagious","illnessCategory":"Gastritis / Hyperacidity","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":60,"price":3,"subtotal":180}],"status":"Active","id":76},
    {"createdAt":makeSeedIso(0, 7, 2),"visitType":"Outpatient","name":"Luzviminda Pineda","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine Consultation","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-007","name":"Ciprofloxacin (500mg tablet)","qty":14,"price":7.5,"subtotal":105},{"drugId":"DRUG-043","name":"Co-trimoxazole (800/160mg tablet)","qty":14,"price":6.5,"subtotal":91}],"status":"Active","id":77},
    {"createdAt":makeSeedIso(0, 7, 28),"visitType":"Outpatient","name":"Christian Sarmiento","contagiousStatus":"Non-Contagious","illnessCategory":"Gastritis / Hyperacidity","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-043","name":"Co-trimoxazole (800/160mg tablet)","qty":14,"price":6.5,"subtotal":91}],"status":"Active","id":78},
    {"createdAt":makeSeedIso(0, 7, 22),"visitType":"Outpatient","name":"Dionisio Umali","contagiousStatus":"Non-Contagious","illnessCategory":"Diabetes Follow-up","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-043","name":"Co-trimoxazole (800/160mg tablet)","qty":14,"price":6.5,"subtotal":91}],"status":"Active","id":79},
    {"createdAt":makeSeedIso(0, 7, 15),"visitType":"Outpatient","name":"Emmanuel Katigbak","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine Consultation","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":60,"price":3,"subtotal":180}],"status":"Active","id":80},
    {"createdAt":makeSeedIso(0, 7, 34),"visitType":"Outpatient","name":"Felix Roque","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine Consultation","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":60,"price":3,"subtotal":180}],"status":"Active","id":81},
    {"createdAt":makeSeedIso(0, 9, 37),"visitType":"Outpatient","name":"Rhea Rivera","contagiousStatus":"Non-Contagious","illnessCategory":"Gastritis / Hyperacidity","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":82},
    {"createdAt":makeSeedIso(0, 6, 45),"visitType":"Outpatient","name":"Cristina Enriquez","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-031","name":"Azithromycin (500mg tablet)","qty":3,"price":28,"subtotal":84}],"status":"Active","id":83},
    {"createdAt":makeSeedIso(0, 6, 28),"visitType":"Outpatient","name":"Salome Katigbak","contagiousStatus":"Non-Contagious","illnessCategory":"Urinary Tract Infection","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-050","name":"Gliclazide (80mg tablet)","qty":30,"price":9.5,"subtotal":285}],"status":"Active","id":84},
    {"createdAt":makeSeedIso(0, 6, 3),"visitType":"Outpatient","name":"Wilfredo Corpuz","contagiousStatus":"Non-Contagious","illnessCategory":"Diabetes Follow-up","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-031","name":"Azithromycin (500mg tablet)","qty":3,"price":28,"subtotal":84}],"status":"Active","id":85},
    {"createdAt":makeSeedIso(0, 7, 27),"visitType":"Outpatient","name":"Katrina Marquez","contagiousStatus":"Non-Contagious","illnessCategory":"Diabetes Follow-up","bedId":null,"originLabel":"Triage • 04:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":86},
    {"createdAt":makeSeedIso(0, 8, 27),"visitType":"Outpatient","name":"Patricia Valdez","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 04:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"status":"Active","id":87},
    {"createdAt":makeSeedIso(0, 8, 52),"visitType":"Walk-In OTC","name":"Shiela Lacson (OTC-1000)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-1000","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-001","name":"Paracetamol (500mg tablet)","qty":20,"price":1.75,"subtotal":35},{"drugId":"DRUG-003","name":"Amoxicillin (500mg capsule)","qty":14,"price":6,"subtotal":84}],"status":"Active","id":88},
    {"createdAt":makeSeedIso(0, 9, 18),"visitType":"Walk-In OTC","name":"Rolando De Guzman (OTC-1001)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-1001","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":30,"price":6,"subtotal":180},{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":30,"price":3,"subtotal":90}],"status":"Active","id":89},
    {"createdAt":makeSeedIso(0, 10, 25),"visitType":"Walk-In OTC","name":"Efren Tomas (OTC-1002)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-1002","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-052","name":"Vitamin C (500mg tablet)","qty":60,"price":2.5,"subtotal":150},{"drugId":"DRUG-054","name":"Lagundi (600mg tablet)","qty":20,"price":8,"subtotal":160}],"status":"Active","id":90},
    {"createdAt":makeSeedIso(0, 11, 25),"visitType":"Walk-In OTC","name":"Juan Ramos (OTC-1003)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-1003","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-047","name":"Ibuprofen (400mg tablet)","qty":10,"price":4.5,"subtotal":45},{"drugId":"DRUG-044","name":"Cetirizine (10mg tablet)","qty":10,"price":5,"subtotal":50}],"status":"Active","id":91},
    {"createdAt":makeSeedIso(0, 12, 22),"visitType":"Walk-In OTC","name":"Lourdes Quejada (OTC-1004)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-1004","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-045","name":"Loperamide (2mg capsule)","qty":12,"price":4.5,"subtotal":54},{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":6,"price":12,"subtotal":72}],"status":"Active","id":92},
    {"createdAt":makeSeedIso(0, 13, 5),"visitType":"Walk-In OTC","name":"Mark Anthony Magno (OTC-1005)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-1005","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-055","name":"Ambroxol (30mg tablet)","qty":20,"price":6,"subtotal":120},{"drugId":"DRUG-054","name":"Lagundi (600mg tablet)","qty":20,"price":8,"subtotal":160},{"drugId":"DRUG-052","name":"Vitamin C (500mg tablet)","qty":30,"price":2.5,"subtotal":75}],"status":"Active","id":93},
    {"createdAt":makeSeedIso(-4, 8, 10),"visitType":"Inpatient","name":"Arnel Corpuz","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Emily Santos","doctorFee":600,"days":3,"pharmacyItems":[{"drugId":"DRUG-049","name":"Isosorbide Dinitrate (10mg tablet)","qty":11,"price":8,"subtotal":88},{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":9,"price":2.5,"subtotal":22.5},{"drugId":"DRUG-035","name":"Atorvastatin (40mg tablet)","qty":7,"price":12,"subtotal":84},{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":17,"price":3.5,"subtotal":59.5},{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":15,"price":6,"subtotal":90}],"id":94,"orNumber":orNo(-1, 1),"roomCost":4500,"doctorCost":600,"pharmacyCost":344,"grossSubtotal":5444,"discountAmount":1089,"surchargeAmount":0,"settledTotal":4355,"issuedAt":seedTs(-1, 14, 20),"issuedByRole":"Hospital Administrator","paidAt":seedTs(-1, 14, 20),"paidByRole":"Hospital Administrator","settledAt":seedTs(-1, 14, 20),"settledByRole":"Hospital Administrator","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":4355,"at":seedTs(-1, 14, 20),"byRole":"Hospital Administrator","byUser":"admin.recto"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 3 days @ ₱1,500.00/day","amount":4500},{"title":"Attending Specialist Consultation","subtitle":"Dr. Emily Santos (Cardiology)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Isosorbide Dinitrate (10mg tablet) • 11 units @ ₱8.00","amount":88},{"title":"Central Pharmacy Medications","subtitle":"Aspirin (80mg tablet) • 9 units @ ₱2.50","amount":22.5},{"title":"Central Pharmacy Medications","subtitle":"Atorvastatin (40mg tablet) • 7 units @ ₱12.00","amount":84},{"title":"Central Pharmacy Medications","subtitle":"Amlodipine (5mg tablet) • 17 units @ ₱3.50","amount":59.5},{"title":"Central Pharmacy Medications","subtitle":"Losartan (50mg tablet) • 15 units @ ₱6.00","amount":90}]},
    {"createdAt":makeSeedIso(-7, 8, 11),"visitType":"Inpatient","name":"Kristine Palma","contagiousStatus":"Contagious","illnessCategory":"Infectious / Respiratory","bedId":104,"originLabel":"Room A2 • Bed A2-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-002","name":"Paracetamol (IV 1g/100mL bottle)","qty":6,"price":120,"subtotal":720},{"drugId":"DRUG-055","name":"Ambroxol (30mg tablet)","qty":12,"price":6,"subtotal":72},{"drugId":"DRUG-018","name":"Dexamethasone (4mg/mL ampule)","qty":5,"price":15,"subtotal":75},{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":10,"price":11,"subtotal":110}],"id":95,"orNumber":orNo(-1, 2),"roomCost":22800,"doctorCost":600,"pharmacyCost":977,"grossSubtotal":24377,"discountAmount":2438,"surchargeAmount":0,"settledTotal":21939,"issuedAt":seedTs(-1, 11, 5),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 11, 5),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 11, 5),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":21939,"at":seedTs(-1, 11, 5),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room A2 • Bed A2-2 (Isolation ICU → Available)","receiptItems":[{"title":"Isolation ICU Room Charges","subtitle":"Room A2 • 6 days @ ₱3,800.00/day","amount":22800},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Paracetamol (IV 1g/100mL bottle) • 6 units @ ₱120.00","amount":720},{"title":"Central Pharmacy Medications","subtitle":"Ambroxol (30mg tablet) • 12 units @ ₱6.00","amount":72},{"title":"Central Pharmacy Medications","subtitle":"Dexamethasone (4mg/mL ampule) • 5 units @ ₱15.00","amount":75},{"title":"Central Pharmacy Medications","subtitle":"Salbutamol (Nebule 2.5mg/2.5mL) • 10 units @ ₱11.00","amount":110}]},
    {"createdAt":makeSeedIso(-6, 8, 12),"visitType":"Inpatient","name":"Efren Abad","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":4,"pharmacyItems":[{"drugId":"DRUG-006","name":"Metronidazole (500mg IV bottle)","qty":9,"price":35,"subtotal":315},{"drugId":"DRUG-025","name":"Lactated Ringer's (1L IV fluid bottle)","qty":5,"price":48,"subtotal":240},{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":4,"price":28,"subtotal":112}],"id":96,"orNumber":orNo(-2, 1),"roomCost":6000,"doctorCost":750,"pharmacyCost":667,"grossSubtotal":7417,"discountAmount":371,"surchargeAmount":0,"settledTotal":7046,"issuedAt":seedTs(-2, 15, 40),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-2, 15, 40),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-2, 15, 40),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":7046,"at":seedTs(-2, 15, 40),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 4 days @ ₱1,500.00/day","amount":6000},{"title":"Attending Specialist Consultation","subtitle":"Dr. Marcus Cruz (General Surgery)","amount":750},{"title":"Central Pharmacy Medications","subtitle":"Metronidazole (500mg IV bottle) • 9 units @ ₱35.00","amount":315},{"title":"Central Pharmacy Medications","subtitle":"Lactated Ringer's (1L IV fluid bottle) • 5 units @ ₱48.00","amount":240},{"title":"Central Pharmacy Medications","subtitle":"Ketorolac (30mg/mL ampule) • 4 units @ ₱28.00","amount":112}]},
    {"createdAt":makeSeedIso(-3, 8, 13),"visitType":"Inpatient","name":"Baby Quirino Sy","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Care","bedId":404,"originLabel":"Room D2 • Bed D2-2","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":1,"pharmacyItems":[{"drugId":"DRUG-045","name":"Loperamide (2mg capsule)","qty":8,"price":4.5,"subtotal":36},{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":9,"price":12,"subtotal":108},{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":13,"price":11,"subtotal":143},{"drugId":"DRUG-038","name":"Paracetamol (250mg/5mL suspension 60mL)","qty":1,"price":65,"subtotal":65}],"id":97,"orNumber":orNo(-2, 2),"roomCost":1200,"doctorCost":500,"pharmacyCost":352,"grossSubtotal":2052,"discountAmount":0,"surchargeAmount":0,"settledTotal":2052,"issuedAt":seedTs(-2, 9, 30),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-2, 9, 30),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-2, 9, 30),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":2052,"at":seedTs(-2, 9, 30),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)","receiptItems":[{"title":"Pediatrics & Maternity Ward Room Charges","subtitle":"Room D2 • 1 day @ ₱1,200.00/day","amount":1200},{"title":"Attending Specialist Consultation","subtitle":"Dr. Sofia Reyes (Pediatrics)","amount":500},{"title":"Central Pharmacy Medications","subtitle":"Loperamide (2mg capsule) • 8 units @ ₱4.50","amount":36},{"title":"Central Pharmacy Medications","subtitle":"Oral Rehydration Salts (21g sachet) • 9 units @ ₱12.00","amount":108},{"title":"Central Pharmacy Medications","subtitle":"Salbutamol (Nebule 2.5mg/2.5mL) • 13 units @ ₱11.00","amount":143},{"title":"Central Pharmacy Medications","subtitle":"Paracetamol (250mg/5mL suspension 60mL) • 1 unit @ ₱65.00","amount":65}]},
    {"createdAt":makeSeedIso(-4, 8, 14),"visitType":"Inpatient","name":"Hazel Aquino","contagiousStatus":"Non-Contagious","illnessCategory":"OB-GYN / Maternity","bedId":404,"originLabel":"Room D2 • Bed D2-2","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":1,"pharmacyItems":[{"drugId":"DRUG-030","name":"Magnesium Sulfate (50% 2mL ampule)","qty":6,"price":22,"subtotal":132},{"drugId":"DRUG-041","name":"Ferrous Sulfate (325mg tablet)","qty":26,"price":2,"subtotal":52},{"drugId":"DRUG-005","name":"Ceftriaxone (1g vial (IV))","qty":3,"price":65,"subtotal":195},{"drugId":"DRUG-029","name":"Oxytocin (10IU/mL ampule)","qty":4,"price":22,"subtotal":88}],"id":98,"orNumber":orNo(-3, 1),"roomCost":1200,"doctorCost":500,"pharmacyCost":467,"grossSubtotal":2167,"discountAmount":217,"surchargeAmount":0,"settledTotal":1950,"issuedAt":seedTs(-3, 13, 15),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-3, 13, 15),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-3, 13, 15),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":1950,"at":seedTs(-3, 13, 15),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)","receiptItems":[{"title":"Pediatrics & Maternity Ward Room Charges","subtitle":"Room D2 • 1 day @ ₱1,200.00/day","amount":1200},{"title":"Attending Specialist Consultation","subtitle":"Dr. Sofia Reyes (Pediatrics)","amount":500},{"title":"Central Pharmacy Medications","subtitle":"Magnesium Sulfate (50% 2mL ampule) • 6 units @ ₱22.00","amount":132},{"title":"Central Pharmacy Medications","subtitle":"Ferrous Sulfate (325mg tablet) • 26 units @ ₱2.00","amount":52},{"title":"Central Pharmacy Medications","subtitle":"Ceftriaxone (1g vial (IV)) • 3 units @ ₱65.00","amount":195},{"title":"Central Pharmacy Medications","subtitle":"Oxytocin (10IU/mL ampule) • 4 units @ ₱22.00","amount":88}]},
    {"createdAt":makeSeedIso(-8, 8, 15),"visitType":"Inpatient","name":"Noel Torres","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":5,"pharmacyItems":[{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":24,"price":3,"subtotal":72},{"drugId":"DRUG-015","name":"Insulin NPH (100IU/mL 10mL vial)","qty":1,"price":350,"subtotal":350},{"drugId":"DRUG-007","name":"Ciprofloxacin (500mg tablet)","qty":7,"price":7.5,"subtotal":52.5}],"id":99,"orNumber":orNo(-3, 2),"roomCost":7500,"doctorCost":600,"pharmacyCost":474.5,"grossSubtotal":8574.5,"discountAmount":1715,"surchargeAmount":0,"settledTotal":6859.5,"issuedAt":seedTs(-3, 16, 10),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-3, 16, 10),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-3, 16, 10),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":6859.5,"at":seedTs(-3, 16, 10),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 5 days @ ₱1,500.00/day","amount":7500},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Metformin (500mg tablet) • 24 units @ ₱3.00","amount":72},{"title":"Central Pharmacy Medications","subtitle":"Insulin NPH (100IU/mL 10mL vial) • 1 unit @ ₱350.00","amount":350},{"title":"Central Pharmacy Medications","subtitle":"Ciprofloxacin (500mg tablet) • 7 units @ ₱7.50","amount":52.5}]},
    {"createdAt":makeSeedIso(-8, 8, 16),"visitType":"Inpatient","name":"Jericho Lopez","contagiousStatus":"Contagious","illnessCategory":"Vector-Borne (Dengue/Viral)","bedId":203,"originLabel":"Room B1 • Bed B1-3","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":4,"pharmacyItems":[{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":5,"price":48,"subtotal":240},{"drugId":"DRUG-008","name":"Omeprazole (40mg vial (IV))","qty":3,"price":90,"subtotal":270}],"id":100,"orNumber":orNo(-4, 1),"roomCost":8000,"doctorCost":600,"pharmacyCost":510,"grossSubtotal":9110,"discountAmount":0,"surchargeAmount":0,"settledTotal":9110,"issuedAt":seedTs(-4, 10, 45),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-4, 10, 45),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-4, 10, 45),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":9110,"at":seedTs(-4, 10, 45),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room B1 • Bed B1-3 (Infectious Isolation Ward → Available)","receiptItems":[{"title":"Infectious Isolation Ward Room Charges","subtitle":"Room B1 • 4 days @ ₱2,000.00/day","amount":8000},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"0.9% NaCl (PNSS) (1L IV fluid bottle) • 5 units @ ₱48.00","amount":240},{"title":"Central Pharmacy Medications","subtitle":"Omeprazole (40mg vial (IV)) • 3 units @ ₱90.00","amount":270}]},
    {"createdAt":makeSeedIso(-7, 8, 17),"visitType":"Inpatient","name":"Efren Tolentino","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Emily Santos","doctorFee":600,"days":2,"pharmacyItems":[{"drugId":"DRUG-048","name":"Carvedilol (6.25mg tablet)","qty":18,"price":9,"subtotal":162},{"drugId":"DRUG-049","name":"Isosorbide Dinitrate (10mg tablet)","qty":10,"price":8,"subtotal":80},{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":11,"price":3.5,"subtotal":38.5},{"drugId":"DRUG-011","name":"Losartan (50mg tablet)","qty":17,"price":6,"subtotal":102},{"drugId":"DRUG-013","name":"Furosemide (20mg/2mL ampule)","qty":8,"price":11,"subtotal":88}],"id":101,"orNumber":orNo(-5, 1),"roomCost":3000,"doctorCost":600,"pharmacyCost":470.5,"grossSubtotal":4070.5,"discountAmount":204,"surchargeAmount":0,"settledTotal":3866.5,"issuedAt":seedTs(-5, 14, 5),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-5, 14, 5),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-5, 14, 5),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":3866.5,"at":seedTs(-5, 14, 5),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 2 days @ ₱1,500.00/day","amount":3000},{"title":"Attending Specialist Consultation","subtitle":"Dr. Emily Santos (Cardiology)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Carvedilol (6.25mg tablet) • 18 units @ ₱9.00","amount":162},{"title":"Central Pharmacy Medications","subtitle":"Isosorbide Dinitrate (10mg tablet) • 10 units @ ₱8.00","amount":80},{"title":"Central Pharmacy Medications","subtitle":"Amlodipine (5mg tablet) • 11 units @ ₱3.50","amount":38.5},{"title":"Central Pharmacy Medications","subtitle":"Losartan (50mg tablet) • 17 units @ ₱6.00","amount":102},{"title":"Central Pharmacy Medications","subtitle":"Furosemide (20mg/2mL ampule) • 8 units @ ₱11.00","amount":88}]},
    {"createdAt":makeSeedIso(-8, 8, 18),"visitType":"Inpatient","name":"Jaime Uy","contagiousStatus":"Contagious","illnessCategory":"Infectious / Respiratory","bedId":104,"originLabel":"Room A2 • Bed A2-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":2,"pharmacyItems":[{"drugId":"DRUG-060","name":"Oseltamivir (75mg capsule)","qty":6,"price":85,"subtotal":510},{"drugId":"DRUG-031","name":"Azithromycin (500mg tablet)","qty":4,"price":28,"subtotal":112},{"drugId":"DRUG-005","name":"Ceftriaxone (1g vial (IV))","qty":5,"price":65,"subtotal":325},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":6,"price":48,"subtotal":288},{"drugId":"DRUG-055","name":"Ambroxol (30mg tablet)","qty":12,"price":6,"subtotal":72}],"id":102,"orNumber":orNo(-6, 1),"roomCost":7600,"doctorCost":600,"pharmacyCost":1307,"grossSubtotal":9507,"discountAmount":951,"surchargeAmount":0,"settledTotal":8556,"issuedAt":seedTs(-6, 12, 25),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-6, 12, 25),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-6, 12, 25),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":8556,"at":seedTs(-6, 12, 25),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room A2 • Bed A2-2 (Isolation ICU → Available)","receiptItems":[{"title":"Isolation ICU Room Charges","subtitle":"Room A2 • 2 days @ ₱3,800.00/day","amount":7600},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Oseltamivir (75mg capsule) • 6 units @ ₱85.00","amount":510},{"title":"Central Pharmacy Medications","subtitle":"Azithromycin (500mg tablet) • 4 units @ ₱28.00","amount":112},{"title":"Central Pharmacy Medications","subtitle":"Ceftriaxone (1g vial (IV)) • 5 units @ ₱65.00","amount":325},{"title":"Central Pharmacy Medications","subtitle":"0.9% NaCl (PNSS) (1L IV fluid bottle) • 6 units @ ₱48.00","amount":288},{"title":"Central Pharmacy Medications","subtitle":"Ambroxol (30mg tablet) • 12 units @ ₱6.00","amount":72}]},
    {"createdAt":makeSeedIso(-1, 8, 40),"visitType":"Outpatient","name":"Salvador Flores","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiology Consultation","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[],"id":103,"orNumber":orNo(-1, 3),"roomCost":0,"doctorCost":600,"pharmacyCost":0,"grossSubtotal":600,"discountAmount":0,"surchargeAmount":0,"settledTotal":600,"issuedAt":seedTs(-1, 9, 59),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 9, 59),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 9, 59),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":600,"at":seedTs(-1, 9, 59),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 09:00 AM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Emily Santos (Cardiology)","amount":600}]},
    {"createdAt":makeSeedIso(-1, 10, 15),"visitType":"Outpatient","name":"Joselito Alcantara","contagiousStatus":"Non-Contagious","illnessCategory":"Post-operative Check-up","bedId":null,"originLabel":"Triage • 10:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-062","name":"Tetanus Toxoid (0.5mL ampule)","qty":1,"price":120,"subtotal":120}],"id":104,"orNumber":orNo(-1, 4),"roomCost":0,"doctorCost":750,"pharmacyCost":120,"grossSubtotal":870,"discountAmount":174,"surchargeAmount":0,"settledTotal":696,"issuedAt":seedTs(-1, 11, 35),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 11, 35),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 11, 35),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":696,"at":seedTs(-1, 11, 35),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 10:00 AM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Marcus Cruz (General Surgery)","amount":750},{"title":"Central Pharmacy Medications","subtitle":"Tetanus Toxoid (0.5mL ampule) • 1 unit @ ₱120.00","amount":120}]},
    {"createdAt":makeSeedIso(-1, 13, 5),"visitType":"Outpatient","name":"Rhea Concepcion","contagiousStatus":"Non-Contagious","illnessCategory":"Immunization Visit","bedId":null,"originLabel":"Triage • 11:00 AM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":6,"price":12,"subtotal":72}],"id":105,"orNumber":orNo(-1, 5),"roomCost":0,"doctorCost":500,"pharmacyCost":72,"grossSubtotal":572,"discountAmount":0,"surchargeAmount":0,"settledTotal":572,"issuedAt":seedTs(-1, 14, 25),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 14, 25),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 14, 25),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":572,"at":seedTs(-1, 14, 25),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 11:00 AM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Sofia Reyes (Pediatrics)","amount":500},{"title":"Central Pharmacy Medications","subtitle":"Oral Rehydration Salts (21g sachet) • 6 units @ ₱12.00","amount":72}]},
    {"createdAt":makeSeedIso(-2, 9, 50),"visitType":"Outpatient","name":"Hazel Fernandez","contagiousStatus":"Non-Contagious","illnessCategory":"Diabetes Follow-up","bedId":null,"originLabel":"Triage • 01:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"id":106,"orNumber":orNo(-2, 3),"roomCost":0,"doctorCost":600,"pharmacyCost":0,"grossSubtotal":600,"discountAmount":120,"surchargeAmount":0,"settledTotal":480,"issuedAt":seedTs(-2, 10, 59),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-2, 10, 59),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-2, 10, 59),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":480,"at":seedTs(-2, 10, 59),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 01:00 PM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600}]},
    {"createdAt":makeSeedIso(-2, 14, 10),"visitType":"Outpatient","name":"Baby Bayani Gatchalian","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatrics Consultation","bedId":null,"originLabel":"Triage • 02:00 PM","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":0,"pharmacyItems":[{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":6,"price":12,"subtotal":72}],"id":107,"orNumber":orNo(-2, 4),"roomCost":0,"doctorCost":500,"pharmacyCost":72,"grossSubtotal":572,"discountAmount":0,"surchargeAmount":0,"settledTotal":572,"issuedAt":seedTs(-2, 15, 30),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-2, 15, 30),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-2, 15, 30),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":572,"at":seedTs(-2, 15, 30),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 02:00 PM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Sofia Reyes (Pediatrics)","amount":500},{"title":"Central Pharmacy Medications","subtitle":"Oral Rehydration Salts (21g sachet) • 6 units @ ₱12.00","amount":72}]},
    {"createdAt":makeSeedIso(-3, 12, 30),"visitType":"Outpatient","name":"Carmen Sarmiento","contagiousStatus":"Non-Contagious","illnessCategory":"Hypertension Follow-up","bedId":null,"originLabel":"Triage • 03:00 PM","doctorName":"Dr. Emily Santos","doctorFee":600,"days":0,"pharmacyItems":[{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":30,"price":2.5,"subtotal":75}],"id":108,"orNumber":orNo(-3, 3),"roomCost":0,"doctorCost":600,"pharmacyCost":75,"grossSubtotal":675,"discountAmount":68,"surchargeAmount":0,"settledTotal":607,"issuedAt":seedTs(-3, 13, 50),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-3, 13, 50),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-3, 13, 50),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":607,"at":seedTs(-3, 13, 50),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 03:00 PM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Emily Santos (Cardiology)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Aspirin (80mg tablet) • 30 units @ ₱2.50","amount":75}]},
    {"createdAt":makeSeedIso(-4, 8, 25),"visitType":"Outpatient","name":"Rosario Rivera","contagiousStatus":"Non-Contagious","illnessCategory":"Annual Executive Check-up","bedId":null,"originLabel":"Triage • 04:00 PM","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":0,"pharmacyItems":[],"id":109,"orNumber":orNo(-4, 2),"roomCost":0,"doctorCost":600,"pharmacyCost":0,"grossSubtotal":600,"discountAmount":0,"surchargeAmount":0,"settledTotal":600,"issuedAt":seedTs(-4, 9, 45),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-4, 9, 45),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-4, 9, 45),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":600,"at":seedTs(-4, 9, 45),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 04:00 PM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600}]},
    {"createdAt":makeSeedIso(-5, 15, 0),"visitType":"Outpatient","name":"Mercedes Bautista","contagiousStatus":"Non-Contagious","illnessCategory":"Wound Care & Dressing","bedId":null,"originLabel":"Triage • 09:00 AM","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":0,"pharmacyItems":[{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":3,"price":28,"subtotal":84}],"id":110,"orNumber":orNo(-5, 2),"roomCost":0,"doctorCost":750,"pharmacyCost":84,"grossSubtotal":834,"discountAmount":42,"surchargeAmount":0,"settledTotal":792,"issuedAt":seedTs(-5, 16, 20),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-5, 16, 20),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-5, 16, 20),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":792,"at":seedTs(-5, 16, 20),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Triage • 09:00 AM","receiptItems":[{"title":"Attending Specialist Consultation","subtitle":"Dr. Marcus Cruz (General Surgery)","amount":750},{"title":"Central Pharmacy Medications","subtitle":"Ketorolac (30mg/mL ampule) • 3 units @ ₱28.00","amount":84}]},
    {"createdAt":makeSeedIso(0, 9, 5),"visitType":"Walk-In OTC","name":"Christian Ignacio (OTC-0994)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-0994","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-014","name":"Insulin Regular (100IU/mL 10mL vial)","qty":1,"price":350,"subtotal":350},{"drugId":"DRUG-010","name":"Metformin (500mg tablet)","qty":30,"price":3,"subtotal":90}],"id":111,"orNumber":orNo(0, 1),"roomCost":0,"doctorCost":0,"pharmacyCost":440,"grossSubtotal":440,"discountAmount":0,"surchargeAmount":0,"settledTotal":440,"issuedAt":seedTs(0, 10, 10),"issuedByRole":"Hospital Administrator","paidAt":seedTs(0, 10, 10),"paidByRole":"Hospital Administrator","settledAt":seedTs(0, 10, 10),"settledByRole":"Hospital Administrator","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":440,"at":seedTs(0, 10, 10),"byRole":"Hospital Administrator","byUser":"admin.recto"}],"wardReleased":"Pharmacy Counter • OTC-0994","receiptItems":[{"title":"Central Pharmacy Medications","subtitle":"Insulin Regular (100IU/mL 10mL vial) • 1 unit @ ₱350.00","amount":350},{"title":"Central Pharmacy Medications","subtitle":"Metformin (500mg tablet) • 30 units @ ₱3.00","amount":90}]},
    {"createdAt":makeSeedIso(-1, 10, 5),"visitType":"Walk-In OTC","name":"Lorenzo Katigbak (OTC-0995)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-0995","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-001","name":"Paracetamol (500mg tablet)","qty":30,"price":1.75,"subtotal":52.5}],"id":112,"orNumber":orNo(-1, 6),"roomCost":0,"doctorCost":0,"pharmacyCost":52.5,"grossSubtotal":52.5,"discountAmount":11,"surchargeAmount":0,"settledTotal":41.5,"issuedAt":seedTs(-1, 11, 10),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 11, 10),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 11, 10),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":41.5,"at":seedTs(-1, 11, 10),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Pharmacy Counter • OTC-0995","receiptItems":[{"title":"Central Pharmacy Medications","subtitle":"Paracetamol (500mg tablet) • 30 units @ ₱1.75","amount":52.5}]},
    {"createdAt":makeSeedIso(-2, 11, 5),"visitType":"Walk-In OTC","name":"Benjamin Ilagan (OTC-0996)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-0996","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-043","name":"Co-trimoxazole (800/160mg tablet)","qty":14,"price":6.5,"subtotal":91},{"drugId":"DRUG-052","name":"Vitamin C (500mg tablet)","qty":30,"price":2.5,"subtotal":75}],"id":113,"orNumber":orNo(-2, 5),"roomCost":0,"doctorCost":0,"pharmacyCost":166,"grossSubtotal":166,"discountAmount":0,"surchargeAmount":0,"settledTotal":166,"issuedAt":seedTs(-2, 12, 10),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-2, 12, 10),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-2, 12, 10),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":166,"at":seedTs(-2, 12, 10),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Pharmacy Counter • OTC-0996","receiptItems":[{"title":"Central Pharmacy Medications","subtitle":"Co-trimoxazole (800/160mg tablet) • 14 units @ ₱6.50","amount":91},{"title":"Central Pharmacy Medications","subtitle":"Vitamin C (500mg tablet) • 30 units @ ₱2.50","amount":75}]},
    {"createdAt":makeSeedIso(-3, 12, 5),"visitType":"Walk-In OTC","name":"Imelda Abad (OTC-0997)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-0997","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":30,"price":3.5,"subtotal":105}],"id":114,"orNumber":orNo(-3, 4),"roomCost":0,"doctorCost":0,"pharmacyCost":105,"grossSubtotal":105,"discountAmount":21,"surchargeAmount":0,"settledTotal":84,"issuedAt":seedTs(-3, 13, 10),"issuedByRole":"Hospital Administrator","paidAt":seedTs(-3, 13, 10),"paidByRole":"Hospital Administrator","settledAt":seedTs(-3, 13, 10),"settledByRole":"Hospital Administrator","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":84,"at":seedTs(-3, 13, 10),"byRole":"Hospital Administrator","byUser":"admin.recto"}],"wardReleased":"Pharmacy Counter • OTC-0997","receiptItems":[{"title":"Central Pharmacy Medications","subtitle":"Amlodipine (5mg tablet) • 30 units @ ₱3.50","amount":105}]},
    {"createdAt":makeSeedIso(0, 13, 5),"visitType":"Walk-In OTC","name":"Teresita Manalo (OTC-0998)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-0998","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-047","name":"Ibuprofen (400mg tablet)","qty":20,"price":4.5,"subtotal":90},{"drugId":"DRUG-045","name":"Loperamide (2mg capsule)","qty":8,"price":4.5,"subtotal":36}],"id":115,"orNumber":orNo(0, 2),"roomCost":0,"doctorCost":0,"pharmacyCost":126,"grossSubtotal":126,"discountAmount":0,"surchargeAmount":0,"settledTotal":126,"issuedAt":seedTs(0, 14, 10),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(0, 14, 10),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(0, 14, 10),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":126,"at":seedTs(0, 14, 10),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Pharmacy Counter • OTC-0998","receiptItems":[{"title":"Central Pharmacy Medications","subtitle":"Ibuprofen (400mg tablet) • 20 units @ ₱4.50","amount":90},{"title":"Central Pharmacy Medications","subtitle":"Loperamide (2mg capsule) • 8 units @ ₱4.50","amount":36}]},
    {"createdAt":makeSeedIso(-1, 9, 5),"visitType":"Walk-In OTC","name":"Juan Maglaya (OTC-0999)","contagiousStatus":"N/A","illnessCategory":"Over-the-Counter Pharmacy Purchase","bedId":null,"originLabel":"Pharmacy Counter • OTC-0999","doctorName":null,"doctorFee":0,"days":0,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":10,"price":11,"subtotal":110},{"drugId":"DRUG-055","name":"Ambroxol (30mg tablet)","qty":10,"price":6,"subtotal":60}],"id":116,"orNumber":orNo(-1, 7),"roomCost":0,"doctorCost":0,"pharmacyCost":170,"grossSubtotal":170,"discountAmount":34,"surchargeAmount":0,"settledTotal":136,"issuedAt":seedTs(-1, 10, 10),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 10, 10),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 10, 10),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"SETTLED_PAID","amount":136,"at":seedTs(-1, 10, 10),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Pharmacy Counter • OTC-0999","receiptItems":[{"title":"Central Pharmacy Medications","subtitle":"Salbutamol (Nebule 2.5mg/2.5mL) • 10 units @ ₱11.00","amount":110},{"title":"Central Pharmacy Medications","subtitle":"Ambroxol (30mg tablet) • 10 units @ ₱6.00","amount":60}]},
    {"createdAt":makeSeedIso(-7, 8, 20),"visitType":"Inpatient","name":"Marilou De Guzman","contagiousStatus":"Contagious","illnessCategory":"Isolation Critical","bedId":104,"originLabel":"Room A2 • Bed A2-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":6,"pharmacyItems":[{"drugId":"DRUG-017","name":"Hydrocortisone (100mg vial (IV))","qty":5,"price":60,"subtotal":300},{"drugId":"DRUG-028","name":"Meropenem (1g vial (IV))","qty":6,"price":600,"subtotal":3600},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":9,"price":48,"subtotal":432}],"id":117,"orNumber":orNo(-1, 8),"roomCost":22800,"doctorCost":600,"pharmacyCost":4332,"grossSubtotal":27732,"discountAmount":2773,"surchargeAmount":250,"settledTotal":25209,"issuedAt":seedTs(-1, 17, 5),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-1, 17, 5),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":25209,"at":seedTs(-1, 17, 5),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room A2 • Bed A2-2 (Isolation ICU → Available)","receiptItems":[{"title":"Isolation ICU Room Charges","subtitle":"Room A2 • 6 days @ ₱3,800.00/day","amount":22800},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Hydrocortisone (100mg vial (IV)) • 5 units @ ₱60.00","amount":300},{"title":"Central Pharmacy Medications","subtitle":"Meropenem (1g vial (IV)) • 6 units @ ₱600.00","amount":3600},{"title":"Central Pharmacy Medications","subtitle":"0.9% NaCl (PNSS) (1L IV fluid bottle) • 9 units @ ₱48.00","amount":432}]},
    {"createdAt":makeSeedIso(-4, 8, 21),"visitType":"Inpatient","name":"Lorenzo Navarro","contagiousStatus":"Contagious","illnessCategory":"Infectious / Respiratory","bedId":104,"originLabel":"Room A2 • Bed A2-2","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":2,"pharmacyItems":[{"drugId":"DRUG-016","name":"Salbutamol (Nebule 2.5mg/2.5mL)","qty":11,"price":11,"subtotal":121},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":5,"price":48,"subtotal":240},{"drugId":"DRUG-018","name":"Dexamethasone (4mg/mL ampule)","qty":4,"price":15,"subtotal":60},{"drugId":"DRUG-031","name":"Azithromycin (500mg tablet)","qty":3,"price":28,"subtotal":84}],"id":118,"orNumber":orNo(-2, 6),"roomCost":7600,"doctorCost":600,"pharmacyCost":505,"grossSubtotal":8705,"discountAmount":0,"surchargeAmount":200,"settledTotal":8905,"issuedAt":seedTs(-2, 12, 30),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-2, 12, 30),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":8905,"at":seedTs(-2, 12, 30),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room A2 • Bed A2-2 (Isolation ICU → Available)","receiptItems":[{"title":"Isolation ICU Room Charges","subtitle":"Room A2 • 2 days @ ₱3,800.00/day","amount":7600},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Salbutamol (Nebule 2.5mg/2.5mL) • 11 units @ ₱11.00","amount":121},{"title":"Central Pharmacy Medications","subtitle":"0.9% NaCl (PNSS) (1L IV fluid bottle) • 5 units @ ₱48.00","amount":240},{"title":"Central Pharmacy Medications","subtitle":"Dexamethasone (4mg/mL ampule) • 4 units @ ₱15.00","amount":60},{"title":"Central Pharmacy Medications","subtitle":"Azithromycin (500mg tablet) • 3 units @ ₱28.00","amount":84}]},
    {"createdAt":makeSeedIso(-6, 8, 22),"visitType":"Inpatient","name":"Gloria Palma","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Emily Santos","doctorFee":600,"days":3,"pharmacyItems":[{"drugId":"DRUG-035","name":"Atorvastatin (40mg tablet)","qty":9,"price":12,"subtotal":108},{"drugId":"DRUG-034","name":"Aspirin (80mg tablet)","qty":12,"price":2.5,"subtotal":30},{"drugId":"DRUG-013","name":"Furosemide (20mg/2mL ampule)","qty":6,"price":11,"subtotal":66},{"drugId":"DRUG-048","name":"Carvedilol (6.25mg tablet)","qty":14,"price":9,"subtotal":126},{"drugId":"DRUG-049","name":"Isosorbide Dinitrate (10mg tablet)","qty":14,"price":8,"subtotal":112}],"id":119,"orNumber":orNo(-3, 5),"roomCost":4500,"doctorCost":600,"pharmacyCost":442,"grossSubtotal":5542,"discountAmount":1108,"surchargeAmount":0,"settledTotal":4434,"issuedAt":seedTs(-3, 10, 15),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-3, 10, 15),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":4434,"at":seedTs(-3, 10, 15),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 3 days @ ₱1,500.00/day","amount":4500},{"title":"Attending Specialist Consultation","subtitle":"Dr. Emily Santos (Cardiology)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Atorvastatin (40mg tablet) • 9 units @ ₱12.00","amount":108},{"title":"Central Pharmacy Medications","subtitle":"Aspirin (80mg tablet) • 12 units @ ₱2.50","amount":30},{"title":"Central Pharmacy Medications","subtitle":"Furosemide (20mg/2mL ampule) • 6 units @ ₱11.00","amount":66},{"title":"Central Pharmacy Medications","subtitle":"Carvedilol (6.25mg tablet) • 14 units @ ₱9.00","amount":126},{"title":"Central Pharmacy Medications","subtitle":"Isosorbide Dinitrate (10mg tablet) • 14 units @ ₱8.00","amount":112}]},
    {"createdAt":makeSeedIso(-10, 8, 23),"visitType":"Inpatient","name":"Teresita Mercado","contagiousStatus":"Non-Contagious","illnessCategory":"General Surgery","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Marcus Cruz","doctorFee":750,"days":6,"pharmacyItems":[{"drugId":"DRUG-026","name":"Tranexamic Acid (500mg/5mL ampule)","qty":6,"price":35,"subtotal":210},{"drugId":"DRUG-025","name":"Lactated Ringer's (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192},{"drugId":"DRUG-062","name":"Tetanus Toxoid (0.5mL ampule)","qty":1,"price":120,"subtotal":120},{"drugId":"DRUG-032","name":"Cefazolin (1g vial (IV))","qty":6,"price":55,"subtotal":330},{"drugId":"DRUG-033","name":"Ketorolac (30mg/mL ampule)","qty":4,"price":28,"subtotal":112}],"id":120,"orNumber":orNo(-4, 3),"roomCost":9000,"doctorCost":750,"pharmacyCost":964,"grossSubtotal":10714,"discountAmount":536,"surchargeAmount":300,"settledTotal":10478,"issuedAt":seedTs(-4, 14, 45),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-4, 14, 45),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":10478,"at":seedTs(-4, 14, 45),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 6 days @ ₱1,500.00/day","amount":9000},{"title":"Attending Specialist Consultation","subtitle":"Dr. Marcus Cruz (General Surgery)","amount":750},{"title":"Central Pharmacy Medications","subtitle":"Tranexamic Acid (500mg/5mL ampule) • 6 units @ ₱35.00","amount":210},{"title":"Central Pharmacy Medications","subtitle":"Lactated Ringer's (1L IV fluid bottle) • 4 units @ ₱48.00","amount":192},{"title":"Central Pharmacy Medications","subtitle":"Tetanus Toxoid (0.5mL ampule) • 1 unit @ ₱120.00","amount":120},{"title":"Central Pharmacy Medications","subtitle":"Cefazolin (1g vial (IV)) • 6 units @ ₱55.00","amount":330},{"title":"Central Pharmacy Medications","subtitle":"Ketorolac (30mg/mL ampule) • 4 units @ ₱28.00","amount":112}]},
    {"createdAt":makeSeedIso(-7, 8, 24),"visitType":"Inpatient","name":"Felicidad Lacson","contagiousStatus":"Non-Contagious","illnessCategory":"OB-GYN / Maternity","bedId":404,"originLabel":"Room D2 • Bed D2-2","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":2,"pharmacyItems":[{"drugId":"DRUG-030","name":"Magnesium Sulfate (50% 2mL ampule)","qty":2,"price":22,"subtotal":44},{"drugId":"DRUG-029","name":"Oxytocin (10IU/mL ampule)","qty":2,"price":22,"subtotal":44},{"drugId":"DRUG-001","name":"Paracetamol (500mg tablet)","qty":11,"price":1.75,"subtotal":19.25},{"drugId":"DRUG-005","name":"Ceftriaxone (1g vial (IV))","qty":2,"price":65,"subtotal":130}],"id":121,"orNumber":orNo(-5, 3),"roomCost":2400,"doctorCost":500,"pharmacyCost":237.25,"grossSubtotal":3137.25,"discountAmount":314,"surchargeAmount":0,"settledTotal":2823.25,"issuedAt":seedTs(-5, 11, 0),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-5, 11, 0),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":2823.25,"at":seedTs(-5, 11, 0),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)","receiptItems":[{"title":"Pediatrics & Maternity Ward Room Charges","subtitle":"Room D2 • 2 days @ ₱1,200.00/day","amount":2400},{"title":"Attending Specialist Consultation","subtitle":"Dr. Sofia Reyes (Pediatrics)","amount":500},{"title":"Central Pharmacy Medications","subtitle":"Magnesium Sulfate (50% 2mL ampule) • 2 units @ ₱22.00","amount":44},{"title":"Central Pharmacy Medications","subtitle":"Oxytocin (10IU/mL ampule) • 2 units @ ₱22.00","amount":44},{"title":"Central Pharmacy Medications","subtitle":"Paracetamol (500mg tablet) • 11 units @ ₱1.75","amount":19.25},{"title":"Central Pharmacy Medications","subtitle":"Ceftriaxone (1g vial (IV)) • 2 units @ ₱65.00","amount":130}]},
    {"createdAt":makeSeedIso(-11, 8, 25),"visitType":"Inpatient","name":"Jaime Oliveros","contagiousStatus":"Non-Contagious","illnessCategory":"Internal Medicine","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":5,"pharmacyItems":[{"drugId":"DRUG-007","name":"Ciprofloxacin (500mg tablet)","qty":7,"price":7.5,"subtotal":52.5},{"drugId":"DRUG-050","name":"Gliclazide (80mg tablet)","qty":21,"price":9.5,"subtotal":199.5},{"drugId":"DRUG-014","name":"Insulin Regular (100IU/mL 10mL vial)","qty":1,"price":350,"subtotal":350},{"drugId":"DRUG-024","name":"D5W (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192}],"id":122,"orNumber":orNo(-6, 2),"roomCost":7500,"doctorCost":600,"pharmacyCost":794,"grossSubtotal":8894,"discountAmount":1779,"surchargeAmount":150,"settledTotal":7265,"issuedAt":seedTs(-6, 15, 20),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-6, 15, 20),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":7265,"at":seedTs(-6, 15, 20),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 5 days @ ₱1,500.00/day","amount":7500},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Ciprofloxacin (500mg tablet) • 7 units @ ₱7.50","amount":52.5},{"title":"Central Pharmacy Medications","subtitle":"Gliclazide (80mg tablet) • 21 units @ ₱9.50","amount":199.5},{"title":"Central Pharmacy Medications","subtitle":"Insulin Regular (100IU/mL 10mL vial) • 1 unit @ ₱350.00","amount":350},{"title":"Central Pharmacy Medications","subtitle":"D5W (1L IV fluid bottle) • 4 units @ ₱48.00","amount":192}]},
    {"createdAt":makeSeedIso(-11, 8, 26),"visitType":"Inpatient","name":"Baby Joselito Vergara","contagiousStatus":"Non-Contagious","illnessCategory":"Pediatric Care","bedId":404,"originLabel":"Room D2 • Bed D2-2","doctorName":"Dr. Sofia Reyes","doctorFee":500,"days":3,"pharmacyItems":[{"drugId":"DRUG-039","name":"Amoxicillin (250mg/5mL suspension 60mL)","qty":2,"price":85,"subtotal":170},{"drugId":"DRUG-040","name":"Oral Rehydration Salts (21g sachet)","qty":6,"price":12,"subtotal":72},{"drugId":"DRUG-045","name":"Loperamide (2mg capsule)","qty":4,"price":4.5,"subtotal":18}],"id":123,"orNumber":orNo(-8, 1),"roomCost":3600,"doctorCost":500,"pharmacyCost":260,"grossSubtotal":4360,"discountAmount":0,"surchargeAmount":100,"settledTotal":4460,"issuedAt":seedTs(-8, 9, 35),"issuedByRole":"Billing & Discharge Officer","paidAt":null,"paidByRole":null,"settledAt":seedTs(-8, 9, 35),"settledByRole":"Billing & Discharge Officer","status":"Promissory Note","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":4460,"at":seedTs(-8, 9, 35),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)","receiptItems":[{"title":"Pediatrics & Maternity Ward Room Charges","subtitle":"Room D2 • 3 days @ ₱1,200.00/day","amount":3600},{"title":"Attending Specialist Consultation","subtitle":"Dr. Sofia Reyes (Pediatrics)","amount":500},{"title":"Central Pharmacy Medications","subtitle":"Amoxicillin (250mg/5mL suspension 60mL) • 2 units @ ₱85.00","amount":170},{"title":"Central Pharmacy Medications","subtitle":"Oral Rehydration Salts (21g sachet) • 6 units @ ₱12.00","amount":72},{"title":"Central Pharmacy Medications","subtitle":"Loperamide (2mg capsule) • 4 units @ ₱4.50","amount":18}]},
    {"createdAt":makeSeedIso(-9, 8, 27),"visitType":"Inpatient","name":"Liza Lacson","contagiousStatus":"Contagious","illnessCategory":"Vector-Borne (Dengue/Viral)","bedId":203,"originLabel":"Room B1 • Bed B1-3","doctorName":"Dr. Antonio Luna","doctorFee":600,"days":2,"pharmacyItems":[{"drugId":"DRUG-008","name":"Omeprazole (40mg vial (IV))","qty":3,"price":90,"subtotal":270},{"drugId":"DRUG-025","name":"Lactated Ringer's (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192},{"drugId":"DRUG-009","name":"Ranitidine / Famotidine (20mg injection ampule)","qty":3,"price":15,"subtotal":45},{"drugId":"DRUG-023","name":"0.9% NaCl (PNSS) (1L IV fluid bottle)","qty":4,"price":48,"subtotal":192}],"id":124,"orNumber":orNo(-7, 1),"roomCost":4000,"doctorCost":600,"pharmacyCost":699,"grossSubtotal":5299,"discountAmount":530,"surchargeAmount":150,"settledTotal":4919,"issuedAt":seedTs(-7, 13, 10),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-2, 15, 30),"paidByRole":"Hospital Administrator","settledAt":seedTs(-2, 15, 30),"settledByRole":"Hospital Administrator","status":"Paid","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":4919,"at":seedTs(-7, 13, 10),"byRole":"Billing & Discharge Officer","byUser":"billing.01"},{"eventType":"PROMISSORY_PAID","amount":4919,"at":seedTs(-2, 15, 30),"byRole":"Hospital Administrator","byUser":"admin.recto"}],"wardReleased":"Room B1 • Bed B1-3 (Infectious Isolation Ward → Available)","receiptItems":[{"title":"Infectious Isolation Ward Room Charges","subtitle":"Room B1 • 2 days @ ₱2,000.00/day","amount":4000},{"title":"Attending Specialist Consultation","subtitle":"Dr. Antonio Luna (Internal Medicine)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Omeprazole (40mg vial (IV)) • 3 units @ ₱90.00","amount":270},{"title":"Central Pharmacy Medications","subtitle":"Lactated Ringer's (1L IV fluid bottle) • 4 units @ ₱48.00","amount":192},{"title":"Central Pharmacy Medications","subtitle":"Ranitidine / Famotidine (20mg injection ampule) • 3 units @ ₱15.00","amount":45},{"title":"Central Pharmacy Medications","subtitle":"0.9% NaCl (PNSS) (1L IV fluid bottle) • 4 units @ ₱48.00","amount":192}]},
    {"createdAt":makeSeedIso(-12, 8, 28),"visitType":"Inpatient","name":"Thelma Dizon","contagiousStatus":"Non-Contagious","illnessCategory":"Cardiovascular Disease","bedId":309,"originLabel":"Room C3 • Bed C3-3","doctorName":"Dr. Emily Santos","doctorFee":600,"days":3,"pharmacyItems":[{"drugId":"DRUG-012","name":"Amlodipine (5mg tablet)","qty":6,"price":3.5,"subtotal":21},{"drugId":"DRUG-036","name":"Clopidogrel (75mg tablet)","qty":12,"price":14,"subtotal":168},{"drugId":"DRUG-013","name":"Furosemide (20mg/2mL ampule)","qty":9,"price":11,"subtotal":99},{"drugId":"DRUG-048","name":"Carvedilol (6.25mg tablet)","qty":9,"price":9,"subtotal":81}],"id":125,"orNumber":orNo(-9, 1),"roomCost":4500,"doctorCost":600,"pharmacyCost":369,"grossSubtotal":5469,"discountAmount":273,"surchargeAmount":0,"settledTotal":5196,"issuedAt":seedTs(-9, 10, 40),"issuedByRole":"Billing & Discharge Officer","paidAt":seedTs(-1, 10, 5),"paidByRole":"Billing & Discharge Officer","settledAt":seedTs(-1, 10, 5),"settledByRole":"Billing & Discharge Officer","status":"Paid","paymentEvents":[{"eventType":"PROMISSORY_ISSUED","amount":5196,"at":seedTs(-9, 10, 40),"byRole":"Billing & Discharge Officer","byUser":"billing.01"},{"eventType":"PROMISSORY_PAID","amount":5196,"at":seedTs(-1, 10, 5),"byRole":"Billing & Discharge Officer","byUser":"billing.01"}],"wardReleased":"Room C3 • Bed C3-3 (General Medical & Surgical → Available)","receiptItems":[{"title":"General Medical & Surgical Room Charges","subtitle":"Room C3 • 3 days @ ₱1,500.00/day","amount":4500},{"title":"Attending Specialist Consultation","subtitle":"Dr. Emily Santos (Cardiology)","amount":600},{"title":"Central Pharmacy Medications","subtitle":"Amlodipine (5mg tablet) • 6 units @ ₱3.50","amount":21},{"title":"Central Pharmacy Medications","subtitle":"Clopidogrel (75mg tablet) • 12 units @ ₱14.00","amount":168},{"title":"Central Pharmacy Medications","subtitle":"Furosemide (20mg/2mL ampule) • 9 units @ ₱11.00","amount":99},{"title":"Central Pharmacy Medications","subtitle":"Carvedilol (6.25mg tablet) • 9 units @ ₱9.00","amount":81}]}
];

let appointments = [
    {"ledgerId":22,"patient":"Esperanza Oliveros","doctor":"Dr. Emily Santos","time":"09:00 AM","status":"Active"},
    {"ledgerId":23,"patient":"Katrina Ignacio","doctor":"Dr. Emily Santos","time":"09:00 AM","status":"Active"},
    {"ledgerId":24,"patient":"Fernando Aquino","doctor":"Dr. Emily Santos","time":"09:00 AM","status":"Active"},
    {"ledgerId":25,"patient":"Jaime Flores","doctor":"Dr. Emily Santos","time":"10:00 AM","status":"Active"},
    {"ledgerId":26,"patient":"Rolando Lim","doctor":"Dr. Emily Santos","time":"10:00 AM","status":"Active"},
    {"ledgerId":27,"patient":"Vilma Espiritu","doctor":"Dr. Emily Santos","time":"10:00 AM","status":"Active"},
    {"ledgerId":28,"patient":"Divina Manalo","doctor":"Dr. Emily Santos","time":"11:00 AM","status":"Active"},
    {"ledgerId":29,"patient":"Rosario Palma","doctor":"Dr. Emily Santos","time":"11:00 AM","status":"Active"},
    {"ledgerId":30,"patient":"Thelma Dimaculangan","doctor":"Dr. Emily Santos","time":"01:00 PM","status":"Active"},
    {"ledgerId":31,"patient":"Eduardo Dizon","doctor":"Dr. Emily Santos","time":"01:00 PM","status":"Active"},
    {"ledgerId":32,"patient":"Bernadette Panganiban","doctor":"Dr. Emily Santos","time":"01:00 PM","status":"Active"},
    {"ledgerId":33,"patient":"Teodoro Magno","doctor":"Dr. Emily Santos","time":"02:00 PM","status":"Active"},
    {"ledgerId":34,"patient":"Quirino Corpuz","doctor":"Dr. Emily Santos","time":"02:00 PM","status":"Active"},
    {"ledgerId":35,"patient":"Kevin Ramos","doctor":"Dr. Emily Santos","time":"02:00 PM","status":"Active"},
    {"ledgerId":36,"patient":"Virgilio Ignacio","doctor":"Dr. Emily Santos","time":"03:00 PM","status":"Active"},
    {"ledgerId":37,"patient":"Felicidad Natividad","doctor":"Dr. Marcus Cruz","time":"09:00 AM","status":"Active"},
    {"ledgerId":38,"patient":"Benjamin Nery","doctor":"Dr. Marcus Cruz","time":"09:00 AM","status":"Active"},
    {"ledgerId":39,"patient":"Rolando Oliveros","doctor":"Dr. Marcus Cruz","time":"10:00 AM","status":"Active"},
    {"ledgerId":40,"patient":"Virgilio Aquino","doctor":"Dr. Marcus Cruz","time":"10:00 AM","status":"Active"},
    {"ledgerId":41,"patient":"Rhea Cabrera","doctor":"Dr. Marcus Cruz","time":"10:00 AM","status":"Active"},
    {"ledgerId":42,"patient":"Remedios Feliciano","doctor":"Dr. Marcus Cruz","time":"11:00 AM","status":"Active"},
    {"ledgerId":43,"patient":"Zenaida Villanueva","doctor":"Dr. Marcus Cruz","time":"11:00 AM","status":"Active"},
    {"ledgerId":44,"patient":"Luzviminda Lacson","doctor":"Dr. Marcus Cruz","time":"11:00 AM","status":"Active"},
    {"ledgerId":45,"patient":"Emmanuel Santos","doctor":"Dr. Marcus Cruz","time":"01:00 PM","status":"Active"},
    {"ledgerId":46,"patient":"Ana Jimenez","doctor":"Dr. Marcus Cruz","time":"01:00 PM","status":"Active"},
    {"ledgerId":47,"patient":"Esperanza Dimaculangan","doctor":"Dr. Marcus Cruz","time":"02:00 PM","status":"Active"},
    {"ledgerId":48,"patient":"Nenita Palma","doctor":"Dr. Marcus Cruz","time":"02:00 PM","status":"Active"},
    {"ledgerId":49,"patient":"Orlando Zamora","doctor":"Dr. Marcus Cruz","time":"02:00 PM","status":"Active"},
    {"ledgerId":50,"patient":"Virgilio Macaraeg","doctor":"Dr. Marcus Cruz","time":"03:00 PM","status":"Active"},
    {"ledgerId":51,"patient":"Zenaida Dimaculangan","doctor":"Dr. Marcus Cruz","time":"03:00 PM","status":"Active"},
    {"ledgerId":52,"patient":"Pablo Macapagal","doctor":"Dr. Marcus Cruz","time":"04:00 PM","status":"Active"},
    {"ledgerId":53,"patient":"Baby Renato Roque","doctor":"Dr. Sofia Reyes","time":"09:00 AM","status":"Active"},
    {"ledgerId":54,"patient":"Quirino Trinidad","doctor":"Dr. Sofia Reyes","time":"09:00 AM","status":"Active"},
    {"ledgerId":55,"patient":"Benjamin De Guzman","doctor":"Dr. Sofia Reyes","time":"09:00 AM","status":"Active"},
    {"ledgerId":56,"patient":"Eduardo Ong","doctor":"Dr. Sofia Reyes","time":"10:00 AM","status":"Active"},
    {"ledgerId":57,"patient":"Lourdes Padilla","doctor":"Dr. Sofia Reyes","time":"10:00 AM","status":"Active"},
    {"ledgerId":58,"patient":"Eleanor Bautista","doctor":"Dr. Sofia Reyes","time":"10:00 AM","status":"Active"},
    {"ledgerId":59,"patient":"Vilma Bautista","doctor":"Dr. Sofia Reyes","time":"11:00 AM","status":"Active"},
    {"ledgerId":60,"patient":"Eleanor Vergara","doctor":"Dr. Sofia Reyes","time":"11:00 AM","status":"Active"},
    {"ledgerId":61,"patient":"Jocelyn Del Rosario","doctor":"Dr. Sofia Reyes","time":"11:00 AM","status":"Active"},
    {"ledgerId":62,"patient":"Baby Thelma Quizon","doctor":"Dr. Sofia Reyes","time":"01:00 PM","status":"Active"},
    {"ledgerId":63,"patient":"Baby Marlon Francisco","doctor":"Dr. Sofia Reyes","time":"01:00 PM","status":"Active"},
    {"ledgerId":64,"patient":"Herminio Domingo","doctor":"Dr. Sofia Reyes","time":"01:00 PM","status":"Active"},
    {"ledgerId":65,"patient":"Baby Mark Anthony Policarpio","doctor":"Dr. Sofia Reyes","time":"02:00 PM","status":"Active"},
    {"ledgerId":66,"patient":"Efren Quizon","doctor":"Dr. Sofia Reyes","time":"02:00 PM","status":"Active"},
    {"ledgerId":67,"patient":"Baby Genevieve Valdez","doctor":"Dr. Sofia Reyes","time":"03:00 PM","status":"Active"},
    {"ledgerId":68,"patient":"Baby Kristine De Guzman","doctor":"Dr. Sofia Reyes","time":"03:00 PM","status":"Active"},
    {"ledgerId":69,"patient":"Gilbert Sy","doctor":"Dr. Sofia Reyes","time":"04:00 PM","status":"Active"},
    {"ledgerId":70,"patient":"Efren Palma","doctor":"Dr. Antonio Luna","time":"09:00 AM","status":"Active"},
    {"ledgerId":71,"patient":"Cristina Trinidad","doctor":"Dr. Antonio Luna","time":"09:00 AM","status":"Active"},
    {"ledgerId":72,"patient":"Genevieve Domingo","doctor":"Dr. Antonio Luna","time":"09:00 AM","status":"Active"},
    {"ledgerId":73,"patient":"Jericho Zamora","doctor":"Dr. Antonio Luna","time":"10:00 AM","status":"Active"},
    {"ledgerId":74,"patient":"Rolando Policarpio","doctor":"Dr. Antonio Luna","time":"10:00 AM","status":"Active"},
    {"ledgerId":75,"patient":"Leonora Roque","doctor":"Dr. Antonio Luna","time":"11:00 AM","status":"Active"},
    {"ledgerId":76,"patient":"Nestor Tolentino","doctor":"Dr. Antonio Luna","time":"11:00 AM","status":"Active"},
    {"ledgerId":77,"patient":"Luzviminda Pineda","doctor":"Dr. Antonio Luna","time":"11:00 AM","status":"Active"},
    {"ledgerId":78,"patient":"Christian Sarmiento","doctor":"Dr. Antonio Luna","time":"01:00 PM","status":"Active"},
    {"ledgerId":79,"patient":"Dionisio Umali","doctor":"Dr. Antonio Luna","time":"01:00 PM","status":"Active"},
    {"ledgerId":80,"patient":"Emmanuel Katigbak","doctor":"Dr. Antonio Luna","time":"01:00 PM","status":"Active"},
    {"ledgerId":81,"patient":"Felix Roque","doctor":"Dr. Antonio Luna","time":"02:00 PM","status":"Active"},
    {"ledgerId":82,"patient":"Rhea Rivera","doctor":"Dr. Antonio Luna","time":"02:00 PM","status":"Active"},
    {"ledgerId":83,"patient":"Cristina Enriquez","doctor":"Dr. Antonio Luna","time":"02:00 PM","status":"Active"},
    {"ledgerId":84,"patient":"Salome Katigbak","doctor":"Dr. Antonio Luna","time":"03:00 PM","status":"Active"},
    {"ledgerId":85,"patient":"Wilfredo Corpuz","doctor":"Dr. Antonio Luna","time":"03:00 PM","status":"Active"},
    {"ledgerId":86,"patient":"Katrina Marquez","doctor":"Dr. Antonio Luna","time":"04:00 PM","status":"Active"},
    {"ledgerId":87,"patient":"Patricia Valdez","doctor":"Dr. Antonio Luna","time":"04:00 PM","status":"Active"},
    {"ledgerId":103,"patient":"Salvador Flores","doctor":"Dr. Emily Santos","time":"09:00 AM","status":"Settled","settledAt":seedTs(-1, 9, 59),"settlementStatus":"Paid"},
    {"ledgerId":104,"patient":"Joselito Alcantara","doctor":"Dr. Marcus Cruz","time":"10:00 AM","status":"Settled","settledAt":seedTs(-1, 11, 35),"settlementStatus":"Paid"},
    {"ledgerId":105,"patient":"Rhea Concepcion","doctor":"Dr. Sofia Reyes","time":"11:00 AM","status":"Settled","settledAt":seedTs(-1, 14, 25),"settlementStatus":"Paid"},
    {"ledgerId":106,"patient":"Hazel Fernandez","doctor":"Dr. Antonio Luna","time":"01:00 PM","status":"Settled","settledAt":seedTs(-2, 10, 59),"settlementStatus":"Paid"},
    {"ledgerId":107,"patient":"Baby Bayani Gatchalian","doctor":"Dr. Sofia Reyes","time":"02:00 PM","status":"Settled","settledAt":seedTs(-2, 15, 30),"settlementStatus":"Paid"},
    {"ledgerId":108,"patient":"Carmen Sarmiento","doctor":"Dr. Emily Santos","time":"03:00 PM","status":"Settled","settledAt":seedTs(-3, 13, 50),"settlementStatus":"Paid"},
    {"ledgerId":109,"patient":"Rosario Rivera","doctor":"Dr. Antonio Luna","time":"04:00 PM","status":"Settled","settledAt":seedTs(-4, 9, 45),"settlementStatus":"Paid"},
    {"ledgerId":110,"patient":"Mercedes Bautista","doctor":"Dr. Marcus Cruz","time":"09:00 AM","status":"Settled","settledAt":seedTs(-5, 16, 20),"settlementStatus":"Paid"}
];

let stagedBasket = [];
let disposalLog = [];
let patients = [];
let stockMovements = [];
let auditLogs = [];
let passwordResetRequests = [];
let pharmacyActiveFilter = 'all';
let pharmacySubView = 'catalog';
let roomActiveFilter = 'all';
let billingActiveFilter = 'all';
let historyActiveFilter = 'all';
let patientActiveFilter = 'all';
let clearanceActiveFilter = 'all';
let triageActiveFilter = 'Active';
let auditActiveFilter = 'all';
let sessionHistoryOverride = false;
let pendingConfirmAction = null;
let otcTicketCounter = 1006;
let receiptCounter = 3;
let invoiceCounter = 3;
let gatePassCounter = 3;
let nextLedgerId = 126;
let nextPatientId = 1;
let nextResetReqId = 2;

const PHILHEALTH_CASE_RATES = [
    { code: 'NONE', label: 'No PhilHealth Case Rate Applied', amount: 0, facilityShare: 0, pfShare: 0 },
    { code: 'CAP-III', label: 'Moderate-Risk Pneumonia (CAP III — ₱29,250)', amount: 29250, facilityShare: 20475, pfShare: 8775 },
    { code: 'CAP-IV', label: 'High-Risk Pneumonia (CAP IV — ₱90,100)', amount: 90100, facilityShare: 63070, pfShare: 27030 },
    { code: 'DENGUE-1', label: 'Mild Dengue w/o Warning Signs (₱19,500)', amount: 19500, facilityShare: 13650, pfShare: 5850 },
    { code: 'DENGUE-2', label: 'Severe Dengue (₱47,000)', amount: 47000, facilityShare: 32900, pfShare: 14100 },
    { code: 'AGE-01', label: 'Acute Gastroenteritis (AGE — ₱11,700)', amount: 11700, facilityShare: 8190, pfShare: 3510 },
    { code: 'APP-01', label: 'Appendectomy Procedure (₱46,800)', amount: 46800, facilityShare: 32760, pfShare: 14040 },
    { code: 'NSD-01', label: 'Normal Spontaneous Delivery + Newborn (₱31,950)', amount: 31950, facilityShare: 22365, pfShare: 9585 }
];

function getMedLotKey(med) {
    return `${med.id}::${med.batch}`;
}

function getActiveMedications() {
    return medications.filter(m => !m.isDisposed);
}

function getFefoSortedMedications() {
    return getActiveMedications().slice().sort((a, b) => {
        const expCmp = String(a.expiry || '').localeCompare(String(b.expiry || ''));
        if (expCmp !== 0) return expCmp;
        return String(a.id || '').localeCompare(String(b.id || ''));
    });
}

function findActiveMedByKey(key) {
    const raw = String(key || '').trim();
    if (!raw) return null;
    if (raw.includes('::')) {
        const [drugId, batch] = raw.split('::');
        return getActiveMedications().find(m => m.id === drugId && m.batch === batch) || null;
    }
    const matches = getActiveMedications()
        .filter(m => m.id === raw)
        .sort((a, b) => String(a.expiry || '').localeCompare(String(b.expiry || '')));
    return matches[0] || null;
}

function getPharmacyAlerts() {
    return getActiveMedications()
        .map(m => ({ m, d: getDaysUntilExpiry(m.expiry) }))
        .filter(x => x.m.stock < x.m.lowLimit || x.d <= 60)
        .sort((a, b) => a.d - b.d);
}

function getActiveAppointments() {
    return appointments.filter(a => a.status === 'Active');
}

function normalizePatientName(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function renderDoctorSelects() {
    const admitDocSel = document.getElementById('admit-doctor-select');
    if (admitDocSel) {
        const prev = admitDocSel.value;
        admitDocSel.innerHTML = DOCTORS.map(d =>
            `<option value="${escapeHtml(d.name)}" data-sub="${escapeHtml(d.spec)} • ${escapeHtml(d.prc || 'PRC Verified')}">${escapeHtml(d.name)} (${escapeHtml(d.spec)})</option>`
        ).join('');
        if (prev && DOCTORS.some(d => d.name === prev)) admitDocSel.value = prev;
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo('admit-doctor-select');
    }
    const appDocSel = document.getElementById('app-doctor');
    if (appDocSel) {
        const prev = appDocSel.value;
        appDocSel.innerHTML = DOCTORS.map(d =>
            `<option value="${escapeHtml(d.name)}" data-sub="${escapeHtml(d.spec)} • Consult Fee ${escapeHtml(fmtPeso(DOCTOR_FEES[d.name] || 1200))}">${escapeHtml(d.name)} (${escapeHtml(d.spec)}) - ${escapeHtml(fmtPeso(DOCTOR_FEES[d.name] || 1200))}</option>`
        ).join('');
        if (prev && DOCTORS.some(d => d.name === prev)) appDocSel.value = prev;
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo('app-doctor');
    }
    const xferDocSel = document.getElementById('transfer-doctor-select');
    if (xferDocSel) {
        const prev = xferDocSel.value;
        xferDocSel.innerHTML = DOCTORS.map(d =>
            `<option value="${escapeHtml(d.name)}" data-sub="${escapeHtml(d.spec)}">${escapeHtml(d.name)} (${escapeHtml(d.spec)})</option>`
        ).join('');
        if (prev && DOCTORS.some(d => d.name === prev)) xferDocSel.value = prev;
    }
}

let DOCTOR_FEES = {
    "Dr. Emily Santos": 1200,
    "Dr. Marcus Cruz": 1000,
    "Dr. Sofia Reyes": 800,
    "Dr. Antonio Luna": 800,
    "Dr. Carmela Mendoza": 900
};

const SLOTS = ["09:00 AM","10:00 AM","11:00 AM","01:00 PM","02:00 PM","03:00 PM","04:00 PM"];
let DOCTORS = [
    { name: "Dr. Emily Santos", spec: "Cardiology", prc: "PRC-0118422", phicAcc: "PHIC-1402-8821", isVatRegistered: false },
    { name: "Dr. Marcus Cruz", spec: "General Surgery", prc: "PRC-0124910", phicAcc: "PHIC-1402-9034", isVatRegistered: false },
    { name: "Dr. Sofia Reyes", spec: "Pediatrics", prc: "PRC-0131045", phicAcc: "PHIC-1402-7740", isVatRegistered: false },
    { name: "Dr. Antonio Luna", spec: "Internal Medicine", prc: "PRC-0109531", phicAcc: "PHIC-1402-6612", isVatRegistered: false },
    { name: "Dr. Carmela Mendoza", spec: "OB-GYN", prc: "PRC-0142890", phicAcc: "PHIC-1402-9510", isVatRegistered: false }
];

function getLedgerPriorRoomCharges(ledger) {
    return Number(((ledger && Array.isArray(ledger.bedTransfers)) ? ledger.bedTransfers : []).reduce((sum, seg) => sum + (Number(seg.daysInFromBed || 0) * Number(seg.fromRate || 0)), 0).toFixed(2));
}

function isSupabaseLive() {
    return Boolean(window.UnicareBackend && typeof window.UnicareBackend.isConfigured === 'function' && window.UnicareBackend.isConfigured());
}

function mapRpcReceiptToModalData(rpcRes, { isHistoryView = false, bedAlreadyReleased = false } = {}) {
    const fmt = (iso) => (window.UnicareBackend && window.UnicareBackend.formatDisplayTimestamp(iso)) || formatSettlementDate(new Date());
    const matchingLedger = Array.isArray(ledgers)
        ? ledgers.find(l => l.id === Number(rpcRes.billing_ledger_id))
        : null;
    return {
        paymentType: rpcRes.payment_type || 'Paid',
        invoiceNumber: rpcRes.invoice_number || rpcRes.or_number || '—',
        orNumber: rpcRes.or_number || '—',
        gatePassCode: rpcRes.gate_pass_code || null,
        patientName: rpcRes.patient_name || '—',
        mrn: rpcRes.mrn || matchingLedger?.mrn || '',
        visitType: rpcRes.visit_type || 'Inpatient',
        doctorName: rpcRes.doctor_name || matchingLedger?.doctorName || '',
        doctorCost: Number(rpcRes.doctor_cost || 0),
        wardReleased: rpcRes.ward_released || '—',
        issuedAt: rpcRes.issued_at ? fmt(rpcRes.issued_at) : null,
        issuedByRole: rpcRes.issued_by_role || null,
        paidAt: rpcRes.paid_at ? fmt(rpcRes.paid_at) : null,
        paidByRole: rpcRes.paid_by_role || null,
        settledAt: fmt(rpcRes.settled_at || rpcRes.paid_at || rpcRes.issued_at),
        settledByRole: rpcRes.settled_by_role || currentRole,
        cashierSignoff: rpcRes.cashier_signoff || matchingLedger?.cashierSignoff || '',
        items: Array.isArray(rpcRes.items) ? rpcRes.items : [],
        vatableGross: Number(rpcRes.vatable_gross || 0),
        vatExemptGross: Number(rpcRes.vat_exempt_gross || 0),
        grossSubtotal: Number(rpcRes.gross_subtotal || 0),
        discountType: rpcRes.discount_type || 'None',
        discountIdNo: rpcRes.discount_id_no || matchingLedger?.discountIdNo || '',
        vatExemptAmount: Number(rpcRes.vat_exempt_amount || 0),
        statutoryDiscountAmount: Number(rpcRes.statutory_discount_amount || 0),
        philhealthCaseCode: rpcRes.philhealth_case_code || 'NONE',
        philhealthDeduction: Number(rpcRes.philhealth_deduction || 0),
        hmoDeduction: Number(rpcRes.hmo_deduction || 0),
        discount: Number(rpcRes.discount || 0),
        surcharge: Number(rpcRes.surcharge || 0),
        finalTotal: Number(rpcRes.final_total || 0),
        settlementRemarks: rpcRes.settlement_remarks || '',
        promissoryComaker: rpcRes.promissory_comaker || '',
        promissoryGuarantorId: rpcRes.promissory_guarantor_id || '',
        promissoryAdminOverride: Boolean(rpcRes.promissory_admin_override),
        promissoryContact: rpcRes.promissory_contact || '',
        promissorySecurity: rpcRes.promissory_security || '',
        promissoryDueDate: rpcRes.promissory_due_date || '',
        dischargeClearances: matchingLedger?.dischargeClearances || null,
        isHistoryView,
        bedAlreadyReleased
    };
}

let _stayDaysSyncTimer = null;
async function refreshFromSupabase() {
    if (!isSupabaseLive()) return null;
    const state = await window.UnicareBackend.loadOperationalState();
    if (state.doctors && state.doctors.length) DOCTORS = state.doctors;
    if (state.doctorFees) DOCTOR_FEES = state.doctorFees;
    if (state.illnessByContagious) ILLNESS_BY_CONTAGIOUS = state.illnessByContagious;
    if (state.rooms) rooms = state.rooms;
    if (state.patients) {
        patients = state.patients;
        const maxPtId = patients.reduce((max, p) => Math.max(max, Number(p.id || 0)), 0);
        nextPatientId = Math.max(nextPatientId, maxPtId + 1);
    }
    if (state.medications) medications = state.medications;
    if (state.ledgers) {
        ledgers = state.ledgers;
        const maxLdgId = ledgers.reduce((max, l) => Math.max(max, Number(l.id || 0)), 0);
        nextLedgerId = Math.max(nextLedgerId, maxLdgId + 1);
    }
    if (state.appointments) appointments = state.appointments;
    if (state.disposalLog) disposalLog = state.disposalLog;
    if (state.stockMovements) stockMovements = state.stockMovements;
    if (state.auditLogs) auditLogs = state.auditLogs;
    if (state.passwordResetRequests) passwordResetRequests = state.passwordResetRequests;
    sessionHistoryOverride = Boolean(state.hasHistoryOverride && currentRole !== 'Hospital Administrator');

    if (typeof renderDoctorSelects === 'function') renderDoctorSelects();
    if (typeof syncAdmissionIllnessOptions === 'function') syncAdmissionIllnessOptions();
    if (typeof refreshAllOperationalViews === 'function') {
        refreshAllOperationalViews();
    } else {
        if (typeof renderBeds === 'function') renderBeds();
        if (typeof renderBasket === 'function') renderBasket();
        if (typeof renderPharmacy === 'function') renderPharmacy();
        if (typeof renderTriage === 'function') renderTriage();
        if (typeof renderBillingOptions === 'function') renderBillingOptions();
        if (typeof renderSettlementHistory === 'function') renderSettlementHistory();
        if (typeof updateDashboardMetrics === 'function') updateDashboardMetrics();
    }
    return state;
}

// Clean inline SVG portraits so zero empty grey silhouettes appear
function makeDoctorSvg(bg, coat, hair) {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'><rect width='120' height='120' fill='${bg}'/><circle cx='60' cy='46' r='20' fill='#F3C6A5'/><path d='M40 42c0-13 9-22 20-22s20 9 20 22c-4-6-11-9-20-9s-16 3-20 9z' fill='${hair}'/><path d='M24 114c3-24 18-36 36-36s33 12 36 36H24z' fill='${coat}'/><path d='M50 78l10 18 10-18' fill='none' stroke='#114632' stroke-width='3'/></svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

const PHOTO_URLS = {
    sidebarHero: "",
    people: {
        "Dr. Emily Santos": makeDoctorSvg("#DDF1E1", "#FFFFFF", "#1F2E25"),
        "Dr. Marcus Cruz": makeDoctorSvg("#C9E8D0", "#FFFFFF", "#2B3A30"),
        "Dr. Sofia Reyes": makeDoctorSvg("#E3F4E7", "#FFFFFF", "#3A2A22"),
        "Dr. Antonio Luna": makeDoctorSvg("#D3ECE0", "#FFFFFF", "#1A241E"),
        "Dr. Carmela Mendoza": makeDoctorSvg("#E6F4EA", "#FFFFFF", "#2C231E")
    }
};

const ALL_VIEWS = ['dashboard','patients','inpatient','clearances','pharmacy','triage','billing','audit'];
const ROLE_META = {
    "Hospital Administrator": { short: "Administrator", views: ALL_VIEWS, sub: "Monitor wards, MPI patients, discharge clearances, pharmacy FEFO, billing & audit logs across Recto Medical." },
    "Front Desk & Admissions Staff": { short: "Front Desk", views: ['patients','inpatient','clearances','triage','audit'], sub: "Register MPI patients, manage multi-bed isolation admissions, bed transfers and OPD triage queues." },
    "Attending Physician / Clinical": { short: "Physician", views: ['patients','inpatient','clearances','triage','audit'], sub: "Review patient charts, issue ICD-10 discharge orders and sign off clinical clearances." },
    "Hospital Pharmacist": { short: "Pharmacist", views: ['clearances','pharmacy','audit'], sub: "Manage multi-lot FEFO inventory, route drug/batch prescriptions and sign pharmacy clearances." },
    "Billing & Discharge Officer": { short: "Billing Officer", views: ['patients','clearances','billing','audit'], sub: "Compute PhilHealth/RA 9994/10754 SOAs, settle Service Invoices, RA 9439 promissory notes and gate passes." }
};
let currentRole = "Hospital Administrator";

const ICONS = {
    grid: { paths: ["M4 4h6v6h-6l0 -6", "M14 4h6v6h-6l0 -6", "M4 14h6v6h-6l0 -6", "M14 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"] },
    bed: { paths: ["M5 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M22 17v-3h-20", "M2 8v9", "M12 14h10v-2a3 3 0 0 0 -3 -3h-7v5"] },
    medicine: { paths: ["M8 21h8a1 1 0 0 0 1 -1v-10a3 3 0 0 0 -3 -3h-4a3 3 0 0 0 -3 3v10a1 1 0 0 0 1 1", "M10 14h4", "M12 12v4", "M10 7v-3a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v3"] },
    opd: { paths: ["M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2", "M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2", "M11.993 16.75l2.747 -2.815a1.9 1.9 0 0 0 0 -2.632a1.775 1.775 0 0 0 -2.56 0l-.183 .188l-.183 -.189a1.775 1.775 0 0 0 -2.56 0a1.899 1.899 0 0 0 0 2.632l2.738 2.825l.001 -.009"] },
    invoice: { paths: ["M14 3v4a1 1 0 0 0 1 1h4", "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2", "M9 7l1 0", "M9 13l6 0", "M13 17l2 0"] },
    clipboardCheck: { paths: ["M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2", "M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2", "M9 14l2 2l4 -4"] },
    history: { paths: ["M12 8l0 4l2 2", "M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5"] },
    userPlus: { paths: ["M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0", "M16 19h6", "M19 16v6", "M6 21v-2a4 4 0 0 1 4 -4h4"] },
    stethoscope: { paths: ["M6 4h-1a2 2 0 0 0 -2 2v3.5h0a5.5 5.5 0 0 0 11 0v-3.5a2 2 0 0 0 -2 -2h-1", "M8 15a6 6 0 1 0 12 0v-3", "M11 3v2", "M6 3v2", "M20 10m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"] },
    arrowsSwap: { paths: ["M20 10h-16l5.5 -6", "M4 14h16l-5.5 6"] },
    xCircle: { paths: ["M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M10 10l4 4m0 -4l-4 4"] },
    key: { paths: ["M16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1 -4.069 0l-.301 -.301l-6.558 6.558a2 2 0 0 1 -1.239 .578l-.175 .008h-1.172a1 1 0 0 1 -.993 -.883l-.007 -.117v-1.172a2 2 0 0 1 .467 -1.284l.119 -.13l.414 -.414h2v-2h2v-2l2.144 -2.144l-.301 -.301a2.877 2.877 0 0 1 0 -4.069l2.643 -2.643a2.877 2.877 0 0 1 4.069 0z"] },
    bell: { paths: ["M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6", "M9 17v1a3 3 0 0 0 6 0v-1"] },
    kpiUsers: { fill: true, paths: ["M12 2c3.967 0 6.419 .605 7.907 2.093c1.488 1.488 2.093 3.94 2.093 7.907c0 3.967 -.605 6.419 -2.093 7.907a5.282 5.282 0 0 1 -.907 .724v-.631a5 5 0 0 0 -5 -5h-4a5 5 0 0 0 -5 5v.631a5.282 5.282 0 0 1 -.907 -.724c-1.488 -1.488 -2.093 -3.94 -2.093 -7.907c0 -3.967 .605 -6.419 2.093 -7.907c1.488 -1.488 3.94 -2.093 7.907 -2.093zm5 19.48c-1.315 .359 -2.956 .52 -5 .52c-2.044 0 -3.685 -.161 -5 -.52v-1.48a3 3 0 0 1 3 -3h4a3 3 0 0 1 3 3v1.48zm-5 -7.48a4 4 0 1 0 0 -8a4 4 0 1 0 0 8"] },
    kpiBed: { fill: true, paths: ["M3 6a1 1 0 0 1 .993 .883l.007 .117v6h6v-5a1 1 0 0 1 .883 -.993l.117 -.007h8a3 3 0 0 1 2.995 2.824l.005 .176v8a1 1 0 0 1 -1.993 .117l-.007 -.117v-3h-16v3a1 1 0 0 1 -1.993 .117l-.007 -.117v-11a1 1 0 0 1 1 -1z", "M7 8a2 2 0 1 1 -1.995 2.15l-.005 -.15l.005 -.15a2 2 0 0 1 1.995 -1.85z"] },
    kpiAlert: { fill: true, paths: ["M12 2l.642 .005l.616 .017l.299 .013l.579 .034l.553 .046c4.687 .455 6.65 2.333 7.166 6.906l.03 .29l.046 .553l.041 .727l.006 .15l.017 .617l.005 .642l-.005 .642l-.017 .616l-.013 .299l-.034 .579l-.046 .553c-.455 4.687 -2.333 6.65 -6.906 7.166l-.29 .03l-.553 .046l-.727 .041l-.15 .006l-.617 .017l-.642 .005l-.642 -.005l-.616 -.017l-.299 -.013l-.579 -.034l-.553 -.046c-4.687 -.455 -6.65 -2.333 -7.166 -6.906l-.03 -.29l-.046 -.553l-.041 -.727l-.006 -.15l-.017 -.617l-.004 -.318v-.648l.004 -.318l.017 -.616l.013 -.299l.034 -.579l.046 -.553c.455 -4.687 2.333 -6.65 6.906 -7.166l.29 -.03l.553 -.046l.727 -.041l.15 -.006l.617 -.017c.21 -.003 .424 -.005 .642 -.005zm.01 13l-.127 .007a1 1 0 0 0 0 1.986l.117 .007l.127 -.007a1 1 0 0 0 0 -1.986l-.117 -.007zm-.01 -8a1 1 0 0 0 -.993 .883l-.007 .117v4l.007 .117a1 1 0 0 0 1.986 0l.007 -.117v-4l-.007 -.117a1 1 0 0 0 -.993 -.883z"] },
    kpiReceipt: { fill: true, paths: ["M4 21v-16a3 3 0 0 1 3 -3h10a3 3 0 0 1 3 3v16a1 1 0 0 1 -1.555 .832l-2.318 -1.545l-1.42 1.42a1 1 0 0 1 -1.414 0l-1.293 -1.293l-1.293 1.293a1 1 0 0 1 -1.414 0l-1.42 -1.42l-2.318 1.545a1 1 0 0 1 -1.555 -.832zm7.5 -12h2.5a1 1 0 0 0 0 -2h-1v-.5a1 1 0 0 0 -2 0v.55a2.499 2.499 0 0 0 .5 4.95h1a.5 .5 0 0 1 0 1h-2.5a1 1 0 0 0 0 2h1v.5a1 1 0 0 0 2 0v-.55a2.499 2.499 0 0 0 -.5 -4.95h-1a.5 .5 0 0 1 0 -1z"] },
    kpiClock: { fill: true, paths: ["M17 3.34a10 10 0 1 1 -14.995 8.984l-.005 -.324l.005 -.324a10 10 0 0 1 14.995 -8.336zm-5 2.66a1 1 0 0 0 -.993 .883l-.007 .117v5l.009 .131a1 1 0 0 0 .197 .477l.087 .1l3 3l.094 .082a1 1 0 0 0 1.226 0l.094 -.083l.083 -.094a1 1 0 0 0 0 -1.226l-.083 -.094l-2.707 -2.708v-4.585l-.007 -.117a1 1 0 0 0 -.993 -.883z"] },
    lockFilled: { fill: true, paths: ["M12 2c-.218 0 -.432 .002 -.642 .005l-.616 .017l-.299 .013l-.579 .034l-.553 .046c-4.785 .464 -6.732 2.411 -7.196 7.196l-.046 .553l-.034 .579c-.005 .098 -.01 .198 -.013 .299l-.017 .616l-.004 .318l-.001 .324c0 .218 .002 .432 .005 .642l.017 .616l.013 .299l.034 .579l.046 .553c.464 4.785 2.411 6.732 7.196 7.196l.553 .046l.579 .034c.098 .005 .198 .01 .299 .013l.616 .017l.642 .005l.642 -.005l.616 -.017l.299 -.013l.579 -.034l.553 -.046c4.785 -.464 6.732 -2.411 7.196 -7.196l.046 -.553l.034 -.579c.005 -.098 .01 -.198 .013 -.299l.017 -.616l.005 -.642l-.005 -.642l-.017 -.616l-.013 -.299l-.034 -.579l-.046 -.553c-.464 -4.785 -2.411 -6.732 -7.196 -7.196l-.553 -.046l-.579 -.034a28.058 28.058 0 0 0 -.299 -.013l-.616 -.017l-.318 -.004l-.324 -.001zm0 4a3 3 0 0 1 2.995 2.824l.005 .176v1a2 2 0 0 1 1.995 1.85l.005 .15v3a2 2 0 0 1 -1.85 1.995l-.15 .005h-6a2 2 0 0 1 -1.995 -1.85l-.005 -.15v-3a2 2 0 0 1 1.85 -1.995l.15 -.005v-1a3 3 0 0 1 3 -3zm3 6h-6v3h6v-3zm-3 -4a1 1 0 0 0 -.993 .883l-.007 .117v1h2v-1a1 1 0 0 0 -1 -1z"] },
    notifCheck: { fill: true, paths: ["M12 2c-.218 0 -.432 .002 -.642 .005l-.616 .017l-.299 .013l-.579 .034l-.553 .046c-4.785 .464 -6.732 2.411 -7.196 7.196l-.046 .553l-.034 .579c-.005 .098 -.01 .198 -.013 .299l-.017 .616l-.004 .318l-.001 .324c0 .218 .002 .432 .005 .642l.017 .616l.013 .299l.034 .579l.046 .553c.464 4.785 2.411 6.732 7.196 7.196l.553 .046l.579 .034c.098 .005 .198 .01 .299 .013l.616 .017l.642 .005l.642 -.005l.616 -.017l.299 -.013l.579 -.034l.553 -.046c4.785 -.464 6.732 -2.411 7.196 -7.196l.046 -.553l.034 -.579c.005 -.098 .01 -.198 .013 -.299l.017 -.616l.005 -.642l-.005 -.642l-.017 -.616l-.013 -.299l-.034 -.579l-.046 -.553c-.464 -4.785 -2.411 -6.732 -7.196 -7.196l-.553 -.046l-.579 -.034a28.058 28.058 0 0 0 -.299 -.013l-.616 -.017l-.318 -.004l-.324 -.001zm2.293 7.293a1 1 0 0 1 1.497 1.32l-.083 .094l-4 4a1 1 0 0 1 -1.32 .083l-.094 -.083l-2 -2a1 1 0 0 1 1.32 -1.497l.094 .083l1.293 1.292l3.293 -3.292z"] },
    flask: "M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z",
    clock: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
    check: "M9 14l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
    plus: "M12 4v16m8-8H4",
    upload: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12",
    search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
    alert: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
    users: "M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 100-8 4 4 0 000 8zm6 4v-2a4 4 0 00-3-3.87",
    menu: "M4 6h16M4 12h16M4 18h16",
    logout: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
    shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
    printer: "M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6v-8z",
    copy: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z",
    eye: "M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
    eyeOff: "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88L3 3m18 18l-6.88-6.88",
    lock: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
    download: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4",
    volumeOn: { paths: ["M15 8a5 5 0 0 1 0 8", "M17.7 5a9 9 0 0 1 0 14", "M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5"] },
    volumeOff: { paths: ["M15 8a5 5 0 0 1 1.912 4.934m-1.377 2.602a5 5 0 0 1 -.535 .464", "M17.7 5a9 9 0 0 1 2.362 11.086m-1.676 2.299a9 9 0 0 1 -.686 .615", "M9.069 5.054l.431 -.554a.8 .8 0 0 1 1.5 .5v2m0 4v8a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l1.294 -1.664", "M3 3l18 18"] }
};

/* ============================================================================
   1B. PH-STANDARD SEED ENRICHMENT (MPI PATIENTS, CLEARANCES, AUDIT, DPRI)
   ============================================================================ */
(function initializePhStandardSeedState() {
    const SPECIAL_TAGS = {
        'herminio katigbak': { discountCategory: 'Senior Citizen', discountIdNo: 'OSCA-MNL-4421', dob: '1958-04-12', sex: 'Male', philhealthPin: '01-045829102-3', allergies: 'Sulfa drugs' },
        'josefina espiritu': { discountCategory: 'Senior Citizen', discountIdNo: 'OSCA-MNL-3109', dob: '1956-11-08', sex: 'Female', philhealthPin: '01-039284110-7', allergies: 'Penicillin' },
        'ricardo espiritu': { discountCategory: 'PWD', discountIdNo: 'PWD-MNL-1822', dob: '1979-08-23', sex: 'Male', philhealthPin: '03-088194220-1', allergies: 'None Known' },
        'trinidad soriano': { discountCategory: 'None', discountIdNo: '', dob: '1994-03-19', sex: 'Female', philhealthPin: '02-091283441-5', allergies: 'None Known' },
        'jasmine lazaro': { discountCategory: 'None', discountIdNo: '', dob: '1986-07-04', sex: 'Female', philhealthPin: '02-077421902-8', allergies: 'NSAIDs' }
    };
    const patientMap = new Map();
    const ensurePatient = (rawName, hint = {}) => {
        const clean = String(rawName || '').replace(/\s*\(OTC-\d+\)\s*$/i, '').trim() || 'Walk-In Patient';
        const norm = normalizePatientName(clean);
        if (patientMap.has(norm)) return patientMap.get(norm);
        const idx = nextPatientId++;
        const sp = SPECIAL_TAGS[norm] || {};
        const isBaby = /^baby\s+/i.test(clean);
        const rec = {
            id: idx,
            mrn: `PT-2026-${String(idx).padStart(4, '0')}`,
            fullName: clean,
            dob: sp.dob || (isBaby ? '2025-09-14' : `19${70 + (idx % 28)}-${String((idx % 12) + 1).padStart(2, '0')}-${String((idx % 26) + 1).padStart(2, '0')}`),
            sex: sp.sex || (idx % 2 === 0 ? 'Female' : 'Male'),
            civilStatus: isBaby ? 'Single' : (idx % 3 === 0 ? 'Married' : 'Single'),
            mobile: `0917${String(5100000 + idx * 137).slice(0, 7)}`,
            address: `${100 + idx} Recto Ave, Brgy. ${(idx % 8) + 390}, Sampaloc, Manila`,
            emergencyContact: isBaby ? 'Parent / Legal Guardian (0918-555-0192)' : 'Immediate Next of Kin (0918-555-0140)',
            philhealthPin: sp.philhealthPin || `0${(idx % 9) + 1}-${String(100000000 + idx * 7919).slice(0, 9)}-${idx % 10}`,
            discountCategory: sp.discountCategory || 'None',
            discountIdNo: sp.discountIdNo || '',
            bloodType: sp.bloodType || 'Unknown',
            allergies: sp.allergies || 'None Known',
            dataPrivacyConsentAt: hint.createdAt || makeSeedIso(-2, 8, 0),
            isActive: true,
            createdAt: hint.createdAt || makeSeedIso(-2, 8, 0)
        };
        patientMap.set(norm, rec);
        patients.push(rec);
        return rec;
    };

    const medById = new Map();
    getActiveMedications().forEach(m => {
        if (!medById.has(m.id)) medById.set(m.id, m);
    });

    const ICD_MAP = {
        'Isolation Critical': 'J18.9 · Severe Pneumonia / Critical Isolation',
        'Infectious / Respiratory': 'J18.1 · Community-Acquired Pneumonia (CAP III)',
        'Vector-Borne (Dengue/Viral)': 'A90 · Dengue Fever w/o Warning Signs',
        'Cardiovascular Disease': 'I10 / I20 · Essential Hypertension / Angina',
        'General Surgery': 'K35.8 · Acute Appendicitis / Post-Op Care',
        'Internal Medicine': 'E11.9 · Type 2 Diabetes Mellitus w/ Complications',
        'Pediatric Care': 'A09.9 · Acute Gastroenteritis & Dehydration',
        'OB-GYN / Maternity': 'O80.0 · Spontaneous Term Delivery'
    };
    const READY_BILLING_IDS = new Set([9, 10, 4]);
    const CLINICAL_ONLY_IDS = new Set([1, 2, 12]);

    ledgers.forEach(l => {
        const pt = ensurePatient(l.name, { createdAt: l.createdAt });
        l.patientId = pt.id;
        l.mrn = pt.mrn;
        l.bedTransfers = Array.isArray(l.bedTransfers) ? l.bedTransfers : [];
        if (l.doctorName && DOCTOR_FEES[l.doctorName] && l.status === 'Active') {
            l.doctorFee = DOCTOR_FEES[l.doctorName];
        }
        (l.pharmacyItems || []).forEach(pi => {
            const med = medById.get(pi.drugId);
            if (med) {
                pi.batch = pi.batch || med.batch;
                pi.expiry = pi.expiry || med.expiry;
                pi.isVatExemptCreate = Boolean(med.isVatExemptCreate);
                if (l.status === 'Active') {
                    pi.price = med.price;
                    pi.subtotal = Number((med.price * pi.qty).toFixed(2));
                }
            }
        });
        if (l.visitType === 'Inpatient') {
            l.chiefComplaint = l.chiefComplaint || `${l.illnessCategory} inpatient management`;
            l.admissionIcd10 = l.admissionIcd10 || (ICD_MAP[l.illnessCategory] || 'Z04.9 · Inpatient Observation');
            if (l.status === 'Active') {
                if (READY_BILLING_IDS.has(l.id)) {
                    const docMeta = DOCTORS.find(d => d.name === l.doctorName) || DOCTORS[0];
                    l.finalIcd10 = l.admissionIcd10;
                    l.dischargeDisposition = 'Improved';
                    l.dischargeClearances = {
                        clinical: { status: 'Cleared', byName: docMeta.name, byRole: 'Attending Physician / Clinical', prcLicense: docMeta.prc, remarks: 'Medically stable for discharge; take-home meds ordered.', at: seedTs(0, 8, 15) },
                        pharmacy: { status: 'Cleared', byName: 'pharmacist.01', byRole: 'Hospital Pharmacist', remarks: 'All inpatient pharmacy charges verified and posted to SOA.', at: seedTs(0, 8, 40) },
                        billing: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null }
                    };
                } else if (CLINICAL_ONLY_IDS.has(l.id)) {
                    const docMeta = DOCTORS.find(d => d.name === l.doctorName) || DOCTORS[0];
                    l.finalIcd10 = l.admissionIcd10;
                    l.dischargeDisposition = 'Improved';
                    l.dischargeClearances = {
                        clinical: { status: 'Cleared', byName: docMeta.name, byRole: 'Attending Physician / Clinical', prcLicense: docMeta.prc, remarks: 'Cleared clinically; awaiting Pharmacy medication clearance.', at: seedTs(0, 9, 5) },
                        pharmacy: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null },
                        billing: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null }
                    };
                } else {
                    l.dischargeClearances = {
                        clinical: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null },
                        pharmacy: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null },
                        billing: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null }
                    };
                }
            } else {
                l.dischargeClearances = {
                    clinical: { status: 'Cleared', byName: l.doctorName || 'Attending MD', byRole: 'Attending Physician / Clinical', prcLicense: 'PRC-VERIFIED', remarks: 'Cleared prior to discharge.', at: l.issuedAt || l.settledAt },
                    pharmacy: { status: 'Cleared', byName: 'pharmacist.01', byRole: 'Hospital Pharmacist', remarks: 'Pharmacy account cleared.', at: l.issuedAt || l.settledAt },
                    billing: { status: 'Cleared', byName: l.settledByRole || 'Billing Officer', byRole: l.settledByRole || 'Billing & Discharge Officer', remarks: l.status === 'Paid' ? 'Full Service Invoice settled.' : 'RA 9439 Promissory Note executed.', at: l.issuedAt || l.settledAt }
                };
            }
        }
        if (l.status === 'Promissory Note') {
            l.promissoryComaker = l.promissoryComaker || 'Elena Mendoza (Spouse)';
            l.promissoryGuarantorId = l.promissoryGuarantorId || 'UMID-0112-884129';
            l.promissoryContact = l.promissoryContact || '0917-884-2109';
            l.promissorySecurity = l.promissorySecurity || 'Solidary Co-Maker Guarantee';
            l.promissoryDueDate = l.promissoryDueDate || addDaysToTodayIso(30);
            l.invoiceNumber = l.invoiceNumber || `SI-${String(l.orNumber || '').replace(/^OR-/, '')}`;
            if (l.visitType === 'Inpatient') {
                l.gatePassCode = l.gatePassCode || `GP-${String(l.orNumber || '2026-1215-01').replace(/^OR-/, '')}`;
            }
        } else if (l.status === 'Paid') {
            l.invoiceNumber = l.invoiceNumber || `SI-${String(l.orNumber || '').replace(/^OR-/, '')}`;
            if (l.visitType === 'Inpatient') {
                l.gatePassCode = l.gatePassCode || `GP-${String(l.orNumber || '2026-1215-01').replace(/^OR-/, '')}`;
            }
        }
    });

    const todayStr = addDaysToTodayIso(0);
    appointments.forEach((a, idx) => {
        const pt = ensurePatient(a.patient);
        a.patientId = pt.id;
        a.mrn = pt.mrn;
        a.date = a.date || todayStr;
        a.priority = pt.discountCategory !== 'None' ? 'Priority / Senior-PWD' : (idx % 7 === 0 ? 'Urgent' : 'Routine');
        const matchingLedger = ledgers.find(l => l.id === a.ledgerId);
        a.chiefComplaint = (matchingLedger && matchingLedger.illnessCategory) || 'Outpatient Consultation';
        a.vitals = a.vitals || { bp: '120/80', temp: '36.6°C', hr: '78 bpm' };
    });

    stockMovements.push(
        { id: 1, at: seedTs(0, 7, 30), drugId: 'DRUG-001', batch: 'B2026-01B', drugName: 'Paracetamol (500mg tablet)', type: 'INITIAL_FEFO_LOT', qtyBefore: 0, qtyDelta: 300, balanceAfter: 300, byUser: 'pharmacist.01', byRole: 'Hospital Pharmacist', remarks: 'FEFO earlier-expiry lot received & prioritized.' },
        { id: 2, at: seedTs(0, 8, 25), drugId: 'DRUG-003', batch: 'B2026-03B', drugName: 'Amoxicillin (500mg capsule)', type: 'INITIAL_FEFO_LOT', qtyBefore: 0, qtyDelta: 220, balanceAfter: 220, byUser: 'pharmacist.01', byRole: 'Hospital Pharmacist', remarks: 'FEFO secondary lot logged for antibiotic rotation.' },
        { id: 3, at: seedTs(-1, 10, 5), drugId: 'DRUG-053', batch: 'B2026-53', drugName: 'Zinc Sulfate (20mg/5mL syrup 60mL)', type: 'EXPIRED_DISPOSAL', qtyBefore: 42, qtyDelta: -42, balanceAfter: 0, byUser: 'admin.recto', byRole: 'Hospital Administrator', remarks: 'Quarantined expired batch per DOH HPMM 4th Ed.' },
        { id: 4, at: seedTs(0, 9, 18), drugId: 'DRUG-011', batch: 'B2026-11', drugName: 'Losartan (50mg tablet)', type: 'DISPENSE', qtyBefore: 790, qtyDelta: -30, balanceAfter: 760, byUser: 'pharmacist.01', byRole: 'Hospital Pharmacist', remarks: 'Dispensed to Walk-In OTC-1001.' }
    );

    auditLogs.push(
        { id: 1, at: seedTs(0, 8, 15), actorUser: 'dr.santos', actorRole: 'Attending Physician / Clinical', module: 'Clearances', action: 'SIGN_CLINICAL_CLEARANCE', entityType: 'admission', entityId: 'LEDGER-9', summary: 'Signed Clinical Discharge Clearance for Herminio Katigbak (Bed C1-1).', remarks: 'Medically stable; ICD-10 I10 / I20 verified.', signedBy: 'Dr. Emily Santos (PRC-0118422)' },
        { id: 2, at: seedTs(0, 8, 40), actorUser: 'pharmacist.01', actorRole: 'Hospital Pharmacist', module: 'Clearances', action: 'SIGN_PHARMACY_CLEARANCE', entityType: 'admission', entityId: 'LEDGER-9', summary: 'Signed Pharmacy Clearance for Herminio Katigbak.', remarks: 'Zero unbilled ward medications pending.', signedBy: 'pharmacist.01 (Hospital Pharmacist)' },
        { id: 3, at: seedTs(0, 9, 18), actorUser: 'pharmacist.01', actorRole: 'Hospital Pharmacist', module: 'Pharmacy', action: 'DISPENSE_PRESCRIPTION', entityType: 'medication_batch', entityId: 'DRUG-011::B2026-11', summary: 'Dispensed DRUG-011 (Batch B2026-11) x30 • Stock 790 → 760.', remarks: 'Routed to Walk-In OTC-1001.', signedBy: 'pharmacist.01 (Hospital Pharmacist)' },
        { id: 4, at: seedTs(-1, 14, 20), actorUser: 'admin.recto', actorRole: 'Hospital Administrator', module: 'Billing', action: 'SETTLE_SERVICE_INVOICE', entityType: 'billing_ledger', entityId: 'LEDGER-94', summary: 'Settled Service Invoice for Arnel Corpuz (₱4,355.00 Paid).', remarks: 'Senior Citizen statutory deduction applied; Bed C3-3 released.', signedBy: 'admin.recto (Hospital Administrator)' },
        { id: 5, at: seedTs(-1, 10, 5), actorUser: 'admin.recto', actorRole: 'Hospital Administrator', module: 'Pharmacy', action: 'DISPOSE_EXPIRED_BATCH', entityType: 'medication_batch', entityId: 'DRUG-053::B2026-53', summary: 'Disposed expired batch DRUG-053 (B2026-53).', remarks: 'Quarantined expired pediatric syrup.', signedBy: 'admin.recto (Hospital Administrator)' }
    );

    passwordResetRequests.push({
        id: 1,
        ticketCode: 'PWR-2026-001',
        username: 'frontdesk.01',
        requestedRole: 'Front Desk & Admissions Staff',
        contactNote: 'Admitting Terminal 2 — requested Admin identity verification & password reset.',
        status: 'Pending',
        requestedAt: seedTs(0, 7, 50),
        resolvedBy: null,
        resolutionRemarks: '',
        resolvedAt: null
    });
})();
