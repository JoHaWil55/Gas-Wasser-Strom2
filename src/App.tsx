import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { ConsumptionCharts } from './components/ConsumptionCharts';
import { EntryModal } from './components/EntryModal';
import { KpiStrip } from './components/KpiStrip';
import { MonthlyTable } from './components/MonthlyTable';
import { TariffModal } from './components/TariffModal';
import {
  MeterSnapshot,
  MonthlyReading,
  ResourceKey,
  TariffSettings,
} from './types/consumption';
import {
  combineReadings,
  CsvImportResult,
  formatNumberDE,
  inferConsumptionMonthFromDate,
  loadManualReadingsFromStorage,
  loadSnapshotsFromStorage,
  loadTariffsFromStorage,
  SAMPLE_SNAPSHOTS,
  saveManualReadingsToStorage,
  saveSnapshotsToStorage,
  saveTariffsToStorage,
} from './utils/consumption';

export default function App() {
  const [snapshots, setSnapshots] = useState<MeterSnapshot[]>(() =>
    loadSnapshotsFromStorage()
  );
  const [manualReadings, setManualReadings] = useState<MonthlyReading[]>(() =>
    loadManualReadingsFromStorage()
  );
  const [tariffs, setTariffs] = useState<TariffSettings>(() =>
    loadTariffsFromStorage()
  );

  const readings = useMemo(
    () => combineReadings(snapshots, manualReadings),
    [snapshots, manualReadings]
  );

  // Determine available years sorted descending
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const r of readings) {
      const y = r.month.slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [readings]);

  const [selectedYear, setSelectedYear] = useState<string>(() => {
    const initial = combineReadings(
      loadSnapshotsFromStorage(),
      loadManualReadingsFromStorage()
    );
    const years = Array.from(
      new Set(initial.map((r) => r.month.slice(0, 4)))
    ).sort((a, b) => b.localeCompare(a));
    return years[0] ?? 'all';
  });

  const [activeResource, setActiveResource] = useState<'all' | ResourceKey>('all');
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [openScannerOnLaunch, setOpenScannerOnLaunch] = useState(false);
  const [editingSnapshot, setEditingSnapshot] = useState<MeterSnapshot | null>(
    null
  );
  const [isTariffModalOpen, setIsTariffModalOpen] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Sync to localStorage
  useEffect(() => {
    saveSnapshotsToStorage(snapshots);
  }, [snapshots]);

  useEffect(() => {
    saveManualReadingsToStorage(manualReadings);
  }, [manualReadings]);

  useEffect(() => {
    saveTariffsToStorage(tariffs);
  }, [tariffs]);

  // Keep selectedYear valid if user deletes entries
  useEffect(() => {
    if (
      selectedYear !== 'all' &&
      availableYears.length > 0 &&
      !availableYears.includes(selectedYear)
    ) {
      setSelectedYear(availableYears[0]);
    } else if (availableYears.length === 0 && selectedYear !== 'all') {
      setSelectedYear('all');
    }
  }, [availableYears, selectedYear]);

  const filteredReadings = useMemo(() => {
    if (selectedYear === 'all') return readings;
    return readings.filter((r) => r.month.startsWith(`${selectedYear}-`));
  }, [readings, selectedYear]);

  const selectedYearLabel =
    selectedYear === 'all' ? 'Alle Jahre' : selectedYear;

  // Suggest next 1st of month reading date
  const suggestedNextReadingDate = useMemo(() => {
    if (snapshots.length === 0) {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    }
    const sorted = [...snapshots].sort((a, b) =>
      a.readingDate.localeCompare(b.readingDate)
    );
    const last = sorted[sorted.length - 1].readingDate;
    const [y, m] = last.split('-').map(Number);
    if (m === 12) return `${y + 1}-01-01`;
    return `${y}-${String(m + 1).padStart(2, '0')}-01`;
  }, [snapshots]);

  const openModal = (withScanner = false, snapToEdit: MeterSnapshot | null = null) => {
    setEditingSnapshot(snapToEdit);
    setOpenScannerOnLaunch(withScanner);
    setIsEntryModalOpen(true);
  };

  const handleSaveSnapshot = (snap: MeterSnapshot) => {
    setSnapshots((prev) => {
      const idx = prev.findIndex(
        (s) => s.id === snap.id || s.readingDate === snap.readingDate
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = snap;
        return copy;
      }
      return [...prev, snap];
    });

    const targetMonth =
      snap.targetMonth || inferConsumptionMonthFromDate(snap.readingDate);
    const targetYear = targetMonth.slice(0, 4);
    if (selectedYear !== 'all' && selectedYear !== targetYear) {
      setSelectedYear(targetYear);
    }
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateManualReading = (entry: MonthlyReading) => {
    setManualReadings((prev) => {
      const idx = prev.findIndex((r) => r.month === entry.month);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = entry;
        return copy;
      }
      return [...prev, entry];
    });
  };

  const handleDeleteManualReading = (id: string) => {
    setManualReadings((prev) => prev.filter((r) => r.id !== id));
  };

  const handleImportReadings = ({
    importedSnapshots,
    importedManual,
  }: CsvImportResult) => {
    if (importedSnapshots.length > 0) {
      setSnapshots((prev) => {
        const byDate = new Map<string, MeterSnapshot>();
        for (const s of prev) byDate.set(s.readingDate, s);
        for (const s of importedSnapshots) byDate.set(s.readingDate, s);
        return Array.from(byDate.values()).sort((a, b) =>
          a.readingDate.localeCompare(b.readingDate)
        );
      });
    }
    if (importedManual.length > 0) {
      setManualReadings((prev) => {
        const byMonth = new Map<string, MonthlyReading>();
        for (const item of prev) byMonth.set(item.month, item);
        for (const item of importedManual) byMonth.set(item.month, item);
        return Array.from(byMonth.values()).sort((a, b) =>
          a.month.localeCompare(b.month)
        );
      });
    }
  };

  const handleLoadSampleData = () => {
    setSnapshots(SAMPLE_SNAPSHOTS);
    setManualReadings([]);
    setSelectedYear('2026');
    setConfirmClearAll(false);
  };

  const handleClearAllData = () => {
    setSnapshots([]);
    setManualReadings([]);
    setSelectedYear('all');
    setConfirmClearAll(false);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#uebersicht"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('uebersicht');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Verbrauchsmonitor
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Hauptnavigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#uebersicht"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('uebersicht');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Übersicht
            </a>
            <a
              href="#diagramme"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('diagramme');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Diagramme
            </a>
            <a
              href="#monatstabelle"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('monatstabelle');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Monatstabelle
            </a>
            <button
              type="button"
              onClick={() => setIsTariffModalOpen(true)}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Tarife
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openModal(false, null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Zählerstand erfassen</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="uebersicht"
        className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8 space-y-6"
      >
        {/* Workspace Toolbar: Title + Year Filter + Camera & Data Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
              Energie- und Wasserverbrauch
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{snapshots.length} Ablesungen</span>
              <span aria-hidden="true">·</span>
              <span>{readings.length} berechnete Monate</span>
              <span aria-hidden="true">·</span>
              <span>
                Tarife: Strom {formatNumberDE(tariffs.electricityPricePerKwh, 2)} €/kWh, Gas{' '}
                {formatNumberDE(tariffs.gasPricePerUnit, 2)} €/{tariffs.heatingUnit}, Wasser{' '}
                {formatNumberDE(tariffs.waterPricePerM3, 2)} €/m³
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Year Selector */}
            {availableYears.length > 0 && (
              <div
                className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg"
                role="group"
                aria-label="Jahr auswählen"
              >
                <button
                  type="button"
                  onClick={() => setSelectedYear('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedYear === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Alle Jahre
                </button>
                {availableYears.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setSelectedYear(y)}
                    className={`px-3 py-1.5 text-xs font-medium font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedYear === y
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {y}
                  </button>
                ))}
              </div>
            )}

            {/* 1-tap Camera Scan in Workspace Toolbar */}
            <button
              type="button"
              onClick={() => openModal(true, null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-slate-600" />
              <span>Zähler scannen</span>
            </button>

            {/* Tariffs button */}
            <button
              type="button"
              onClick={() => setIsTariffModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>Tarife</span>
            </button>

            {/* Sample Data / Clear Data Control */}
            {snapshots.length === 0 && manualReadings.length === 0 ? (
              <button
                type="button"
                onClick={handleLoadSampleData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Beispieldaten laden</span>
              </button>
            ) : confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-50 border border-red-200 rounded-lg text-xs">
                <span className="text-red-800 font-medium">
                  Alle Daten löschen?
                </span>
                <button
                  type="button"
                  onClick={handleClearAllData}
                  className="px-2 py-0.5 bg-red-600 text-white rounded hover:bg-red-700 font-medium"
                >
                  Ja
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2 py-0.5 bg-white text-slate-700 border border-slate-200 rounded hover:bg-slate-50"
                >
                  Nein
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 hover:bg-red-50/50 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Daten leeren</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <KpiStrip
          readings={filteredReadings}
          tariffs={tariffs}
          selectedYearLabel={selectedYearLabel}
        />

        {/* Graphical Charts */}
        <ConsumptionCharts
          readings={filteredReadings}
          allReadings={readings}
          tariffs={tariffs}
          selectedYear={selectedYear}
          activeResource={activeResource}
          onResourceChange={setActiveResource}
          onAddFirstClick={() => openModal(false, null)}
        />

        {/* Editable Monthly Table & Snapshots Tab */}
        <MonthlyTable
          readings={filteredReadings}
          allReadings={readings}
          snapshots={snapshots}
          tariffs={tariffs}
          selectedYearLabel={selectedYearLabel}
          onUpdateManualReading={handleUpdateManualReading}
          onDeleteManualReading={handleDeleteManualReading}
          onEditSnapshot={(snap) => openModal(false, snap)}
          onDeleteSnapshot={handleDeleteSnapshot}
          onImportReadings={handleImportReadings}
          onOpenNewModal={(withScanner) => openModal(Boolean(withScanner), null)}
        />
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Verbrauchsmonitor · Zählerstände werden lokal im Browser gespeichert und automatisch in Monatsverbräuche umgerechnet.
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsTariffModalOpen(true)}
              className="hover:text-slate-900 underline-offset-2 hover:underline"
            >
              Tarife konfigurieren
            </button>
            <button
              type="button"
              onClick={handleLoadSampleData}
              className="hover:text-slate-900 underline-offset-2 hover:underline"
            >
              Beispieldaten wiederherstellen
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <EntryModal
        isOpen={isEntryModalOpen}
        onClose={() => {
          setIsEntryModalOpen(false);
          setEditingSnapshot(null);
          setOpenScannerOnLaunch(false);
        }}
        onSaveSnapshot={handleSaveSnapshot}
        existingSnapshots={snapshots}
        editingSnapshot={editingSnapshot}
        tariffs={tariffs}
        defaultReadingDate={suggestedNextReadingDate}
        openScannerOnLaunch={openScannerOnLaunch}
      />

      <TariffModal
        isOpen={isTariffModalOpen}
        onClose={() => setIsTariffModalOpen(false)}
        tariffs={tariffs}
        onSave={setTariffs}
      />
    </div>
  );
}
