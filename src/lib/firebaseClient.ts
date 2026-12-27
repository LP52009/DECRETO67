import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirebaseError(error: unknown): string {
  if (!error) return 'Error inesperado de Firebase.';
  const raw = error instanceof Error ? error.message : String(error);

  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed?.error) {
      const lower = parsed.error.toLowerCase();
      if (lower.includes('quota exceeded')) {
        return 'Se alcanzó la cuota diaria gratuita de Firestore. Intenta nuevamente mañana.';
      }
      if (lower.includes('permission') || lower.includes('insufficient')) {
        return 'No tienes permisos para realizar esta acción en la base de datos.';
      }
      return parsed.error;
    }
  } catch {
    // not JSON
  }

  const lower = raw.toLowerCase();
  if (lower.includes('popup-closed-by-user')) {
    return 'Se cerró la ventana de inicio de sesión antes de completar.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Se alcanzó la cuota diaria gratuita de Firestore. Intenta nuevamente mañana.';
  }
  if (lower.includes('network-request-failed')) {
    return 'No se pudo conectar con Google. Revisa tu conexión a internet.';
  }
  return raw;
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
