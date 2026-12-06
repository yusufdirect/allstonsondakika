import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { coverPhotoId } from './content.js';

export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'];
export const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
const formats = new Set(['jpeg', 'png', 'webp']);

export async function preparePhoto(input) {
  const image = sharp(input, { limitInputPixels: 64_000_000, failOn: 'error' });
  const { format } = await image.metadata();
  if (!formats.has(format)) throw new Error('Unsupported photo format.');
  const bytes = await image.rotate().resize({
    width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true
  }).webp({ quality: 84 }).toBuffer();
  return { id: createHash('sha256').update(bytes).digest('hex'), bytes };
}

export async function storePhoto(db, { id, bytes }) {
  await db.query(`INSERT INTO photos (id, image) VALUES ($1, $2)
    ON CONFLICT (id) DO UPDATE SET touched_at=now()`, [id, bytes]);
  // Allow time to finish a draft. Saved placements, covers and soft-deleted posts retain their files.
  await db.query(`DELETE FROM photos p WHERE p.touched_at < now() - interval '7 days'
    AND NOT EXISTS (SELECT 1 FROM article_photos ap WHERE ap.photo_id=p.id)
    AND NOT EXISTS (SELECT 1 FROM articles a WHERE a.image_url='/media/photos/' || p.id)`);
}

export async function readPhoto(db, id, admin) {
  const result = await db.query(`SELECT p.image FROM photos p WHERE p.id=$1 AND ($2::boolean OR
    EXISTS (SELECT 1 FROM article_photos ap JOIN articles a ON a.id=ap.article_id
      WHERE ap.photo_id=p.id AND a.status='published' AND a.deleted_at IS NULL) OR
    EXISTS (SELECT 1 FROM articles a WHERE a.image_url='/media/photos/' || p.id
      AND a.status='published' AND a.deleted_at IS NULL))`, [id, admin]);
  return result.rows[0]?.image;
}

// Fetch placements in the same snapshot as the text their offsets refer to.
export const selectPlacements = `COALESCE((SELECT json_agg(json_build_object(
  'locale', ap.locale, 'id', ap.photo_id, 'offset', ap.text_offset, 'caption', ap.caption, 'alt', ap.alt
  ) ORDER BY ap.locale, ap.sequence) FROM article_photos ap WHERE ap.article_id=a.id), '[]'::json)`;

export async function claimPhotos(db, data) {
  const ids = new Set([...data.tr.photos, ...data.en.photos].map((photo) => photo.id));
  const cover = coverPhotoId(data.image);
  if (cover) ids.add(cover);
  if (!ids.size) return;
  const result = await db.query('UPDATE photos SET touched_at=now() WHERE id=ANY($1::text[])', [[...ids]]);
  if (result.rowCount !== ids.size) {
    const error = new Error('A photo is no longer available. Remove it and upload it again.');
    error.code = 'PHOTO_MISSING';
    throw error;
  }
}

export async function savePlacements(db, articleId, locale, photos) {
  await db.query('DELETE FROM article_photos WHERE article_id=$1 AND locale=$2', [articleId, locale]);
  if (!photos.length) return;
  await db.query(`INSERT INTO article_photos (article_id, locale, sequence, text_offset, photo_id, caption, alt)
    SELECT $1, $2, p.ordinality, p.pos, p.id, p.caption, p.alt
    FROM unnest($3::int[], $4::text[], $5::text[], $6::text[]) WITH ORDINALITY AS p(pos,id,caption,alt,ordinality)`,
  [articleId, locale, photos.map(p => p.offset), photos.map(p => p.id), photos.map(p => p.caption), photos.map(p => p.alt)]);
}
