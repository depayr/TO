/* Select · DS-компонент (Figma 6936:1)

   Инициализация строго по `.select[data-select]` — НЕ трогаем элементы Side Menu,
   у которых тоже есть атрибут `data-select` (из-за этого раньше компонент падал
   на страницах с меню).

   Два режима работы:
   • обычный (по умолчанию) — контрол-кнопка, выбор кликом/клавиатурой;
   • поисковый (`.select--search` или наличие `.select__input`) — поле ввода внутри
     контрола (combobox): набор текста фильтрует пункты списка `.dropdown__item`.

   При выборе пункта на элементе `.select` всплывает событие `select:change`
   с `detail = { value, option }`; `value` берётся из `data-value` пункта
   (пустая строка — «сброс / все»). Пункт с атрибутом `data-pinned` виден всегда
   (например, «Все модели» как опция сброса). */
(() => {
  'use strict';

  document.querySelectorAll('.select[data-select]').forEach(select => {
    const control = select.querySelector('.select__control');
    if (!control) return;
    // В обычном режиме `aria-controls` на контроле-кнопке, в поисковом — на поле
    // ввода; ищем меню по id с запасным вариантом `.select__menu`.
    const trigger = select.querySelector('[aria-controls]') || control;
    const menu = document.getElementById(trigger.getAttribute('aria-controls') || '') ||
      select.querySelector('.select__menu');
    if (!menu) return;

    const input = select.querySelector('.select__input');
    if (input || select.classList.contains('select--search')) {
      initSearchable(select, control, menu, input);
    } else {
      initButton(select, control, menu);
    }
  });

  function options(menu) {
    return [...menu.querySelectorAll('[role="option"]')];
  }

  function emit(select, option) {
    const value = option.hasAttribute('data-value')
      ? option.getAttribute('data-value')
      : option.textContent.trim();
    select.dispatchEvent(new CustomEvent('select:change', {
      bubbles: true,
      detail: { value, option },
    }));
  }

  function setExpanded(select, control, expanded) {
    control.setAttribute('aria-expanded', String(expanded));
    const input = select.querySelector('.select__input');
    if (input) input.setAttribute('aria-expanded', String(expanded));
  }

  function openMenu(select, control, menu) {
    menu.hidden = false;
    select.classList.add('is-open');
    setExpanded(select, control, true);
  }

  function closeMenu(select, control, menu) {
    menu.hidden = true;
    select.classList.remove('is-open');
    setExpanded(select, control, false);
  }

  /* ---------- Обычный (кнопочный) режим ---------- */
  function initButton(select, control, menu) {
    const value = select.querySelector('.select__value');

    function close(restoreFocus = false) {
      closeMenu(select, control, menu);
      if (restoreFocus) control.focus();
    }

    function open(fallback) {
      const items = options(menu);
      openMenu(select, control, menu);
      const target = items.find(o => o.getAttribute('aria-selected') === 'true') ||
        fallback || items[0];
      target && target.focus();
    }

    control.addEventListener('click', () => menu.hidden ? open() : close());
    control.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      open(event.key === 'ArrowUp' ? options(menu).at(-1) : undefined);
    });

    menu.addEventListener('click', event => {
      const option = event.target.closest('[role="option"]');
      if (!option) return;
      options(menu).forEach(o => o.setAttribute('aria-selected', String(o === option)));
      if (value) value.textContent = option.textContent.trim();
      select.classList.add('is-filled');
      emit(select, option);
      close(true);
    });

    menu.addEventListener('keydown', event => {
      const items = options(menu);
      const index = items.indexOf(document.activeElement);
      let next;
      if (event.key === 'ArrowDown') next = Math.min(index + 1, items.length - 1);
      else if (event.key === 'ArrowUp') next = Math.max(index - 1, 0);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (items[index]) items[index].click();
        return;
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
        return;
      } else return;
      event.preventDefault();
      items[next] && items[next].focus();
    });

    select.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || menu.hidden) return;
      event.preventDefault();
      close(true);
    });
    select.addEventListener('focusout', event => {
      if (!select.contains(event.relatedTarget)) close();
    });
    document.addEventListener('pointerdown', event => {
      if (!menu.hidden && !select.contains(event.target)) close();
    });
  }

  /* ---------- Поисковый (combobox) режим ---------- */
  function initSearchable(select, control, menu, input) {
    if (!input) {
      initButton(select, control, menu);
      return;
    }

    let committed = ''; // выбранное значение ('' — пусто / «все»)
    let query = '';     // строка фильтра, набранная в открытом списке
    let active = -1;    // индекс подсвеченного пункта

    function emptyItem() {
      let el = menu.querySelector('.dropdown__empty');
      if (!el) {
        el = document.createElement('div');
        el.className = 'dropdown__item dropdown__empty';
        el.setAttribute('role', 'presentation');
        el.textContent = 'Ничего не найдено';
        el.hidden = true;
        menu.append(el);
      }
      return el;
    }

    function visibleItems() {
      return options(menu).filter(o => !o.hidden);
    }

    // Пункты для клавиатурной навигации: во время поиска «закреплённый» пункт
    // (например, «Все модели») не должен быть первым на стрелку вниз.
    function navItems() {
      const q = query.trim();
      return visibleItems().filter(o => !(q && o.hasAttribute('data-pinned')));
    }

    function filterItems() {
      const q = query.trim().toLowerCase();
      let matches = 0;
      options(menu).forEach(o => {
        const pinned = o.hasAttribute('data-pinned');
        const hit = !q || o.textContent.toLowerCase().includes(q);
        o.hidden = !(pinned || hit);
        o.classList.remove('is-active');
        if (!pinned && hit) matches += 1;
      });
      emptyItem().hidden = !(q && matches === 0);
      active = -1;
    }

    function highlight() {
      const items = navItems();
      items.forEach((o, i) => o.classList.toggle('is-active', i === active));
      if (items[active]) items[active].scrollIntoView({ block: 'nearest' });
    }

    function syncCommitted(value) {
      committed = value || '';
      input.value = committed;
      select.classList.toggle('is-filled', !!committed);
      options(menu).forEach(o => {
        const v = o.hasAttribute('data-value') ? o.getAttribute('data-value') : o.textContent.trim();
        o.setAttribute('aria-selected', String(v === committed));
      });
    }

    function open() {
      query = '';
      filterItems();
      openMenu(select, control, menu);
      input.focus();
      if (input.value) input.select?.();
    }

    function close(restore = true) {
      closeMenu(select, control, menu);
      query = '';
      if (restore) {
        input.value = committed;
        select.classList.toggle('is-filled', !!committed);
      }
    }

    function choose(option) {
      const v = option.hasAttribute('data-value')
        ? option.getAttribute('data-value')
        : option.textContent.trim();
      syncCommitted(v);
      emit(select, option);
      close();
      input.focus();
    }

    control.addEventListener('click', event => {
      // Клик по самому полю — только открыть, если закрыто (не закрывать при
      // позиционировании каретки).
      if (event.target.closest('.select__input')) {
        if (menu.hidden) open();
        return;
      }
      if (menu.hidden) open(); else close(false);
    });

    input.addEventListener('input', () => {
      query = input.value;
      if (menu.hidden) openMenu(select, control, menu);
      filterItems();
    });

    input.addEventListener('keydown', event => {
      const items = navItems();
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (menu.hidden) { open(); return; }
        active = Math.min(active + 1, items.length - 1);
        highlight();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        active = Math.max(active - 1, 0);
        highlight();
      } else if (event.key === 'Home') {
        event.preventDefault();
        active = 0;
        highlight();
      } else if (event.key === 'End') {
        event.preventDefault();
        active = items.length - 1;
        highlight();
      } else if (event.key === 'Enter') {
        if (!menu.hidden) {
          const target = items[active] || (items.length === 1 ? items[0] : null);
          if (target) {
            event.preventDefault();
            choose(target);
          }
        }
      } else if (event.key === 'Escape') {
        if (!menu.hidden) {
          event.preventDefault();
          close();
        }
      }
    });

    menu.addEventListener('click', event => {
      const option = event.target.closest('[role="option"]');
      if (!option || option.hidden) return;
      choose(option);
    });

    select.addEventListener('focusout', event => {
      if (!select.contains(event.relatedTarget)) close();
    });
    document.addEventListener('pointerdown', event => {
      if (!menu.hidden && !select.contains(event.target)) close();
    });

    /* Мини-API для интеграции (сброс из формы и т.п.). */
    select._selectApi = {
      get value() { return committed; },
      reset() {
        query = '';
        syncCommitted('');
        close();
      },
      setValue(v) { syncCommitted(v); },
    };

    syncCommitted(input.value || '');
  }
})();
