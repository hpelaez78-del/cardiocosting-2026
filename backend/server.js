const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./src/config/db');
const { ejecutarMigraciones } = require('./src/services/migracionesService');
const authRoutes = require('./src/routes/authRoutes');
const apiRoutes = require('./src/routes/apiRoutes');
const conveniosRoutes = require('./src/routes/conveniosRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '0.0.0.0';

if (!process.env.JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET no está definido. Configúralo en tu archivo .env.');
  process.exit(1);
}

app.disable('x-powered-by');

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5175',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5175',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

const envAllowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set([...defaultAllowedOrigins, ...envAllowedOrigins]);

const isAllowedOrigin = (origin) => {
  if (!origin) {
    return true;
  }

  if (allowedOrigins.has(origin)) {
    return true;
  }

  try {
    const url = new URL(origin);

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return false;
    }

    const hostname = url.hostname;
    const isLocal = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(hostname);
    const isVercel = hostname.endsWith('.vercel.app');
    const isPrivateNetwork =
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      /^172\.(1[6-9]|2[0-9]|3[01])\./.test(hostname);

    return isLocal || isVercel || isPrivateNetwork;
  } catch {
    return false;
  }
};

const CSP_API = "default-src 'none'; frame-ancestors 'none'";
const CSP_FRONTEND = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const esRutaApi = (req) => req.path === '/api' || req.path.startsWith('/api/');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', esRutaApi(req) ? CSP_API : CSP_FRONTEND);
  next();
});

app.use(cors({
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use((req, res, next) => {
  if (esRutaApi(req)) {
    res.setHeader('Cache-Control', 'no-store');
  }

  next();
});

app.use(express.json({ limit: '100kb' }));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'cardiocosting-backend',
    version: process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT || 'local',
  });
});

// Montaje de rutas (v1). No se mantiene el alias legacy /api.
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/convenios', conveniosRoutes);
app.use('/api/v1', apiRoutes);

// En producción el backend puede servir el build del frontend.
const rutaFrontend = path.resolve(__dirname, '..', 'frontend', 'dist');
const indexHtml = path.join(rutaFrontend, 'index.html');
const servirFrontend = process.env.SERVE_FRONTEND !== 'false' && fs.existsSync(indexHtml);

if (servirFrontend) {
  app.use(express.static(rutaFrontend, { index: false, maxAge: '1h' }));

  app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
    if (path.extname(req.path)) {
      return next();
    }

    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(indexHtml);
  });

  console.log(`[WEB] Frontend compilado servido desde ${rutaFrontend}`);
}

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido' });
  }

  console.error('[ERROR]', err);
  return res.status(500).json({ error: 'Error interno del servidor' });
});

const iniciar = async () => {
  await ejecutarMigraciones(db);
  await db.ensureDefaultConvenio();

  return new Promise((resolve, reject) => {
    const server = app.listen(PORT, HOST, () => {
      console.log(`Servidor backend ejecutándose en http://${HOST}:${PORT}`);
      resolve(server);
    });

    server.on('error', reject);
  });
};

if (require.main === module) {
  iniciar().catch((error) => {
    console.error('[BOOT] No se pudo iniciar el servidor:', error.message);
    process.exit(1);
  });
}

module.exports = { app, iniciar };
