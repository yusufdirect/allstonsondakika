import { CATEGORIES, LIMITS, PHOTO_ID, bodyFields, escapeHtml as h, splitBody } from './content.js';
import { dateLabel, labels } from './i18n.js';

const opposite = (locale) => locale === 'tr' ? 'en' : 'tr';

function articleUrl(article, locale) {
  return `/${locale}/articles/${encodeURIComponent(article.slug)}`;
}

function localeSwitch(locale, path) {
  return `/${opposite(locale)}${path}`;
}

function layout({ title, locale = 'tr', body, path = '', admin = false }) {
  const t = labels[locale];
  const nav = CATEGORIES.map((category) => `<a href="/${locale}/?category=${category}">${h(t.categories[category])}</a>`).join('');
  const switchLink = admin ? '' : `<a class="language-switch" href="${h(localeSwitch(locale, path))}" lang="${opposite(locale)}">${h(t.otherLang)}</a>`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${h(title)} | Allston Son Dakika</title><link rel="icon" href="/allstonsondakika.png"><link rel="stylesheet" href="/style.css">
    ${admin ? '' : `<link rel="alternate" hreflang="tr" href="/tr${h(path)}"><link rel="alternate" hreflang="en" href="/en${h(path)}">`}</head>
    <body><header class="site-header"><div class="top-bar"><span>${h(dateLabel(new Date(), locale))}</span><span>Allston, MA</span></div>
    <div class="masthead"><a class="brand-mark" href="/${locale}/" aria-label="Allston Son Dakika"><img class="site-emblem" src="/allstonsondakika.png" alt=""><span class="site-logo">Allston Son Dakika</span></a><p>${h(t.subtitle)}</p></div>
    <nav class="section-nav" aria-label="${h(t.nav)}">${nav}${switchLink}</nav></header>
    <main>${body}</main><footer class="site-footer"><p>Allston Son Dakika · ${h(t.satire)}</p></footer></body></html>`;
}

function image(article, className, locale, link = true) {
  if (!article.image_url) return '';
  const tag = `<img src="${h(article.image_url)}" alt="${h(article.title)}" loading="lazy">`;
  return link ? `<a class="${className}" href="${articleUrl(article, locale)}">${tag}</a>` : `<figure class="${className}">${tag}</figure>`;
}

function preview(article, locale) {
  return `<article class="post-preview"><p class="date">${h(dateLabel(article.article_date, locale))}</p>
    <h3><a href="${articleUrl(article, locale)}">${h(article.title)}</a></h3>
    ${image(article, 'preview-media', locale)}<p>${h(article.summary)}</p></article>`;
}

export function homeView(articles, locale, category = '') {
  const t = labels[locale];
  const featured = articles.find((article) => article.featured) ?? articles[0];
  const rest = articles.filter((article) => article !== featured);
  const body = featured ? `<section class="lead-grid" aria-labelledby="latest-news"><article class="lead-story">
      <p class="kicker">${h(t.categories[featured.category] ?? t.breaking)}</p>
      <p class="date">${h(dateLabel(featured.article_date, locale))}</p>
      <h1><a href="${articleUrl(featured, locale)}">${h(featured.title)}</a></h1>
      ${image(featured, 'lead-media', locale)}<p class="summary">${h(featured.summary)}</p></article>
      <aside class="news-rail"><h2 id="latest-news">${h(t.latest)}</h2>${rest.slice(0, 2).map((a) => preview(a, locale)).join('')}</aside></section>
      <section class="story-list" aria-label="${h(t.all)}">${rest.slice(2).map((a) => preview(a, locale)).join('') || `<p class="loading-message">${h(t.empty)}</p>`}</section>`
    : `<p class="loading-message">${h(t.empty)}</p>`;
  const path = category ? `/?category=${encodeURIComponent(category)}` : '/';
  return layout({ title: category ? t.categories[category] : t.latest, locale, body, path });
}

function articleBody(text, photos = []) {
  const sections = splitBody(text, photos);
  return sections.map((section, i) => {
    const photo = photos[i];
    const prose = section ? `<div class="article-text">${h(section)}</div>` : '';
    if (!photo) return prose;
    return prose + `<figure class="inline-photo"><img src="/media/photos/${h(photo.id)}" alt="${h(photo.alt)}" loading="lazy" decoding="async">
      ${photo.caption ? `<figcaption>${h(photo.caption)}</figcaption>` : ''}</figure>`;
  }).join('');
}

export function articleView(article, locale, preview = false) {
  const t = labels[locale];
  const body = `<p>${preview ? (locale === 'tr' ? 'Haber önizlemesi' : 'Article preview') : `<a href="/${locale}/">${h(t.back)}</a>`}</p><article>
    <p class="date">${h(dateLabel(article.article_date, locale))} · ${h(t.categories[article.category])}</p>
    <h1>${h(article.title)}</h1>${image(article, 'article-media', locale, false)}
    ${articleBody(article.body, article.photos)}</article>`;
  return layout({ title: article.title, locale, body, admin: preview, path: `/articles/${encodeURIComponent(article.slug)}` });
}

export function notFoundView(locale) {
  return layout({ title: labels[locale].notFound, locale, body: `<h1>${h(labels[locale].notFound)}</h1>`, path: '/' });
}

function adminLayout(title, body) {
  return layout({ title, admin: true, body: `<div class="admin-shell">${body}</div>` });
}

export function loginView(csrf, error = '') {
  return adminLayout('Admin login', `<h1>Admin login</h1>${error ? `<p class="form-error">${h(error)}</p>` : ''}
    <form method="post" action="/admin/login" class="admin-form"><input type="hidden" name="_csrf" value="${h(csrf)}">
    <label>Username<input name="username" autocomplete="username" required maxlength="64"></label>
    <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
    <button type="submit">Log in</button></form>`);
}

export function adminListView(articles, username, csrf, notice = '') {
  const rows = articles.map((a) => `<tr><td><a href="/admin/posts/${a.id}/edit">${h(a.title_tr)}</a><small>${h(a.slug)}</small></td>
    <td>${h(a.status)}${a.deleted_at ? ' · deleted' : ''}</td><td>${a.title_en ? 'Yes' : 'No'}</td>
    <td><a href="/admin/posts/${a.id}/edit">Edit</a> · <a href="/admin/posts/${a.id}/preview/tr">Preview TR</a> · <a href="/admin/posts/${a.id}/preview/en">Preview EN</a></td></tr>`).join('');
  return adminLayout('Posts', `<div class="admin-head"><h1>Posts</h1><form method="post" action="/admin/logout"><input type="hidden" name="_csrf" value="${h(csrf)}"><button class="text-button">Log out ${h(username)}</button></form></div>
    ${notice ? `<p class="form-notice">${h(notice)}</p>` : ''}<p><a class="action-link" href="/admin/posts/new">Make a post</a></p>
    <div class="table-scroll"><table><thead><tr><th>Article</th><th>Status</th><th>English</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

function field(name, label, value, max, type = 'text') {
  return `<label>${label}<input type="${type}" name="${name}" value="${h(value)}" ${max ? `maxlength="${max}"` : ''} required></label>`;
}

function textarea(name, label, value, max) {
  return `<label>${label}<textarea name="${name}" maxlength="${max}" rows="3">${h(value)}</textarea><small>Maximum ${max} characters</small></label>`;
}

function photoCard(locale, photo = {}) {
  return `<figure class="editor-photo">
    <input type="hidden" name="photo_${locale}" value="${h(photo.id)}">
    <img ${PHOTO_ID.test(photo.id) ? `src="/media/photos/${photo.id}"` : ''} alt="">
    <label>Caption or photo credit<input name="caption_${locale}" maxlength="${LIMITS.caption}" value="${h(photo.caption)}"></label>
    <label>Alt text<input name="alt_${locale}" maxlength="${LIMITS.alt}" value="${h(photo.alt)}"></label>
    <div class="photo-actions" data-js hidden>
      <button type="button" data-action="up">Move up</button><button type="button" data-action="down">Move down</button>
      <button type="button" data-action="remove">Remove</button>
    </div></figure>`;
}

function bodyEditor(post, locale, savedPhotos) {
  const photos = savedPhotos?.filter(photo => photo.locale === locale);
  const fields = photos ? { photos, texts: splitBody(post[`body_${locale}`] ?? '', photos) } : bodyFields(post, locale);
  const language = labels[locale].langName;
  const parts = fields.texts.map((value, i) =>
    `<textarea name="body_${locale}" aria-label="${language} article text" rows="${fields.photos.length ? 5 : 12}" maxlength="${LIMITS.body}">${h(value)}</textarea>` +
    (fields.photos[i] ? photoCard(locale, fields.photos[i]) : '')).join('');
  return `<div class="body-editor" data-locale="${locale}">
    <div class="editor-toolbar"><strong>Article content</strong><button type="button" data-insert data-js hidden>Insert photo</button></div>
    <div class="body-parts">${parts}</div>
    <small>Maximum ${LIMITS.body} characters</small>
    <template>${photoCard(locale)}</template></div>`;
}

function photoPicker() {
  return `<dialog class="photo-picker" aria-labelledby="photo-picker-title">
    <div class="editor-toolbar"><h2 id="photo-picker-title">Choose a photo</h2><button type="button" data-close>Close</button></div>
    <label class="photo-upload">Upload a photo<input type="file" accept="image/jpeg,image/png,image/webp"></label>
    <small>JPEG, PNG or WebP · up to 16 MB</small>
    <p role="status" aria-live="polite"></p>
    <section hidden><h3>Photos in this article</h3><div class="photo-choices"></div></section>
  </dialog>`;
}

export function postFormView(post = {}, csrf, errors = [], savedPhotos) {
  const existing = Boolean(post.id);
  const body = `<p><a href="/admin">← Posts</a></p><h1>${existing ? 'Edit post' : 'Make a post'}</h1>
    ${errors.length ? `<div class="form-error"><ul>${errors.map((e) => `<li>${h(e)}</li>`).join('')}</ul></div>` : ''}
    <form method="post" action="${existing ? `/admin/posts/${post.id}` : '/admin/posts'}" class="admin-form">
      <input type="hidden" name="_csrf" value="${h(csrf)}">
      <div class="form-grid">${field('slug', 'Slug', post.slug ?? '', LIMITS.slug)}
      ${field('date', 'Article date', post.date ?? new Date().toISOString().slice(0, 10), null, 'date')}
      <label>Category<select name="category">${CATEGORIES.map((c) => `<option value="${c}" ${post.category === c ? 'selected' : ''}>${h(labels.tr.categories[c])}</option>`).join('')}</select></label>
      <div class="cover-field"><label>Cover image<input name="image" value="${h(post.image ?? '')}" placeholder="Image URL or images/ path"></label>
      <button type="button" data-cover data-js hidden>Choose cover photo</button></div></div>
      <label class="check-label"><input type="checkbox" name="featured" ${post.featured ? 'checked' : ''}> Featured story</label>
      <div class="translation-grid"><fieldset><legend>Türkçe</legend>
      ${field('title_tr', 'Headline', post.title_tr ?? '', LIMITS.title)}
      ${textarea('summary_tr', 'Short summary', post.summary_tr ?? '', LIMITS.summary)}
      ${bodyEditor(post, 'tr', savedPhotos)}</fieldset>
      <fieldset><legend>English</legend>
      ${field('title_en', 'Headline', post.title_en ?? '', LIMITS.title).replace(' required>', '>')}
      ${textarea('summary_en', 'Short summary', post.summary_en ?? '', LIMITS.summary)}
      ${bodyEditor(post, 'en', savedPhotos)}</fieldset></div>
      <label>Status<select name="status"><option value="draft" ${post.status !== 'published' ? 'selected' : ''}>Draft</option><option value="published" ${post.status === 'published' ? 'selected' : ''}>Published</option></select><small>Both languages are required for new published posts.</small></label>
      <div class="publish-actions"><button type="submit">${existing ? 'Save changes' : 'Create post'}</button>
      <button type="submit" formaction="/admin/posts/preview/tr" formtarget="_blank" formnovalidate>Preview TR</button>
      <button type="submit" formaction="/admin/posts/preview/en" formtarget="_blank" formnovalidate>Preview EN</button></div></form>
      ${photoPicker()}<script defer src="/article-editor.js"></script>
      ${existing ? `<div class="admin-actions">${post.deleted_at ? `<form method="post" action="/admin/posts/${post.id}/restore"><input type="hidden" name="_csrf" value="${h(csrf)}"><button>Restore post</button></form>` : `<a class="danger-link" href="/admin/posts/${post.id}/delete">Delete post</a>`}</div>` : ''}`;
  return adminLayout(existing ? 'Edit post' : 'Make a post', body);
}

export function deleteConfirmView(post, csrf) {
  return adminLayout('Delete post', `<p><a href="/admin/posts/${post.id}/edit">← Back to editor</a></p>
    <h1>Delete this post?</h1><p>${h(post.title_tr)}</p><p>The post will disappear from the public site and can be restored later.</p>
    <form method="post" action="/admin/posts/${post.id}/delete"><input type="hidden" name="_csrf" value="${h(csrf)}">
    <button class="danger" type="submit">Delete post</button></form>`);
}
