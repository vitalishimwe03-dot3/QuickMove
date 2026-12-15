import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env';
import { badRequest } from './errors';

const here = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = path.resolve(here, '../../uploads');

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (!ALLOWED_TYPES[file.mimetype]) {
      cb(badRequest('Only JPEG, PNG, WEBP, GIF or SVG images are allowed'));
      return;
    }
    cb(null, true);
  },
});

function cloudinaryConfigured(): boolean {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

async function uploadToCloudinary(buffer: Buffer, filename: string): Promise<{ url: string; publicId: string }> {
  const endpoint = `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`;
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)]), filename);
  form.append('upload_preset', 'quick_move_rwanda');

  const signature = crypto
    .createHmac('sha1', env.CLOUDINARY_API_SECRET)
    .update(`timestamp=${Math.floor(Date.now() / 1000)}${env.CLOUDINARY_API_KEY}`)
    .digest('hex');

  form.append('timestamp', String(Math.floor(Date.now() / 1000)));
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('signature', signature);

  const response = await fetch(endpoint, { method: 'POST', body: form });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Cloudinary upload failed (${response.status}): ${body.slice(0, 200)}`);
  }
  const data = (await response.json()) as { secure_url: string; public_id: string };
  return { url: data.secure_url, publicId: data.public_id };
}

async function saveLocally(buffer: Buffer, filename: string): Promise<{ url: string; publicId: string }> {
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(filename) || '.jpg'}`;
  await fs.promises.writeFile(path.join(UPLOADS_ROOT, safeName), buffer);
  return { url: `/uploads/${safeName}`, publicId: safeName };
}

/** Persist an uploaded image (Cloudinary when configured, otherwise local disk). */
export async function storeImage(buffer: Buffer, originalName: string): Promise<{ url: string; publicId: string }> {
  if (cloudinaryConfigured()) {
    try {
      return await uploadToCloudinary(buffer, originalName);
    } catch {
      // fall back to local storage so uploads never fail hard
    }
  }
  return saveLocally(buffer, originalName);
}

/** Best-effort removal — local files only (Cloudinary cleanup uses its SDK). */
export async function removeImage(publicId: string): Promise<void> {
  if (publicId.includes('/') || publicId.includes('\\') || publicId.includes('..')) return;
  if (cloudinaryConfigured() && !publicId.match(/\.(jpg|jpeg|png|webp|gif|svg)$/i)) return;
  try {
    await fs.promises.unlink(path.join(UPLOADS_ROOT, publicId));
  } catch {
    /* already gone */
  }
}
