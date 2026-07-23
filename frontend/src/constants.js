export const LOGO_URL = 'https://cdn.discordapp.com/attachments/1528317324598185996/1529802350896615534/1784449788254.png';
export const API_ORIGIN = (process.env.REACT_APP_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

/**
 * Product images may be a local path (self-hosted, e.g. "/uploads/products/x.jpg")
 * or a full Vercel Blob URL (Vercel deployment, e.g. "https://xyz.public.blob.vercel-storage.com/...").
 * This resolves either into something an <img> tag can use directly.
 */
export function resolveImageUrl(imageUrl) {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl; // already a full URL (Blob storage)
  return `${API_ORIGIN}${imageUrl}`; // local relative path (self-hosted disk storage)
}
