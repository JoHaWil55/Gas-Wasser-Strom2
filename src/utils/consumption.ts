import {
  MeterSnapshot,
  MonthlyCostBreakdown,
  MonthlyReading,
  TariffSettings,
} from '../types/consumption';

export const STORAGE_KEYS = {
  snapshots: 'verbrauchsmonitor_snapshots_v2',
  manualReadings: 'verbrauchsmonitor_readings_v1',
  tariffs: 'verbrauchsmonitor_tariffs_v1',
};

export const DEFAULT_TARIFFS: TariffSettings = {
  electricityPricePerKwh: 0.34,
  electricityBasePerMonth: 12.5,
  gasPricePerUnit: 0.11,
  gasBasePerMonth: 14.0,
  heatingUnit: 'kWh',
  waterPricePerM3: 4.65,
  waterBasePerMonth: 8.5,
};

export const GERMAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mär',
  'Apr',
  'Mai',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Okt',
  'Nov',
  'Dez',
];

export const GERMAN_MONTHS_LONG = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

/**
 * Sample monthly consumption deltas (Jan 2025 .. Nov 2026) used to construct
 * realistic beginning-of-month cumulative meter readings from 2025-01-01 to 2026-12-01.
 */
const SAMPLE_DELTAS: Array<{
  readingDate: string;
  elecDelta: number;
  gasDelta: number;
  waterDelta: number;
  note: string;
}> = [
  { readingDate: '2025-02-01', elecDelta: 312, gasDelta: 1840, waterDelta: 9.2, note: 'Kalter Januar, viel Homeoffice' },
  { readingDate: '2025-03-01', elecDelta: 278, gasDelta: 1590, waterDelta: 8.6, note: '' },
  { readingDate: '2025-04-01', elecDelta: 265, gasDelta: 1240, waterDelta: 9.1, note: '' },
  { readingDate: '2025-05-01', elecDelta: 242, gasDelta: 780, waterDelta: 9.8, note: 'Gartenbewässerung gestartet' },
  { readingDate: '2025-06-01', elecDelta: 228, gasDelta: 410, waterDelta: 10.9, note: '' },
  { readingDate: '2025-07-01', elecDelta: 215, gasDelta: 185, waterDelta: 12.1, note: 'Heizung im Sommerbetrieb' },
  { readingDate: '2025-08-01', elecDelta: 224, gasDelta: 160, waterDelta: 12.8, note: '' },
  { readingDate: '2025-09-01', elecDelta: 196, gasDelta: 150, waterDelta: 10.4, note: '10 Tage Urlaub' },
  { readingDate: '2025-10-01', elecDelta: 238, gasDelta: 460, waterDelta: 9.5, note: '' },
  { readingDate: '2025-11-01', elecDelta: 268, gasDelta: 990, waterDelta: 9.0, note: 'Heizperiode begonnen' },
  { readingDate: '2025-12-01', elecDelta: 294, gasDelta: 1480, waterDelta: 8.9, note: '' },
  { readingDate: '2026-01-01', elecDelta: 325, gasDelta: 1790, waterDelta: 9.4, note: 'Feiertage zu Hause' },
  { readingDate: '2026-02-01', elecDelta: 304, gasDelta: 1760, waterDelta: 9.0, note: 'Neue LED-Beleuchtung im Flur' },
  { readingDate: '2026-03-01', elecDelta: 271, gasDelta: 1510, waterDelta: 8.5, note: '' },
  { readingDate: '2026-04-01', elecDelta: 256, gasDelta: 1180, waterDelta: 8.9, note: '' },
  { readingDate: '2026-05-01', elecDelta: 235, gasDelta: 740, waterDelta: 9.6, note: '' },
  { readingDate: '2026-06-01', elecDelta: 219, gasDelta: 380, waterDelta: 10.5, note: '' },
  { readingDate: '2026-07-01', elecDelta: 208, gasDelta: 175, waterDelta: 11.7, note: '' },
  { readingDate: '2026-08-01', elecDelta: 214, gasDelta: 155, waterDelta: 12.3, note: '' },
  { readingDate: '2026-09-01', elecDelta: 202, gasDelta: 145, waterDelta: 11.1, note: 'Regenwassertank genutzt' },
  { readingDate: '2026-10-01', elecDelta: 229, gasDelta: 430, waterDelta: 9.3, note: '' },
  { readingDate: '2026-11-01', elecDelta: 261, gasDelta: 940, waterDelta: 8.8, note: 'Thermostat abgesenkt' },
  { readingDate: '2026-12-01', elecDelta: 288, gasDelta: 1410, waterDelta: 8.7, note: '' },
];

export const SAMPLE_SNAPSHOTS: MeterSnapshot[] = (() => {
  let e = 12400;
  let g = 24500;
  let w = 318.0;

  const list: MeterSnapshot[] = [
    {
      id: 'snap-2025-01-01',
      readingDate: '2025-01-01',
      electricityMeter: e,
      gasMeter: g,
      waterMeter: w,
      note: 'Start-Zählerstand (Jahresbeginn)',
      updatedAt: '2025-01-01T08:00:00.000Z',
    },
  ];

  for (const d of SAMPLE_DELTAS) {
    e = Number((e + d.elecDelta).toFixed(1));
    g = Number((g + d.gasDelta).toFixed(1));
    w = Number((w + d.waterDelta).toFixed(2));
    list.push({
      id: `snap-${d.readingDate}`,
      readingDate: d.readingDate,
      electricityMeter: e,
      gasMeter: g,
      waterMeter: w,
      note: d.note,
      updatedAt: `${d.readingDate}T08:00:00.000Z`,
    });
  }
  return list;
})();

/**
 * Given a reading date (YYYY-MM-DD), infers which consumption month (YYYY-MM) it closes.
 * Readings taken at the beginning of a month (day 1..12) close the previous calendar month.
 * Readings taken later in the month (day 13..31) close that same month.
 */
export function inferConsumptionMonthFromDate(readingDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(readingDate);
  if (!match) return readingDate.slice(0, 7);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (day <= 12) {
    if (month === 1) {
      return `${year - 1}-12`;
    }
    return `${year}-${String(month - 1).padStart(2, '0')}`;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Derives monthly consumption rows from chronological MeterSnapshots.
 */
export function computeMonthlyReadingsFromSnapshots(
  snapshots: MeterSnapshot[]
): MonthlyReading[] {
  if (snapshots.length < 2) return [];

  const sorted = [...snapshots].sort((a, b) =>
    a.readingDate.localeCompare(b.readingDate)
  );

  const byMonth = new Map<string, MonthlyReading>();

  // Track last valid non-null meter reading for each medium
  let prevElec: { val: number; date: string } | null =
    sorted[0].electricityMeter != null
      ? { val: sorted[0].electricityMeter, date: sorted[0].readingDate }
      : null;
  let prevGas: { val: number; date: string } | null =
    sorted[0].gasMeter != null
      ? { val: sorted[0].gasMeter, date: sorted[0].readingDate }
      : null;
  let prevWater: { val: number; date: string } | null =
    sorted[0].waterMeter != null
      ? { val: sorted[0].waterMeter, date: sorted[0].readingDate }
      : null;

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const prev = sorted[i - 1];
    const month = curr.targetMonth || inferConsumptionMonthFromDate(curr.readingDate);

    let electricityKwh = 0;
    let elecStart: number | null = null;
    let elecEnd: number | null = curr.electricityMeter;
    if (curr.electricityMeter != null) {
      if (prevElec != null) {
        elecStart = prevElec.val;
        electricityKwh = Math.max(0, Number((curr.electricityMeter - prevElec.val).toFixed(1)));
      }
      prevElec = { val: curr.electricityMeter, date: curr.readingDate };
    }

    let gasValue = 0;
    let gasStart: number | null = null;
    let gasEnd: number | null = curr.gasMeter;
    if (curr.gasMeter != null) {
      if (prevGas != null) {
        gasStart = prevGas.val;
        gasValue = Math.max(0, Number((curr.gasMeter - prevGas.val).toFixed(1)));
      }
      prevGas = { val: curr.gasMeter, date: curr.readingDate };
    }

    let waterM3 = 0;
    let waterStart: number | null = null;
    let waterEnd: number | null = curr.waterMeter;
    if (curr.waterMeter != null) {
      if (prevWater != null) {
        waterStart = prevWater.val;
        waterM3 = Math.max(0, Number((curr.waterMeter - prevWater.val).toFixed(2)));
      }
      prevWater = { val: curr.waterMeter, date: curr.readingDate };
    }

    byMonth.set(month, {
      id: month,
      month,
      electricityKwh,
      gasValue,
      waterM3,
      source: 'meter',
      periodStartDate: prev.readingDate,
      periodEndDate: curr.readingDate,
      snapshotId: curr.id,
      electricityMeterStart: elecStart,
      electricityMeterEnd: elecEnd,
      gasMeterStart: gasStart,
      gasMeterEnd: gasEnd,
      waterMeterStart: waterStart,
      waterMeterEnd: waterEnd,
      note: curr.note,
      updatedAt: curr.updatedAt,
    });
  }

  return Array.from(byMonth.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );
}

/**
 * Merges meter-derived monthly rows with any standalone manual entries (e.g. CSV import without meter values).
 */
export function combineReadings(
  snapshots: MeterSnapshot[],
  manualReadings: MonthlyReading[]
): MonthlyReading[] {
  const derived = computeMonthlyReadingsFromSnapshots(snapshots);
  const map = new Map<string, MonthlyReading>();

  for (const m of manualReadings) {
    map.set(m.month, { ...m, source: 'manual' });
  }
  for (const d of derived) {
    map.set(d.month, d);
  }

  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
}

export function loadSnapshotsFromStorage(): MeterSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.snapshots);
    if (!raw) {
      return SAMPLE_SNAPSHOTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SAMPLE_SNAPSHOTS;
    return parsed;
  } catch {
    return SAMPLE_SNAPSHOTS;
  }
}

export function saveSnapshotsToStorage(snapshots: MeterSnapshot[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.snapshots, JSON.stringify(snapshots));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadManualReadingsFromStorage(): MonthlyReading[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.manualReadings);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveManualReadingsToStorage(readings: MonthlyReading[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.manualReadings, JSON.stringify(readings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadTariffsFromStorage(): TariffSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tariffs);
    if (!raw) return DEFAULT_TARIFFS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_TARIFFS, ...parsed };
  } catch {
    return DEFAULT_TARIFFS;
  }
}

export function saveTariffsToStorage(tariffs: TariffSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.tariffs, JSON.stringify(tariffs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function calculateMonthlyCost(
  reading: MonthlyReading,
  tariffs: TariffSettings
): MonthlyCostBreakdown {
  const electricityCost =
    reading.electricityKwh * tariffs.electricityPricePerKwh +
    tariffs.electricityBasePerMonth;
  const gasCost =
    reading.gasValue * tariffs.gasPricePerUnit + tariffs.gasBasePerMonth;
  const waterCost =
    reading.waterM3 * tariffs.waterPricePerM3 + tariffs.waterBasePerMonth;

  return {
    electricityCost,
    gasCost,
    waterCost,
    totalCost: electricityCost + gasCost + waterCost,
  };
}

export function formatMonthLabel(ym: string, long = false): string {
  const [yearStr, monthStr] = ym.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (monthIdx < 0 || monthIdx > 11 || !yearStr) return ym;
  const name = long ? GERMAN_MONTHS_LONG[monthIdx] : GERMAN_MONTHS_SHORT[monthIdx];
  return `${name} ${yearStr}`;
}

export function formatMonthShortOnly(ym: string): string {
  const [, monthStr] = ym.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (monthIdx < 0 || monthIdx > 11) return ym;
  return GERMAN_MONTHS_SHORT[monthIdx];
}

export function formatDateDE(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${m[3]}.${m[2]}.${m[1]}`;
}

export function formatNumberDE(value: number, decimals = 0): string {
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrencyDE(value: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function exportReadingsToCsv(
  readings: MonthlyReading[],
  tariffs: TariffSettings
): string {
  const header = [
    'Monat',
    'Ablesedatum Ende',
    'Strom (kWh)',
    `Gas/Wärme (${tariffs.heatingUnit})`,
    'Wasser (m³)',
    'Stromkosten (EUR)',
    'Gas-/Wärmekosten (EUR)',
    'Wasserkosten (EUR)',
    'Gesamtkosten (EUR)',
    'Strom Zählerstand Ende',
    'Gas Zählerstand Ende',
    'Wasser Zählerstand Ende',
    'Notiz',
  ].join(';');

  const sorted = [...readings].sort((a, b) => a.month.localeCompare(b.month));

  const rows = sorted.map((r) => {
    const cost = calculateMonthlyCost(r, tariffs);
    const safeNote = (r.note ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
    return [
      r.month,
      r.periodEndDate ?? '',
      r.electricityKwh.toFixed(1).replace('.', ','),
      r.gasValue.toFixed(1).replace('.', ','),
      r.waterM3.toFixed(2).replace('.', ','),
      cost.electricityCost.toFixed(2).replace('.', ','),
      cost.gasCost.toFixed(2).replace('.', ','),
      cost.waterCost.toFixed(2).replace('.', ','),
      cost.totalCost.toFixed(2).replace('.', ','),
      r.electricityMeterEnd != null ? String(r.electricityMeterEnd).replace('.', ',') : '',
      r.gasMeterEnd != null ? String(r.gasMeterEnd).replace('.', ',') : '',
      r.waterMeterEnd != null ? String(r.waterMeterEnd).replace('.', ',') : '',
      `"${safeNote}"`,
    ].join(';');
  });

  return '\uFEFF' + [header, ...rows].join('\r\n');
}

export function parseCsvImport(
  csvText: string
): { imported: MonthlyReading[]; errors: string[] } {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { imported: [], errors: ['Die Datei ist leer.'] };
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      imported: [],
      errors: ['Keine Datenzeilen gefunden. Erwartet wird eine Kopfzeile und mindestens ein Monat.'],
    };
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const imported: MonthlyReading[] = [];
  const errors: string[] = [];

  const parseGermanNum = (raw: string | undefined): number => {
    if (!raw) return 0;
    const stripped = raw.replace(/^"|"$/g, '').trim();
    if (!stripped) return 0;
    const normalized =
      delimiter === ';'
        ? stripped.replace(/\./g, '').replace(',', '.')
        : stripped.replace(',', '.');
    const val = Number(normalized);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  };

  // Detect whether CSV has the new 13-col format (with Ablesedatum Ende at col 1) or legacy 12-col format
  const headerLower = lines[0].toLowerCase();
  const hasEndDateCol = headerLower.includes('ablesedatum');

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter);
    const rawMonth = (cols[0] ?? '').replace(/^"|"$/g, '').trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth)) {
      errors.push(`Zeile ${i + 1}: Ungültiges Monatsformat "${rawMonth}" (erwartet JJJJ-MM).`);
      continue;
    }
    const offset = hasEndDateCol ? 1 : 0;
    const electricityKwh = parseGermanNum(cols[1 + offset]);
    const gasValue = parseGermanNum(cols[2 + offset]);
    const waterM3 = parseGermanNum(cols[3 + offset]);
    const noteRaw = cols[11 + offset] ?? cols[4 + offset] ?? '';
    const note =
      cols.length >= 12 + offset
        ? noteRaw.replace(/^"|"$/g, '').replace(/""/g, '"').trim()
        : '';

    imported.push({
      id: rawMonth,
      month: rawMonth,
      electricityKwh,
      gasValue,
      waterM3,
      source: 'manual',
      note,
      updatedAt: new Date().toISOString(),
    });
  }

  return { imported, errors };
}
