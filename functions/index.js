const functions = require('@google-cloud/functions-framework');
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { SecretManagerServiceClient } = require('@google-cloud/secret-manager');
const { KINDS, MIME_TYPES } = require('./documents');

const PROJECT_ID = 'erkiale-9459d';
const PROJECT_NUMBER = '876350107462';
// Se puede cambiar al desplegar con --set-env-vars GEMINI_MODEL=... cuando Google retire este.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
// Las mismas cuentas que isSignedIn() en firestore.rules.
const ALLOWED_EMAILS = ['jose.erquiaga@gmail.com', 'milnelas77@gmail.com'];

initializeApp({ projectId: PROJECT_ID });

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '15mb' }));

const secretClient = new SecretManagerServiceClient();
let cachedApiKey = null;

async function getApiKey() {
  if (cachedApiKey) return cachedApiKey;
  const name = `projects/${PROJECT_NUMBER}/secrets/gemini-api-key/versions/latest`;
  const [version] = await secretClient.accessSecretVersion({ name });
  cachedApiKey = version.payload.data.toString('utf8').trim();
  return cachedApiKey;
}

// Solo las cuentas de la app pueden gastar la cuota de Gemini.
async function requireUser(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) return res.status(401).json({ error: 'Falta iniciar sesión' });
  let user;
  try {
    user = await getAuth().verifyIdToken(token);
  } catch {
    return res.status(401).json({ error: 'Sesión no válida' });
  }
  if (!user.email_verified || !ALLOWED_EMAILS.includes(user.email)) {
    return res.status(403).json({ error: 'Cuenta sin acceso' });
  }
  next();
}

// Cloud Functions v2 forwards the request to the container root ("/"),
// not to a path matching the function name in the cloudfunctions.net URL.
app.post('/', requireUser, async (req, res) => {
  const { imageBase64, mimeType, kind = 'expense' } = req.body || {};
  if (typeof imageBase64 !== 'string' || !imageBase64) return res.status(400).json({ error: 'imageBase64 required' });
  if (!MIME_TYPES.includes(mimeType)) return res.status(400).json({ error: 'Tipo de archivo no admitido' });
  if (!Object.hasOwn(KINDS, kind)) return res.status(400).json({ error: 'kind no válido' });

  try {
    const { prompt, schema } = KINDS[kind];
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        contents: [{ parts: [{ inlineData: { mimeType, data: imageBase64 } }, { text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
      },
      // La clave va en la cabecera, no en la URL, para que no acabe en los registros.
      { headers: { 'x-goog-api-key': await getApiKey() }, timeout: 55000 }
    );
    const parts = response.data.candidates?.[0]?.content?.parts || [];
    const text = parts.filter(p => !p.thought).map(p => p.text || '').join('');
    res.json(JSON.parse(text));
  } catch (error) {
    const upstream = error?.response?.status;
    console.error('analyzeDocument', kind, upstream || '', error?.response?.data?.error?.message || error.message);
    res.status(upstream === 429 ? 429 : 502).json({ error: 'No se pudo leer el documento' });
  }
});

functions.http('app', app);
