import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/scan-meter', async (req, res) => {
    try {
      const { imageBase64, mimeType, expectedType } = req.body ?? {};

      if (
        typeof imageBase64 !== 'string' ||
        imageBase64.length < 20 ||
        typeof mimeType !== 'string' ||
        !mimeType.startsWith('image/')
      ) {
        return res.status(400).json({
          error: 'Bitte sende ein gültiges Foto des Zählers.',
        });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(500).json({
          error:
            'GEMINI_API_KEY ist auf dem Server nicht konfiguriert. Bitte prüfe Settings > Secrets.',
        });
      }

      const typeHint =
        expectedType === 'electricity'
          ? 'Der Nutzer fotografiert voraussichtlich einen Stromzähler (kWh, bei digitalen Zählern bevorzugt OBIS-Code 1.8.0 für Bezug).'
          : expectedType === 'gas'
            ? 'Der Nutzer fotografiert voraussichtlich einen Gas- oder Wärmezähler (m³ oder kWh; rote Ziffern rechts sind Nachkommastellen).'
            : expectedType === 'water'
              ? 'Der Nutzer fotografiert voraussichtlich einen Wasserzähler (m³; schwarze/weiße Ziffern sind Vorkommastellen, rote Ziffern oder rote Zeiger sind Nachkommastellen).'
              : 'Erkenne automatisch, ob es sich um einen Strom-, Gas- oder Wasserzähler handelt.';

      const systemInstruction = `Du bist ein präziser OCR-Assistent für deutsche Strom-, Gas-, Wärme- und Wasserzähler.
Lies den aktuellen Zählerstand exakt aus dem Foto aus.
Regeln:
- Bei mechanischen Rollenzählwerken (Gas, Wasser, ältere Stromzähler) stehen schwarze/weiße Felder vor dem Komma und rot umrandete/rote Ziffern nach dem Komma. Setze das Dezimaltrennzeichen (Punkt in JSON-Zahl) korrekt zwischen Vorkomma- und Nachkommastellen.
- Bei digitalen Stromzählern (eHz / Moderne Messeinrichtung) lies den Hauptbezugswert (OBIS 1.8.0, Einheit kWh) ab, nicht die aktuelle Leistung in W oder Einspeisung 2.8.0, sofern 1.8.0 sichtbar ist.
- Ignoriere Zählernummern, Baujahre, Seriennummern oder Prüfzeichen als Zählerstand — gib die Zählernummer separat in meterNumber zurück, falls lesbar.
- Falls kein Zählerstand eindeutig erkennbar ist (z. B. zu unscharf, verdeckt oder kein Zähler), setze readingValue auf null und confidence auf "low" und erkläre kurz auf Deutsch in note, was fehlt.
- Halte "note" knapp (maximal 1 kurzer deutscher Satz).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: `${typeHint} Extrahiere den Zählerstand und gib das Ergebnis im definierten JSON-Format zurück.`,
            },
          ],
        },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              meterType: {
                type: Type.STRING,
                enum: ['electricity', 'gas', 'water', 'unknown'],
                description: 'Art des erkannten Zählers.',
              },
              readingValue: {
                type: Type.NUMBER,
                nullable: true,
                description:
                  'Erkannter Zählerstand als Dezimalzahl (mit Punkt als Dezimaltrennzeichen) oder null.',
              },
              unit: {
                type: Type.STRING,
                enum: ['kWh', 'm³', 'unknown'],
                description: 'Abgelesene Einheit.',
              },
              meterNumber: {
                type: Type.STRING,
                nullable: true,
                description: 'Optionale Zählernummer, falls erkennbar.',
              },
              confidence: {
                type: Type.STRING,
                enum: ['high', 'medium', 'low'],
                description: 'Sicherheit der Ablesung.',
              },
              note: {
                type: Type.STRING,
                description:
                  'Kurzer deutscher Hinweis zum abgelesenen Wert oder warum die Erkennung unsicher ist.',
              },
            },
            required: ['meterType', 'readingValue', 'unit', 'confidence', 'note'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Die Bilderkennung hat keine Antwort geliefert.',
        });
      }

      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unbekannter Serverfehler';
      console.error('Meter scan error:', message);

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY')) {
        return res.status(403).json({
          error:
            'API-Schlüssel ungültig oder nicht berechtigt. Bitte prüfe Settings > Secrets.',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error:
            'Das Abruf-Kontingent für die Zählererkennung wurde vorübergehend erreicht. Bitte später erneut versuchen.',
        });
      }

      return res.status(500).json({
        error: 'Der Zählerstand konnte nicht aus dem Bild gelesen werden.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server läuft auf http://0.0.0.0:${PORT}`);
  });
}

startServer();
