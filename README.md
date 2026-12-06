# ShinobiCards

Браузерная платформа для онлайн-ролевой игры в сеттинге ниндзя: Хроники, Архив, Кодекс и листы персонажей в реальном времени.

- Клиент: React + TypeScript + Vite + React Router + TanStack Query + Zustand + Zod.
- Backend: Supabase (Auth, Postgres + RLS, Realtime, Storage).
- Хостинг: GitHub Pages.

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
set codex_admin_password_hash = crypt('ваш-пароль', gen_salt('bf')),
    updated_at = now()
where id = true;
```

Пароль не хранится в репозитории и не попадает в сиды.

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
- темы, масштаб, отключение анимаций, код-сплиттинг маршрутов.

Дальше: E2E-сценарии, проверка RLS/Realtime на реальном Supabase, визард предметов (v1.1) и отложенные таланты/боевой пайплайн.
