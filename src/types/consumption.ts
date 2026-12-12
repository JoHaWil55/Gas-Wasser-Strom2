export type ResourceKey = 'electricity' | 'gas' | 'water';

export type HeatingUnit = 'kWh' | 'm³';

/**
 * A dated cumulative meter reading snapshot (e.g., read at the beginning of a month).
 */
export interface MeterSnapshot {
  id: string;
  readingDate: string; // Format: YYYY-MM-DD
  /**
   * Optional explicit consumption month (YYYY-MM) that this reading closes out.
   * When omitted, reading on day 1..12 closes the previous month; day 13..31 closes the same month.
   */
  targetMonth?: string;
  electricityMeter: number | null;
  gasMeter: number | null;
  waterMeter: number | null;
  note?: string;
  updatedAt: string;
}

/**
 * Monthly consumption row (either automatically computed from consecutive MeterSnapshots or imported manually).
 */
export interface MonthlyReading {
  id: string;
  month: string; // Format: YYYY-MM
  electricityKwh: number;
  gasValue: number; // kWh or m3 depending on settings
  waterM3: number;
  // Provenance & meter reading bounds
  source: 'meter' | 'manual';
  periodStartDate?: string;
  periodEndDate?: string;
  snapshotId?: string;
  electricityMeterStart?: number | null;
  electricityMeterEnd?: number | null;
  gasMeterStart?: number | null;
  gasMeterEnd?: number | null;
  waterMeterStart?: number | null;
  waterMeterEnd?: number | null;
  note?: string;
  updatedAt: string;
}

export interface TariffSettings {
  electricityPricePerKwh: number; // € / kWh
  electricityBasePerMonth: number; // € / Monat
  gasPricePerUnit: number; // € / kWh or € / m³
  gasBasePerMonth: number; // € / Monat
  heatingUnit: HeatingUnit;
  waterPricePerM3: number; // € / m³
  waterBasePerMonth: number; // € / Monat
}

export interface MonthlyCostBreakdown {
  electricityCost: number;
  gasCost: number;
  waterCost: number;
  totalCost: number;
}

export type SortField =
  | 'month'
  | 'electricityKwh'
  | 'gasValue'
  | 'waterM3'
  | 'totalCost';

export type SortDirection = 'asc' | 'desc';

export type ChartMode = 'consumption' | 'cost';
export type ChartStyle = 'bar' | 'line';

export interface MeterScanResult {
  meterType: 'electricity' | 'gas' | 'water' | 'unknown';
  readingValue: number | null;
  unit: 'kWh' | 'm³' | 'unknown';
  meterNumber?: string | null;
  confidence: 'high' | 'medium' | 'low';
  note: string;
}
