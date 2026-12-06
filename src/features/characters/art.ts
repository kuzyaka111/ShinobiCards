import { db } from '@/lib/db';
import { updateCharacter } from './api';

const BUCKET = 'character-art';
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_RESULT_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 800;
const SIGNED_URL_TTL_SECONDS = 60 * 60;

export async function compressArt(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Выберите файл изображения');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Исходный файл больше 20 МБ');
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Браузер не поддерживает обработку изображений');
    }
    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.85);
    });
    if (!blob) {
      throw new Error('Не удалось сжать изображение');
    }
    if (blob.size > MAX_RESULT_BYTES) {
      throw new Error('Арт больше 2 МБ даже после сжатия');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadCharacterArt(
  characterId: string,
  file: File,
  previousPath: string | null,
): Promise<string> {
  const client = db();
  const blob = await compressArt(file);
  const path = `${characterId}/art-${Date.now()}.webp`;

  const { error: uploadError } = await client.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/webp', upsert: false });
  if (uploadError) {
    throw uploadError;
  }

  try {
    await updateCharacter(characterId, { art_path: path });
  } catch (error) {
    await client.storage.from(BUCKET).remove([path]);
    throw error;
  }

  if (previousPath && previousPath !== path) {
    void client.storage
      .from(BUCKET)
      .remove([previousPath])
      .then(() => undefined, () => undefined);
  }

  return path;
}

export async function removeCharacterArt(characterId: string, path: string): Promise<void> {
  await updateCharacter(characterId, { art_path: null });
  void db()
    .storage.from(BUCKET)
    .remove([path])
    .then(() => undefined, () => undefined);
}

export async function getCharacterArtUrl(path: string): Promise<string> {
  const { data, error } = await db()
    .storage.from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error) {
    throw error;
  }
  return data.signedUrl;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Не удалось прочитать изображение'));
    image.src = url;
  });
}
