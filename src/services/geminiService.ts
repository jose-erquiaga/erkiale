import { auth } from '../lib/firebase';

export interface ScannedExpenseComponent {
  concept: string;
  quantity: number;
  unitPrice: number;
  price: number;
}

export interface ScannedExpenseDocument {
  provider: string;
  date: string;
  components: ScannedExpenseComponent[];
}

// Cloud Function proxy: keeps the Gemini API key in Secret Manager instead
// of shipping it inside the client bundle, and only answers to signed-in
// accounts with access (functions/index.js).
const ANALYZE_DOCUMENT_URL = 'https://europe-west1-erkiale-9459d.cloudfunctions.net/analyzeDocument';

const fileToBase64 = (file: File): Promise<string> => {
  const reader = new FileReader();
  const promise = new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = () => reject(reader.error);
  });
  reader.readAsDataURL(file);
  return promise;
};

async function analyze(file: File, kind: 'expense' | 'quote'): Promise<any> {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error('Inicia sesión para leer documentos.');

  const response = await fetch(ANALYZE_DOCUMENT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ imageBase64: await fileToBase64(file), mimeType: file.type, kind }),
  });

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('429: Cuota de IA agotada.');
    }
    throw new Error(`Error al analizar el documento: ${response.status}`);
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(data.error);
  }
  return data;
}

// Extracts a single invoice/receipt as one provider + one date + every
// individual line-item component with its own quantity/unit price, so the
// user can review and correct each component before it becomes an expense.
export const scanExpenseInvoice = async (file: File): Promise<ScannedExpenseDocument> => {
  const data = await analyze(file, 'expense');
  return {
    provider: data.provider || '',
    date: data.date || '',
    components: Array.isArray(data.components) ? data.components : [],
  };
};

/** Presupuesto o factura de una empresa externa, sin validar: pásalo por normalizeQuote. */
export const scanExternalQuote = (file: File): Promise<unknown> => analyze(file, 'quote');
