import { formatSupabaseError } from './supabaseClient';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_REGEX.test(normalizeEmail(raw));
}

export function translateAuthError(err: unknown): {
  message: string;
  needsConfirmation: boolean;
} {
  const raw = formatSupabaseError(err);
  const lower = raw.toLowerCase();

  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    return {
      message:
        'Tu correo electrónico aún no ha sido confirmado. Revisa tu bandeja de entrada o spam, o usa "Reenviar correo de confirmación".',
      needsConfirmation: true,
    };
  }

  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return {
      message:
        'Correo o contraseña incorrectos. Verifica que el correo esté escrito correctamente y que hayas confirmado tu cuenta.',
      needsConfirmation: false,
    };
  }

  if (
    lower.includes('user already registered') ||
    lower.includes('user_already_exists') ||
    lower.includes('already been registered')
  ) {
    return {
      message:
        'Este correo electrónico ya está registrado. Intenta iniciar sesión o recuperar tu contraseña.',
      needsConfirmation: false,
    };
  }

  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return {
      message:
        'Se alcanzó el límite temporal de envíos de correo en Supabase. Espera unos minutos e intenta nuevamente.',
      needsConfirmation: false,
    };
  }

  if (
    lower.includes('email address') &&
    (lower.includes('invalid') || lower.includes('not authorized'))
  ) {
    return {
      message: `Supabase rechazó este correo electrónico. (${raw})`,
      needsConfirmation: false,
    };
  }

  if (lower.includes('password should be at least') || lower.includes('weak_password')) {
    return {
      message: 'La contraseña debe tener al menos 6 caracteres.',
      needsConfirmation: false,
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed')
  ) {
    return {
      message:
        'No se pudo conectar con el servidor de Supabase (el proyecto puede estar pausado o no disponible). Puedes entrar ahora usando el modo local.',
      needsConfirmation: false,
    };
  }

  return {
    message: raw,
    needsConfirmation: false,
  };
}
