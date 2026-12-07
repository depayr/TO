/* Правила ТО · FMS (Каталог → Правила ТО)
   Демонстрационная логика страницы: фильтр по модели, пагинация и
   построчное редактирование регламентов ТО. Данные статичны и живут
   только в памяти вкладки — серверной части нет. */
(() => {
  'use strict';

  /* Регламенты ТО: одна запись на модель авто. */
  const data = [
    { id: 1,  model: 'Chery Tiggo 7 Pro Max New', mileage: 10000, days: 180, lead: 1000 },
    { id: 2,  model: 'Chery Tiggo 7 Pro',         mileage: 10000, days: 180, lead: 1000 },
    { id: 3,  model: 'Omoda C5',                  mileage: 10000, days: 180, lead: 1000 },
    { id: 4,  model: 'BMW X1',                    mileage: 15000, days: 365, lead: 1500 },
    { id: 5,  model: 'Changan UNI-V',             mileage: 10000, days: 180, lead: 1000 },
    { id: 6,  model: 'Geely Coolray',             mileage: 15000, days: 365, lead: 2000 },
    { id: 7,  model: 'Haval Jolion',              mileage: 10000, days: 180, lead: 1000 },
    { id: 8,  model: 'Kia Rio',                   mileage: 15000, days: 365, lead: 2000 },
    { id: 9,  model: 'Hyundai Solaris',           mileage: 15000, days: 365, lead: 2000 },
    { id: 10, model: 'Moskvich 3',                mileage: 10000, days: 180, lead: 1000 },
    { id: 11, model: 'Chery Tiggo 4',             mileage: 10000, days: 180, lead: 1000 },
    { id: 12, model: 'Omoda S5',                  mileage: 10000, days: 180, lead: 1000 },
    { id: 13, model: 'Exeed TXL',                 mileage: 15000, days: 365, lead: 1500 },
    { id: 14, model: 'Geely Monjaro',             mileage: 15000, days: 365, lead: 2000 },
  ];

  const ALL_MODELS = 'Все модели';
  const FIELD_LABELS = {
    mileage: 'Интервал по пробегу, км',
    days: 'Интервал по времени, дни',
    lead: 'За сколько км выставить задачу',
  };

  const state = { filter: '', page: 1, size: 10, editing: null };

  const tbody = document.getElementById('to-rows');
  const emptyEl = document.getElementById('to-empty');
  const pagesEl = document.getElementById('to-pages');
  const sizesEl = document.getElementById('to-sizes');
  const form = document.getElementById('to-filters');
  const resetBtn = document.getElementById('to-reset');
  const filterSelect = document.getElementById('to-model-filter');
  const filterMenu = document.getElementById('to-model-menu');
  const filterControl = filterSelect && filterSelect.querySelector('.select__control');
  const filterValue = filterSelect && filterSelect.querySelector('.select__value');
  const toastRegion = document.getElementById('to-toast-region');

  const numberFmt = new Intl.NumberFormat('ru-RU');
  const fmt = n => numberFmt.format(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /* ---------- Валидация полей: только цифры, не более 6 символов ---------- */
  const MAX_LEN = 6;
  function validationMessage(raw, final) {
    const value = String(raw).trim();
    if (value === '') return final ? 'Заполните поле' : '';
    if (!/^\d+$/.test(value)) return 'Допустимы только цифры';
    if (value.length > MAX_LEN) return 'Не более 6 символов';
    return '';
  }

  /* ---------- Модель представления ---------- */
  function filtered() {
    return state.filter ? data.filter(r => r.model === state.filter) : data.slice();
  }
  function pageCount() {
    return Math.max(1, Math.ceil(filtered().length / state.size));
  }

  /* ---------- Разметка строк ---------- */
  function glyphIcon(name) {
    const url = `assets/icons/${name}`;
    return `<span class="to-ic" style="background:currentColor;-webkit-mask:url('${url}') center / contain no-repeat;mask:url('${url}') center / contain no-repeat" aria-hidden="true"></span>`;
  }

  // Иконочная кнопка с подсказкой по ховеру/фокусу (паттерн ДС `.icon-btn-tip`
  // + `.tooltip` из components.css). Подсказка показывается без JS, целиком на
  // токенах `--tooltip-*`. `attrs` — атрибуты самого `<button>` (классы, data-*,
  // aria-label, disabled), `tip` — текст подсказки, `tipId` — id для aria-describedby.
  function iconBtnTip(attrs, icon, tip, tipId) {
    return '<span class="icon-btn-tip icon-btn-tip--end">' +
      '<button type="button" ' + attrs + ' aria-describedby="' + tipId + '">' +
        glyphIcon(icon) +
      '</button>' +
      '<span class="tooltip tooltip--top" role="tooltip" id="' + tipId + '">' +
        '<span class="tooltip__content">' + esc(tip) + '</span>' +
        '<span class="tooltip__tail" aria-hidden="true"></span>' +
      '</span>' +
    '</span>';
  }

  function rowView(r) {
    // Пока редактируется блок «Квоты на перегон ТО», построчное
    // редактирование интервалов недоступно: два режима правки взаимоисключающие.
    const editTitle = limitsEditing
      ? 'Сначала завершите редактирование «Квоты на перегон ТО»'
      : 'Редактировать';
    return `<tr data-id="${r.id}">
      <td class="to-cell--model">${esc(r.model)}</td>
      <td class="to-cell--num">${fmt(r.mileage)}</td>
      <td class="to-cell--num">${fmt(r.lead)}</td>
      <td class="to-cell--num">${fmt(r.days)}</td>
      <td class="to-cell--actions">
        ${iconBtnTip(
          'class="icon-btn icon-btn-secondary icon-btn-s" data-edit="' + r.id + '" aria-label="Редактировать: ' + esc(r.model) + '"' + (limitsEditing ? ' disabled' : ''),
          'control/edit.svg', editTitle, 'tip-edit-' + r.id
        )}
      </td>
    </tr>`;
  }

  function editField(field, r) {
    return `<td class="to-cell--num">
      <div class="ds-input ds-input--s to-edit-field">
        <div class="ds-input__box">
          <div class="ds-input__content">
            <input class="ds-input__value" type="text" inputmode="numeric" autocomplete="off"
                   value="${r[field]}" data-field="${field}"
                   aria-label="${FIELD_LABELS[field]}">
          </div>
        </div>
        <p class="ds-input__help" data-help="${field}" hidden></p>
      </div>
    </td>`;
  }

  function rowEdit(r) {
    return `<tr data-id="${r.id}" class="is-editing">
      <td class="to-cell--model">${esc(r.model)}</td>
      ${editField('mileage', r)}
      ${editField('lead', r)}
      ${editField('days', r)}
      <td class="to-cell--actions">
        <span class="to-actions-wrap">
          ${iconBtnTip(
            'class="icon-btn icon-btn-primary icon-btn-s" data-save="' + r.id + '" aria-label="Сохранить"',
            'general/check.svg', 'Сохранить', 'tip-save-' + r.id
          )}
          ${iconBtnTip(
            'class="icon-btn icon-btn-secondary icon-btn-s" data-cancel="' + r.id + '" aria-label="Отменить"',
            'control/close.svg', 'Отменить', 'tip-cancel-' + r.id
          )}
        </span>
      </td>
    </tr>`;
  }

  /* ---------- Пагинация ---------- */
  function renderPagination(total, last) {
    const numbers = new Set([1, last]);
    const first = Math.min(Math.max(state.page - 2, 1), Math.max(last - 4, 1));
    for (let i = first; i <= Math.min(first + 4, last); i++) numbers.add(i);

    const arrow = (dir, label, disabled) =>
      `<button type="button" class="pagination__arrow pagination__arrow--${dir}" data-step="${dir}" aria-label="${label}"${disabled ? ' disabled' : ''}></button>`;

    let prev = 0;
    const cells = [...numbers].sort((a, b) => a - b).map(number => {
      const gap = number - prev > 1
        ? '<span class="pagination__cell" aria-hidden="true">…</span>'
        : '';
      prev = number;
      return `${gap}<button type="button" class="pagination__cell" data-page="${number}" aria-label="Страница ${number}"${number === state.page ? ' aria-current="page"' : ''}>${number}</button>`;
    }).join('');

    pagesEl.innerHTML =
      arrow('prev', 'Предыдущая страница', state.page === 1) +
      cells +
      arrow('next', 'Следующая страница', state.page === last);

    sizesEl.querySelectorAll('[data-size]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.size) === state.size));
    });
  }

  /* ---------- Полный рендер ---------- */
  function render() {
    const total = filtered().length;
    const last = Math.max(1, Math.ceil(total / state.size));
    if (state.page > last) state.page = last;

    const start = (state.page - 1) * state.size;
    const rows = filtered().slice(start, start + state.size);

    tbody.innerHTML = rows.map(r => (state.editing === r.id ? rowEdit(r) : rowView(r))).join('');
    emptyEl.hidden = total !== 0;

    renderPagination(total, last);

    // «Сбросить» активна только при выбранном фильтре; иначе — disabled-состояние ДС.
    if (resetBtn) resetBtn.disabled = !state.filter;

    if (state.editing != null) {
      const input = tbody.querySelector(`tr[data-id="${state.editing}"] .ds-input__value`);
      if (input) { input.focus(); input.select?.(); }
    }

    // Синхронизируем карандаш блока лимитов: пока редактируется строка таблицы,
    // правка «Квоты на перегон ТО» недоступна. Меняем только атрибут и текст
    // подсказки, чтобы не перерисовывать блок и не терять уже введённые значения.
    const limitsEditBtn = limitsEl && limitsEl.querySelector('[data-limits-edit]');
    if (limitsEditBtn) {
      const busy = state.editing != null;
      limitsEditBtn.disabled = busy;
      const tip = limitsEditBtn.parentElement.querySelector('.tooltip__content');
      if (tip) tip.textContent = busy
        ? 'Сначала завершите редактирование строки интервалов'
        : 'Редактировать';
    }
  }

  /* ---------- Help-текст ошибки под полем ---------- */
  function validateField(input, final) {
    const msg = validationMessage(input.value, final);
    input.setAttribute('aria-invalid', String(Boolean(msg)));
    const box = input.closest('.ds-input');
    const help = box && box.querySelector('.ds-input__help');
    // Ошибка показывается в help-тексте снизу. Строка редактирования выровнена
    // по верху (см. CSS), поэтому рост под help не смещает рамки полей и кнопки.
    if (help) { help.textContent = msg; help.hidden = !msg; }
    return !msg;
  }

  /* ---------- Toast о результате (компонент ДС) ---------- */
  let toastTimer = null;
  function showToast(message) {
    if (!toastRegion) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="toast__body">' +
      '<span class="toast__icon"><img src="assets/icons/general/success.svg" alt=""></span>' +
      '<div class="toast__content"><p class="toast__message"></p></div>' +
      '<button class="toast__close" type="button" aria-label="Закрыть"><img src="assets/icons/control/reset-value.svg" alt=""></button>' +
      '</div>';
    el.querySelector('.toast__message').textContent = message;
    el.querySelector('.toast__close').addEventListener('click', () => el.remove());
    toastRegion.prepend(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 3500);
  }

  /* ---------- Сохранение строки ---------- */
  function saveRow(id) {
    const row = tbody.querySelector(`tr[data-id="${id}"]`);
    const record = data.find(r => r.id === id);
    if (!row || !record) return;

    const updates = {};
    let firstInvalid = null;

    row.querySelectorAll('.ds-input__value').forEach(input => {
      const ok = validateField(input, true);
      if (!ok) {
        if (!firstInvalid) firstInvalid = input;
      } else {
        updates[input.dataset.field] = Number(input.value.trim());
      }
    });

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    Object.assign(record, updates);
    state.editing = null;
    render();
    tbody.querySelector(`[data-edit="${id}"]`)?.focus();
    showToast('Изменения сохранены');
  }

  /* ---------- События таблицы ---------- */
  tbody.addEventListener('click', event => {
    const edit = event.target.closest('[data-edit]');
    if (edit) {
      // Пока открыт режим правки лимитов, строки интервалов редактировать нельзя.
      if (limitsEditing) return;
      state.editing = Number(edit.dataset.edit);
      render();
      return;
    }

    const cancel = event.target.closest('[data-cancel]');
    if (cancel) { state.editing = null; render(); return; }

    const save = event.target.closest('[data-save]');
    if (save) { saveRow(Number(save.dataset.save)); }
  });

  tbody.addEventListener('keydown', event => {
    if (state.editing == null) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      state.editing = null;
      render();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      saveRow(state.editing);
    }
  });

  // Живая валидация: показываем ошибку в help-тексте по мере ввода.
  tbody.addEventListener('input', event => {
    const input = event.target.closest('.ds-input__value');
    if (input) validateField(input, false);
  });

  /* ---------- Фильтр по модели ---------- */
  function buildFilterOptions() {
    if (!filterMenu) return;
    const models = [...new Set(data.map(r => r.model))];
    const options = [ALL_MODELS, ...models];
    filterMenu.innerHTML = options.map((model, i) =>
      `<button class="dropdown__item" type="button" role="option" tabindex="-1" aria-selected="${i === 0}">${esc(model)}</button>`
    ).join('');
  }

  function setFilterValue(model) {
    if (filterValue) filterValue.textContent = model;
    if (filterSelect) filterSelect.classList.toggle('is-filled', model !== ALL_MODELS && model !== '');
  }

  function applyFilter(value) {
    state.filter = value === ALL_MODELS ? '' : value;
    state.page = 1;
    state.editing = null;
    render();
  }

  function closeFilter(restoreFocus = false) {
    if (!filterMenu) return;
    filterMenu.hidden = true;
    filterSelect && filterSelect.classList.remove('is-open');
    filterControl && filterControl.setAttribute('aria-expanded', 'false');
    if (restoreFocus && filterControl) filterControl.focus();
  }

  function openFilter() {
    if (!filterMenu) return;
    filterMenu.hidden = false;
    filterSelect && filterSelect.classList.add('is-open');
    filterControl && filterControl.setAttribute('aria-expanded', 'true');
    const selected = filterMenu.querySelector('[aria-selected="true"]') || filterMenu.querySelector('[role="option"]');
    selected && selected.focus();
  }

  if (filterSelect && filterControl && filterMenu) {
    filterControl.addEventListener('click', () => {
      if (filterMenu.hidden) openFilter(); else closeFilter();
    });
    filterControl.addEventListener('keydown', event => {
      if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        openFilter();
      }
    });
    filterMenu.addEventListener('click', event => {
      const option = event.target.closest('[role="option"]');
      if (!option) return;
      filterMenu.querySelectorAll('[role="option"]').forEach(item => {
        item.setAttribute('aria-selected', String(item === option));
      });
      const model = option.textContent.trim();
      setFilterValue(model);
      applyFilter(model);
      closeFilter(true);
    });
    filterMenu.addEventListener('keydown', event => {
      const options = [...filterMenu.querySelectorAll('[role="option"]')];
      const index = options.indexOf(document.activeElement);
      let next;
      if (event.key === 'ArrowDown') next = Math.min(index + 1, options.length - 1);
      else if (event.key === 'ArrowUp') next = Math.max(index - 1, 0);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = options.length - 1;
      else if (event.key === 'Escape') { event.preventDefault(); closeFilter(true); return; }
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (options[index]) options[index].click();
        return;
      } else return;
      event.preventDefault();
      options[next] && options[next].focus();
    });
    filterSelect.addEventListener('focusout', event => {
      if (!filterSelect.contains(event.relatedTarget)) closeFilter();
    });
    document.addEventListener('pointerdown', event => {
      if (!filterMenu.hidden && !filterSelect.contains(event.target)) closeFilter();
    });
  }

  function resetFilters() {
    state.filter = '';
    state.page = 1;
    state.editing = null;
    setFilterValue('');
    filterSelect && filterSelect.classList.remove('is-filled');
    if (filterMenu) {
      filterMenu.querySelectorAll('[role="option"]').forEach((option, i) => {
        option.setAttribute('aria-selected', String(i === 0));
      });
    }
    closeFilter();
    render();
  }

  form.addEventListener('reset', event => {
    event.preventDefault();
    resetFilters();
  });

  /* ---------- Пагинация ---------- */
  pagesEl.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { step } = button.dataset;
    const next = step
      ? state.page + (step === 'next' ? 1 : -1)
      : Number(button.dataset.page);
    if (next === state.page) return;
    state.page = next;
    state.editing = null;
    render();
    const arrow = step && pagesEl.querySelector(`[data-step="${step}"]:enabled`);
    (arrow || pagesEl.querySelector('[aria-current="page"]'))?.focus();
  });

  sizesEl.addEventListener('click', event => {
    const button = event.target.closest('[data-size]');
    if (!button) return;
    const size = Number(button.dataset.size);
    if (size === state.size) return;
    state.size = size;
    state.page = 1;
    state.editing = null;
    render();
  });

  /* ---------- GroupButton каталога ---------- */
  document.querySelectorAll('.group-button[role="group"]').forEach(group => {
    group.addEventListener('click', event => {
      const item = event.target.closest('button.group-button__item');
      if (!item || !group.contains(item)) return;
      group.querySelectorAll('button.group-button__item').forEach(button => {
        button.setAttribute('aria-pressed', String(button === item));
      });
    });
  });

  /* ---------- Side Menu: отметить «Каталог» текущим ---------- */
  function markCurrentMenu() {
    const menu = document.querySelector('.side-menu[data-menu="fms"]');
    if (!menu) return;
    const items = [...menu.querySelectorAll('.side-menu__item')];
    const current = items.find(button =>
      (button.getAttribute('aria-label') || button.textContent).trim() === 'Каталог'
    );
    if (current && !current.hasAttribute('aria-current')) {
      current.setAttribute('aria-current', 'page');
    }
  }

  /* ---------- Лимиты «перегон на ТО» ---------- */
  const limitsEl = document.getElementById('to-limits');
  const limitFields = [
    { key: 'moscow',    label: 'Москва',                          value: 350 },
    { key: 'spb',       label: 'Санкт-Петербург',                 value: 250 },
    { key: 'ekb',       label: 'Екатеринбург',                    value: 25 },
    { key: 'nn',        label: 'Нижний Новгород',                 value: 25 },
    { key: 'sochi',     label: 'Сочи',                            value: 20 },
    { key: 'krasnodar', label: 'Краснодар',                       value: 30 },
    { key: 'rostov',    label: 'Ростов-на-Дону',                  value: 30 },
    { key: 'limit',     label: 'Предельное значение перепробега', value: 2500 },
  ];
  const limitValues = {};
  limitFields.forEach(f => { limitValues[f.key] = f.value; });
  let limitsEditing = false;

  function limitInput(f) {
    const id = `limit-${f.key}`;
    // Лейбл — внутри поля (floating label ДС Input): при заполнении/фокусе
    // поднимается над значением внутри рамки, как в эталонном компоненте.
    return `<div class="ds-input to-edit-field">
      <div class="ds-input__box"><div class="ds-input__content">
        <label class="ds-input__label" for="${id}">${esc(f.label)}</label>
        <input class="ds-input__value" id="${id}" type="text" inputmode="numeric" autocomplete="off"
               value="${limitValues[f.key]}" data-limit="${f.key}" placeholder="${esc(f.label)}">
      </div></div>
      <p class="ds-input__help" data-limit-help="${f.key}" hidden></p>
    </div>`;
  }

  function renderLimits() {
    if (!limitsEl) return;
    // Класс для режима редактирования: лейблы внутри полей требуют чуть
    // более плотных колонок, чтобы названия городов помещались целиком.
    limitsEl.classList.toggle('to-limits--editing', limitsEditing);

    // Кнопки шапки: в просмотре — карандаш, в редактировании — иконки
    // «Сохранить» (✓) и «Отменить» (✕), как в строке таблицы интервалов.
    // Карандаш неактивен, пока редактируется строка таблицы интервалов:
    // два режима правки взаимоисключающие.
    const limitsBusy = state.editing != null;
    const headActions = limitsEditing
      ? '<span class="to-actions-wrap">' +
          iconBtnTip(
            'class="icon-btn icon-btn-primary icon-btn-s" data-limits-update aria-label="Сохранить"',
            'general/check.svg', 'Сохранить', 'tip-limits-save'
          ) +
          iconBtnTip(
            'class="icon-btn icon-btn-secondary icon-btn-s" data-limits-cancel aria-label="Отменить"',
            'control/close.svg', 'Отменить', 'tip-limits-cancel'
          ) +
        '</span>'
      : iconBtnTip(
          'class="icon-btn icon-btn-secondary icon-btn-s" data-limits-edit aria-label="Редактировать"' + (limitsBusy ? ' disabled' : ''),
          'control/edit.svg',
          limitsBusy ? 'Сначала завершите редактирование строки интервалов' : 'Редактировать',
          'tip-limits-edit'
        );

    const cities = limitFields.filter(f => f.key !== 'limit');
    const limit = limitFields.find(f => f.key === 'limit');

    const stat = f => {
      // В режиме редактирования лейбл живёт внутри поля, поэтому внешнюю
      // подпись не дублируем.
      if (limitsEditing) {
        return '<div class="to-limits-stat">' + limitInput(f) + '</div>';
      }
      return '<div class="to-limits-stat">' +
        '<span class="to-limits-stat__label">' + esc(f.label) + '</span>' +
        '<span class="to-limits-stat__value">' + fmt(limitValues[f.key]) + '</span>' +
      '</div>';
    };

    const limitValue = limitsEditing
      ? limitInput(limit)
      : `<span class="to-limits-stat__value">${fmt(limitValues[limit.key])} км</span>`;
    // Внешняя подпись только в режиме просмотра — при редактировании она внутри поля.
    const limitLabel = limitsEditing
      ? ''
      : '<span class="to-limits-stat__label">' + esc(limit.label) + '</span>';

    limitsEl.innerHTML =
      '<div class="to-limits__head">' +
        '<h2 class="title-m to-limits__title" id="to-limits-title">Квоты на перегон ТО</h2>' +
        headActions +
      '</div>' +
      '<div class="to-limits__stats">' +
        cities.map(stat).join('') +
      '</div>' +
      '<div class="to-limits__limit">' +
        limitLabel +
        limitValue +
      '</div>';
  }

  function setLimitsEditing(on) {
    limitsEditing = on;
    // Перерисовываем блок лимитов (поля/текст) и таблицу — чтобы карандаши
    // интервалов получили/сняли состояние disabled.
    renderLimits();
    render();
    if (on && limitsEl) {
      const first = limitsEl.querySelector('.ds-input__value');
      if (first) first.focus();
    }
  }

  function saveLimits() {
    if (!limitsEl) return;
    const updates = {};
    let firstInvalid = null;
    limitsEl.querySelectorAll('.ds-input__value').forEach(input => {
      if (validateField(input, true)) {
        updates[input.dataset.limit] = Number(input.value.trim());
      } else if (!firstInvalid) {
        firstInvalid = input;
      }
    });
    if (firstInvalid) { firstInvalid.focus(); return; }
    Object.assign(limitValues, updates);
    setLimitsEditing(false);
    showToast('Изменения сохранены');
  }

  if (limitsEl) {
    limitsEl.addEventListener('click', event => {
      if (event.target.closest('[data-limits-edit]')) {
        // Пока редактируется строка интервалов, блок лимитов не редактируем.
        if (state.editing != null) return;
        setLimitsEditing(true);
        return;
      }
      if (event.target.closest('[data-limits-update]')) { saveLimits(); return; }
      if (event.target.closest('[data-limits-cancel]')) { setLimitsEditing(false); return; }
    });
    limitsEl.addEventListener('input', event => {
      const input = event.target.closest('.ds-input__value');
      if (input) validateField(input, false);
    });
    limitsEl.addEventListener('keydown', event => {
      if (!limitsEditing) return;
      if (event.key === 'Escape') { event.preventDefault(); setLimitsEditing(false); }
      else if (event.key === 'Enter') { event.preventDefault(); saveLimits(); }
    });
    renderLimits();
  }

  /* ---------- Инициализация ---------- */
  buildFilterOptions();
  render();
  markCurrentMenu();
  window.addEventListener('DOMContentLoaded', markCurrentMenu);
})();
