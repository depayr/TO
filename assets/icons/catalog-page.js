const figmaFile = 'https://www.figma.com/design/heJq7T7vX3RIBrrYGP1hTq/Web-UI-Library';
const figmaUrl = id => `${figmaFile}?node-id=${id.replace(':', '-')}`;
const categories = document.querySelector('#categories');
const sections = document.querySelector('#sections');
const search = document.querySelector('#icon-search');
const results = document.querySelector('#results');

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function link(href, text, className) {
  const node = element('a', className, text);
  node.href = href;
  return node;
}

const groups = iconCatalog.map(group => {
  const jump = link(`#${group.id}`, group.name);
  categories.append(jump);

  const section = element('section', 'panel');
  section.id = group.id;
  const header = element('header', 'section-heading');
  header.append(element('h2', 'title-m', group.name));
  if (group.node) header.append(link(figmaUrl(group.node), 'Раздел в Figma', 'caption-regular muted'));
  const grid = element('ul', 'grid');
  section.append(header, grid);
  sections.append(section);

  const tiles = group.icons.map(icon => {
    const path = `assets/icons/${icon.file}`;
    const tile = element('li', 'tile caption-regular');
    const preview = element('div', 'sample');
    preview.setAttribute('aria-hidden', 'true');
    const img = element('img');
    img.src = path;
    img.alt = '';
    img.loading = 'lazy';
    img.width = icon.width;
    img.height = icon.height;
    img.decoding = 'async';
    preview.append(img);
    tile.append(preview, link(path, icon.name), element('span', 'muted', `${icon.width} × ${icon.height}`));
    if (icon.id) {
      const source = link(figmaUrl(icon.id), 'Figma', 'muted');
      source.setAttribute('aria-label', `${icon.name} в Figma (${icon.id})`);
      tile.append(source);
    }
    grid.append(tile);
    return { tile, text: [icon.name, icon.file, icon.id, icon.id?.replace(':', '-')].join(' ').toLowerCase() };
  });
  return { section, jump, tiles };
});

function filter() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const { section, jump, tiles } of groups) {
    let matches = 0;
    for (const { tile, text } of tiles) {
      const match = terms.every(term => text.includes(term));
      tile.hidden = !match;
      if (match) matches++;
    }
    section.hidden = jump.hidden = matches === 0;
    count += matches;
  }
  results.textContent = count ? `Показано SVG: ${count}` : 'Ничего не найдено.';
}

search.addEventListener('input', filter);
filter();
