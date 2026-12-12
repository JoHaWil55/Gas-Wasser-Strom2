import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import {
  ChartMode,
  ChartStyle,
  MonthlyReading,
  ResourceKey,
  TariffSettings,
} from '../types/consumption';
import {
  calculateMonthlyCost,
  formatCurrencyDE,
  formatMonthLabel,
  formatMonthShortOnly,
  formatNumberDE,
} from '../utils/consumption';

interface ConsumptionChartsProps {
  readings: MonthlyReading[];
  allReadings: MonthlyReading[];
  tariffs: TariffSettings;
  selectedYear: string; // 'all' or YYYY
  activeResource: 'all' | ResourceKey;
  onResourceChange: (resource: 'all' | ResourceKey) => void;
  onAddFirstClick: () => void;
}

const RESOURCE_META = {
  electricity: {
    label: 'Strom',
    color: '#D97706', // Amber 600
    bgClass: 'bg-amber-600',
  },
  gas: {
    label: 'Gas & Wärme',
    color: '#EA580C', // Orange 600
    bgClass: 'bg-orange-600',
  },
  water: {
    label: 'Wasser',
    color: '#0284C7', // Sky 600
    bgClass: 'bg-sky-600',
  },
} as const;

export const ConsumptionCharts: React.FC<ConsumptionChartsProps> = ({
  readings,
  allReadings,
  tariffs,
  selectedYear,
  activeResource,
  onResourceChange,
  onAddFirstClick,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('consumption');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('bar');
  const [comparePrevYear, setComparePrevYear] = useState<boolean>(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const sorted = useMemo(
    () => [...readings].sort((a, b) => a.month.localeCompare(b.month)),
    [readings]
  );

  // Previous year readings lookup by month-number (01..12) when a single year is selected
  const prevYearNumber =
    selectedYear !== 'all' ? String(Number(selectedYear) - 1) : null;

  const prevYearByMonthNum = useMemo(() => {
    const map = new Map<string, MonthlyReading>();
    if (!prevYearNumber) return map;
    for (const r of allReadings) {
      if (r.month.startsWith(`${prevYearNumber}-`)) {
        const mNum = r.month.slice(5, 7);
        map.set(mNum, r);
      }
    }
    return map;
  }, [allReadings, prevYearNumber]);

  const hasPrevYearData = prevYearByMonthNum.size > 0;

  // Build chart data points
  const chartData = useMemo(() => {
    return sorted.map((r) => {
      const cost = calculateMonthlyCost(r, tariffs);
      const mNum = r.month.slice(5, 7);
      const prevReading = prevYearByMonthNum.get(mNum);
      const prevCost = prevReading
        ? calculateMonthlyCost(prevReading, tariffs)
        : null;

      return {
        reading: r,
        label:
          selectedYear === 'all'
            ? `${formatMonthShortOnly(r.month)} ${r.month.slice(2, 4)}`
            : formatMonthShortOnly(r.month),
        fullLabel: formatMonthLabel(r.month, true),
        electricity:
          chartMode === 'cost' ? cost.electricityCost : r.electricityKwh,
        gas: chartMode === 'cost' ? cost.gasCost : r.gasValue,
        water: chartMode === 'cost' ? cost.waterCost : r.waterM3,
        totalCost: cost.totalCost,
        prevElectricity: prevReading
          ? chartMode === 'cost'
            ? prevCost!.electricityCost
            : prevReading.electricityKwh
          : null,
        prevGas: prevReading
          ? chartMode === 'cost'
            ? prevCost!.gasCost
            : prevReading.gasValue
          : null,
        prevWater: prevReading
          ? chartMode === 'cost'
            ? prevCost!.waterCost
            : prevReading.waterM3
          : null,
        prevTotalCost: prevCost ? prevCost.totalCost : null,
      };
    });
  }, [sorted, tariffs, chartMode, prevYearByMonthNum, selectedYear]);

  // Cost distribution totals for secondary panel
  const distribution = useMemo(() => {
    let elecCost = 0;
    let gasCost = 0;
    let waterCost = 0;
    for (const r of sorted) {
      const c = calculateMonthlyCost(r, tariffs);
      elecCost += c.electricityCost;
      gasCost += c.gasCost;
      waterCost += c.waterCost;
    }
    const total = elecCost + gasCost + waterCost;
    return {
      elecCost,
      gasCost,
      waterCost,
      total,
      items: [
        {
          key: 'electricity' as const,
          label: 'Strom',
          value: elecCost,
          pct: total > 0 ? (elecCost / total) * 100 : 0,
          color: RESOURCE_META.electricity.color,
        },
        {
          key: 'gas' as const,
          label: 'Gas & Wärme',
          value: gasCost,
          pct: total > 0 ? (gasCost / total) * 100 : 0,
          color: RESOURCE_META.gas.color,
        },
        {
          key: 'water' as const,
          label: 'Wasser',
          value: waterCost,
          pct: total > 0 ? (waterCost / total) * 100 : 0,
          color: RESOURCE_META.water.color,
        },
      ],
    };
  }, [sorted, tariffs]);

  // Quarterly breakdown (Q1..Q4)
  const quarters = useMemo(() => {
    const q = [
      { id: 'Q1', label: 'Q1 (Jan–Mär)', cost: 0, months: 0 },
      { id: 'Q2', label: 'Q2 (Apr–Jun)', cost: 0, months: 0 },
      { id: 'Q3', label: 'Q3 (Jul–Sep)', cost: 0, months: 0 },
      { id: 'Q4', label: 'Q4 (Okt–Dez)', cost: 0, months: 0 },
    ];
    for (const r of sorted) {
      const m = Number(r.month.slice(5, 7));
      const idx = Math.min(3, Math.max(0, Math.floor((m - 1) / 3)));
      const c = calculateMonthlyCost(r, tariffs);
      if (activeResource === 'electricity') q[idx].cost += c.electricityCost;
      else if (activeResource === 'gas') q[idx].cost += c.gasCost;
      else if (activeResource === 'water') q[idx].cost += c.waterCost;
      else q[idx].cost += c.totalCost;
      q[idx].months += 1;
    }
    const maxQ = Math.max(...q.map((x) => x.cost), 1);
    return q.map((item) => ({ ...item, ratio: (item.cost / maxQ) * 100 }));
  }, [sorted, tariffs, activeResource]);

  // Chart SVG dimensions & scales
  const svgWidth = 820;
  const svgHeight = 320;
  const padLeft = 58;
  const padRight = chartMode === 'consumption' && activeResource === 'all' ? 54 : 24;
  const padTop = 22;
  const padBottom = 42;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const isDualAxis = chartMode === 'consumption' && activeResource === 'all';
  const isStackedCost = chartMode === 'cost' && activeResource === 'all' && chartStyle === 'bar';

  // Compute Left & Right Y-Axis maximums cleanly
  const { leftMax, rightMax, avgValue } = useMemo(() => {
    if (chartData.length === 0) {
      return { leftMax: 100, rightMax: 20, avgValue: null };
    }

    if (isDualAxis) {
      const maxEnergy = Math.max(
        ...chartData.map((d) => Math.max(d.electricity, d.gas)),
        10
      );
      const maxWater = Math.max(...chartData.map((d) => d.water), 5);
      return {
        leftMax: niceCeil(maxEnergy * 1.12),
        rightMax: niceCeil(maxWater * 1.18),
        avgValue: null,
      };
    }

    if (chartMode === 'cost' && activeResource === 'all') {
      const maxCost = Math.max(
        ...chartData.map((d) => {
          const base =
            chartStyle === 'bar'
              ? d.totalCost
              : Math.max(d.electricity, d.gas, d.water);
          const prev =
            comparePrevYear && d.prevTotalCost != null && chartStyle === 'bar'
              ? d.prevTotalCost
              : 0;
          return Math.max(base, prev);
        }),
        20
      );
      const avg =
        chartStyle === 'bar'
          ? chartData.reduce((s, d) => s + d.totalCost, 0) / chartData.length
          : null;
      return { leftMax: niceCeil(maxCost * 1.12), rightMax: 10, avgValue: avg };
    }

    // Single resource (either consumption or cost)
    const vals = chartData.map((d) => {
      const curr =
        activeResource === 'electricity'
          ? d.electricity
          : activeResource === 'gas'
            ? d.gas
            : d.water;
      const prev = comparePrevYear
        ? activeResource === 'electricity'
          ? d.prevElectricity
          : activeResource === 'gas'
            ? d.prevGas
            : d.prevWater
        : null;
      return Math.max(curr, prev ?? 0);
    });
    const currOnly = chartData.map((d) =>
      activeResource === 'electricity'
        ? d.electricity
        : activeResource === 'gas'
          ? d.gas
          : d.water
    );
    const maxV = Math.max(...vals, 5);
    const avg = currOnly.reduce((s, v) => s + v, 0) / currOnly.length;
    return { leftMax: niceCeil(maxV * 1.14), rightMax: 10, avgValue: avg };
  }, [chartData, isDualAxis, chartMode, activeResource, chartStyle, comparePrevYear]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const n = chartData.length;
  const stepX = n > 0 ? plotW / n : plotW;
  const xCenter = (i: number) => padLeft + stepX * i + stepX / 2;
  const yLeft = (val: number) => padTop + plotH - (val / leftMax) * plotH;
  const yRight = (val: number) => padTop + plotH - (val / rightMax) * plotH;

  const leftUnitLabel =
    chartMode === 'cost'
      ? '€'
      : activeResource === 'water'
        ? 'm³'
        : activeResource === 'gas'
          ? tariffs.heatingUnit
          : 'kWh';

  const hoveredItem = hoveredIdx !== null ? chartData[hoveredIdx] : null;

  // Empty State
  if (chartData.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="max-w-md mx-auto space-y-3">
          <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
            <BarChart3 className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            Noch keine Verbrauchsdaten für {selectedYear === 'all' ? 'diese Auswahl' : selectedYear}
          </h2>
          <p className="text-sm text-slate-500">
            Sobald du mindestens einen Monat erfasst hast, erscheinen hier der monatliche Verlauf, der Durchschnitt und die Kostenverteilung.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onAddFirstClick}
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              Ersten Monat erfassen
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="diagramme"
      aria-label="Grafische Verbrauchsauswertung"
      className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
    >
      {/* Primary Monthly Chart */}
      <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monatlicher Verlauf
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {chartMode === 'cost'
                ? 'Geschätzte Monatskosten inklusive Grundpreise in Euro'
                : isDualAxis
                  ? `Strom (kWh) & Gas (${tariffs.heatingUnit}) links · Wasser (m³) rechts`
                  : `Monatswerte mit Durchschnittslinie (${leftUnitLabel})`}
            </p>
          </div>

          {/* Chart Toolbar Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Resource segmented buttons */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
              role="group"
              aria-label="Medium auswählen"
            >
              {(
                [
                  { id: 'all', label: 'Alle' },
                  { id: 'electricity', label: 'Strom' },
                  { id: 'gas', label: 'Gas' },
                  { id: 'water', label: 'Wasser' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onResourceChange(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeResource === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Mode toggle: Verbrauch vs Kosten */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
              role="group"
              aria-label="Darstellungsgröße"
            >
              <button
                type="button"
                onClick={() => setChartMode('consumption')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'consumption'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Verbrauch
              </button>
              <button
                type="button"
                onClick={() => setChartMode('cost')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'cost'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kosten (€)
              </button>
            </div>

            {/* Chart Style: Bar vs Line */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
              role="group"
              aria-label="Diagrammtyp"
            >
              <button
                type="button"
                onClick={() => setChartStyle('bar')}
                title="Balkendiagramm"
                aria-label="Balkendiagramm"
                className={`p-1.5 rounded-md transition-colors ${
                  chartStyle === 'bar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setChartStyle('line')}
                title="Liniendiagramm"
                aria-label="Liniendiagramm"
                className={`p-1.5 rounded-md transition-colors ${
                  chartStyle === 'line'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Legend & Optional YoY Compare Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            {(activeResource === 'all' || activeResource === 'electricity') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                <span>Strom ({chartMode === 'cost' ? '€' : 'kWh'})</span>
              </span>
            )}
            {(activeResource === 'all' || activeResource === 'gas') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-orange-600 inline-block" />
                <span>
                  Gas &amp; Wärme ({chartMode === 'cost' ? '€' : tariffs.heatingUnit})
                </span>
              </span>
            )}
            {(activeResource === 'all' || activeResource === 'water') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
                <span>
                  Wasser ({chartMode === 'cost' ? '€' : 'm³'}
                  {isDualAxis ? ' · rechte Achse' : ''})
                </span>
              </span>
            )}
            {avgValue !== null && (
              <span className="inline-flex items-center gap-1.5 text-slate-500 font-mono tabular-nums">
                <span className="w-4 border-t border-dashed border-slate-500 inline-block" />
                <span>
                  Ø{' '}
                  {chartMode === 'cost'
                    ? formatCurrencyDE(avgValue)
                    : `${formatNumberDE(avgValue, activeResource === 'water' ? 1 : 0)} ${leftUnitLabel}`}
                </span>
              </span>
            )}
          </div>

          {hasPrevYearData &&
            (activeResource !== 'all' || isStackedCost) && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={comparePrevYear}
                  onChange={(e) => setComparePrevYear(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>Vorjahr ({prevYearNumber}) einblenden</span>
              </label>
            )}
        </div>

        {/* SVG Chart Container */}
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label="Monatliches Verbrauchsdiagramm"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Horizontal Gridlines & Left Y-Axis */}
            {yTicks.map((t) => {
              const val = leftMax * t;
              const y = padTop + plotH - t * plotH;
              return (
                <g key={t}>
                  <line
                    x1={padLeft}
                    x2={svgWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[11px] font-mono tabular-nums"
                  >
                    {chartMode === 'cost'
                      ? `${formatNumberDE(val, 0)} €`
                      : formatNumberDE(val, leftMax <= 20 ? 1 : 0)}
                  </text>
                </g>
              );
            })}

            {/* Right Y-Axis for Water when Dual Axis */}
            {isDualAxis &&
              yTicks.map((t) => {
                const val = rightMax * t;
                const y = padTop + plotH - t * plotH;
                return (
                  <text
                    key={`r-${t}`}
                    x={svgWidth - padRight + 8}
                    y={y + 4}
                    textAnchor="start"
                    className="fill-sky-600 text-[11px] font-mono tabular-nums"
                  >
                    {formatNumberDE(val, 1)} m³
                  </text>
                );
              })}

            {/* Hovered Column Highlight */}
            {hoveredIdx !== null && (
              <rect
                x={padLeft + stepX * hoveredIdx}
                y={padTop}
                width={stepX}
                height={plotH}
                fill="#F8FAFC"
                rx={4}
              />
            )}

            {/* Bars or Lines */}
            {chartStyle === 'bar' ? (
              <g>
                {chartData.map((d, i) => {
                  const cx = xCenter(i);
                  const maxGroupW = Math.min(44, stepX * 0.72);

                  if (isStackedCost) {
                    const barW = Math.min(34, stepX * 0.62);
                    const hWater = (d.water / leftMax) * plotH;
                    const hElec = (d.electricity / leftMax) * plotH;
                    const hGas = (d.gas / leftMax) * plotH;
                    const yWater = padTop + plotH - hWater;
                    const yElec = yWater - hElec;
                    const yGas = yElec - hGas;

                    return (
                      <g key={d.reading.id}>
                        <rect
                          x={cx - barW / 2}
                          y={yWater}
                          width={barW}
                          height={Math.max(0, hWater)}
                          fill={RESOURCE_META.water.color}
                        />
                        <rect
                          x={cx - barW / 2}
                          y={yElec}
                          width={barW}
                          height={Math.max(0, hElec)}
                          fill={RESOURCE_META.electricity.color}
                        />
                        <rect
                          x={cx - barW / 2}
                          y={yGas}
                          width={barW}
                          height={Math.max(0, hGas)}
                          fill={RESOURCE_META.gas.color}
                          rx={2}
                        />
                        {comparePrevYear && d.prevTotalCost != null && (
                          <circle
                            cx={cx}
                            cy={yLeft(d.prevTotalCost)}
                            r={3.5}
                            fill="#FFFFFF"
                            stroke="#334155"
                            strokeWidth={2}
                          />
                        )}
                      </g>
                    );
                  }

                  if (activeResource === 'all') {
                    // 3 grouped bars side-by-side
                    const gap = 2;
                    const singleW = Math.max(4, (maxGroupW - gap * 2) / 3);
                    const startX = cx - (singleW * 3 + gap * 2) / 2;

                    const hE = (d.electricity / leftMax) * plotH;
                    const hG = (d.gas / leftMax) * plotH;
                    const hW = isDualAxis
                      ? (d.water / rightMax) * plotH
                      : (d.water / leftMax) * plotH;

                    return (
                      <g key={d.reading.id}>
                        <rect
                          x={startX}
                          y={padTop + plotH - hE}
                          width={singleW}
                          height={Math.max(0, hE)}
                          fill={RESOURCE_META.electricity.color}
                          rx={1.5}
                        />
                        <rect
                          x={startX + singleW + gap}
                          y={padTop + plotH - hG}
                          width={singleW}
                          height={Math.max(0, hG)}
                          fill={RESOURCE_META.gas.color}
                          rx={1.5}
                        />
                        <rect
                          x={startX + (singleW + gap) * 2}
                          y={padTop + plotH - hW}
                          width={singleW}
                          height={Math.max(0, hW)}
                          fill={RESOURCE_META.water.color}
                          rx={1.5}
                        />
                      </g>
                    );
                  }

                  // Single Resource Bar
                  const barW = Math.min(34, stepX * 0.6);
                  const val =
                    activeResource === 'electricity'
                      ? d.electricity
                      : activeResource === 'gas'
                        ? d.gas
                        : d.water;
                  const prevVal =
                    activeResource === 'electricity'
                      ? d.prevElectricity
                      : activeResource === 'gas'
                        ? d.prevGas
                        : d.prevWater;
                  const h = (val / leftMax) * plotH;
                  const color = RESOURCE_META[activeResource].color;

                  return (
                    <g key={d.reading.id}>
                      {comparePrevYear && prevVal != null && (
                        <rect
                          x={cx - barW / 2 - 4}
                          y={yLeft(prevVal)}
                          width={barW}
                          height={Math.max(0, (prevVal / leftMax) * plotH)}
                          fill="#E2E8F0"
                          rx={2}
                        />
                      )}
                      <rect
                        x={cx - barW / 2 + (comparePrevYear && prevVal != null ? 4 : 0)}
                        y={padTop + plotH - h}
                        width={barW}
                        height={Math.max(0, h)}
                        fill={color}
                        rx={2}
                      />
                    </g>
                  );
                })}
              </g>
            ) : (
              /* Line Chart Mode */
              <g>
                {(['electricity', 'gas', 'water'] as const)
                  .filter((res) => activeResource === 'all' || activeResource === res)
                  .map((res) => {
                    const points = chartData.map((d, i) => {
                      const val = d[res];
                      const y =
                        res === 'water' && isDualAxis ? yRight(val) : yLeft(val);
                      return { x: xCenter(i), y, val };
                    });
                    const pathD = points
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                      .join(' ');

                    const prevPoints =
                      comparePrevYear && activeResource !== 'all'
                        ? chartData
                            .map((d, i) => {
                              const pv =
                                res === 'electricity'
                                  ? d.prevElectricity
                                  : res === 'gas'
                                    ? d.prevGas
                                    : d.prevWater;
                              if (pv == null) return null;
                              return { x: xCenter(i), y: yLeft(pv) };
                            })
                            .filter((p): p is { x: number; y: number } => p !== null)
                        : [];

                    return (
                      <g key={res}>
                        {prevPoints.length > 1 && (
                          <path
                            d={prevPoints
                              .map(
                                (p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`
                              )
                              .join(' ')}
                            fill="none"
                            stroke="#94A3B8"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                          />
                        )}
                        {points.length > 1 && (
                          <path
                            d={pathD}
                            fill="none"
                            stroke={RESOURCE_META[res].color}
                            strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        {points.map((p, idx) => (
                          <circle
                            key={idx}
                            cx={p.x}
                            cy={p.y}
                            r={hoveredIdx === idx ? 5 : 3.5}
                            fill="#FFFFFF"
                            stroke={RESOURCE_META[res].color}
                            strokeWidth={2.2}
                          />
                        ))}
                      </g>
                    );
                  })}
              </g>
            )}

            {/* Average Horizontal Reference Line */}
            {avgValue !== null && (
              <line
                x1={padLeft}
                x2={svgWidth - padRight}
                y1={yLeft(avgValue)}
                y2={yLeft(avgValue)}
                stroke="#475569"
                strokeWidth={1.25}
                strokeDasharray="5 4"
              />
            )}

            {/* X-Axis Month Labels */}
            {chartData.map((d, i) => {
              // Avoid overlapping labels if > 14 months shown
              const showLabel =
                n <= 14 || i % Math.ceil(n / 12) === 0 || i === n - 1;
              if (!showLabel) return null;
              return (
                <text
                  key={`x-${d.reading.id}`}
                  x={xCenter(i)}
                  y={svgHeight - 14}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    hoveredIdx === i ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {d.label}
                </text>
              );
            })}

            {/* Invisible Interactive Hover Hitboxes per Column */}
            {chartData.map((d, i) => (
              <rect
                key={`hit-${d.reading.id}`}
                x={padLeft + stepX * i}
                y={padTop}
                width={stepX}
                height={plotH + padBottom}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(i)}
              />
            ))}
          </svg>

          {/* Floating Tooltip */}
          {hoveredItem && hoveredIdx !== null && (
            <div
              className="pointer-events-none absolute top-2 z-20 bg-slate-900 text-white rounded-lg px-3.5 py-2.5 shadow-lg text-xs min-w-[205px]"
              style={{
                left:
                  hoveredIdx > chartData.length / 2
                    ? `${Math.max(4, ((padLeft + stepX * hoveredIdx) / svgWidth) * 100 - 28)}%`
                    : `${Math.min(68, ((padLeft + stepX * (hoveredIdx + 0.5)) / svgWidth) * 100 + 2)}%`,
              }}
            >
              <div className="font-semibold text-slate-100 pb-1.5 mb-1.5 border-b border-slate-700/80 flex items-center justify-between gap-4">
                <span>{hoveredItem.fullLabel}</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {formatCurrencyDE(hoveredItem.totalCost)}
                </span>
              </div>
              <div className="space-y-1 font-mono tabular-nums">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-amber-300 font-sans">Strom</span>
                  <span>
                    {formatNumberDE(hoveredItem.reading.electricityKwh, 0)} kWh
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-orange-300 font-sans">Gas &amp; Wärme</span>
                  <span>
                    {formatNumberDE(hoveredItem.reading.gasValue, 0)}{' '}
                    {tariffs.heatingUnit}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sky-300 font-sans">Wasser</span>
                  <span>{formatNumberDE(hoveredItem.reading.waterM3, 1)} m³</span>
                </div>
              </div>
              {hoveredItem.reading.note && (
                <div className="mt-1.5 pt-1.5 border-t border-slate-700/80 text-[11px] text-slate-300 truncate max-w-[210px]">
                  {hoveredItem.reading.note}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Secondary Panel: Cost Share Donut & Quarterly Breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Kostenverteilung
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Anteil je Medium im gewählten Zeitraum
          </p>

          <div className="mt-5 flex items-center gap-5">
            {/* Crisp SVG Donut */}
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="14"
                />
                {(() => {
                  const r = 38;
                  const c = 2 * Math.PI * r;
                  let offset = 0;
                  return distribution.items.map((item) => {
                    const segLen = (item.pct / 100) * c;
                    const el = (
                      <circle
                        key={item.key}
                        cx="50"
                        cy="50"
                        r={r}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="14"
                        strokeDasharray={`${segLen} ${c - segLen}`}
                        strokeDashoffset={-offset}
                      />
                    );
                    offset += segLen;
                    return el;
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] text-slate-400">Summe</span>
                <span className="text-xs font-semibold font-mono tabular-nums text-slate-900">
                  {formatCurrencyDE(distribution.total)}
                </span>
              </div>
            </div>

            {/* Breakdown List */}
            <div className="flex-1 space-y-2.5">
              {distribution.items.map((item) => (
                <div key={item.key} className="space-y-0.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {formatNumberDE(item.pct, 0)} %
                    </span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-900 pl-3.5">
                    {formatCurrencyDE(item.value)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Quarterly Seasonality Breakdown */}
        <div className="pt-5 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Quartalsvergleich
            </h3>
            <span className="text-xs text-slate-500">
              {activeResource === 'all'
                ? 'Gesamtkosten'
                : RESOURCE_META[activeResource].label}
            </span>
          </div>
          <div className="space-y-2.5">
            {quarters.map((q) => (
              <div key={q.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">{q.label}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {q.months > 0 ? formatCurrencyDE(q.cost) : '—'}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-slate-800 transition-all duration-200"
                    style={{ width: `${q.months > 0 ? Math.max(4, q.ratio) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

function niceCeil(val: number): number {
  if (val <= 0) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(val)));
  const fraction = val / magnitude;
  let niceFraction = 10;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 1.5) niceFraction = 1.5;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 3) niceFraction = 3;
  else if (fraction <= 4) niceFraction = 4;
  else if (fraction <= 5) niceFraction = 5;
  else if (fraction <= 6) niceFraction = 6;
  else if (fraction <= 8) niceFraction = 8;
  return niceFraction * magnitude;
}
