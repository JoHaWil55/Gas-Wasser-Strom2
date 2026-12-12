import React, { useEffect, useMemo, useState } from 'react';
import { Camera, X } from 'lucide-react';
import {
  MeterSnapshot,
  ResourceKey,
  TariffSettings,
} from '../types/consumption';
import {
  formatDateDE,
  formatMonthLabel,
  formatNumberDE,
  inferConsumptionMonthFromDate,
} from '../utils/consumption';
import { MeterScanner } from './MeterScanner';

interface EntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSnapshot: (snapshot: MeterSnapshot) => void;
  existingSnapshots: MeterSnapshot[];
  editingSnapshot?: MeterSnapshot | null;
  tariffs: TariffSettings;
  defaultReadingDate: string;
  openScannerOnLaunch?: boolean;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  onClose,
  onSaveSnapshot,
  existingSnapshots,
  editingSnapshot,
  tariffs,
  defaultReadingDate,
  openScannerOnLaunch = false,
}) => {
  const [readingDate, setReadingDate] = useState(defaultReadingDate);
  const [targetMonthOverride, setTargetMonthOverride] = useState('');
  const [electricityMeter, setElectricityMeter] = useState('');
  const [gasMeter, setGasMeter] = useState('');
  const [waterMeter, setWaterMeter] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [scannerTarget, setScannerTarget] = useState<'auto' | ResourceKey | null>(
    null
  );

  // Check if a snapshot already exists on readingDate (when not editing a specific ID)
  const existingOnDate = useMemo(() => {
    if (editingSnapshot) return editingSnapshot;
    return existingSnapshots.find((s) => s.readingDate === readingDate);
  }, [existingSnapshots, readingDate, editingSnapshot]);

  // Previous chronological snapshot before readingDate
  const previousSnapshot = useMemo(() => {
    const earlier = existingSnapshots
      .filter(
        (s) =>
          s.readingDate < readingDate &&
          (!editingSnapshot || s.id !== editingSnapshot.id)
      )
      .sort((a, b) => b.readingDate.localeCompare(a.readingDate));
    return earlier[0] ?? null;
  }, [existingSnapshots, readingDate, editingSnapshot]);

  // Most recent non-null readings before readingDate per meter
  const prevMeterValues = useMemo(() => {
    const earlier = existingSnapshots
      .filter(
        (s) =>
          s.readingDate < readingDate &&
          (!editingSnapshot || s.id !== editingSnapshot.id)
      )
      .sort((a, b) => b.readingDate.localeCompare(a.readingDate));

    return {
      electricity:
        earlier.find((s) => s.electricityMeter != null)?.electricityMeter ??
        null,
      gas: earlier.find((s) => s.gasMeter != null)?.gasMeter ?? null,
      water: earlier.find((s) => s.waterMeter != null)?.waterMeter ?? null,
    };
  }, [existingSnapshots, readingDate, editingSnapshot]);

  useEffect(() => {
    if (!isOpen) {
      setScannerTarget(null);
      return;
    }
    setError(null);
    if (editingSnapshot) {
      setReadingDate(editingSnapshot.readingDate);
      setTargetMonthOverride(editingSnapshot.targetMonth ?? '');
      setElectricityMeter(
        editingSnapshot.electricityMeter != null
          ? String(editingSnapshot.electricityMeter)
          : ''
      );
      setGasMeter(
        editingSnapshot.gasMeter != null ? String(editingSnapshot.gasMeter) : ''
      );
      setWaterMeter(
        editingSnapshot.waterMeter != null
          ? String(editingSnapshot.waterMeter)
          : ''
      );
      setNote(editingSnapshot.note ?? '');
      setScannerTarget(null);
    } else {
      setReadingDate(defaultReadingDate);
      setTargetMonthOverride('');
      setScannerTarget(openScannerOnLaunch ? 'auto' : null);
    }
  }, [isOpen, editingSnapshot, defaultReadingDate, openScannerOnLaunch]);

  // Populate fields if user switches readingDate to an already recorded date
  useEffect(() => {
    if (!isOpen || editingSnapshot) return;
    if (existingOnDate) {
      setTargetMonthOverride(existingOnDate.targetMonth ?? '');
      setElectricityMeter(
        existingOnDate.electricityMeter != null
          ? String(existingOnDate.electricityMeter)
          : ''
      );
      setGasMeter(
        existingOnDate.gasMeter != null ? String(existingOnDate.gasMeter) : ''
      );
      setWaterMeter(
        existingOnDate.waterMeter != null
          ? String(existingOnDate.waterMeter)
          : ''
      );
      setNote(existingOnDate.note ?? '');
    } else {
      setTargetMonthOverride('');
      setElectricityMeter('');
      setGasMeter('');
      setWaterMeter('');
      setNote('');
    }
  }, [isOpen, readingDate, existingOnDate, editingSnapshot]);

  if (!isOpen) return null;

  const parseNum = (val: string): number | null => {
    const clean = val.replace(',', '.').trim();
    if (!clean) return null;
    const n = Number(clean);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const inferredMonth = inferConsumptionMonthFromDate(readingDate);
  const effectiveMonth = targetMonthOverride || inferredMonth;

  const elecVal = parseNum(electricityMeter);
  const gasVal = parseNum(gasMeter);
  const waterVal = parseNum(waterMeter);

  const elecDelta =
    elecVal !== null && prevMeterValues.electricity !== null
      ? Number((elecVal - prevMeterValues.electricity).toFixed(1))
      : null;
  const gasDelta =
    gasVal !== null && prevMeterValues.gas !== null
      ? Number((gasVal - prevMeterValues.gas).toFixed(1))
      : null;
  const waterDelta =
    waterVal !== null && prevMeterValues.water !== null
      ? Number((waterVal - prevMeterValues.water).toFixed(2))
      : null;

  const handleApplyScannedValue = (target: ResourceKey, value: number) => {
    if (target === 'electricity') setElectricityMeter(String(value));
    if (target === 'gas') setGasMeter(String(value));
    if (target === 'water') setWaterMeter(String(value));
    setScannerTarget(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(readingDate)) {
      setError('Bitte wähle ein gültiges Ablesedatum.');
      return;
    }

    if (elecVal === null && gasVal === null && waterVal === null) {
      setError('Bitte gib mindestens einen Zählerstand ein oder scanne ihn.');
      return;
    }

    if (
      (elecDelta !== null && elecDelta < 0) ||
      (gasDelta !== null && gasDelta < 0) ||
      (waterDelta !== null && waterDelta < 0)
    ) {
      setError(
        'Mindestens ein Zählerstand ist kleiner als die vorherige Ablesung. Bitte überprüfe die Eingaben.'
      );
      return;
    }

    const id = editingSnapshot?.id ?? existingOnDate?.id ?? `snap-${readingDate}`;

    onSaveSnapshot({
      id,
      readingDate,
      targetMonth:
        targetMonthOverride && targetMonthOverride !== inferredMonth
          ? targetMonthOverride
          : undefined,
      electricityMeter: elecVal,
      gasMeter: gasVal,
      waterMeter: waterVal,
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const renderDeltaBadge = (
    delta: number | null,
    prevVal: number | null,
    unit: string,
    decimals = 0
  ) => {
    if (prevVal === null) {
      return (
        <span className="text-[11px] text-slate-500">
          Erster Stand (Startwert)
        </span>
      );
    }
    if (delta === null) {
      return (
        <span className="text-[11px] text-slate-400 font-mono tabular-nums">
          Vorwert: {formatNumberDE(prevVal, decimals)} {unit}
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="text-[11px] text-red-600 font-medium font-mono tabular-nums">
          Kleiner als Vorwert ({formatNumberDE(prevVal, decimals)})
        </span>
      );
    }
    return (
      <span className="text-[11px] text-emerald-700 font-medium font-mono tabular-nums">
        Verbrauch: +{formatNumberDE(delta, decimals)} {unit} (Vorwert:{' '}
        {formatNumberDE(prevVal, decimals)})
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="entry-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {editingSnapshot ? 'Ablesung bearbeiten' : 'Zählerstand erfassen'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ablesung am Monatsanfang eintragen oder mit der Kamera scannen — der Monatsverbrauch wird automatisch berechnet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dialog schließen"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Date & Assigned Consumption Month */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reading-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Ablesedatum
              </label>
              <input
                id="reading-date"
                type="date"
                value={readingDate}
                onChange={(e) => setReadingDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="target-month"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {previousSnapshot
                  ? 'Berechnet Verbrauch für Monat'
                  : 'Startwert ab Datum'}
              </label>
              {previousSnapshot ? (
                <input
                  id="target-month"
                  type="month"
                  value={effectiveMonth}
                  onChange={(e) => setTargetMonthOverride(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-slate-900"
                />
              ) : (
                <div className="px-3 py-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg">
                  Erste Ablesung (Basiswert für den Folgemonat)
                </div>
              )}
            </div>
          </div>

          {previousSnapshot && (
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <span>
                Zeitraum: {formatDateDE(previousSnapshot.readingDate)} –{' '}
                {formatDateDE(readingDate)}
              </span>
              <span className="font-medium text-slate-900">
                Monat: {formatMonthLabel(effectiveMonth, true)}
              </span>
            </div>
          )}

          {!editingSnapshot && existingOnDate && (
            <div className="px-3.5 py-2 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg">
              Für den {formatDateDE(readingDate)} liegt bereits eine Ablesung vor. Beim Speichern wird sie aktualisiert.
            </div>
          )}

          {/* Quick Camera Scanner Bar or Active Scanner */}
          {scannerTarget !== null ? (
            <MeterScanner
              initialTarget={scannerTarget}
              onApply={handleApplyScannedValue}
              onClose={() => setScannerTarget(null)}
            />
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Handykamera-Scanner
                </div>
                <div className="text-[11px] text-slate-500">
                  Zähler abfotografieren — Wert wird direkt übernommen
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScannerTarget('auto')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Zähler scannen</span>
              </button>
            </div>
          )}

          {/* Meter Input Rows with Live Delta Preview & Direct Scan Trigger */}
          <div className="space-y-4">
            {/* Electricity */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="meter-elec"
                  className="text-xs font-medium text-slate-800 flex items-center gap-1.5"
                >
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                  <span>Stromzählerstand (kWh)</span>
                </label>
                {renderDeltaBadge(elecDelta, prevMeterValues.electricity, 'kWh', 1)}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="meter-elec"
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="z. B. 18430"
                  value={electricityMeter}
                  onChange={(e) => setElectricityMeter(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setScannerTarget('electricity')}
                  title="Stromzähler mit Kamera scannen"
                  aria-label="Stromzähler mit Kamera scannen"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shrink-0"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Scannen</span>
                </button>
              </div>
            </div>

            {/* Gas / Heating */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="meter-gas"
                  className="text-xs font-medium text-slate-800 flex items-center gap-1.5"
                >
                  <span className="w-2.5 h-2.5 rounded-xs bg-orange-600 inline-block" />
                  <span>Gas- / Wärmezählerstand ({tariffs.heatingUnit})</span>
                </label>
                {renderDeltaBadge(
                  gasDelta,
                  prevMeterValues.gas,
                  tariffs.heatingUnit,
                  1
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="meter-gas"
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="z. B. 46200"
                  value={gasMeter}
                  onChange={(e) => setGasMeter(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setScannerTarget('gas')}
                  title="Gaszähler mit Kamera scannen"
                  aria-label="Gaszähler mit Kamera scannen"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shrink-0"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Scannen</span>
                </button>
              </div>
            </div>

            {/* Water */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="meter-water"
                  className="text-xs font-medium text-slate-800 flex items-center gap-1.5"
                >
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
                  <span>Wasserzählerstand (m³)</span>
                </label>
                {renderDeltaBadge(waterDelta, prevMeterValues.water, 'm³', 2)}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="meter-water"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="z. B. 548,4"
                  value={waterMeter}
                  onChange={(e) => setWaterMeter(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setScannerTarget('water')}
                  title="Wasserzähler mit Kamera scannen"
                  aria-label="Wasserzähler mit Kamera scannen"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shrink-0"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Scannen</span>
                </button>
              </div>
            </div>
          </div>

          {/* Note */}
          <div>
            <label
              htmlFor="input-note"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notiz (optional)
            </label>
            <input
              id="input-note"
              type="text"
              maxLength={120}
              placeholder="z. B. Urlaub, Heizung entlüftet, Zählerwechsel..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              {editingSnapshot || existingOnDate
                ? 'Ablesung aktualisieren'
                : 'Ablesung speichern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
