import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Camera,
  Check,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MeterSnapshot,
  MonthlyReading,
  SortDirection,
  SortField,
  TariffSettings,
} from '../types/consumption';
import {
  calculateMonthlyCost,
  createSnapshotTemplateCsv,
  CsvImportResult,
  exportReadingsToCsv,
  exportSnapshotsToCsv,
  formatCurrencyDE,
  formatDateDE,
  formatMonthLabel,
  formatNumberDE,
  inferConsumptionMonthFromDate,
  parseCsvImport,
} from '../utils/consumption';

type TableTab = 'monthly' | 'snapshots';

interface MonthlyTableProps {
  readings: MonthlyReading[];
  allReadings: MonthlyReading[];
  snapshots: MeterSnapshot[];
  tariffs: TariffSettings;
  selectedYearLabel: string;
  onUpdateManualReading: (reading: MonthlyReading) => void;
  onDeleteManualReading: (id: string) => void;
  onEditSnapshot: (snapshot: MeterSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onImportReadings: (result: CsvImportResult) => void;
  onOpenNewModal: (withScanner?: boolean) => void;
}

export const MonthlyTable: React.FC<MonthlyTableProps> = ({
  readings,
  allReadings,
  snapshots,
  tariffs,
  selectedYearLabel,
  onUpdateManualReading,
  onDeleteManualReading,
  onEditSnapshot,
  onDeleteSnapshot,
  onImportReadings,
  onOpenNewModal,
}) => {
  const [activeTab, setActiveTab] = useState<TableTab>('monthly');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('month');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  // Inline row editing state (for manual rows)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftElec, setDraftElec] = useState('');
  const [draftGas, setDraftGas] = useState('');
  const [draftWater, setDraftWater] = useState('');
  const [draftNote, setDraftNote] = useState('');

  // Inline delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // CSV import feedback
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const enriched = readings.map((r) => ({
      reading: r,
      cost: calculateMonthlyCost(r, tariffs),
      monthLabel: formatMonthLabel(r.month, true),
    }));

    const filtered = q
      ? enriched.filter(
          (item) =>
            item.reading.month.includes(q) ||
            item.monthLabel.toLowerCase().includes(q) ||
            (item.reading.note ?? '').toLowerCase().includes(q)
        )
      : enriched;

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'month':
          cmp = a.reading.month.localeCompare(b.reading.month);
          break;
        case 'electricityKwh':
          cmp = a.reading.electricityKwh - b.reading.electricityKwh;
          break;
        case 'gasValue':
          cmp = a.reading.gasValue - b.reading.gasValue;
          break;
        case 'waterM3':
          cmp = a.reading.waterM3 - b.reading.waterM3;
          break;
        case 'totalCost':
          cmp = a.cost.totalCost - b.cost.totalCost;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [readings, tariffs, searchQuery, sortField, sortDir]);

  const sortedSnapshots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...snapshots].sort((a, b) =>
      b.readingDate.localeCompare(a.readingDate)
    );
    if (!q) return sorted;
    return sorted.filter(
      (s) =>
        s.readingDate.includes(q) ||
        formatDateDE(s.readingDate).includes(q) ||
        (s.note ?? '').toLowerCase().includes(q)
    );
  }, [snapshots, searchQuery]);

  const totals = useMemo(() => {
    const count = rows.length;
    const electricity = rows.reduce((s, r) => s + r.reading.electricityKwh, 0);
    const gas = rows.reduce((s, r) => s + r.reading.gasValue, 0);
    const water = rows.reduce((s, r) => s + r.reading.waterM3, 0);
    const cost = rows.reduce((s, r) => s + r.cost.totalCost, 0);
    return { count, electricity, gas, water, cost };
  }, [rows]);

  const startInlineEdit = (r: MonthlyReading) => {
    if (r.source === 'meter' && r.snapshotId) {
      const snap = snapshots.find((s) => s.id === r.snapshotId);
      if (snap) {
        onEditSnapshot(snap);
        return;
      }
    }
    setConfirmDeleteId(null);
    setEditingId(r.id);
    setDraftElec(String(r.electricityKwh));
    setDraftGas(String(r.gasValue));
    setDraftWater(String(r.waterM3));
    setDraftNote(r.note ?? '');
  };

  const saveInlineEdit = (original: MonthlyReading) => {
    const parseVal = (raw: string, fallback: number) => {
      const normalized = raw.replace(',', '.').trim();
      const num = Number(normalized);
      return Number.isFinite(num) && num >= 0 ? num : fallback;
    };

    onUpdateManualReading({
      ...original,
      electricityKwh: parseVal(draftElec, original.electricityKwh),
      gasValue: parseVal(draftGas, original.gasValue),
      waterM3: parseVal(draftWater, original.waterM3),
      note: draftNote.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
  };

  const downloadCsvString = (csv: string, filename: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (activeTab === 'snapshots') {
      const csv = exportSnapshotsToCsv(snapshots, tariffs);
      downloadCsvString(csv, `ablesungen_${today}.csv`);
    } else {
      const csv = exportReadingsToCsv(allReadings, tariffs);
      downloadCsvString(csv, `verbrauchsdaten_${today}.csv`);
    }
  };

  const handleDownloadSnapshotTemplate = () => {
    const csv = createSnapshotTemplateCsv(tariffs);
    downloadCsvString(csv, 'vorlage_ablesungen.csv');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseCsvImport(text);
      const totalImported =
        result.importedSnapshots.length + result.importedManual.length;

      if (totalImported === 0) {
        setImportFeedback({
          type: 'error',
          message:
            result.errors[0] ??
            'Keine gültigen Monatswerte oder Ablesungen in der CSV-Datei gefunden.',
        });
      } else {
        onImportReadings(result);
        const parts: string[] = [];
        if (result.importedSnapshots.length > 0) {
          parts.push(`${result.importedSnapshots.length} Ablesungen`);
          setActiveTab('snapshots');
        }
        if (result.importedManual.length > 0) {
          parts.push(`${result.importedManual.length} Monatsverbräuche`);
        }
        setImportFeedback({
          type: 'success',
          message: `${parts.join(' und ')} erfolgreich importiert${result.errors.length > 0 ? ` (${result.errors.length} Zeilen übersprungen)` : ''}.`,
        });
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  return (
    <section
      id="monatstabelle"
      aria-label="Monatliche Verbrauchstabelle und Zählerstände"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Table Header Bar */}
      <div className="p-6 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Tab Switcher */}
          <div
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start"
            role="tablist"
            aria-label="Tabellenansicht"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'monthly'}
              onClick={() => setActiveTab('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'monthly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monatsverbrauch ({rows.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'snapshots'}
              onClick={() => setActiveTab('snapshots')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'snapshots'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ablesungen / Zählerstände ({snapshots.length})
            </button>
          </div>

          <div className="text-xs text-slate-500">
            {activeTab === 'monthly'
              ? `${selectedYearLabel} · Automatisch aus Zählerständen berechnet`
              : 'Chronologische Ablesungen am Monatsanfang'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'monthly'
                  ? 'Monat oder Notiz suchen...'
                  : 'Datum oder Notiz suchen...'
              }
              aria-label="Tabelle durchsuchen"
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-400 w-52"
            />
          </div>

          {/* Import CSV */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV importieren</span>
          </button>

          {/* CSV Template */}
          <button
            type="button"
            onClick={handleDownloadSnapshotTemplate}
            title="Beispiel-CSV für Ablesungen herunterladen"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV-Vorlage</span>
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={
              activeTab === 'snapshots'
                ? snapshots.length === 0
                : allReadings.length === 0
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV exportieren</span>
          </button>

          {/* Camera Scan CTA */}
          <button
            type="button"
            onClick={() => onOpenNewModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5 text-slate-500" />
            <span>Per Kamera scannen</span>
          </button>

          {/* Add Snapshot Entry */}
          <button
            type="button"
            onClick={() => onOpenNewModal(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ablesung erfassen</span>
          </button>
        </div>
      </div>

      {/* Baseline Notice when exactly 1 snapshot exists */}
      {snapshots.length === 1 && allReadings.length === 0 && (
        <div className="px-6 py-3 text-xs bg-slate-50 border-b border-slate-200 text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <span>
            Start-Zählerstand vom {formatDateDE(snapshots[0].readingDate)} ist gespeichert. Sobald du Anfang des nächsten Monats die nächste Ablesung erfasst, erscheint hier automatisch dein erster Monatsverbrauch.
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('snapshots')}
            className="font-medium text-slate-900 underline underline-offset-2"
          >
            Startwert ansehen
          </button>
        </div>
      )}

      {/* Optional Import Feedback Banner */}
      {importFeedback && (
        <div
          className={`px-6 py-2.5 text-xs flex items-center justify-between gap-4 border-b ${
            importFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-red-50 text-red-900 border-red-200'
          }`}
        >
          <span>{importFeedback.message}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="p-1 hover:opacity-70"
            aria-label="Hinweis schließen"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'monthly' ? (
        /* TAB 1: Calculated Monthly Consumption Table */
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 pl-6 pr-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('month')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900"
                  >
                    <span>Verbrauchsmonat</span>
                    {renderSortIcon('month')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('electricityKwh')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Strom (kWh)</span>
                    {renderSortIcon('electricityKwh')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('gasValue')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Gas &amp; Wärme ({tariffs.heatingUnit})</span>
                    {renderSortIcon('gasValue')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('waterM3')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Wasser (m³)</span>
                    {renderSortIcon('waterM3')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('totalCost')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Kosten (geschätzt)</span>
                    {renderSortIcon('totalCost')}
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Notiz</th>
                <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                  Aktionen
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 px-6 text-center text-slate-500 text-sm"
                  >
                    {searchQuery
                      ? `Keine Monate passend zu „${searchQuery}“ gefunden.`
                      : 'Noch keine berechneten Monatsverbräuche vorhanden. Erfasse zwei aufeinanderfolgende Zählerstände, z. B. am Monatsanfang.'}
                  </td>
                </tr>
              ) : (
                rows.map(({ reading, cost, monthLabel }) => {
                  const isEditing = editingId === reading.id;
                  const isConfirmingDelete = confirmDeleteId === reading.id;
                  const deleteTargetId =
                    reading.source === 'meter' && reading.snapshotId
                      ? reading.snapshotId
                      : reading.id;

                  return (
                    <tr
                      key={reading.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Month & Reading Interval */}
                      <td className="py-2.5 pl-6 pr-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {monthLabel}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {reading.periodStartDate && reading.periodEndDate
                            ? `${formatDateDE(reading.periodStartDate)} – ${formatDateDE(reading.periodEndDate)}`
                            : `${reading.month} · Manuell`}
                        </div>
                      </td>

                      {/* Electricity */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={draftElec}
                            onChange={(e) => setDraftElec(e.target.value)}
                            aria-label="Strom in kWh"
                            className="w-24 text-right px-2 py-1 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900 bg-white"
                          />
                        ) : (
                          <div>
                            <div className="text-slate-900">
                              {formatNumberDE(reading.electricityKwh, 0)}
                            </div>
                            {reading.electricityMeterStart != null &&
                              reading.electricityMeterEnd != null && (
                                <div className="text-[10px] text-slate-400">
                                  {formatNumberDE(reading.electricityMeterStart, 0)} →{' '}
                                  {formatNumberDE(reading.electricityMeterEnd, 0)}
                                </div>
                              )}
                          </div>
                        )}
                      </td>

                      {/* Gas / Heating */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={draftGas}
                            onChange={(e) => setDraftGas(e.target.value)}
                            aria-label={`Gas & Wärme in ${tariffs.heatingUnit}`}
                            className="w-24 text-right px-2 py-1 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900 bg-white"
                          />
                        ) : (
                          <div>
                            <div className="text-slate-900">
                              {formatNumberDE(reading.gasValue, 0)}
                            </div>
                            {reading.gasMeterStart != null &&
                              reading.gasMeterEnd != null && (
                                <div className="text-[10px] text-slate-400">
                                  {formatNumberDE(reading.gasMeterStart, 0)} →{' '}
                                  {formatNumberDE(reading.gasMeterEnd, 0)}
                                </div>
                              )}
                          </div>
                        )}
                      </td>

                      {/* Water */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={draftWater}
                            onChange={(e) => setDraftWater(e.target.value)}
                            aria-label="Wasser in m³"
                            className="w-20 text-right px-2 py-1 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900 bg-white"
                          />
                        ) : (
                          <div>
                            <div className="text-slate-900">
                              {formatNumberDE(reading.waterM3, 1)}
                            </div>
                            {reading.waterMeterStart != null &&
                              reading.waterMeterEnd != null && (
                                <div className="text-[10px] text-slate-400">
                                  {formatNumberDE(reading.waterMeterStart, 1)} →{' '}
                                  {formatNumberDE(reading.waterMeterEnd, 1)}
                                </div>
                              )}
                          </div>
                        )}
                      </td>

                      {/* Estimated Cost */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                        {formatCurrencyDE(cost.totalCost)}
                      </td>

                      {/* Note */}
                      <td className="py-2.5 px-3 max-w-[200px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Notiz..."
                            aria-label="Notiz"
                            className="w-full px-2 py-1 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900 bg-white"
                          />
                        ) : reading.note ? (
                          <span
                            className="block truncate text-xs text-slate-500"
                            title={reading.note}
                          >
                            {reading.note}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>

                      {/* Row Actions */}
                      <td className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveInlineEdit(reading)}
                              title="Speichern"
                              aria-label="Änderungen speichern"
                              className="p-1.5 rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              title="Abbrechen"
                              aria-label="Bearbeitung abbrechen"
                              className="p-1.5 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <span className="text-slate-600">Löschen?</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (reading.source === 'meter' && reading.snapshotId) {
                                  onDeleteSnapshot(deleteTargetId);
                                } else {
                                  onDeleteManualReading(deleteTargetId);
                                }
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700 font-medium"
                            >
                              Ja
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium"
                            >
                              Nein
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startInlineEdit(reading)}
                              title={
                                reading.source === 'meter'
                                  ? 'Zählerstand bearbeiten'
                                  : 'Zeile bearbeiten'
                              }
                              aria-label={`${monthLabel} bearbeiten`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(reading.id)}
                              title="Eintrag löschen"
                              aria-label={`${monthLabel} löschen`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Summary Footer */}
            {rows.length > 0 && (
              <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-medium text-slate-700">
                <tr>
                  <td className="py-3 pl-6 pr-3 whitespace-nowrap">
                    Summe ({totals.count}{' '}
                    {totals.count === 1 ? 'Monat' : 'Monate'})
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatNumberDE(totals.electricity, 0)} kWh
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatNumberDE(totals.gas, 0)} {tariffs.heatingUnit}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatNumberDE(totals.water, 1)} m³
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatCurrencyDE(totals.cost)}
                  </td>
                  <td
                    colSpan={2}
                    className="py-3 px-3 pr-6 text-right text-slate-500 font-mono tabular-nums whitespace-nowrap"
                  >
                    Ø {formatCurrencyDE(totals.cost / totals.count)} / Monat
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        /* TAB 2: Raw Meter Reading Snapshots */
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 pl-6 pr-3 whitespace-nowrap">Ablesedatum</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  Zugeordneter Monat
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Stromstand (kWh)
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Gasstand ({tariffs.heatingUnit})
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  Wasserstand (m³)
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Notiz</th>
                <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                  Aktionen
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedSnapshots.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-6 text-center text-slate-600 text-sm"
                  >
                    <div className="max-w-lg mx-auto space-y-3">
                      <p className="font-medium text-slate-900">
                        Noch keine Zählerstände (Ablesungen) gespeichert
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {allReadings.length > 0
                          ? 'Deine Tabelle enthält aktuell nur direkte Monatsverbräuche ohne Zählerstände. '
                          : ''}
                        Damit Ablesungen hier erscheinen und der Verbrauch automatisch berechnet wird, erfasse Zählerstände über „Ablesung erfassen“ oder importiere eine CSV-Datei mit Ablesedatum (TT.MM.JJJJ oder JJJJ-MM-TT) und den Zählerständen.
                      </p>
                      <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleDownloadSnapshotTemplate}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          <span>CSV-Vorlage (Ablesungen)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenNewModal(false)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Erste Ablesung erfassen</span>
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                sortedSnapshots.map((snap, idx) => {
                  const isOldest = idx === sortedSnapshots.length - 1;
                  const assignedMonth =
                    snap.targetMonth ||
                    inferConsumptionMonthFromDate(snap.readingDate);
                  const isConfirmingDelete = confirmDeleteId === snap.id;

                  return (
                    <tr
                      key={snap.id}
                      className="hover:bg-slate-50/80 transition-colors h-11"
                    >
                      <td className="py-2.5 pl-6 pr-3 font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatDateDE(snap.readingDate)}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {isOldest
                          ? 'Start-Basiswert'
                          : formatMonthLabel(assignedMonth, true)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {snap.electricityMeter != null
                          ? formatNumberDE(snap.electricityMeter, 1)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {snap.gasMeter != null
                          ? formatNumberDE(snap.gasMeter, 1)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {snap.waterMeter != null
                          ? formatNumberDE(snap.waterMeter, 2)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 max-w-[200px]">
                        {snap.note ? (
                          <span
                            className="block truncate text-xs text-slate-500"
                            title={snap.note}
                          >
                            {snap.note}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <span className="text-slate-600">Löschen?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSnapshot(snap.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700 font-medium"
                            >
                              Ja
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium"
                            >
                              Nein
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditSnapshot(snap)}
                              title="Ablesung bearbeiten"
                              aria-label={`Ablesung vom ${formatDateDE(snap.readingDate)} bearbeiten`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(snap.id)}
                              title="Ablesung löschen"
                              aria-label={`Ablesung vom ${formatDateDE(snap.readingDate)} löschen`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
