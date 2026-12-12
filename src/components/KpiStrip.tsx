import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { MonthlyReading, TariffSettings } from '../types/consumption';
import {
  calculateMonthlyCost,
  formatCurrencyDE,
  formatMonthLabel,
  formatNumberDE,
} from '../utils/consumption';

interface KpiStripProps {
  readings: MonthlyReading[];
  tariffs: TariffSettings;
  selectedYearLabel: string;
}

interface TrendInfo {
  percent: number | null;
  label: string;
}

function computeMomTrend(current: number, previous: number | undefined): TrendInfo {
  if (previous === undefined || previous === 0) {
    return { percent: null, label: 'Keine Vorperiode' };
  }
  const diffPct = ((current - previous) / previous) * 100;
  const sign = diffPct > 0 ? '+' : '';
  return {
    percent: diffPct,
    label: `${sign}${formatNumberDE(diffPct, 1)} % zum Vormonat`,
  };
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  readings,
  tariffs,
  selectedYearLabel,
}) => {
  const sorted = [...readings].sort((a, b) => a.month.localeCompare(b.month));
  const count = sorted.length;

  const totalElectricity = sorted.reduce((s, r) => s + r.electricityKwh, 0);
  const totalGas = sorted.reduce((s, r) => s + r.gasValue, 0);
  const totalWater = sorted.reduce((s, r) => s + r.waterM3, 0);

  const totalCost = sorted.reduce(
    (s, r) => s + calculateMonthlyCost(r, tariffs).totalCost,
    0
  );

  const latest = count > 0 ? sorted[count - 1] : undefined;
  const prev = count > 1 ? sorted[count - 2] : undefined;

  const elecTrend = latest
    ? computeMomTrend(latest.electricityKwh, prev?.electricityKwh)
    : { percent: null, label: 'Noch keine Daten' };
  const gasTrend = latest
    ? computeMomTrend(latest.gasValue, prev?.gasValue)
    : { percent: null, label: 'Noch keine Daten' };
  const waterTrend = latest
    ? computeMomTrend(latest.waterM3, prev?.waterM3)
    : { percent: null, label: 'Noch keine Daten' };

  const latestCost = latest ? calculateMonthlyCost(latest, tariffs).totalCost : 0;
  const prevCost = prev ? calculateMonthlyCost(prev, tariffs).totalCost : undefined;
  const costTrend = latest
    ? computeMomTrend(latestCost, prevCost)
    : { percent: null, label: 'Noch keine Daten' };

  const renderTrendLine = (trend: TrendInfo, latestMonth?: string) => {
    if (trend.percent === null) {
      return <span className="text-xs text-slate-500">{trend.label}</span>;
    }
    const isUp = trend.percent > 0.5;
    const isDown = trend.percent < -0.5;
    const colorClass = isDown
      ? 'text-emerald-700'
      : isUp
        ? 'text-amber-700'
        : 'text-slate-600';

    return (
      <span className={`inline-flex items-center gap-1 text-xs font-medium ${colorClass}`}>
        {isUp ? (
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : isDown ? (
          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="tabular-nums">
          {trend.label}
          {latestMonth ? ` (${formatMonthLabel(latestMonth)})` : ''}
        </span>
      </span>
    );
  };

  const cards = [
    {
      title: 'Stromverbrauch',
      unit: 'kWh',
      accentClass: 'bg-amber-500',
      total: count > 0 ? `${formatNumberDE(totalElectricity, 0)} kWh` : '—',
      avg:
        count > 0
          ? `Ø ${formatNumberDE(totalElectricity / count, 0)} kWh / Monat`
          : 'Keine Einträge',
      trend: elecTrend,
    },
    {
      title: 'Gas & Wärme',
      unit: tariffs.heatingUnit,
      accentClass: 'bg-orange-600',
      total: count > 0 ? `${formatNumberDE(totalGas, 0)} ${tariffs.heatingUnit}` : '—',
      avg:
        count > 0
          ? `Ø ${formatNumberDE(totalGas / count, 0)} ${tariffs.heatingUnit} / Monat`
          : 'Keine Einträge',
      trend: gasTrend,
    },
    {
      title: 'Wasserverbrauch',
      unit: 'm³',
      accentClass: 'bg-sky-600',
      total: count > 0 ? `${formatNumberDE(totalWater, 1)} m³` : '—',
      avg:
        count > 0
          ? `Ø ${formatNumberDE(totalWater / count, 1)} m³ / Monat`
          : 'Keine Einträge',
      trend: waterTrend,
    },
    {
      title: 'Geschätzte Kosten',
      unit: 'EUR',
      accentClass: 'bg-slate-800',
      total: count > 0 ? formatCurrencyDE(totalCost) : '—',
      avg:
        count > 0
          ? `Ø ${formatCurrencyDE(totalCost / count)} / Monat`
          : 'Keine Einträge',
      trend: costTrend,
    },
  ];

  return (
    <section aria-label="Kennzahlenübersicht" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-xs shrink-0 ${card.accentClass}`}
                aria-hidden="true"
              />
              <span>{card.title}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedYearLabel}</span>
            </div>
            <span className="text-xs font-mono text-slate-400">{card.unit}</span>
          </div>

          <div>
            <div className="text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {card.total}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {card.avg}
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100">
            {renderTrendLine(card.trend, latest?.month)}
          </div>
        </div>
      ))}
    </section>
  );
};
