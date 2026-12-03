/**
 * Photos are stored inside IndexedDB as data URLs, so shrink them first:
 * a 12 MP phone photo would otherwise be several megabytes per row.
 */
const MAX_EDGE = 1280;
const QUALITY = 0.72;

export async function compressPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('That file is not an image. Attach a JPG, PNG or WebP photo.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('That photo is over 25 MB. Take a smaller one.');
  }

  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not process that photo in this browser.');
  context.drawImage(bitmap, 0, 0, width, height);
  if ('close' in bitmap) bitmap.close();

  const dataUrl = canvas.toDataURL('image/jpeg', QUALITY);
  if (!dataUrl.startsWith('data:image/')) throw new Error('Could not read that photo.');
  return dataUrl;
}

async function loadBitmap(file: File): Promise<ImageBitmap> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to the <img> path */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not read that image file.'));
      element.src = url;
    });
    return await createImageBitmap(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface Position {
  lat: number;
  lng: number;
  accuracy: number;
}

export function readPosition(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser cannot read GPS. Enter the coordinates by hand.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          accuracy: Math.round(position.coords.accuracy),
        }),
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was blocked. Allow it in the address bar, or type the coordinates.'
            : 'Could not get a GPS fix. Try again outdoors, or type the coordinates.';
        reject(new Error(message));
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  });
}
