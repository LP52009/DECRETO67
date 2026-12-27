import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileJson,
  FileSpreadsheet,
  Image as ImageIcon,
  Printer,
} from 'lucide-react';
import type { SharedReportPayload } from '../types/academic';
import {
  buildShareUrl,
  downloadCSV,
  downloadJSON,
  downloadReportPNG,
  generateQrDataUrl,
} from '../lib/shareAndExport';

interface DownloadMenuProps {
  payload: SharedReportPayload | null;
}

export function DownloadMenu({ payload }: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const disabled = !payload;

  const handleDownloadPNG = async () => {
    if (!payload) return;
    setBusy('png');
    try {
      const shareUrl = buildShareUrl(payload);
      const qr = await generateQrDataUrl(shareUrl, 180).catch(() => undefined);
      await downloadReportPNG(payload, qr);
    } finally {
      setBusy(null);
      setOpen(false);
    }
  };

  const handleDownloadCSV = () => {
    if (!payload) return;
    downloadCSV(payload);
    setOpen(false);
  };

  const handleDownloadJSON = () => {
    if (!payload) return;
    downloadJSON(payload);
    setOpen(false);
  };

  const handlePrintPDF = () => {
    setOpen(false);
    setTimeout(() => window.print(), 80);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Download className="h-3.5 w-3.5" />
        Descargar
        <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
      </button>

      {open && payload && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white py-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadPNG}
            disabled={busy === 'png'}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4 shrink-0 text-slate-500" />
            <div>
              <p className="font-medium text-slate-900">
                {busy === 'png' ? 'Generando imagen...' : 'Imagen resumen (.png)'}
              </p>
              <p className="text-[11px] text-slate-500">Tarjeta lista con código QR</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadCSV}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-slate-500" />
            <div>
              <p className="font-medium text-slate-900">Excel / CSV (.csv)</p>
              <p className="text-[11px] text-slate-500">Todas las notas y promedios</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handlePrintPDF}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4 shrink-0 text-slate-500" />
            <div>
              <p className="font-medium text-slate-900">Imprimir / Guardar PDF</p>
              <p className="text-[11px] text-slate-500">Informe limpio para entregar</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadJSON}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50"
          >
            <FileJson className="h-4 w-4 shrink-0 text-slate-500" />
            <div>
              <p className="font-medium text-slate-900">Respaldo JSON (.json)</p>
              <p className="text-[11px] text-slate-500">Copia estructurada de datos</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
