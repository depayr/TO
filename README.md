# Правила ТО — статическая сборка для хостинга

Готовая к публикации версия страницы «Правила ТО» (FMS · Каталог).
Это **только статика**: HTML + CSS + JS + шрифты + SVG-иконки, без сервера и бэкенда.

- Точка входа: `index.html` (копия `rules-to.html`, открывается по корню `/`).
- Все пути относительные (`assets/...`), поэтому папку можно класть в любой корень сайта.

> Важно: открывать через `http://` (хостинг или локальный сервер), а **не** двойным
> щелчком (`file://`). Иконки в дизайн-системе рисуются через CSS `mask: url(assets/icons/*.svg)`,
> и браузер при `file://` блокирует их загрузку — иконки пропадут.

## Локальный предпросмотр
```bash
cd dist
python3 -m http.server 8000
# открыть http://localhost:8000/
```

## Вариант 1 — Netlify Drop (быстрее всего, без терминала)
1. Откройте https://app.netlify.com/drop
2. Перетащите **папку `dist`** целиком в окно.
3. Получите публичный URL вида `https://<name>.netlify.app` — его можно отдать
   разработке и менеджеру.

## Вариант 2 — GitHub Pages
```bash
cd dist
git init
git add .
git commit -m "Правила ТО — статическая сборка"
git branch -M main
git remote add origin git@github.com:<org>/<repo>.git
git push -u origin main
```
Затем в репозитории: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root)**.
Ссылка: `https://<org>.github.io/<repo>/`.

## Вариант 3 — внутренний сервер (nginx / любой static)
Скопируйте содержимое `dist/` в веб-корень, например `/var/www/rules-to/`, и настройте:
```nginx
location /rules-to/ {
    alias /var/www/rules-to/;
    index index.html;
    try_files $uri $uri/ /rules-to/index.html;
}
```
Ссылка: `https://<ваш-домен>/rules-to/`.

Для быстрой раздачи без nginx с любого Мака/сервера с Python:
```bash
cd dist && python3 -m http.server 8000
```
