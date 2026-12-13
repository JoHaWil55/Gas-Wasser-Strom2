import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Flashlight,
  ImagePlus,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { MeterScanResult, ResourceKey } from '../types/consumption';
import { formatNumberDE } from '../utils/consumption';

interface MeterScannerProps {
  initialTarget: 'auto' | ResourceKey;
  onApply: (target: ResourceKey, value: number) => void;
  onClose: () => void;
}

const TARGET_LABELS: Record<'auto' | ResourceKey, string> = {
  auto: 'Automatisch erkennen',
  electricity: 'Stromzähler (kWh)',
  gas: 'Gaszähler',
  water: 'Wasserzähler (m³)',
};

async function resizeImageToBase64(
  source: HTMLVideoElement | File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const maxDim = 1600;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas-Kontext nicht verfügbar.');
  }

  if (source instanceof HTMLVideoElement) {
    const vw = source.videoWidth || 1280;
    const vh = source.videoHeight || 720;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  } else {
    const imgUrl = URL.createObjectURL(source);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Foto konnte nicht geladen werden.'));
        el.src = imgUrl;
      });
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  const base64 = dataUrl.split(',')[1] ?? '';
  return {
    base64,
    mimeType: 'image/jpeg',
    previewUrl: dataUrl,
  };
}

export const MeterScanner: React.FC<MeterScannerProps> = ({
  initialTarget,
  onApply,
  onClose,
}) => {
  const [target, setTarget] = useState<'auto' | ResourceKey>(initialTarget);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<MeterScanResult | null>(null);
  const [editedValue, setEditedValue] = useState<string>('');
  const [resolvedType, setResolvedType] = useState<ResourceKey>(
    initialTarget === 'auto' ? 'electricity' : initialTarget
  );

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startLiveCamera = async () => {
    setCameraError(null);
    setScanError(null);
    setScanResult(null);
    setPreviewUrl(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live-Kamera wird von diesem Browser nicht unterstützt. Nutze stattdessen „Foto aufnehmen / Datei wählen“.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);

      // Check torch capability (useful in dark utility rooms / basements)
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
          torch?: boolean;
        };
        if (caps.torch) {
          setTorchSupported(true);
        }
      }

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Kamerazugriff nicht möglich oder blockiert. Nutze einfach die Systemkamera über „Foto mit Kamera“.'
      );
    }
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const analyzeImage = async (source: HTMLVideoElement | File) => {
    setIsScanning(true);
    setScanError(null);
    setScanResult(null);

    try {
      const { base64, mimeType, previewUrl: url } =
        await resizeImageToBase64(source);
      setPreviewUrl(url);
      stopCamera();

      const res = await fetch('/api/scan-meter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          expectedType: target,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Der automatische Kamera-Scan benötigt einen aktiven App-Server und funktioniert auf rein statischem Hosting (wie GitHub Pages) nicht. Bitte gib den Zählerstand dort direkt ein.'
        );
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error || 'Fehler bei der Auswertung des Zählerfotos.'
        );
      }

      const result = data as MeterScanResult;
      setScanResult(result);

      if (result.readingValue !== null && Number.isFinite(result.readingValue)) {
        setEditedValue(String(result.readingValue));
      } else {
        setEditedValue('');
      }

      if (target !== 'auto') {
        setResolvedType(target);
      } else if (
        result.meterType === 'electricity' ||
        result.meterType === 'gas' ||
        result.meterType === 'water'
      ) {
        setResolvedType(result.meterType);
      }
    } catch (err: unknown) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Der Zählerstand konnte nicht erkannt werden.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    analyzeImage(videoRef.current);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    analyzeImage(file);
  };

  const handleConfirmApply = () => {
    const clean = editedValue.replace(',', '.').trim();
    const num = Number(clean);
    if (!Number.isFinite(num) || num < 0) {
      setScanError('Bitte gib einen gültigen Zählerstand ab 0 ein.');
      return;
    }
    onApply(resolvedType, num);
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Zählerstand mit Kamera erfassen
          </h3>
          <p className="text-xs text-slate-500">
            Fotografiere das Zählwerk — der Zahlenwert wird automatisch erkannt.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          aria-label="Scanner schließen"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Meter Type Selector */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Zählertyp">
        {(['auto', 'electricity', 'gas', 'water'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTarget(t);
              if (t !== 'auto') setResolvedType(t);
            }}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              target === t
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {TARGET_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Hidden File Inputs: Native Rear Camera & Photo Library */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileSelected}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* Capture Controls when not actively previewing */}
      {!cameraActive && !previewUrl && !isScanning && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => nativeCameraInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Handykamera öffnen</span>
          </button>

          <button
            type="button"
            onClick={startLiveCamera}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <Camera className="w-4 h-4 shrink-0 text-slate-500" />
            <span>Live-Vorschau</span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ImagePlus className="w-4 h-4 shrink-0 text-slate-500" />
            <span>Foto hochladen</span>
          </button>
        </div>
      )}

      {cameraError && (
        <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {cameraError}
        </div>
      )}

      {/* Live Camera Viewfinder */}
      {cameraActive && (
        <div className="space-y-3">
          <div className="relative rounded-lg overflow-hidden bg-slate-950 aspect-video">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* Alignment Frame Overlay */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="w-full max-w-xs h-20 border-2 border-white/85 rounded-md shadow-[0_0_0_9999px_rgba(15,23,42,0.35)] flex items-end justify-center pb-1">
                <span className="text-[11px] font-medium text-white bg-slate-900/75 px-2 py-0.5 rounded">
                  Ziffernfeld hier ausrichten
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    torchOn
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  <span>{torchOn ? 'Licht aus' : 'Licht an'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={stopCamera}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
              >
                Abbrechen
              </button>
            </div>

            <button
              type="button"
              onClick={handleCaptureFrame}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              <Camera className="w-4 h-4" />
              <span>Zählerstand aufnehmen</span>
            </button>
          </div>
        </div>
      )}

      {/* Scanning / Result Preview */}
      {(previewUrl || isScanning) && (
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
          <div className="flex items-start gap-3">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Aufgenommener Zähler"
                className="w-24 h-20 object-cover rounded-md border border-slate-200 shrink-0"
              />
            )}

            <div className="flex-1 min-w-0">
              {isScanning ? (
                <div className="flex items-center gap-2 text-xs text-slate-700 py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-slate-900 shrink-0" />
                  <span>Zählerstand wird aus dem Foto ausgelesen...</span>
                </div>
              ) : scanError ? (
                <div className="space-y-2">
                  <div className="text-xs text-red-700">{scanError}</div>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewUrl(null);
                      setScanError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Neues Foto aufnehmen</span>
                  </button>
                </div>
              ) : scanResult ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">
                      {scanResult.readingValue !== null
                        ? `Erkannt: ${formatNumberDE(scanResult.readingValue, 2)}`
                        : 'Kein Wert erkannt'}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={
                        scanResult.confidence === 'high'
                          ? 'text-emerald-700 font-medium'
                          : scanResult.confidence === 'medium'
                            ? 'text-amber-700 font-medium'
                            : 'text-red-700 font-medium'
                      }
                    >
                      {scanResult.confidence === 'high'
                        ? 'Hohe Sicherheit'
                        : scanResult.confidence === 'medium'
                          ? 'Mittlere Sicherheit — bitte prüfen'
                          : 'Niedrige Sicherheit — bitte prüfen'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{scanResult.note}</p>
                </div>
              ) : null}
            </div>
          </div>

          {!isScanning && scanResult && (
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="grid grid-cols-2 gap-2.5 flex-1">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Medium zuordnen
                  </label>
                  <select
                    value={resolvedType}
                    onChange={(e) =>
                      setResolvedType(e.target.value as ResourceKey)
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-900"
                  >
                    <option value="electricity">Strom (kWh)</option>
                    <option value="gas">Gas &amp; Wärme</option>
                    <option value="water">Wasser (m³)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Zählerstand prüfen
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editedValue}
                    onChange={(e) => setEditedValue(e.target.value)}
                    placeholder="Wert eingeben"
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setScanResult(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200"
                >
                  Neu scannen
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApply}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Übernehmen</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
