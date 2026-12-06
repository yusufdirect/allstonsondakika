export const LIMITS = Object.freeze({ title: 150, slug: 100, summary: 300, body: 20000, caption: 500, alt: 500 });
export const CATEGORIES = ['gundem', 'yerel', 'dunya', 'magazin'];
export const PHOTO_ID = /^[a-f0-9]{64}$/;
const uploadedPhoto = /^\/media\/photos\/([a-f0-9]{64})$/;

export function coverPhotoId(url) {
  return uploadedPhoto.exec(url)?.[1];
}

export function charCount(value) {
  return [...String(value ?? '')].length;
}

export function normalizeSlug(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function normalizeImage(value) {
  const image = String(value ?? '').trim();
  if (!image) return '';
  if (coverPhotoId(image)) return image;
  if (/^https:\/\/[^\s]+$/i.test(image)) return image;
  if (/^\/?images\/[a-zA-Z0-9._/-]+$/.test(image) && !image.includes('..')) {
    return `/${image.replace(/^\//, '')}`;
  }
  return null;
}

function values(input) {
  if (Array.isArray(input)) return input.map(String);
  return input == null ? [] : [String(input)];
}

// Each textarea is followed by a photo and another textarea. Ordinary posts have one textarea.
export function bodyFields(input, locale) {
  const texts = values(input[`body_${locale}`]);
  const ids = values(input[`photo_${locale}`]);
  const captions = values(input[`caption_${locale}`]);
  const descriptions = values(input[`alt_${locale}`]);
  return {
    texts: texts.length ? texts : [''],
    photos: ids.map((id, i) => ({ id, caption: captions[i] ?? '', alt: descriptions[i] ?? '' }))
  };
}

export function composeBody({ texts, photos }) {
  let body = '';
  const placements = [];
  for (const [i, part] of texts.entries()) {
    const text = part.replace(/\r\n?/g, '\n').trim();
    if (text) body += (body ? '\n\n' : '') + text;
    if (photos[i]) placements.push({ ...photos[i], offset: body.length });
  }
  return { body, photos: placements };
}

// Offsets refer to JS string positions in the saved plain text. Equal offsets keep adjacent photos in order.
export function splitBody(body, photos) {
  const texts = [];
  let start = 0;
  for (const photo of photos) {
    texts.push(body.slice(start, photo.offset).trim());
    start = photo.offset;
  }
  texts.push(body.slice(start).trim());
  return texts;
}

export function validatePost(input) {
  const data = {
    slug: normalizeSlug(input.slug),
    date: String(input.date ?? '').trim(),
    category: String(input.category ?? '').trim().toLowerCase(),
    image: normalizeImage(input.image),
    featured: input.featured === 'on',
    status: input.status === 'published' ? 'published' : 'draft',
    tr: {}, en: {}
  };
  const errors = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug) || charCount(data.slug) > LIMITS.slug) {
    errors.push('Slug must use lowercase letters, numbers, and hyphens (up to 100 characters).');
  }
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.date);
  const parsed = parts && new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])));
  if (!parts || parsed.getUTCFullYear() !== Number(parts[1]) || parsed.getUTCMonth() !== Number(parts[2]) - 1 || parsed.getUTCDate() !== Number(parts[3])) {
    errors.push('Enter a valid article date.');
  }
  if (!CATEGORIES.includes(data.category)) errors.push('Choose a category.');
  if (data.image === null) errors.push('Image must be an uploaded photo, an HTTPS URL, or a path under images/.');
  for (const locale of ['tr', 'en']) {
    const fields = bodyFields(input, locale);
    if (fields.texts.length !== fields.photos.length + 1) errors.push(`Check the photo positions in the ${locale.toUpperCase()} body.`);
    for (const photo of fields.photos) {
      if (!PHOTO_ID.test(photo.id)) errors.push('Choose a valid uploaded photo.');
      if (charCount(photo.caption) > LIMITS.caption || charCount(photo.alt) > LIMITS.alt) {
        errors.push(`Photo captions and descriptions must be ${LIMITS.caption} characters or fewer.`);
      }
    }
    Object.assign(data[locale], composeBody(fields));
    for (const field of ['title', 'summary', 'body']) {
      if (field !== 'body') data[locale][field] = String(input[`${field}_${locale}`] ?? '').trim();
      const required = locale === 'tr' || data.status === 'published';
      if (required && !data[locale][field]) errors.push(`${locale.toUpperCase()} ${field} is required.`);
      if (charCount(data[locale][field]) > LIMITS[field]) {
        errors.push(`${locale.toUpperCase()} ${field} exceeds ${LIMITS[field]} characters.`);
      }
    }
  }
  return { data, errors };
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}
