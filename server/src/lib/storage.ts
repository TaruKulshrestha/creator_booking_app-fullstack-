import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env';
import { AppError } from './errors';

export const UPLOAD_ROOT = path.resolve(__dirname, '..', '..', 'uploads');
const AVATAR_DIR = path.join(UPLOAD_ROOT, 'avatars');

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
export const ALLOWED_IMAGE_TYPES = Object.keys(EXT);

/** Check the file's magic bytes so a renamed non-image can't be stored. */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

async function uploadToCloudinary(buf: Buffer, mime: string, publicId: string): Promise<string> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const params: Record<string, string> = {
    folder: 'slotly/avatars',
    overwrite: 'true',
    public_id: publicId,
    timestamp,
  };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  const signature = crypto
    .createHash('sha1')
    .update(toSign + env.CLOUDINARY_API_SECRET)
    .digest('hex');
  const form = new FormData();
  form.append('file', `data:${mime};base64,${buf.toString('base64')}`);
  for (const [k, v] of Object.entries(params)) form.append(k, v);
  form.append('api_key', env.CLOUDINARY_API_KEY!);
  form.append('signature', signature);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: form,
    },
  );
  if (!res.ok) {
    console.error(`[upload] Cloudinary error ${res.status}: ${await res.text()}`);
    throw new AppError(502, 'UPLOAD_FAILED', 'Upload failed. Please try again.');
  }
  const json = (await res.json()) as { secure_url: string };
  return json.secure_url;
}

/** Store an avatar and return its public URL. Replaces the user's previous local file. */
export async function saveAvatar(
  userId: string,
  buf: Buffer,
  previousUrl?: string | null,
): Promise<string> {
  const mime = sniffImage(buf);
  if (!mime) throw new AppError(400, 'INVALID_FILE', 'Choose a JPG, PNG or WebP image');

  if (env.cloudinaryEnabled) return uploadToCloudinary(buf, mime, userId);

  await fs.mkdir(AVATAR_DIR, { recursive: true });
  const file = `${userId}-${crypto.randomBytes(6).toString('hex')}.${EXT[mime]}`;
  await fs.writeFile(path.join(AVATAR_DIR, file), buf);

  if (previousUrl?.startsWith('/uploads/avatars/')) {
    const old = path.join(AVATAR_DIR, path.basename(previousUrl));
    fs.unlink(old).catch(() => undefined);
  }
  return `/uploads/avatars/${file}`;
}
