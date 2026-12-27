# ShinobiCards

Браузерная платформа для онлайн-ролевой игры в сеттинге ниндзя: Хроники, Архив, Кодекс и листы персонажей в реальном времени.

- Клиент: React + TypeScript + Vite + React Router + TanStack Query + Zustand + Zod.
- Backend: Supabase (Auth, Postgres + RLS, Realtime, Storage).
- Хостинг: GitHub Pages.
- Демо: https://kuzyaka111.github.io/ShinobiCards/

## Документы

- `Концепт проекта.md` — исходный концепт.
- `Мокапы.md` — индекс мокапов.
- `docs/design/2026-12-02-shinobicards-app-design.md` — дизайн приложения.
- `docs/design/2026-12-04-ui-kit.md` — токены, компоненты и шаблоны экранов.

## Локальный запуск

```bash
npm install
cp .env.example .env.local
# заполните VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY
npm run dev
```

Проверки:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Supabase

Миграции лежат в `supabase/migrations` и накатываются по порядку:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Начальный пароль администратора Кодекса задаётся вручную после первой миграции:

```sql
update public.platform_settings
set codex_admin_password_hash = extensions.crypt('ваш-пароль', extensions.gen_salt('bf')),
    updated_at = now()
where id = true;
```

На hosted Supabase `crypt`/`gen_salt` живут в схеме `extensions`, поэтому вызываются с квалификатором. После первого входа пароль можно сменить в настройках приложения. Пароль не хранится в репозитории и не попадает в сиды.

## Развёртывание

1. Приложение собирается в `dist/` с `VITE_BASE_PATH=/ShinobiCards/` и публикуется на GitHub Pages (`deploy.yml`). SPA-фолбэк — `404.html`.
2. Миграции накатывает `migrate.yml` через `supabase db push --remote "$SUPABASE_DB_URL"`. Для hosted-проекта берите pooler-строку (`aws-0-<region>.pooler.supabase.com:5432`), прямой `db.<ref>.supabase.co` доступен только по IPv6.
3. В Supabase Dashboard → Authentication → URL Configuration укажите Site URL страницы на Pages и добавьте `http://localhost:5173/**` в Redirect URLs.
4. Для бесплатного проекта без собственного SMTP включено авто-подтверждение email (`mailer_autoconfirm = true`), иначе письма подтверждения упираются в лимит встроенного почтовика.
5. Арт хранится в приватном bucket `character-art`; доступ — только через signed URL.

## GitHub Actions

- `.github/workflows/deploy.yml` — сборка и публикация на GitHub Pages при пуше в `main`.
- `.github/workflows/migrate.yml` — `supabase db push` при изменении миграций.

Секреты репозитория:

| Секрет | Назначение |
|---|---|
| `VITE_SUPABASE_URL` | URL проекта Supabase |
| `VITE_SUPABASE_ANON_KEY` | publishable/anon ключ |
| `SUPABASE_DB_URL` | строка подключения к Postgres для миграций |

## Структура

```text
src/
  app/          оболочка, сайдбар, маршруты
  features/     авторизация, настройки, Хроники, персонажи, Архив, Кодекс
  pages/        экраны
  shared/ui/    UI kit
  styles/       токены, темы, глобальные стили
  lib/          Supabase-клиент, коды, env
supabase/
  migrations/   схема, RLS, RPC, Realtime, Storage
```

## Статус

Готово:

- авторизация, профиль, защищённые маршруты, постоянный сайдбар и мобильный drawer;
- Хроники: создание, вступление по коду, список персонажей, НПЦ, передача, «Покинут», коды ведущего;
- Архив: единая таблица, поиск, фильтры, корзина, создание и редактирование записей, импорт/экспорт JSON, дублирование;
- лист персонажа: показатели, Инь/Ян, статусы, характеристики и черты, навыки, техники с применением, журнал, Realtime;
- синхронизация Архив ↔ Хроника;
- снаряжение: Рё, контейнеры, предметы, экипировка и модификаторы;
- арт персонажа в приватном Storage через signed URL;
- Кодекс: три панели, Markdown, `[[slug]]`, полнотекстовый поиск, админ-редактор по паролю;
- темы, масштаб, отключение анимаций, код-сплиттинг маршрутов;
- реальный Supabase: миграции `0001`–`0015`, RLS, Realtime, Storage, Auth URL Configuration;
- E2E-проверка на реальном проекте: 26/26 сценариев (Auth, Хроники, персонажи, RLS, Realtime, Storage, Кодекс);
- задеплоено на GitHub Pages, регистрация и вход проверены на живом сайте.

Дальше: полировка адаптива, визард предметов (v1.1) и отложенные таланты/боевой пайплайн.

### Восстановление пароля

На странице входа «Забыли пароль?» отправляет письмо через Supabase Auth. Ссылка приводит на базовый URL приложения, где событие `PASSWORD_RECOVERY` открывает форму нового пароля. До сохранения или отказа защищённые экраны не открываются; при отказе выполняется выход. Повторный или просроченный запрос показывает сообщение об ошибке. Проверка интерфейса не заменяет серверную проверку токена Supabase. На GitHub Pages в Supabase Auth → URL Configuration должен быть разрешён корневой URL приложения.
