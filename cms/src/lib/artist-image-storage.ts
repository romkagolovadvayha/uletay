import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from './config';
import { IMAGE_PRESETS } from './image-presets';
import { writeListVariant } from './upload';
import { fetchArtistImage } from './fetch-artist-image';

export function headlinerImageFilename(headlinerId: string): string {
  const slug = headlinerId.replace(/^hl-/, '') || 'artist';
  return `${slug}.webp`;
}

export function buildRandomHeadlinerImageFilename(headlinerId: string): string {
  const slug = headlinerId.replace(/^hl-/, '') || 'artist';
  const token = randomBytes(6).toString('hex');
  return `${slug}-${token}.webp`;
}

function imageUrlToLocalPath(imageUrl?: string | null): string | null {
  const trimmed = imageUrl?.trim();
  if (!trimmed) {
    return null;
  }

  const match = trimmed.match(/\/images\/([^/?#]+)$/);
  if (!match?.[1]) {
    return null;
  }

  return path.join(config.uploadDir, 'images', match[1]);
}

export async function deleteStoredHeadlinerImages(
  headlinerId: string,
  imageUrl?: string | null,
): Promise<void> {
  const candidates = new Set<string>();

  const fromUrl = imageUrlToLocalPath(imageUrl);
  if (fromUrl) {
    candidates.add(fromUrl);
  }

  candidates.add(path.join(config.uploadDir, 'images', headlinerImageFilename(headlinerId)));

  for (const filePath of candidates) {
    if (!existsSync(filePath)) {
      continue;
    }
    await unlink(filePath).catch(() => undefined);
  }
}

async function downloadImageBuffer(imageUrl: string): Promise<Buffer> {
  const response = await fetchArtistImage(imageUrl, 'UletayFestApp/1.0 (+https://uletayapp.ru)');

  if (!response.ok) {
    throw new Error(`Image download HTTP ${response.status}`);
  }

  const input = Buffer.from(await response.arrayBuffer());
  if (input.length < 1500) {
    throw new Error('Image too small');
  }

  return input;
}

export async function downloadAndOptimizeArtistImage(
  imageUrl: string,
  headlinerId: string,
  options?: { filename?: string; flattenBackground?: string },
): Promise<string> {
  const input = await downloadImageBuffer(imageUrl);
  const { width, height } = IMAGE_PRESETS.artist;
  let pipeline = sharp(input, { animated: false }).rotate();
  if (options?.flattenBackground) {
    pipeline = pipeline.flatten({ background: options.flattenBackground });
  }
  const output = await pipeline
    .resize(width, height, { fit: 'cover', position: 'centre' })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();

  const targetDir = path.join(config.uploadDir, 'images');
  await mkdir(targetDir, { recursive: true });
  const filename = options?.filename ?? headlinerImageFilename(headlinerId);
  await writeFile(path.join(targetDir, filename), output);
  await writeListVariant(input, targetDir, filename);

  return `${config.uploadUrl}/images/${filename}`;
}
