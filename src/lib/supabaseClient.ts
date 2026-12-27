import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://sxfhimzzxzyfmqxzstzk.supabase.co';
const supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  'sb_publishable_9DvQSBEWpeAfC1MywjgIgQ_5Vv7LW2i';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase: SupabaseClient = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

interface SupabaseErrorLike {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
  error_description?: unknown;
  status?: unknown;
  error?: unknown;
}

export function formatSupabaseError(err: unknown): string {
  try {
    if (!err) return 'Error desconocido de Supabase.';

    if (typeof err === 'string') {
      return err.trim() || 'Error desconocido de Supabase.';
    }

    if (typeof err === 'object' && err !== null) {
      const maybeErr = err as SupabaseErrorLike;
      const nestedErr =
        typeof maybeErr?.error === 'object' && maybeErr?.error !== null
          ? (maybeErr.error as SupabaseErrorLike)
          : null;

      const rawCode = maybeErr?.code ?? nestedErr?.code ?? maybeErr?.status ?? nestedErr?.status;
      const code =
        typeof rawCode === 'string' && rawCode.trim()
          ? rawCode.trim()
          : typeof rawCode === 'number'
            ? String(rawCode)
            : null;

      const rawMessage =
        maybeErr?.message ??
        nestedErr?.message ??
        maybeErr?.error_description ??
        nestedErr?.error_description;
      const message =
        typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage.trim() : null;

      const rawDetails = maybeErr?.details ?? nestedErr?.details ?? maybeErr?.hint ?? nestedErr?.hint;
      const details =
        typeof rawDetails === 'string' && rawDetails.trim() ? rawDetails.trim() : null;

      const parts: string[] = [];
      if (code) parts.push(`code: ${code}`);
      if (message) parts.push(`message: ${message}`);
      if (details) parts.push(`details: ${details}`);

      if (parts.length > 0) {
        return parts.join(' | ');
      }
    }

    if (err instanceof Error) {
      return err?.message || 'Error inesperado.';
    }

    return String(err);
  } catch {
    return 'Error desconocido al procesar la respuesta de Supabase.';
  }
}
