import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import routes from './routes';
import { env } from './config/env';
import { apiLimiter } from './middleware/rateLimit';
import { requestId } from './middleware/requestId';
import { errorHandler, notFoundHandler } from './lib/errors';
import { renderPlaceholder } from './lib/placeholders';
import { UPLOADS_ROOT } from './lib/storage';
import { openApiDocument } from './openapi';

const DOCS_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Quick Move Rwanda — API documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #f8fafc; font-family: Inter, system-ui, sans-serif; }
    .topbar { background: #0d1f40; color: #fff; padding: 14px 24px; display: flex; align-items: center; gap: 12px; }
    .topbar strong { font-size: 16px; }
    .topbar span { color: #fdb074; font-size: 13px; }
  </style>
</head>
<body>
  <div class="topbar"><strong>Quick Move Rwanda</strong><span>REST API documentation</span></div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        tryItOutEnabled: true,
      });
    };
  </script>
</body>
</html>`;

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const origins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser tools (no Origin header) and configured origins.
        if (!origin || origins.includes(origin) || origins.includes('*')) {
          callback(null, true);
          return;
        }
        // Reject disallowed origins without throwing — a thrown Error here would
        // reach the generic error handler and surface a misleading 500
        // ("Something went wrong on our side") instead of a proper CORS response.
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestId);

  // Local image uploads (Cloudinary is used when configured).
  app.use(
    '/uploads',
    express.static(UPLOADS_ROOT, { maxAge: '7d', fallthrough: true, index: false }),
  );

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'quick-move-rwanda-api',
        time: new Date().toISOString(),
        uptime: Math.round(process.uptime()),
      },
    });
  });

  // Deterministic branded placeholder images (offline friendly).
  app.get('/api/placeholder/:seed', (req, res) => {
    const seed = String(req.params.seed).replace(/\.svg$/i, '').slice(0, 60);
    const label = typeof req.query.label === 'string' ? req.query.label.slice(0, 60) : undefined;
    res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(renderPlaceholder(seed, label));
  });

  app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });

  app.get('/api/docs', (_req, res) => {
    res.type('html').send(DOCS_HTML);
  });

  app.use('/api', routes);

  // Serve the built web app from the same service (single-origin production).
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  const indexHtml = path.join(webDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(webDist, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
          else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      if (req.path.includes('.')) return next(); // real files → let static/404 handle them
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
