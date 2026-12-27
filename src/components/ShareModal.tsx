import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Mail,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type { SharedReportPayload } from '../types/academic';
import {
  buildShareUrl,
  buildSummaryText,
  copyToClipboard,
  downloadDataUrl,
  generateQrDataUrl,
} from '../lib/shareAndExport';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SharedReportPayload | null;
}

export function ShareModal({ isOpen, onClose, payload }: ShareModalProps) {
  const [target, setTarget] = useState<'resumen' | 'app'>(payload ? 'resumen' : 'app');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'link' | 'text' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTarget(payload ? 'resumen' : 'app');
    setFeedback(null);
    setCopiedKey(null);
  }, [isOpen, payload]);

  const shareUrl =
    target === 'resumen' && payload
      ? buildShareUrl(payload)
      : buildShareUrl(null);

  const summaryText = payload
    ? buildSummaryText(payload, target === 'resumen' ? shareUrl : undefined)
    : `decreto67 · Calcula promedios escolares (Decreto 67) y universitarios (SCT/PPA): ${shareUrl}`;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setQrLoading(true);
    setQrError(null);

    generateQrDataUrl(shareUrl, 360)
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setQrError('No se pudo generar el código QR para este enlace.');
          setQrLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, shareUrl]);

  if (!isOpen) return null;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const showTempFeedback = (msg: string, key?: 'link' | 'text') => {
    setFeedback(msg);
    if (key) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
    setTimeout(() => setFeedback(null), 3200);
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(shareUrl);
    showTempFeedback(
      ok ? 'Enlace copiado al portapapeles.' : 'No se pudo copiar automáticamente. Selecciona el enlace manualmente.',
      ok ? 'link' : undefined
    );
  };

  const handleCopyText = async () => {
    const ok = await copyToClipboard(summaryText);
    showTempFeedback(
      ok ? 'Resumen copiado listo para pegar.' : 'No se pudo copiar el texto.',
      ok ? 'text' : undefined
    );
  };

  const handleNativeShare = async () => {
    if (canNativeShare) {
      try {
        await navigator.share({
          title: payload ? `decreto67 · ${payload.periodo}` : 'decreto67',
          text: summaryText,
          url: shareUrl,
        });
        showTempFeedback('Compartido correctamente.');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    downloadDataUrl(
      qrDataUrl,
      target === 'resumen' ? 'decreto67-resumen-qr.png' : 'decreto67-app-qr.png'
    );
    showTempFeedback('Código QR descargado como imagen PNG.');
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
  const emailSubject = payload
    ? `Resumen decreto67 · ${payload.institucion} (${payload.periodo})`
    : 'decreto67 — Cálculo escolar y universitario';
  const mailtoHref = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(summaryText)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-slate-700" />
            <h2 id="share-modal-title" className="text-base font-semibold text-slate-900">
              Compartir
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {payload && (
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTarget('resumen')}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  target === 'resumen'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Resumen de notas
              </button>
              <button
                type="button"
                onClick={() => setTarget('app')}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  target === 'app'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enlace a la app
              </button>
            </div>
          )}

          {/* Bloque Código QR */}
          <div className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-5 text-center">
            <div className="flex h-48 w-48 items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
              {qrLoading ? (
                <span className="text-xs text-slate-400">Generando QR...</span>
              ) : qrError ? (
                <span className="px-2 text-xs text-red-700">{qrError}</span>
              ) : (
                <img
                  src={qrDataUrl}
                  alt="Código QR para compartir"
                  className="h-full w-full object-contain"
                />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-800">
                {target === 'resumen' && payload
                  ? `Escanea para ver ${payload.periodo} (${payload.institucion})`
                  : 'Escanea para abrir decreto67 en otro celular'}
              </p>
              <p className="text-[11px] text-slate-500">
                {target === 'resumen'
                  ? 'Vista de solo lectura sin exponer tu cuenta.'
                  : 'Comparte la app con compañeros o apoderados.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl || qrLoading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar QR (PNG)
            </button>
          </div>

          {/* Botón típico Compartir (Web Share API + fallback) */}
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Share2 className="h-4 w-4" />
            {canNativeShare ? 'Compartir ahora' : 'Copiar enlace para compartir'}
          </button>

          {/* Campo de enlace con copiar */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-[42px] min-w-0 flex-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
              aria-label="Enlace para compartir"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'link' ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'link' ? 'Copiado' : 'Copiar'}
            </button>
          </div>

          {/* Acciones directas funcionales */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedKey === 'text' ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'text' ? 'Copiado' : 'Copiar texto'}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>

            <a
              href={mailtoHref}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5" />
              Correo
            </a>
          </div>

          {feedback && (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-800">
              {feedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
