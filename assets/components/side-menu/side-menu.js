(() => {
  const icons = new URL('../../icons/', document.currentScript.src);
  const submenu = ['Модерация фото', 'Окно дежурного ДТП', 'События', 'Штрафы', 'Нарушения'];
  const items = {
    jarvis: [
      ['Клиенты', 'jarvis-clients'], ['Заказы', 'list'], ['Лизинг', 'jarvis-leasing'],
      ['Контроль убытков', 'jarvis-loss-control', submenu], ['Автомобили', 'orders'],
      ['Селфи-проверка', 'selfie-check'], ['Заправки', 'jarvis-refueling'], ['Тарифы', 'rates'],
      ['Configs', 'jarvis-configs'], ['Маркетинг', 'jarvis-marketing'],
      ['Телеметрия', 'jarvis-configs', null, 'telemetry'], ['Зоны на карте', 'jarvis-map-zones'],
      ['Обращения', 'support'], ['Юр. документы', 'docs'], ['Треки', 'jarvis-tracks'],
      ['Сервис парковок', 'jarvis-parking'], ['Чат поддержки', 'chat-support'], ['В старую версию', 'back'],
    ],
    fms: [
      ['Автомобили', 'orders'], ['Каталог', 'structure'], ['Задачи', 'list'],
      ['Исполнители', 'jarvis-clients'], ['Телеметрия', 'telemetry'],
      ['Конструктор задач', 'fms-task-builder'], ['Окно модератора', 'fms-moderator'],
      ['Восстановление документов', 'fms-document-recovery'], ['Ремонт', 'car-accident'],
      ['Экспорт / Импорт', 'download'],
    ],
  };
  const asset = name => new URL(`side-menu/${name}.svg`, icons).href;
  const glyph = name => `<span class="side-menu__icon" aria-hidden="true" style="--side-menu-glyph:url('${asset(name)}')"></span>`;
  const roots = [...document.querySelectorAll('.side-menu[data-menu]')].filter(root => Object.hasOwn(items, root.dataset.menu));
  let shortcutTarget = roots.find(root => !root.classList.contains('is-collapsed'));

  roots.forEach((root, index) => {
    const id = `side-menu-${index + 1}`;
    const kind = root.dataset.menu;
    const label = kind === 'jarvis' ? 'Jarvis' : 'FMS';
    const action = (text, icon = '') => `<button type="button" class="side-menu__item" data-select aria-label="${text}">${icon}<span${icon ? ' class="side-menu__label"' : ''}>${text}</span></button>`;
    root.innerHTML = `
      <nav class="side-menu__panel" id="${id}-nav" aria-label="Навигация ${label}">
        <div class="side-menu__brand">
          <img data-wide src="${asset('citydrive-logo')}" width="160" height="24" alt="Ситидрайв">
          <img data-compact src="${asset('citydrive-logo-compact')}" width="32" height="15" alt="Ситидрайв" hidden>
        </div>
        <ul class="side-menu__list">
          ${items[kind].map(([text, icon, children, compactIcon]) => children ? `
            <li>
              <button type="button" class="side-menu__item" aria-expanded="false" aria-controls="${id}-sublist" aria-label="${text}">
                ${glyph(icon)}<span class="side-menu__label">${text}</span><span class="side-menu__icon side-menu__chevron" aria-hidden="true"></span>
              </button>
              <ul class="side-menu__sublist" id="${id}-sublist" hidden>${children.map(child => `<li>${action(child)}</li>`).join('')}</ul>
            </li>` : `<li>${action(text, compactIcon ? `<span class="side-menu__swap">${glyph(icon)}${glyph(compactIcon)}</span>` : glyph(icon))}</li>`).join('')}
        </ul>
      </nav>
      <div class="side-menu__fold">
        <button type="button" class="side-menu__toggle" aria-controls="${id}-nav" aria-describedby="${id}-hint" aria-keyshortcuts="Control+S">
          ${glyph('menu-fold')}<span class="side-menu__label">Свернуть меню</span>
        </button>
        <span class="side-menu__tooltip" id="${id}-hint" role="tooltip" hidden>
          <span class="side-menu__tooltip-tail"><img src="${asset('menu-tooltip-tail')}" width="12" height="6" alt=""></span>
          <span class="side-menu__tooltip-text">Сочетание клавиш «Control + S»</span>
        </span>
      </div>
      <div class="side-menu__user">
        <span class="side-menu__name"></span>
        <button type="button" class="side-menu__logout" aria-label="Выйти" title="Выйти">${glyph('menu-logout')}</button>
      </div>`;
    root.querySelector('.side-menu__name').textContent = root.dataset.user ?? 'Иванов (дизайнер продукта) Д.И.';

    const toggle = root.querySelector('.side-menu__toggle');
    const group = root.querySelector('.side-menu__item[aria-controls]');
    const list = root.querySelector('.side-menu__sublist');
    const tip = root.querySelector('.side-menu__tooltip');
    let groupOpen = false;
    let collapsed = root.classList.contains('is-collapsed');
    const render = () => {
      if (collapsed && list?.contains(document.activeElement)) toggle.focus();
      root.classList.toggle('is-collapsed', collapsed);
      root.querySelector('[data-wide]').hidden = collapsed;
      root.querySelector('[data-compact]').hidden = !collapsed;
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.setAttribute('aria-label', collapsed ? 'Развернуть меню' : 'Свернуть меню');
      if (group) {
        group.setAttribute('aria-expanded', String(!collapsed && groupOpen));
        list.hidden = collapsed || !groupOpen;
      }
      root.querySelectorAll('.side-menu__list > li > button').forEach(button => {
        if (collapsed) button.title = button.getAttribute('aria-label');
        else button.removeAttribute('title');
      });
    };
    render();
    toggle.addEventListener('click', () => { collapsed = !collapsed; render(); });
    group?.addEventListener('click', () => {
      groupOpen = collapsed || !groupOpen;
      collapsed = false;
      render();
    });
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-select]');
      if (button) {
        root.querySelector('[aria-current="page"]')?.removeAttribute('aria-current');
        button.setAttribute('aria-current', 'page');
        group?.classList.toggle('is-current', list.contains(button));
        root.dispatchEvent(new CustomEvent('side-menu:select', { bubbles: true, detail: button.getAttribute('aria-label') }));
      } else if (event.target.closest('.side-menu__logout')) {
        root.dispatchEvent(new CustomEvent('side-menu:logout', { bubbles: true }));
      }
    });
    const activate = () => { shortcutTarget = root; };
    root.addEventListener('focusin', activate);
    root.addEventListener('click', activate);

    let hovering = false;
    let focused = false;
    let dismissed = false;
    const updateTip = () => { tip.hidden = dismissed || (!hovering && !focused); };
    toggle.addEventListener('pointerenter', () => { hovering = true; dismissed = false; updateTip(); });
    toggle.addEventListener('pointerleave', () => { hovering = false; updateTip(); });
    toggle.addEventListener('focus', () => { focused = toggle.matches(':focus-visible'); dismissed = false; updateTip(); });
    toggle.addEventListener('blur', () => { focused = false; updateTip(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !tip.hidden) {
        dismissed = true;
        updateTip();
      }
    });
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || !event.ctrlKey || event.altKey || event.shiftKey ||
        event.metaKey || event.code !== 'KeyS' || event.target.isContentEditable ||
        event.target.closest?.('input, textarea, select')) return;
    const root = shortcutTarget ?? roots[0];
    if (!root) return;
    event.preventDefault();
    root.querySelector('.side-menu__toggle').click();
  });
})();
