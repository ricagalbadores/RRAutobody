import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface FirebaseClientConfig {
  apiKey?: string;
}

function loadFirebaseApiKey(): string {
  try {
    const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseClientConfig;
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

async function verifyFirebaseIdToken(
  idToken: string,
): Promise<{ uid: string; emailVerified: boolean; email: string } | null> {
  if (!FIREBASE_API_KEY || !idToken || idToken.length > 8192) {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean; email?: string }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      emailVerified: Boolean(user.emailVerified),
      email: typeof user.email === 'string' ? user.email : '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function hasValidMediaHeader(mime: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (mime === 'video/mp4' || mime === 'video/quicktime') {
    return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mime === 'video/webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

function getSafeReturnBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim();
  if (configured.startsWith('https://') || configured.startsWith('http://')) {
    return configured.replace(/\/$/, '');
  }
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || `localhost:${PORT}`;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      fallthrough: false,
    }),
  );

  app.use('/uploads', (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(404).json({ error: 'Media not found' });
  });

  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    const squareToken = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
    const squareLocationId = (process.env.SQUARE_LOCATION_ID || '').trim();
    const squareEnvironment =
      (process.env.SQUARE_ENVIRONMENT || 'sandbox').trim().toLowerCase() === 'production'
        ? 'production'
        : 'sandbox';
    const squareConfigured = squareToken.length > 0 && squareLocationId.length > 0;
    res.json({
      squareConfigured,
      squareEnvironment,
      stripeConfigured: stripeKey.length > 0,
      developerFeePct: 10,
      providerLabel: squareConfigured
        ? `Square Checkout (${squareEnvironment})`
        : 'Square Receipt Ledger (10% Developer Fee)',
    });
  });

  app.post(
    '/api/payments/square-checkout',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const verifiedUser = await verifyFirebaseIdToken(extractBearerToken(req));
      if (!verifiedUser) {
        res.status(401).json({ error: 'Sign in before checking out.' });
        return;
      }
      if (!verifiedUser.emailVerified) {
        res.status(403).json({ error: 'A verified email is required before checkout.' });
        return;
      }

      const body = req.body as {
        title?: unknown;
        unitPrice?: unknown;
        quantity?: unknown;
        commissionPct?: unknown;
        transactionType?: unknown;
      };

      const safeTitle =
        typeof body.title === 'string' && body.title.trim().length > 0
          ? body.title.trim().slice(0, 120)
          : 'R&R AUTOBODY Service / Order';
      const unitPrice = Number(body.unitPrice);
      const quantity = Math.round(Number(body.quantity ?? 1));
      const requestedPct = Number(body.commissionPct ?? 10);
      const developerFeePct = Number.isFinite(requestedPct)
        ? Math.max(10, Math.min(50, Number(requestedPct.toFixed(2))))
        : 10;

      if (
        !Number.isFinite(unitPrice) ||
        unitPrice < 1 ||
        unitPrice > 2000000 ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 50
      ) {
        res.status(400).json({ error: 'Invalid checkout amount or quantity.' });
        return;
      }

      const grossAmount = Number((unitPrice * quantity).toFixed(2));
      const platformFee = Number(((grossAmount * developerFeePct) / 100).toFixed(2));
      const netEarnings = Number((grossAmount - platformFee).toFixed(2));
      const receiptNumber = `RNR-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;

      const squareToken = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
      const squareLocationId = (process.env.SQUARE_LOCATION_ID || '').trim();
      const squareEnvironment =
        (process.env.SQUARE_ENVIRONMENT || 'sandbox').trim().toLowerCase() === 'production'
          ? 'production'
          : 'sandbox';
      const squareConfigured = squareToken.length > 0 && squareLocationId.length > 0;

      if (squareConfigured) {
        const apiBase =
          squareEnvironment === 'production'
            ? 'https://connect.squareup.com'
            : 'https://connect.squareupsandbox.com';
        const returnBase = getSafeReturnBaseUrl(req);
        try {
          const sqRes = await fetch(`${apiBase}/v2/online-checkout/payment-links`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${squareToken}`,
              'Content-Type': 'application/json',
              'Square-Version': '2024-08-21',
            },
            body: JSON.stringify({
              idempotency_key: crypto.randomUUID(),
              quick_pay: {
                name: safeTitle,
                price_money: {
                  amount: Math.round(grossAmount * 100),
                  currency: 'USD',
                },
                location_id: squareLocationId,
              },
              checkout_options: {
                redirect_url: `${returnBase}/?payment=square_success&receipt=${encodeURIComponent(receiptNumber)}`,
              },
            }),
          });
          const sqData = (await sqRes.json()) as {
            payment_link?: { id?: string; url?: string; long_url?: string; order_id?: string };
          };
          const checkoutUrl = sqData.payment_link?.url || sqData.payment_link?.long_url || null;
          if (sqRes.ok && checkoutUrl) {
            res.json({
              squareConfigured: true,
              squareEnvironment,
              paymentProvider: 'square',
              grossAmount,
              commissionPct: developerFeePct,
              platformFee,
              netEarnings,
              receiptNumber,
              receiptUrl: checkoutUrl.slice(0, 400),
              squarePaymentId: (sqData.payment_link?.order_id || sqData.payment_link?.id || '').slice(0, 128),
              checkoutUrl,
            });
            return;
          }
        } catch {
          // Fall back gracefully to Square receipt ledger if live Square API request fails
        }
      }

      res.json({
        squareConfigured,
        squareEnvironment,
        paymentProvider: 'square_ledger',
        grossAmount,
        commissionPct: developerFeePct,
        platformFee,
        netEarnings,
        receiptNumber,
        receiptUrl: '',
        squarePaymentId: '',
        checkoutUrl: null,
      });
    },
  );

  app.post(
    '/api/payments/square-connect',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const verifiedUser = await verifyFirebaseIdToken(extractBearerToken(req));
      if (!verifiedUser) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!verifiedUser.emailVerified) {
        res.status(403).json({ error: 'Verified email required to connect a Square payout account.' });
        return;
      }

      const body = req.body as {
        squareAccountId?: unknown;
        squareEmail?: unknown;
      };
      const rawAccountId =
        typeof body.squareAccountId === 'string' ? body.squareAccountId.trim() : '';
      const rawEmail =
        typeof body.squareEmail === 'string' && body.squareEmail.trim().length > 0
          ? body.squareEmail.trim().toLowerCase()
          : verifiedUser.email.toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 120) {
        res.status(400).json({ error: 'Enter a valid Square account email address.' });
        return;
      }
      if (rawAccountId.length > 128) {
        res.status(400).json({ error: 'Square Merchant / Location ID is too long.' });
        return;
      }

      const squareToken = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
      const squareLocationId = (process.env.SQUARE_LOCATION_ID || '').trim();
      const squareEnvironment =
        (process.env.SQUARE_ENVIRONMENT || 'sandbox').trim().toLowerCase() === 'production'
          ? 'production'
          : 'sandbox';
      const squareConfigured = squareToken.length > 0 && squareLocationId.length > 0;

      const resolvedAccountId =
        rawAccountId || `sq_${verifiedUser.uid.slice(0, 12)}_${crypto.randomBytes(2).toString('hex')}`;

      res.json({
        connected: true,
        squareConfigured,
        squareEnvironment,
        squareAccountId: resolvedAccountId,
        squareEmail: rawEmail,
        dashboardUrl:
          squareEnvironment === 'production'
            ? 'https://squareup.com/dashboard'
            : 'https://squareupsandbox.com/dashboard',
      });
    },
  );

  app.post(
    '/api/stripe/connect-onboarding',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const verifiedUser = await verifyFirebaseIdToken(extractBearerToken(req));
      if (!verifiedUser) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!verifiedUser.emailVerified) {
        res.status(403).json({ error: 'Verified email required for seller payout onboarding.' });
        return;
      }

      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      if (!stripeKey) {
        res.json({
          configured: false,
          message:
            'Live Stripe Connect requires STRIPE_SECRET_KEY in environment Secrets. Sellers can still track commission-split payouts in the Seller Dashboard.',
        });
        return;
      }

      try {
        const accountParams = new URLSearchParams({
          type: 'express',
          email: verifiedUser.email,
          'capabilities[card_payments][requested]': 'true',
          'capabilities[transfers][requested]': 'true',
          'metadata[firebaseUid]': verifiedUser.uid,
        });

        const accountRes = await fetch('https://api.stripe.com/v1/accounts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: accountParams.toString(),
        });

        const accountData = (await accountRes.json()) as { id?: string; error?: { message?: string } };
        if (!accountRes.ok || !accountData.id) {
          res.status(400).json({ error: accountData.error?.message || 'Unable to create Stripe Connect account.' });
          return;
        }

        const returnBase = getSafeReturnBaseUrl(req);
        const linkParams = new URLSearchParams({
          account: accountData.id,
          refresh_url: `${returnBase}/?connect=refresh`,
          return_url: `${returnBase}/?connect=complete`,
          type: 'account_onboarding',
        });

        const linkRes = await fetch('https://api.stripe.com/v1/account_links', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: linkParams.toString(),
        });
        const linkData = (await linkRes.json()) as { url?: string; error?: { message?: string } };
        if (!linkRes.ok || !linkData.url) {
          res.status(400).json({ error: linkData.error?.message || 'Unable to generate Stripe onboarding link.' });
          return;
        }

        res.json({
          configured: true,
          stripeAccountId: accountData.id,
          onboardingUrl: linkData.url,
        });
      } catch {
        res.status(502).json({ error: 'Stripe Connect onboarding service unavailable.' });
      }
    },
  );

  app.post(
    '/api/marketplace/checkout-preview',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const verifiedUser = await verifyFirebaseIdToken(extractBearerToken(req));
      if (!verifiedUser) {
        res.status(401).json({ error: 'Sign in before checking out.' });
        return;
      }

      const body = req.body as {
        listingTitle?: unknown;
        unitPrice?: unknown;
        quantity?: unknown;
        commissionPct?: unknown;
        sellerStripeAccountId?: unknown;
      };

      const unitPrice = Number(body.unitPrice);
      const quantity = Math.round(Number(body.quantity));
      const requestedPct = Number(body.commissionPct ?? 10);
      const commissionPct = Number.isFinite(requestedPct)
        ? Math.max(10, Math.min(50, Number(requestedPct.toFixed(2))))
        : 10;

      if (
        !Number.isFinite(unitPrice) ||
        unitPrice < 1 ||
        unitPrice > 2000000 ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 50
      ) {
        res.status(400).json({ error: 'Invalid checkout amounts.' });
        return;
      }

      const grossAmount = Number((unitPrice * quantity).toFixed(2));
      const platformFee = Number(((grossAmount * commissionPct) / 100).toFixed(2));
      const sellerEarnings = Number((grossAmount - platformFee).toFixed(2));

      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      const sellerAcct =
        typeof body.sellerStripeAccountId === 'string' ? body.sellerStripeAccountId.trim() : '';

      if (stripeKey && sellerAcct.startsWith('acct_')) {
        try {
          const returnBase = getSafeReturnBaseUrl(req);
          const sessionParams = new URLSearchParams({
            mode: 'payment',
            success_url: `${returnBase}/?checkout=success`,
            cancel_url: `${returnBase}/?checkout=cancelled`,
            'line_items[0][price_data][currency]': 'usd',
            'line_items[0][price_data][product_data][name]':
              typeof body.listingTitle === 'string' ? body.listingTitle.slice(0, 120) : 'Automotive Item',
            'line_items[0][price_data][unit_amount]': String(Math.round(unitPrice * 100)),
            'line_items[0][quantity]': String(quantity),
            'payment_intent_data[application_fee_amount]': String(Math.round(platformFee * 100)),
            'payment_intent_data[transfer_data][destination]': sellerAcct,
          });

          const sessionRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: sessionParams.toString(),
          });
          const sessionData = (await sessionRes.json()) as { url?: string };
          if (sessionRes.ok && sessionData.url) {
            res.json({
              grossAmount,
              commissionPct,
              platformFee,
              sellerEarnings,
              paymentProvider: 'stripe_connect',
              checkoutUrl: sessionData.url,
            });
            return;
          }
        } catch {
          // Fall back cleanly to ledger checkout when external Stripe request fails
        }
      }

      res.json({
        grossAmount,
        commissionPct,
        platformFee,
        sellerEarnings,
        paymentProvider: stripeKey ? 'stripe_connect' : 'platform_escrow',
        checkoutUrl: null,
      });
    },
  );

  app.post(
    '/api/upload-image',
    express.json({ limit: '4mb' }),
    async (req: Request, res: Response) => {
      const verifiedUser = await verifyFirebaseIdToken(extractBearerToken(req));

      if (!verifiedUser) {
        res.status(401).json({ error: 'Sign in before uploading images.' });
        return;
      }
      if (!verifiedUser.emailVerified) {
        res.status(403).json({ error: 'A verified email is required to upload images.' });
        return;
      }

      const body = req.body as { dataUrl?: unknown };
      if (typeof body?.dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing image payload.' });
        return;
      }

      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
        return;
      }

      const mime = `image/${match[1]}`;
      const ext = MIME_TO_EXT[mime];
      const buffer = Buffer.from(match[2], 'base64');

      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES || !hasValidMediaHeader(mime, buffer)) {
        res.status(400).json({ error: 'Invalid or oversized image payload.' });
        return;
      }

      const safeFilename = `img_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, safeFilename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file destination.' });
        return;
      }

      try {
        await fs.promises.writeFile(targetPath, buffer);
        res.status(201).json({ url: `/uploads/${safeFilename}`, mediaType: 'image' });
      } catch {
        res.status(500).json({ error: 'Failed to store uploaded image.' });
      }
    },
  );

  app.post(
    '/api/upload-media',
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'],
      limit: '25mb',
    }),
    async (req: Request, res: Response) => {
      const verifiedUser = await verifyFirebaseIdToken(extractBearerToken(req));

      if (!verifiedUser) {
        res.status(401).json({ error: 'Sign in before uploading media.' });
        return;
      }
      if (!verifiedUser.emailVerified) {
        res.status(403).json({ error: 'A verified email is required to upload media.' });
        return;
      }

      const contentType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const ext = MIME_TO_EXT[contentType];
      if (!ext) {
        res.status(400).json({ error: 'Unsupported media format. Upload JPG, PNG, WebP, MP4, or WebM.' });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const isVideo = contentType.startsWith('video/');
      const maxSize = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;

      if (buffer.length === 0 || buffer.length > maxSize || !hasValidMediaHeader(contentType, buffer)) {
        res.status(400).json({ error: 'Invalid or oversized media file.' });
        return;
      }

      const prefix = isVideo ? 'vid' : 'img';
      const safeFilename = `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, safeFilename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file destination.' });
        return;
      }

      try {
        await fs.promises.writeFile(targetPath, buffer);
        res.status(201).json({
          url: `/uploads/${safeFilename}`,
          mediaType: isVideo ? 'video' : 'image',
        });
      } catch {
        res.status(500).json({ error: 'Failed to store uploaded media.' });
      }
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const socketsByUid = new Map<string, Set<WebSocket>>();

  function broadcastPresence() {
    const onlineUserIds = Array.from(socketsByUid.keys());
    const payload = JSON.stringify({ type: 'presence:list', onlineUserIds });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  function sendToRecipients(recipientIds: string[], payload: string) {
    for (const uid of recipientIds) {
      const sockets = socketsByUid.get(uid);
      if (!sockets) continue;
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(payload);
        }
      }
    }
  }

  wss.on('connection', (ws) => {
    let authedUid: string | null = null;

    ws.on('message', async (rawData) => {
      let msg: {
        type?: string;
        token?: string;
        threadId?: string;
        recipientIds?: string[];
        recipientId?: string;
        isTyping?: boolean;
      };
      try {
        msg = JSON.parse(String(rawData)) as typeof msg;
      } catch {
        return;
      }

      if (msg.type === 'auth' && typeof msg.token === 'string') {
        const verified = await verifyFirebaseIdToken(msg.token);
        if (!verified) {
          ws.close(4001, 'Unauthorized');
          return;
        }
        authedUid = verified.uid;
        if (!socketsByUid.has(authedUid)) {
          socketsByUid.set(authedUid, new Set());
        }
        socketsByUid.get(authedUid)!.add(ws);
        broadcastPresence();
        return;
      }

      if (!authedUid) return;

      const targets = Array.isArray(msg.recipientIds)
        ? msg.recipientIds.filter((id) => typeof id === 'string' && id !== authedUid)
        : typeof msg.recipientId === 'string' && msg.recipientId !== authedUid
          ? [msg.recipientId]
          : [];

      if (msg.type === 'typing' && typeof msg.threadId === 'string' && targets.length > 0) {
        sendToRecipients(
          targets,
          JSON.stringify({
            type: 'typing',
            threadId: msg.threadId,
            senderId: authedUid,
            isTyping: Boolean(msg.isTyping),
          }),
        );
      } else if (msg.type === 'notify:ping' && targets.length > 0) {
        sendToRecipients(
          targets,
          JSON.stringify({
            type: 'notify:ping',
            senderId: authedUid,
          }),
        );
      }
    });

    ws.on('close', () => {
      if (authedUid && socketsByUid.has(authedUid)) {
        const set = socketsByUid.get(authedUid)!;
        set.delete(ws);
        if (set.size === 0) {
          socketsByUid.delete(authedUid);
        }
        broadcastPresence();
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ApexLine Automotive Platform server running on port ${PORT}`);
  });
}

void startServer();
