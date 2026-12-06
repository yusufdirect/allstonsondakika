import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from 'cheerio';
import sharp from 'sharp';
import { splitBody, validatePost } from '../src/content.js';
import { preparePhoto } from '../src/photos.js';
import { articleView, homeView, postFormView } from '../src/views.js';

const first = 'a'.repeat(64);
const second = 'b'.repeat(64);
const fields = {
  slug: 'photo-story', date: '2026-12-06', category: 'yerel', status: 'published',
  title_tr: 'Fotoğraf', summary_tr: 'Özet', body_tr: ['', 'İlk 📰\r\nsatır', '', 'Son söz', ''],
  photo_tr: [first, second, first, second], caption_tr: ['', 'İkinci', '', 'Son'],
  title_en: 'Photo story', summary_en: 'Summary', body_en: ['Opening', 'Closing'],
  photo_en: second, caption_en: 'Caption & credit', alt_en: 'A street in Allston',
  image: `/media/photos/${first}`
};

test('placements round-trip at both ends, together and independently in each edition', () => {
  const { data, errors } = validatePost(fields);
  assert.deepEqual(errors, []);
  assert.deepEqual(splitBody(data.tr.body, data.tr.photos), ['', 'İlk 📰\nsatır', '', 'Son söz', '']);
  assert.deepEqual(data.tr.photos.map(photo => photo.id), [first, second, first, second]);
  assert.deepEqual(data.en.photos, [{ id: second, caption: 'Caption & credit', alt: 'A street in Allston', offset: 7 }]);
  assert.equal(data.image, fields.image);
  assert.equal(validatePost({ ...fields, photo_tr: [first] }).errors.length, 1);
  assert.match(validatePost({ ...fields, body_en: [' ', ''] }).errors.join(' '), /EN body is required/);
  assert.match(validatePost({ ...fields, photo_en: 'bad id' }).errors.join(' '), /valid uploaded photo/);
});

test('public article, preview and reopened editor use the saved order and escaped metadata', () => {
  const { data } = validatePost({ ...fields, caption_en: '<caption>', alt_en: 'John’s "photo"' });
  const article = { ...data.en, slug: data.slug, article_date: data.date, category: data.category, image_url: data.image };
  for (const preview of [false, true]) {
    const $ = load(articleView(article, 'en', preview));
    assert.deepEqual($('main article').children('.article-text,.inline-photo').map((_, el) => $(el).text().trim()).get(),
      ['Opening', '<caption>', 'Closing']);
    assert.equal($('.inline-photo img').attr('alt'), 'John’s "photo"');
    assert.equal($('.inline-photo img').attr('src'), `/media/photos/${second}`);
    assert.equal($('.inline-photo caption').length, 0);
  }
  const $home = load(homeView([article], 'en'));
  assert.equal($home('main img').length, 1);
  assert.equal($home('main img').attr('src'), data.image);
  const saved = data.en.photos.map(photo => ({ ...photo, locale: 'en' }));
  const $edit = load(postFormView({ body_en: data.en.body }, 'token', [], saved));
  assert.deepEqual($edit('[data-locale=en] .body-parts textarea').map((_, el) => $edit(el).val()).get(), ['Opening', 'Closing']);
  assert.equal($edit('.body-parts [name=caption_en]').val(), '<caption>');
});

test('upload normalizes photos for the web, honors orientation and rejects unreadable files', async () => {
  const input = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: 'red' } })
    .jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const photo = await preparePhoto(input);
  const metadata = await sharp(photo.bytes).metadata();
  assert.deepEqual([metadata.format, metadata.width, metadata.height], ['webp', 960, 1920]);
  assert.equal(metadata.exif, undefined);
  assert.match(photo.id, /^[a-f0-9]{64}$/);
  assert.equal((await preparePhoto(input)).id, photo.id);
  await assert.rejects(preparePhoto(Buffer.from('unreadable')));
  await assert.rejects(preparePhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')));
});
