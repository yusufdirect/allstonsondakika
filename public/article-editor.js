const form = document.querySelector('.admin-form');
const picker = document.querySelector('.photo-picker');
const fileInput = picker.querySelector('input[type=file]');
const status = picker.querySelector('[role=status]');
const cover = form.elements.image;
const coverPreview = document.createElement('img');
const mediaPath = '/media/photos/';
const library = new Map();
const lastText = new WeakMap();
let target;
let upload;

function remember(id, label) {
  if (/^[a-f0-9]{64}$/.test(id) && !library.has(id)) {
    library.set(id, label || `Photo ${library.size + 1}`);
  }
}

function updateCover() {
  const id = /^\/media\/photos\/([a-f0-9]{64})$/.exec(cover.value.trim())?.[1];
  coverPreview.hidden = !id;
  if (id) {
    coverPreview.src = mediaPath + id;
    remember(id, 'Cover photo');
  } else {
    coverPreview.removeAttribute('src');
  }
}

function updateEditor(editor) {
  const parts = editor.querySelector('.body-parts');
  const cards = parts.querySelectorAll('.editor-photo');
  for (const card of cards) {
    const before = card.previousElementSibling;
    const after = card.nextElementSibling;
    card.querySelector('[data-action=up]').disabled = !before.value.trim() && !before.previousElementSibling;
    card.querySelector('[data-action=down]').disabled = !after.value.trim() && !after.nextElementSibling;
  }
  for (const text of parts.querySelectorAll('textarea')) text.rows = cards.length ? 5 : 12;
}

function openPicker(editor) {
  target = { editor };
  if (editor) {
    const text = lastText.get(editor) ?? editor.querySelector('.body-parts').lastElementChild;
    const index = lastText.has(editor) ? text.selectionStart : text.value.length;
    // A click inside a paragraph inserts after it. A caret on a paragraph break inserts there.
    target.text = text;
    target.index = index;
    if (index > 0 && text.value[index - 1] !== '\n') {
      const end = text.value.indexOf('\n', index);
      target.index = end < 0 ? text.value.length : end;
    }
  }

  const choices = picker.querySelector('.photo-choices');
  choices.replaceChildren();
  for (const [id, label] of library) {
    const button = document.createElement('button');
    button.type = 'button';
    const thumb = document.createElement('img');
    thumb.src = mediaPath + id;
    thumb.alt = '';
    button.append(thumb, document.createTextNode(label));
    button.addEventListener('click', () => choosePhoto(id));
    choices.append(button);
  }
  choices.closest('section').hidden = !library.size;
  fileInput.value = '';
  status.textContent = '';
  picker.showModal();
}

function choosePhoto(id) {
  const { editor, text, index } = target;
  if (!editor) {
    cover.value = mediaPath + id;
    updateCover();
    picker.close();
    return;
  }
  const card = editor.querySelector('template').content.firstElementChild.cloneNode(true);
  card.querySelector('input[type=hidden]').value = id;
  card.querySelector('img').src = mediaPath + id;
  card.querySelector('[data-js]').hidden = false;
  const next = text.cloneNode(false);
  next.defaultValue = '';
  next.value = text.value.slice(index).trimStart();
  text.value = text.value.slice(0, index).trimEnd();
  text.after(card, next);
  lastText.set(editor, next);
  next.setSelectionRange(0, 0);
  updateEditor(editor);
  picker.close();
  card.querySelector('input:not([type=hidden])').focus();
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  if (file.size > 16 * 1024 * 1024) {
    status.textContent = 'Choose a photo of 16 MB or less.';
    fileInput.value = '';
    return;
  }
  upload?.abort();
  const controller = new AbortController();
  upload = controller;
  status.textContent = 'Uploading photo…';
  fileInput.disabled = true;
  try {
    const response = await fetch('/admin/photos', {
      method: 'POST', signal: controller.signal, body: file,
      headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-CSRF-Token': form.elements._csrf.value }
    });
    if (response.redirected) throw new Error('Your session expired. Sign in again to upload a photo.');
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !/^[a-f0-9]{64}$/.test(result.id)) {
      throw new Error(result.error || 'Upload failed. Please try again.');
    }
    if (!controller.signal.aborted) {
      remember(result.id, file.name);
      choosePhoto(result.id);
    }
  } catch (error) {
    if (!controller.signal.aborted) status.textContent = error.message;
  } finally {
    if (upload === controller) {
      fileInput.disabled = false;
      fileInput.value = '';
      upload = undefined;
    }
  }
});

picker.querySelector('[data-close]').addEventListener('click', () => picker.close());
picker.addEventListener('close', () => {
  if (picker.open) return;
  upload?.abort();
  target = undefined;
});

function joinText(first, second) {
  return [first.trimEnd(), second.trimStart()].filter(Boolean).join('\n\n');
}

function movePhoto(card, up) {
  const before = card.previousElementSibling;
  const after = card.nextElementSibling;
  const source = up ? before : after;
  const text = source.value.trim();
  if (!text) {
    // Adjacent photos have an empty textarea between them.
    const first = up ? source.previousElementSibling : card;
    const second = up ? card : source.nextElementSibling;
    if (first && second) {
      first.replaceWith(second);
      source.after(first);
    }
    return;
  }
  if (up) {
    const lastBreak = text.lastIndexOf('\n');
    after.value = joinText(text.slice(lastBreak + 1), after.value);
    before.value = lastBreak < 0 ? '' : text.slice(0, lastBreak).trimEnd();
  } else {
    const firstBreak = text.indexOf('\n');
    before.value = joinText(before.value, firstBreak < 0 ? text : text.slice(0, firstBreak));
    after.value = firstBreak < 0 ? '' : text.slice(firstBreak + 1).trimStart();
  }
}

for (const editor of form.querySelectorAll('.body-editor')) {
  for (const card of editor.querySelectorAll('.editor-photo')) {
    remember(card.querySelector('input[type=hidden]').value,
      card.querySelector('[name^=caption_]').value || card.querySelector('[name^=alt_]').value);
  }
  editor.addEventListener('focusin', ({ target: field }) => {
    if (field.matches('textarea')) lastText.set(editor, field);
  });
  editor.addEventListener('input', () => updateEditor(editor));
  editor.querySelector('[data-insert]').addEventListener('click', () => openPicker(editor));
  editor.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('.editor-photo');
    if (button.dataset.action === 'remove') {
      const before = card.previousElementSibling;
      const after = card.nextElementSibling;
      const index = before.value.length;
      before.value = joinText(before.value, after.value);
      after.remove();
      card.remove();
      before.focus();
      before.setSelectionRange(index, index);
    } else {
      movePhoto(card, button.dataset.action === 'up');
    }
    updateEditor(editor);
  });
  updateEditor(editor);
}

coverPreview.alt = 'Selected cover photo';
coverPreview.className = 'cover-preview';
cover.closest('.cover-field').append(coverPreview);
cover.addEventListener('input', updateCover);
updateCover();
form.querySelector('[data-cover]').addEventListener('click', () => openPicker(null));
for (const control of form.querySelectorAll('[data-js]')) control.hidden = false;
