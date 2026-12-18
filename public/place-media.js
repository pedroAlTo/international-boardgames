// La imagen se prepara en el navegador y se envía al guardar el lugar.
const placeMedia = (() => {
  'use strict';
  const messages = {
    es: {
      add: 'Añadir foto o logo', edit: 'Editar lugar e imagen', title: 'Imagen del lugar',
      photo: 'Foto', select: 'Elegir imagen', change: 'Cambiar imagen', remove: 'Quitar imagen',
      hint: 'JPG, PNG o WebP · Máximo 8 MB',
      busy: 'Preparando imagen…', saved: 'Vista previa lista.', cleared: 'Imagen retirada. Guarda para confirmar.',
      error: 'No se pudo guardar el lugar.',
      url: 'Usa un enlace que empiece por https:// o http://.',
    },
    en: {
      add: 'Add photo or logo', edit: 'Edit place and image', title: 'Place image',
      photo: 'Photo', select: 'Choose image', change: 'Change image', remove: 'Remove image',
      hint: 'JPG, PNG or WebP · Up to 8 MB',
      busy: 'Preparing image…', saved: 'Preview ready.', cleared: 'Image removed. Save to confirm.',
      error: 'Could not save this place.',
      url: 'Use a link starting with https:// or http://.',
    },
    pl: {
      add: 'Dodaj zdjęcie lub logo', edit: 'Edytuj miejsce i obraz', title: 'Obraz miejsca',
      photo: 'Zdjęcie', select: 'Wybierz obraz', change: 'Zmień obraz', remove: 'Usuń obraz',
      hint: 'JPG, PNG lub WebP · Do 8 MB',
      busy: 'Przygotowywanie obrazu…', saved: 'Podgląd gotowy.', cleared: 'Obraz usunięty. Zapisz, aby potwierdzić.',
      error: 'Nie udało się zapisać miejsca.',
      url: 'Użyj linku zaczynającego się od https:// lub http://.',
    },
  };
  function button(place, lang) {
    return messages[lang][place.picture ? 'edit' : 'add'];
  }
  function image(place, size, lang, esc) {
    if (!place?.picture) return '';
    const logo = place.kind === 'logo';
    const alt = size === 'hero' ? (logo ? 'Logo' : messages[lang].photo) + ' · ' + place.name : '';
    return '<img class="venue-art venue-' + size + (logo ? ' is-logo' : '') +
      '" src="' + esc(place.picture) + '" alt="' + esc(alt) + '">';
  }
  async function prepare(file, t) {
    if (file.size > 8 * 1024 * 1024) throw Error(t('imgSize'));
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const sig = String.fromCharCode(...bytes);
    const valid = file.type === 'image/png' && sig.startsWith('\x89PNG\r\n\x1a\n') ||
      file.type === 'image/jpeg' && sig.startsWith('\xff\xd8\xff') ||
      file.type === 'image/webp' && sig.startsWith('RIFF') && sig.slice(8) === 'WEBP';
    if (!valid) throw Error(t('imgType'));
    const source = await createImageBitmap(file).catch(() => { throw Error(t('imgType')); });
    try {
      const w = source.width, h = source.height;
      if (w * h > 40000000) throw Error(t('imgSize'));
      // Keep the entire image so switching from photo to logo never loses its edges.
      const factor = Math.min(1, 1600 / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * factor));
      canvas.height = Math.max(1, Math.round(h * factor));
      canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.9);
    } finally { source.close(); }
  }
  function editor(form, place, lang, t) {
    const m = messages[lang];
    const field = form.querySelector('.venue-editor');
    field.innerHTML = `
      <legend>${m.title}</legend>
      <div class="venue-options">
        <label><input type="radio" name="fit" value="photo"> ${m.photo}</label>
        <label><input type="radio" name="fit" value="logo"> Logo</label>
      </div>
      <img class="venue-art venue-preview" alt="${m.title}" hidden>
      <div class="row wrapf">
        <label class="btn btn-g btn-sm venue-picker"><span></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="venue-hint">
        </label>
        <button type="button" class="btn btn-d btn-sm">${m.remove}</button>
      </div>
      <p class="t-xs t-mut" id="venue-hint">${m.hint}</p>
      <p class="t-sm" role="status"></p><p class="t-sm" role="alert"></p>`;
    const preview = field.querySelector('img');
    const input = field.querySelector('input[type=file]');
    const remove = field.querySelector('button');
    const status = field.querySelector('[role=status]');
    const error = field.querySelector('[role=alert]');
    const submit = form.querySelector('button[type=submit]');
    form.elements.fit.value = place?.kind === 'logo' ? 'logo' : 'photo';
    function update(src) {
      if (src) preview.src = src;
      else preview.removeAttribute('src');
      preview.hidden = remove.hidden = !src;
      preview.classList.toggle('is-logo', form.elements.fit.value === 'logo');
      field.querySelector('.venue-picker span').textContent = src ? m.change : m.select;
    }
    update(place?.picture);
    field.querySelector('.venue-options').onchange = () => preview.classList.toggle('is-logo', form.elements.fit.value === 'logo');
    remove.onclick = () => {
      update('');
      error.textContent = '';
      status.textContent = m.cleared;
      input.focus();
    };
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = '';
      input.disabled = remove.disabled = submit.disabled = true;
      error.textContent = '';
      status.textContent = m.busy;
      try {
        update(await prepare(file, t));
        status.textContent = m.saved;
      } catch (e) {
        status.textContent = '';
        error.textContent = e.message;
      } finally {
        input.disabled = remove.disabled = submit.disabled = false;
        input.focus();
      }
    };
  }
  async function save(form, place, lang, submitPlace) {
    const submit = form.querySelector('button[type=submit]');
    if (submit.disabled) return false;
    const error = form.querySelector('[role=alert]');
    if (place.map && !/^https?:\/\/[^\s]+$/i.test(place.map)) {
      error.textContent = messages[lang].url;
      form.querySelector('#pMap').focus();
      return false;
    }
    place.picture = form.querySelector('.venue-preview').getAttribute('src') || '';
    place.kind = form.elements.fit.value;
    submit.disabled = true;
    try {
      return !!(await submitPlace(place));
    } catch {
      error.textContent = messages[lang].error;
      return false;
    } finally { submit.disabled = false; }
  }
  return { button, image, editor, save };
})();
