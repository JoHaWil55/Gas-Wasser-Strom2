import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { HeatingUnit, TariffSettings } from '../types/consumption';
import { DEFAULT_TARIFFS } from '../utils/consumption';

interface TariffModalProps {
  isOpen: boolean;
  onClose: () => void;
  tariffs: TariffSettings;
  onSave: (tariffs: TariffSettings) => void;
}

export const TariffModal: React.FC<TariffModalProps> = ({
  isOpen,
  onClose,
  tariffs,
  onSave,
}) => {
  const [elecPrice, setElecPrice] = useState(String(tariffs.electricityPricePerKwh));
  const [elecBase, setElecBase] = useState(String(tariffs.electricityBasePerMonth));
  const [gasPrice, setGasPrice] = useState(String(tariffs.gasPricePerUnit));
  const [gasBase, setGasBase] = useState(String(tariffs.gasBasePerMonth));
  const [heatingUnit, setHeatingUnit] = useState<HeatingUnit>(tariffs.heatingUnit);
  const [waterPrice, setWaterPrice] = useState(String(tariffs.waterPricePerM3));
  const [waterBase, setWaterBase] = useState(String(tariffs.waterBasePerMonth));

  useEffect(() => {
    if (!isOpen) return;
    setElecPrice(String(tariffs.electricityPricePerKwh));
    setElecBase(String(tariffs.electricityBasePerMonth));
    setGasPrice(String(tariffs.gasPricePerUnit));
    setGasBase(String(tariffs.gasBasePerMonth));
    setHeatingUnit(tariffs.heatingUnit);
    setWaterPrice(String(tariffs.waterPricePerM3));
    setWaterBase(String(tariffs.waterBasePerMonth));
  }, [isOpen, tariffs]);

  if (!isOpen) return null;

  const parseNum = (val: string, fallback: number) => {
    const n = Number(val.replace(',', '.').trim());
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  const handleResetDefaults = () => {
    setElecPrice(String(DEFAULT_TARIFFS.electricityPricePerKwh));
    setElecBase(String(DEFAULT_TARIFFS.electricityBasePerMonth));
    setGasPrice(String(DEFAULT_TARIFFS.gasPricePerUnit));
    setGasBase(String(DEFAULT_TARIFFS.gasBasePerMonth));
    setHeatingUnit(DEFAULT_TARIFFS.heatingUnit);
    setWaterPrice(String(DEFAULT_TARIFFS.waterPricePerM3));
    setWaterBase(String(DEFAULT_TARIFFS.waterBasePerMonth));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      electricityPricePerKwh: parseNum(elecPrice, tariffs.electricityPricePerKwh),
      electricityBasePerMonth: parseNum(elecBase, tariffs.electricityBasePerMonth),
      gasPricePerUnit: parseNum(gasPrice, tariffs.gasPricePerUnit),
      gasBasePerMonth: parseNum(gasBase, tariffs.gasBasePerMonth),
      heatingUnit,
      waterPricePerM3: parseNum(waterPrice, tariffs.waterPricePerM3),
      waterBasePerMonth: parseNum(waterBase, tariffs.waterBasePerMonth),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tariff-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="tariff-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Tarife &amp; Einheiten konfigurieren
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Grundlage für die automatische Kostenberechnung in Tabelle &amp; Diagrammen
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Electricity */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
              <span>Stromtarif</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Arbeitspreis (€ / kWh)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={elecPrice}
                  onChange={(e) => setElecPrice(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Grundpreis (€ / Monat)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={elecBase}
                  onChange={(e) => setElecBase(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Gas / Heating */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-800 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-orange-600 inline-block" />
                <span>Gas &amp; Wärme</span>
              </div>
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md text-xs">
                <button
                  type="button"
                  onClick={() => setHeatingUnit('kWh')}
                  className={`px-2 py-0.5 rounded font-medium ${
                    heatingUnit === 'kWh'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  kWh
                </button>
                <button
                  type="button"
                  onClick={() => setHeatingUnit('m³')}
                  className={`px-2 py-0.5 rounded font-medium ${
                    heatingUnit === 'm³'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  m³
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Arbeitspreis (€ / {heatingUnit})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={gasPrice}
                  onChange={(e) => setGasPrice(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Grundpreis (€ / Monat)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={gasBase}
                  onChange={(e) => setGasBase(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Water */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
              <span>Wassertarif (inkl. Abwasser)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Verbrauchspreis (€ / m³)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={waterPrice}
                  onChange={(e) => setWaterPrice(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Grundpreis (€ / Monat)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={waterBase}
                  onChange={(e) => setWaterBase(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-between border-t border-slate-100">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Richtwerte zurücksetzen</span>
            </button>

            <div className="flex items-center gap-2.5">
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
                Tarife speichern
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
