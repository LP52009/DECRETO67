import QRCode from 'qrcode';
import type { SharedReportPayload } from '../types/academic';
import { formatearNota } from './decreto67';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLength));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSharedReport(payload: SharedReportPayload): string {
  return toBase64Url(JSON.stringify(payload));
}

export function decodeSharedReport(encoded: string): SharedReportPayload | null {
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<SharedReportPayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.asignaturas)) return null;
    return parsed as SharedReportPayload;
  } catch {
    return null;
  }
}

export function buildShareUrl(payload: SharedReportPayload | null): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  if (!payload) return base;
  const encoded = encodeSharedReport(payload);
  return `${base}?resumen=${encodeURIComponent(encoded)}`;
}

export async function generateQrDataUrl(text: string, width = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function buildSummaryText(payload: SharedReportPayload, shareUrl?: string): string {
  const isUni = payload.modo === 'universitario';
  const metricLabel = isUni ? 'PPA (ponderado SCT)' : 'Promedio general';
  const lines: string[] = [
    `decreto67 · ${isUni ? 'Resumen Universitario' : 'Resumen Escolar (Decreto 67)'}`,
    `${payload.institucion}${payload.subInstitucion ? ` (${payload.subInstitucion})` : ''} · ${payload.periodo}`,
    `${metricLabel}: ${formatearNota(payload.promedioGeneral)}`,
    `Estado: ${payload.estado}`,
    '',
    isUni ? 'Ramos:' : 'Asignaturas:',
  ];

  for (const asig of payload.asignaturas) {
    const creditsPart = isUni && asig.cr ? ` [${asig.cr} SCT]` : '';
    const status = asig.ap === null ? 'Sin notas' : asig.ap ? 'Aprobada' : 'Reprobada';
    lines.push(`- ${asig.n}${creditsPart}: ${formatearNota(asig.p)} (${status})`);
  }

  if (shareUrl) {
    lines.push('', `Ver resumen: ${shareUrl}`);
  }

  return lines.join('\n');
}

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCSV(payload: SharedReportPayload) {
  const isUni = payload.modo === 'universitario';
  const rows: string[] = [];

  rows.push(['decreto67', isUni ? 'Modo Universitario' : 'Modo Escolar (Decreto 67)'].map(csvEscape).join(','));
  rows.push(['Institución', payload.institucion].map(csvEscape).join(','));
  rows.push([isUni ? 'Carrera / Facultad' : 'Comuna', payload.subInstitucion || ''].map(csvEscape).join(','));
  rows.push(['Período', payload.periodo].map(csvEscape).join(','));
  rows.push([isUni ? 'PPA' : 'Promedio General', formatearNota(payload.promedioGeneral)].map(csvEscape).join(','));
  rows.push(['Estado', payload.estado].map(csvEscape).join(','));
  rows.push(['Generado el', new Date(payload.generadoEn).toLocaleString('es-CL')].map(csvEscape).join(','));
  rows.push('');

  const headers = isUni
    ? ['Ramo', 'Créditos SCT', 'Ponderada', 'Promedio', 'Situación', 'Evaluación', 'Nota', 'Peso %', 'Fecha']
    : ['Asignatura', 'Ponderada', 'Promedio', 'Situación', 'Evaluación', 'Nota', 'Peso %', 'Fecha'];
  rows.push(headers.map(csvEscape).join(','));

  for (const asig of payload.asignaturas) {
    const situacion = asig.ap === null ? 'Sin notas' : asig.ap ? 'Aprobada' : 'Reprobada';
    if (!asig.ns || asig.ns.length === 0) {
      const base = isUni
        ? [asig.n, asig.cr ?? 5, asig.ep ? 'Sí' : 'No', formatearNota(asig.p), situacion, '', '', '', '']
        : [asig.n, asig.ep ? 'Sí' : 'No', formatearNota(asig.p), situacion, '', '', '', ''];
      rows.push(base.map(csvEscape).join(','));
    } else {
      for (const nota of asig.ns) {
        const line = isUni
          ? [
              asig.n,
              asig.cr ?? 5,
              asig.ep ? 'Sí' : 'No',
              formatearNota(asig.p),
              situacion,
              nota.t,
              Number(nota.v).toFixed(1),
              asig.ep ? `${nota.p}%` : 'Igual',
              nota.f || '',
            ]
          : [
              asig.n,
              asig.ep ? 'Sí' : 'No',
              formatearNota(asig.p),
              situacion,
              nota.t,
              Number(nota.v).toFixed(1),
              asig.ep ? `${nota.p}%` : 'Igual',
              nota.f || '',
            ];
        rows.push(line.map(csvEscape).join(','));
      }
    }
  }

  // UTF-8 BOM para compatibilidad directa con Microsoft Excel
  const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const filename = `decreto67-${sanitizeFilename(payload.institucion)}-${sanitizeFilename(payload.periodo)}.csv`;
  triggerBlobDownload(blob, filename);
}

export function downloadJSON(payload: SharedReportPayload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const filename = `decreto67-${sanitizeFilename(payload.institucion)}-${sanitizeFilename(payload.periodo)}.json`;
  triggerBlobDownload(blob, filename);
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadReportPNG(payload: SharedReportPayload, qrDataUrl?: string) {
  const width = 1080;
  const rowHeight = 50;
  const headerHeight = 250;
  const tableHeaderHeight = 46;
  const footerHeight = 140;
  const rowsCount = Math.max(1, payload.asignaturas.length);
  const height = headerHeight + tableHeaderHeight + rowsCount * rowHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isUni = payload.modo === 'universitario';

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Outer card
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.fillRect(36, 36, width - 72, height - 72);
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Top brand strip
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('decreto67', 72, 92);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  const modeLabel = isUni ? 'Resumen Universitario · PPA' : 'Decreto 67 · Chile';
  ctx.fillText(modeLabel, width - 72 - ctx.measureText(modeLabel).width, 90);

  // Divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(72, 114);
  ctx.lineTo(width - 72, 114);
  ctx.stroke();

  // Institution & period
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLine = payload.institucion.slice(0, 40);
  ctx.fillText(titleLine, 72, 158);

  ctx.fillStyle = '#475569';
  ctx.font = '400 17px "DM Sans", system-ui, sans-serif';
  const sub = [payload.subInstitucion, payload.periodo].filter(Boolean).join(' · ');
  ctx.fillText(sub.slice(0, 62), 72, 186);

  ctx.fillStyle = payload.reprobadas === 0 ? '#047857' : '#B91C1C';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(payload.estado.slice(0, 64), 72, 218);

  // Average box
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#E2E8F0';
  ctx.fillRect(width - 280, 136, 208, 92);
  ctx.strokeRect(width - 280, 136, 208, 92);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  ctx.fillText(isUni ? 'PPA ponderado' : 'Promedio general', width - 260, 162);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.fillText(formatearNota(payload.promedioGeneral), width - 260, 210);

  // Table header
  const tableTop = headerHeight;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(72, tableTop, width - 144, tableHeaderHeight);
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(72, tableTop + tableHeaderHeight);
  ctx.lineTo(width - 72, tableTop + tableHeaderHeight);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '600 14px "DM Sans", system-ui, sans-serif';
  ctx.fillText(isUni ? 'Ramo' : 'Asignatura', 90, tableTop + 29);
  if (isUni) {
    ctx.fillText('SCT', width - 350, tableTop + 29);
  }
  ctx.fillText('Promedio', width - 260, tableTop + 29);
  ctx.fillText('Estado', width - 150, tableTop + 29);

  // Table rows
  if (payload.asignaturas.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Sin asignaturas registradas.', 90, tableTop + tableHeaderHeight + 32);
  } else {
    payload.asignaturas.forEach((asig, idx) => {
      const y = tableTop + tableHeaderHeight + idx * rowHeight;
      if (idx > 0) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(72, y);
        ctx.lineTo(width - 72, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#0F172A';
      ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText(asig.n.slice(0, 44), 90, y + 31);

      if (isUni) {
        ctx.fillStyle = '#64748B';
        ctx.font = '500 15px "JetBrains Mono", monospace';
        ctx.fillText(`${asig.cr ?? 5}`, width - 346, y + 31);
      }

      ctx.fillStyle = asig.p !== null && asig.p < 4.0 ? '#B91C1C' : '#0F172A';
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillText(formatearNota(asig.p), width - 246, y + 31);

      ctx.fillStyle =
        asig.ap === null ? '#94A3B8' : asig.ap ? '#047857' : '#B91C1C';
      ctx.font = '600 14px "DM Sans", system-ui, sans-serif';
      ctx.fillText(
        asig.ap === null ? 'Sin notas' : asig.ap ? 'Aprobada' : 'Reprobada',
        width - 150,
        y + 31
      );
    });
  }

  // Footer with optional QR
  const footerTop = height - footerHeight;
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(72, footerTop);
  ctx.lineTo(width - 72, footerTop);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = '400 14px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `Generado el ${new Date(payload.generadoEn).toLocaleDateString('es-CL')} · Escala 1.0 a 7.0`,
    72,
    footerTop + 46
  );
  ctx.fillText('Escanea el código QR para ver el resumen en línea.', 72, footerTop + 70);

  if (qrDataUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, width - 166, footerTop + 12, 84, 84);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = qrDataUrl;
    });
  }

  const dataUrl = canvas.toDataURL('image/png');
  const filename = `decreto67-${sanitizeFilename(payload.institucion)}-${sanitizeFilename(payload.periodo)}.png`;
  downloadDataUrl(dataUrl, filename);
}
