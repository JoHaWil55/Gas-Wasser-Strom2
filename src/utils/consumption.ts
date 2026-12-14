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

export function exportSnapshotsToCsv(
  snapshots: MeterSnapshot[],
  tariffs: TariffSettings
): string {
  const header = [
    'Ablesedatum',
    'Zugeordneter Monat',
    'Stromstand (kWh)',
    `Gasstand (${tariffs.heatingUnit})`,
    'Wasserstand (m³)',
    'Notiz',
  ].join(';');

  const sorted = [...snapshots].sort((a, b) =>
    a.readingDate.localeCompare(b.readingDate)
  );

  const rows = sorted.map((s) => {
    const assignedMonth =
      s.targetMonth || inferConsumptionMonthFromDate(s.readingDate);
    const safeNote = (s.note ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
    return [
      formatDateDE(s.readingDate),
      assignedMonth,
      s.electricityMeter != null ? String(s.electricityMeter).replace('.', ',') : '',
      s.gasMeter != null ? String(s.gasMeter).replace('.', ',') : '',
      s.waterMeter != null ? String(s.waterMeter).replace('.', ',') : '',
      `"${safeNote}"`,
    ].join(';');
  });

  return '\uFEFF' + [header, ...rows].join('\r\n');
}

export function createSnapshotTemplateCsv(tariffs: TariffSettings): string {
  const header = [
    'Ablesedatum',
    'Stromstand (kWh)',
    `Gasstand (${tariffs.heatingUnit})`,
    'Wasserstand (m³)',
    'Notiz',
  ].join(';');

  const exampleRows = [
    '01.01.2026;14200,0;26100,0;340,50;"Startstand Januar"',
    '01.02.2026;14510,5;27840,0;349,20;"Ablesung Monatsanfang Februar"',
  ];

  return '\uFEFF' + [header, ...exampleRows].join('\r\n');
}

export interface CsvImportResult {
  importedSnapshots: MeterSnapshot[];
  importedManual: MonthlyReading[];
  errors: string[];
}

function normalizeDateIso(raw: string): string | null {
  const s = raw.replace(/^"|"$/g, '').trim();
  // YYYY-MM-DD
  if (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s)) {
    return s;
  }
  // DD.MM.YYYY or D.M.YYYY
  const deMatch = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  if (deMatch) {
    const day = deMatch[1].padStart(2, '0');
    const month = deMatch[2].padStart(2, '0');
    const year = deMatch[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }
  return null;
}

function normalizeMonthIso(raw: string): string | null {
  const s = raw.replace(/^"|"$/g, '').trim();
  // YYYY-MM
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) {
    return s;
  }
  // MM.YYYY or MM/YYYY
  const mMatch = /^(\d{1,2})[./](\d{4})$/.exec(s);
  if (mMatch) {
    const month = mMatch[1].padStart(2, '0');
    const year = mMatch[2];
    if (Number(month) >= 1 && Number(month) <= 12) {
      return `${year}-${month}`;
    }
  }
  return null;
}

export function parseCsvImport(csvText: string): CsvImportResult {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return {
      importedSnapshots: [],
      importedManual: [],
      errors: ['Die Datei ist leer.'],
    };
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      importedSnapshots: [],
      importedManual: [],
      errors: [
        'Keine Datenzeilen gefunden. Erwartet wird eine Kopfzeile und mindestens eine Datenzeile.',
      ],
    };
  }

  const delimiter = lines[0].includes(';')
    ? ';'
    : lines[0].includes('\t')
      ? '\t'
      : ',';

  const importedSnapshots: MeterSnapshot[] = [];
  const importedManual: MonthlyReading[] = [];
  const errors: string[] = [];

  const parseNumOrNull = (raw: string | undefined): number | null => {
    if (!raw) return null;
    const stripped = raw.replace(/^"|"$/g, '').trim();
    if (!stripped) return null;
    let normalized = stripped;
    if (stripped.includes(',') && stripped.includes('.')) {
      // 12.345,67 -> 12345.67
      normalized = stripped.replace(/\./g, '').replace(',', '.');
    } else if (stripped.includes(',')) {
      normalized = stripped.replace(',', '.');
    } else if (delimiter === ';' && /^\d{1,3}(\.\d{3})+$/.test(stripped)) {
      // 12.345 in German semicolon CSV
      normalized = stripped.replace(/\./g, '');
    }
    const val = Number(normalized);
    return Number.isFinite(val) && val >= 0 ? val : null;
  };

  const headers = lines[0]
    .split(delimiter)
    .map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());

  const findCol = (keywords: string[]): number =>
    headers.findIndex((h) => keywords.some((k) => h.includes(k)));

  const dateCol = findCol(['ablesedatum', 'datum', 'date']);
  const monthCol = findCol(['monat', 'month', 'zeitraum']);

  // Check if header explicitly defines meter reading columns
  const elecMeterCol = findCol(['stromstand', 'strom zähler', 'zählerstand strom', 'stromzähler']);
  const gasMeterCol = findCol(['gasstand', 'gas zähler', 'zählerstand gas', 'gaszähler', 'wärmestand']);
  const waterMeterCol = findCol(['wasserstand', 'wasser zähler', 'zählerstand wasser', 'wasserzähler']);

  const hasExplicitMeterCols =
    elecMeterCol >= 0 || gasMeterCol >= 0 || waterMeterCol >= 0;

  // Detect whether this CSV is a Meter Readings (Ablesungen) table
  const firstRowCols = lines[1].split(delimiter);
  const firstCellIsFullDate = normalizeDateIso(firstRowCols[0] ?? '') !== null;
  const headerIndicatesSnapshots =
    hasExplicitMeterCols && !headers.some((h) => h.includes('strom (kwh)'));
  const isSnapshotFormat =
    firstCellIsFullDate ||
    headerIndicatesSnapshots ||
    (dateCol === 0 && monthCol !== 0);

  if (isSnapshotFormat) {
    const colDate = dateCol >= 0 ? dateCol : 0;
    const colTargetMonth = findCol(['zugeordneter monat', 'verbrauchsmonat']);
    const colElec =
      elecMeterCol >= 0
        ? elecMeterCol
        : findCol(['strom']) >= 0
          ? findCol(['strom'])
          : colTargetMonth === 1
            ? 2
            : 1;
    const colGas =
      gasMeterCol >= 0
        ? gasMeterCol
        : findCol(['gas', 'wärme', 'heiz']) >= 0
          ? findCol(['gas', 'wärme', 'heiz'])
          : colElec + 1;
    const colWater =
      waterMeterCol >= 0
        ? waterMeterCol
        : findCol(['wasser']) >= 0
          ? findCol(['wasser'])
          : colGas + 1;
    const colNote =
      findCol(['notiz', 'bemerkung', 'note']) >= 0
        ? findCol(['notiz', 'bemerkung', 'note'])
        : colWater + 1;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(delimiter);
      const isoDate = normalizeDateIso(cols[colDate] ?? '');
      if (!isoDate) {
        errors.push(
          `Zeile ${i + 1}: Ungültiges Datumsformat "${(cols[colDate] ?? '').trim()}" (erwartet TT.MM.JJJJ oder JJJJ-MM-TT).`
        );
        continue;
      }

      const electricityMeter = parseNumOrNull(cols[colElec]);
      const gasMeter = parseNumOrNull(cols[colGas]);
      const waterMeter = parseNumOrNull(cols[colWater]);

      if (
        electricityMeter === null &&
        gasMeter === null &&
        waterMeter === null
      ) {
        errors.push(`Zeile ${i + 1}: Keine gültigen Zählerstände gefunden.`);
        continue;
      }

      const targetMonthRaw =
        colTargetMonth >= 0 ? normalizeMonthIso(cols[colTargetMonth] ?? '') : null;
      const inferred = inferConsumptionMonthFromDate(isoDate);
      const note = (cols[colNote] ?? '')
        .replace(/^"|"$/g, '')
        .replace(/""/g, '"')
        .trim();

      importedSnapshots.push({
        id: `snap-${isoDate}`,
        readingDate: isoDate,
        targetMonth:
          targetMonthRaw && targetMonthRaw !== inferred
            ? targetMonthRaw
            : undefined,
        electricityMeter,
        gasMeter,
        waterMeter,
        note,
        updatedAt: new Date().toISOString(),
      });
    }

    return { importedSnapshots, importedManual, errors };
  }

  // Monthly Consumption CSV format (optionally also containing meter end values!)
  const hasEndDateCol = headers.some((h) => h.includes('ablesedatum'));
  const colMonth = monthCol >= 0 ? monthCol : 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter);
    const isoMonth = normalizeMonthIso(cols[colMonth] ?? '');
    if (!isoMonth) {
      errors.push(
        `Zeile ${i + 1}: Ungültiges Monatsformat "${(cols[colMonth] ?? '').trim()}" (erwartet JJJJ-MM oder MM.JJJJ).`
      );
      continue;
    }

    const offset = hasEndDateCol ? 1 : 0;
    const electricityKwh = parseNumOrNull(cols[1 + offset]) ?? 0;
    const gasValue = parseNumOrNull(cols[2 + offset]) ?? 0;
    const waterM3 = parseNumOrNull(cols[3 + offset]) ?? 0;

    const noteColIdx = findCol(['notiz', 'bemerkung', 'note']);
    const noteRaw =
      noteColIdx >= 0
        ? cols[noteColIdx]
        : cols.length >= 12 + offset
          ? cols[11 + offset]
          : cols[4 + offset] ?? '';
    const note = (noteRaw ?? '')
      .replace(/^"|"$/g, '')
      .replace(/""/g, '"')
      .trim();

    // If the CSV also contains Ablesedatum Ende + Zählerstand Ende columns, create snapshots too!
    const endDateIso =
      hasEndDateCol && dateCol >= 0 ? normalizeDateIso(cols[dateCol] ?? '') : null;
    const endElec = elecMeterCol >= 0 ? parseNumOrNull(cols[elecMeterCol]) : null;
    const endGas = gasMeterCol >= 0 ? parseNumOrNull(cols[gasMeterCol]) : null;
    const endWater = waterMeterCol >= 0 ? parseNumOrNull(cols[waterMeterCol]) : null;

    if (
      endDateIso &&
      (endElec !== null || endGas !== null || endWater !== null)
    ) {
      const inferred = inferConsumptionMonthFromDate(endDateIso);
      importedSnapshots.push({
        id: `snap-${endDateIso}`,
        readingDate: endDateIso,
        targetMonth: isoMonth !== inferred ? isoMonth : undefined,
        electricityMeter: endElec,
        gasMeter: endGas,
        waterMeter: endWater,
        note,
        updatedAt: new Date().toISOString(),
      });
    } else {
      importedManual.push({
        id: isoMonth,
        month: isoMonth,
        electricityKwh,
        gasValue,
        waterM3,
        source: 'manual',
        note,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  return { importedSnapshots, importedManual, errors };
}
