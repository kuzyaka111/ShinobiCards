# ShinobiCards — дизайн приложения (v1)

- Статус: approved
- Автор: OpenCode (по концепту и мокапам пользователя)
- Дата: 2026-12-02
- Ссылки: `Концепт проекта.md`, `Мокапы.md`, изображения мокапов в `Хранилище/`, UI kit — `docs/design/2026-12-04-ui-kit.md`

## 1. Цель и контекст

### Проблема

Нужна браузерная платформа для онлайн-ролевой игры в стиле D&D по сеттингу ниндзя. Мастер и игроки ведут кампании (Хроники), хранят персонажей, техники, черты и справочные материалы, видят изменения друг друга без перезагрузки страницы.

### Цели

1. Игрок может зарегистрироваться, войти и попасть в Окно "Хроники".
2. После входа слева появляется постоянный сайдбар с разделами Хроники / Архив / Кодекс.
3. Игрок и ведущий ведут Хронику: создают, присоединяются по коду, добавляют персонажей и НПЦ, обмениваются правами ведущего.
4. Лист персонажа открывается в новой вкладке и в реальном времени показывает изменения здоровья, чакры, навыков, техник и снаряжения всем, у кого есть доступ.
5. Архив — единая таблица большинства сущностей с типами, источником, поиском, фильтрами, сортировкой, корзиной и импортом/экспортом JSON.
6. «Секретные» записи Архива видит только автор. Исключений для администраторов нет.
7. Кодекс — трёхпанельный справочник правил с перекрёстными ссылками и подсказками. Редактирование открывается общим паролем администратора Кодекса, который вводится в настройках.

### Не-цели (v1)

- **Таланты и деревья талантов** — функция отложена полностью. В v1 нет ни экрана, ни таблиц, ни визарда. Зафиксировано в бэклоге (см. §7).
- Точные боевые пайплайны, формулы урона, инициативы и раундов — отдельные документы.
- Тренировки/отдых — UI-каркас допустим, но точные формулы и прогрессия — отдельный пайплайн.
- **Supabase GitHub Integration / Branching** — не подключаем в v1. Схема деплоится через GitHub Actions + Supabase CLI. Интеграцию можно включить позже, но тогда она должна стать единственным деплоером миграций.

### Пользователи и сценарии

| Роль | Где действует | Что может |
|---|---|---|
| Гость | `/login` | Вход и регистрация |
| Игрок | Везде после входа | Свои записи Архива, свои персонажи в Хрониках, чтение Кодекса |
| Ведущий | Внутри конкретной Хроники | Всё, что игрок, плюс НПЦ, полное редактирование персонажей своей Хроники, настройки Хроники, передача роли |
| Администратор Кодекса | Платформа | Редактирование Кодекса после ввода общего пароля в настройках |

Ключевые истории:

- «Я создаю технику в Архиве, помечаю её секретной и вижу только у себя».
- «Я создаю Хронику, отправляю другу код присоединения, он вводит его и попадает в список Авторизованных».
- «Я передаю код Рассказчика другому игроку — он становится ведущим, а я игроком».
- «Я меняю здоровье персонажа, и у ведущего в другой вкладке полоска обновляется сама».
- «Я нажимаю Обновить в Архиве — если архивной копии нет, приложение предлагает её создать».

## 2. Архитектура

```mermaid
flowchart LR
  subgraph Browser["Браузер"]
    UI["React SPA<br/>React Router + TanStack Query"]
    RT["Realtime-клиент<br/>supabase-js"]
    LS["localStorage<br/>тема, масштаб, анимации"]
  end

  subgraph GitHub["GitHub"]
    Repo["Репозиторий + Actions"]
    Pages["GitHub Pages<br/>статика"]
  end

  subgraph Supabase["Supabase"]
    Auth["Auth<br/>email + пароль"]
    DB["Postgres<br/>RLS + RPC"]
    RLS["Realtime<br/>postgres_changes"]
    Storage["Storage<br/>арт персонажей"]
  end

  UI --> Pages
  UI --> Auth
  UI --> DB
  RT <--> RLS
  UI --> Storage
  DB --> RLS
  LS --> UI
  Repo --> Pages
```

### Выбранный вариант

**SPA на React + TypeScript + Vite, Supabase как backend-as-a-service, GitHub Pages как хостинг.**

- Supabase даёт Auth, Postgres, RLS, Realtime и Storage из коробки. Свой сервер не нужен.
- GitHub Pages бесплатен и уже привязан к репозиторию. Ограничение: только статика, поэтому SPA-роутинг решается `404.html`-фолбэком.
- RLS переносит проверку прав в БД: клиент не может обойти ограничения, даже если подменить запрос.

### Отвергнутые альтернативы

- **Next.js + SSR** — избыточен для закрытого SPA, усложняет деплой на GitHub Pages.
- **Собственный backend (Node/Express)** — больше кода, хостинга и безопасности; Supabase закрывает 90% задач.
- **Firebase** — нет SQL и RLS, сложнее с реляционными связями персонажей.
- **Cloudflare Pages** — технически лучше для SPA, но пользователь выбрал GitHub; оставляем как запасной вариант.

### Ограничения выбранного стека

- Supabase Free: 2 активных проекта, 500 МБ БД, 1 ГБ Storage, 50 000 MAU Auth, Realtime — 200 одновременных подключений и 2 млн сообщений/мес. Проект засыпает после 7 дней без активности.
- GitHub Pages: только статика, нужен `404.html`-фолбэк; для приватного репозитория требуется GitHub Pro (иначе Cloudflare Pages).
- `gh` и Supabase CLI в окружении не установлены; CLI ставится как dev-зависимость или через `npx`.

### Структура фронтенда

```text
src/
  app/
    App.tsx                 # роутер, провайдеры, ErrorBoundary
    routes.tsx
    guards.tsx              # RequireAuth, RequireAdmin
  shared/
    api/                    # обёртки supabase-js, RPC, типы
    realtime/               # подписки, merge в кэш
    ui/                     # кнопки, поля, модалки, таблицы
    lib/                    # кодогенерация, JSON-схемы, расчёты
  features/
    auth/
    archive/
    chronicles/
    character/
    codex/
    settings/
  pages/                    # тонкие страницы-композиции
  styles/                   # переменные темы, глобальные стили
supabase/
  migrations/
  seed.sql
```

### Роутинг

| URL | Экран | Примечание |
|---|---|---|
| `/login` | Авторизация | Регистрация там же, вкладкой/ссылкой |
| `/chronicles` | Хроники | Две колонки |
| `/chronicles/:id` | Окно Хроники | Сайдбар с названием и «Вернуться» |
| `/archive` | Архив | `?trash=1`, фильтры в query |
| `/codex` | Кодекс | `?category=...&entry=...` |
| `/characters/:id` | Лист персонажа | Новая вкладка, без сайдбара |
| `/wizard/character/new` и `/wizard/character/:id` | Визард персонажа | Новая вкладка |
| `/wizard/technique/new` и `/wizard/technique/:id` | Визард техники | Новая вкладка |
| `/wizard/trait/new` и `/wizard/trait/:id` | Визард черты | Новая вкладка |
| `/wizard/item/...` | Визард предмета | Новая вкладка, v1.1 |

Настройки — модалка, без отдельного роута. Тема, масштаб и анимации хранятся в `localStorage` (устройство), позже можно синхронизировать через `profiles.preferences`.

## 3. Схема БД

### Расширения и enum'ы

```sql
create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists pg_trgm;

create type archive_type as enum ('technique', 'character', 'trait');
create type character_scope as enum ('archive', 'chronicle');
create type chronicle_role as enum ('gm', 'player');
create type trait_kind as enum ('positive_feature', 'negative_feature', 'special', 'advantage', 'disadvantage');
create type technique_rank as enum ('E', 'D', 'C', 'B', 'A', 'S');
create type technique_difficulty as enum ('elementary', 'easy', 'normal', 'hard', 'extreme', 'impossible');
create type skill_key as enum (
  'ninjutsu', 'genjutsu', 'fuinjutsu', 'taijutsu', 'kenjutsu',
  'shurikenjutsu', 'iryo_ninjutsu', 'senjutsu', 'chakra_control'
);
create type status_kind as enum ('injury', 'status', 'other');
create type item_type as enum ('weapon', 'armor', 'consumable', 'tool', 'material', 'other');
create type container_kind as enum ('belt_pouch', 'backpack', 'other');
```

`archive_type` намеренно без `talent` и `item`: значения добавим миграцией, когда появятся соответствующие таблицы. Это не ломает API.

### `profiles`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK, FK `auth.users(id)` on delete cascade |
| `display_name` | citext | not null, unique, 2–32 символа |
| `created_at` | timestamptz | default now() |
| `updated_at` | timestamptz | default now() |

Триггер `on_auth_user_created` создаёт профиль из `raw_user_meta_data->>'display_name'`. Если ник занят — регистрация возвращает ошибку.

Отдельной платформенной роли `admin` в v1 нет: доступ к редактированию Кодекса выдаётся общим паролем и живёт в сессии `codex_admin_sessions`.

### `chronicles`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK default gen_random_uuid() |
| `name` | text | not null, 1–80 символов |
| `gm_id` | uuid | not null, FK `profiles(id)` |
| `join_code` | text | not null, unique, 8 символов |
| `join_code_updated_at` | timestamptz | default now() |
| `gm_code` | text | not null, unique, 8 символов |
| `discord_webhook_url` | text | null |
| `created_at` / `updated_at` | timestamptz | default now() |
| `deleted_at` | timestamptz | null — мягкое удаление |

Индексы: `gm_id`, `join_code`, `gm_code`, частичный `where deleted_at is null` для списков.

`join_code` генерируется при создании Хроники и может быть перегенерирован ведущим в настройках. Пароля Хроники нет: для присоединения достаточно кода.

`gm_code` и `discord_webhook_url` **не выдаются игрокам**: колоночные привилегии разрешают `authenticated` читать только безопасные поля, а секреты отдаёт RPC `get_chronicle_settings` после проверки, что вызывающий — ведущий.

### `chronicle_members`

| Поле | Тип | Ограничения |
|---|---|---|
| `chronicle_id` | uuid | FK `chronicles(id)` on delete cascade |
| `user_id` | uuid | FK `profiles(id)` on delete cascade |
| `role` | chronicle_role | not null default `'player'` |
| `joined_at` | timestamptz | default now() |

PK `(chronicle_id, user_id)`. Частичный уникальный индекс `(chronicle_id) where role = 'gm'` гарантирует одного ведущего. `chronicles.gm_id` и эта строка обновляются одной транзакцией в RPC.

### `characters`

Одна таблица для архивных и хроникальных персонажей. Это две разные сущности, связанные кодом и необязательной ссылкой.

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `code` | text | not null, 6–12 символов, индекс; не глобально уникален |
| `created_by` | uuid | not null, FK `profiles(id)` — создатель, не меняется |
| `owner_id` | uuid | not null, FK `profiles(id)` — текущий управляющий |
| `scope` | character_scope | not null |
| `chronicle_id` | uuid | null, FK `chronicles(id)` on delete cascade |
| `archive_character_id` | uuid | null, FK `characters(id)` on delete set null |
| `is_npc` | boolean | not null default false |
| `abandoned_at` | timestamptz | null — игрок вышел из Хроники |
| `is_secret` | boolean | not null default false — только для `scope='archive'` |
| `name` | text | not null, 1–80 |
| `clan` | text | null |
| `status` | text | null |
| `art_path` | text | null — путь в Storage |
| `ryo` | bigint | not null default 0, check >= 0 |
| `created_at` / `updated_at` | timestamptz | default now() |
| `deleted_at` | timestamptz | null |

Ограничения:

```sql
check (
  (scope = 'archive' and chronicle_id is null and is_npc = false and abandoned_at is null)
  or (scope = 'chronicle' and chronicle_id is not null)
);
check (archive_character_id is null or scope = 'chronicle');
check (not is_secret or scope = 'archive');
check (abandoned_at is null or scope = 'chronicle');
```

Уникальность архивного кода на владельца:

```sql
create unique index characters_archive_code_uniq
  on characters (owner_id, code)
  where scope = 'archive' and deleted_at is null;
```

Хроникальных персонажей с тем же кодом может быть несколько (один персонаж в разных Хрониках). Поиск архивной копии идёт по `(owner_id, code)`.

Статус управления вычисляется:

- `is_npc = true` → **НПЦ**;
- `abandoned_at is not null` → **Покинут**;
- иначе → **Игрок**.

При выходе игрока из Хроники триггер на `chronicle_members` ставит `abandoned_at` всем его не-НПЦ персонажам в этой Хронике. Персонаж остаётся в списке, но редактировать его может только ведущий. Ведущий через контекстное меню может передать персонажа конкретному игроку (`owner_id` меняется, `abandoned_at` сбрасывается) или сделать НПЦ (`is_npc = true`, `owner_id = gm_id`). При передаче роли ведущего НПЦ переходят новому ведущему.

### `character_stats` (1:1)

| Поле | Тип | По умолчанию |
|---|---|---|
| `character_id` | uuid | PK, FK `characters` on delete cascade |
| `body`, `body_xp` | int | 0 |
| `intellect`, `intellect_xp` | int | 0 |
| `perception`, `perception_xp` | int | 0 |
| `luck`, `luck_xp` | int | 0 |
| `health_current`, `health_max` | int | 0 |
| `chakra_current`, `chakra_max`, `chakra_regen` | int | 0 |
| `yin_current`, `yin_max`, `yin_regen` | int | 0 |
| `yang_current`, `yang_max`, `yang_regen` | int | 0 |
| `nature_current`, `nature_max`, `nature_regen` | int | 0 |
| `ap_current`, `ap_max` | int | 0 |
| `reaction_current`, `reaction_max` | int | 0 |
| `luck_points_current`, `luck_points_max` | int | 0 |
| `version` | int | 0 |
| `updated_at` | timestamptz | now() |

CHECK'и: все значения `>= 0`, `*_current <= *_max` для ресурсов с максимумом. Триггер поднимает `version` и `updated_at`.

Производные параметры — `Защита`, `Скорость`, `Радиус обнаружения`, `Урон`, `Длина прыжка`, `Число действий` — **не хранятся**. Они считаются на клиенте из характеристик, навыков и модификаторов снаряжения. Точные формулы — в пайплайне механик (§7).

### `character_skills`

| Поле | Тип | Ограничения |
|---|---|---|
| `character_id` | uuid | FK `characters` on delete cascade |
| `skill_key` | skill_key | |
| `mod` | int | not null default 1, check >= 0 |
| `rank` | int | not null default 1, check 0..10 |
| `xp` | int | not null default 0, check >= 0 |

PK `(character_id, skill_key)`. При создании персонажа триггер вставляет все 9 навыков.

### `character_techniques`

Снимок техники на листе. Изменения в Архиве не меняют лист.

| Поле | Тип | Примечание |
|---|---|---|
| `id` | uuid | PK |
| `character_id` | uuid | FK on delete cascade |
| `source_technique_id` | uuid | null, FK `techniques(id)` on delete set null |
| `name` | text | not null |
| `rank` | technique_rank | not null |
| `difficulty` | technique_difficulty | not null |
| `elements` | text[] | default '{}' |
| `skill_keys` | skill_key[] | default '{}' |
| `level` | int | default 1, check >= 1 |
| `xp` | int | default 0 |
| `ap_cost` | int | default 0 |
| `chakra_cost` | int | default 0 |
| `description` | text | null |
| `effects` | jsonb | default '{}' |
| `sort_order` | int | default 0 |

Частичный уникальный индекс `(character_id, source_technique_id) where source_technique_id is not null`.

### `character_traits`

| Поле | Тип |
|---|---|
| `id` | uuid PK |
| `character_id` | uuid FK on delete cascade |
| `source_trait_id` | uuid null, FK `traits(id)` on delete set null |
| `category` | trait_kind not null |
| `name` | text not null |
| `description` | text null |
| `effects` | jsonb default '{}' |

Дубликаты разрешены: в мокапе «Шумный» может встречаться дважды.

### `character_containers` и `character_items`

`character_containers`: `id`, `character_id`, `name`, `kind container_kind`, `capacity int null`, `sort_order int`.

`character_items`: `id`, `character_id`, `container_id` (null = на персонаже), `name`, `item_type`, `description`, `quantity int default 1 check > 0`, `weight numeric(10,2) default 0`, `equipped boolean default false`, `modifiers jsonb default '{}'`, `sort_order int`.

Броня — предмет с `item_type='armor'` и `modifiers = {"protection": 12, "speed": -2, "ap": -1}`. Рё хранится в `characters.ryo`.

### `character_statuses`

`id`, `character_id`, `name`, `kind status_kind default 'status'`, `description`, `created_by`, `created_at`. Сюда попадают травмы и статусы из развёрнутой панели показателей.

### Архив: `techniques`, `technique_levels`, `traits`

`techniques`:

| Поле | Тип |
|---|---|
| `id` | uuid PK |
| `owner_id` | uuid FK `profiles` |
| `name` | text not null |
| `rank` | technique_rank not null |
| `difficulty` | technique_difficulty not null |
| `elements` | text[] default '{}' |
| `skill_keys` | skill_key[] default '{}' |
| `description` | text |
| `is_secret` | boolean default false |
| `copied_from` | uuid null |
| `deleted_at` | timestamptz null |
| `created_at` / `updated_at` | timestamptz |

`technique_levels`: `id`, `technique_id` FK on delete cascade, `level int`, `xp_required int`, `ap_cost int`, `chakra_cost int`, `damage int`, `effects jsonb`. Уникально `(technique_id, level)`. Позволяет показывать развитие техники и разные параметры на уровнях.

`traits`: `id`, `owner_id`, `name`, `kind trait_kind`, `cost int default 0`, `description`, `effects jsonb`, `is_secret`, `copied_from`, `deleted_at`, `created_at`, `updated_at`.

### Представление `archive_entries`

```sql
create view archive_entries with (security_invoker = true) as
select 'technique'::archive_type as type, id, owner_id, name, is_secret, updated_at, deleted_at from techniques
union all
select 'character', id, owner_id, name, is_secret, updated_at, deleted_at
  from characters where scope = 'archive'
union all
select 'trait', id, owner_id, name, is_secret, updated_at, deleted_at from traits;
```

`security_invoker = true` заставляет view уважать RLS базовых таблиц. Источник (`profiles.display_name`) подтягивается отдельным view:

```sql
create view archive_entries_with_source with (security_invoker = true) as
select e.*, coalesce(p.display_name::text, 'Удалённый пользователь') as source_name
from archive_entries e
left join profiles p on p.id = e.owner_id;
```

Производительность: GIN-индексы `pg_trgm` на `name` каждой таблицы, btree на `updated_at` и `owner_id`. При росте Архива до десятков тысяч строк — материализованный индекс-столбец, но в v1 view достаточно.

### Кодекс

`codex_categories`: `id`, `slug citext unique`, `title`, `description`, `sort_order`, `created_at`, `updated_at`.

`codex_entries`: `id`, `category_id` FK, `slug citext unique`, `title`, `body_md text`, `meta jsonb`, `sort_order`, `is_published boolean default true`, `created_at`, `updated_at`, `updated_by`.

`body_md` — Markdown с GFM-таблицами и сносками. Внутренние ссылки: `[[slug|текст]]`, при наведении показывается подсказка из записи с этим slug. Отдельная таблица связей не нужна: ссылки парсятся на клиенте.

### Администратор Кодекса

Доступ к редактированию Кодекса открывается общим паролем, который вводится в настройках. Пароль не хранится в открытом виде и не попадает в репозиторий.

`platform_settings` — одна строка:

| Поле | Тип |
|---|---|
| `id` | boolean PK default true, check `id = true` |
| `codex_admin_password_hash` | text not null — bcrypt через `crypt()` |
| `updated_at` | timestamptz default now() |

`codex_admin_sessions`:

| Поле | Тип |
|---|---|
| `user_id` | uuid PK, FK `profiles(id)` on delete cascade |
| `expires_at` | timestamptz not null |
| `created_at` | timestamptz default now() |

`codex_admin_attempts`:

| Поле | Тип |
|---|---|
| `user_id` | uuid PK, FK `profiles(id)` on delete cascade |
| `failed_count` | int not null default 0 |
| `locked_until` | timestamptz null |

Правила:

- 5 неверных попыток → блокировка на 15 минут.
- Успешный ввод создаёт сессию на 12 часов и сбрасывает счётчик.
- «Выйти» удаляет сессию.
- Смена пароля доступна только при активной сессии и требует старый пароль.
- Начальный пароль задаётся вручную SQL-командой после создания проекта; в миграциях и сидах его нет.

### RLS-политики

Хелперы (security definer, `search_path = public`):

```sql
is_codex_admin() -> boolean
is_chronicle_member(p_chronicle_id uuid) -> boolean
is_chronicle_gm(p_chronicle_id uuid) -> boolean
can_view_character(p_character_id uuid) -> boolean
can_edit_character(p_character_id uuid) -> boolean
```

| Таблица | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `profiles` | все авторизованные | триггер | свой профиль | запрещено |
| `chronicles` | участник или ведущий | `gm_id = auth.uid()` | ведущий | ведущий (soft delete) |
| `chronicle_members` | участник Хроники | через `join_chronicle` | через RPC | свой выход или ведущий |
| `characters` (archive) | `not is_secret or owner_id = auth.uid()` | `owner_id = auth.uid() and created_by = auth.uid()` | владелец | владелец |
| `characters` (chronicle) | `can_view_character(id)` | игрок — свой; ведущий — любой/НПЦ | владелец (если не `abandoned_at`) или ведущий | владелец или ведущий |
| `character_*` | через `can_view_character(character_id)` | через `can_edit_character(character_id)` | то же | то же |
| `techniques` / `traits` | `not is_secret or owner_id = auth.uid()` | `owner_id = auth.uid()` | владелец | владелец |
| `technique_levels` | через родительскую технику | через родителя | через родителя | через родителя |
| `codex_categories` / `codex_entries` | все авторизованные, `is_published` | `is_codex_admin()` | `is_codex_admin()` | `is_codex_admin()` |
| `platform_settings` | запрещено | запрещено | через RPC | запрещено |
| `codex_admin_sessions` | только своя строка | через RPC | через RPC | через RPC |

Важно: `auth.uid()` в политиках оборачивается в `(select auth.uid())`, чтобы Postgres не пересчитывал функцию на каждую строку. Все FK-колонки, участвующие в политиках, индексируются.

### Триггеры и функции

- `set_updated_at()` — на все таблицы с `updated_at`.
- `on_auth_user_created` — профиль.
- `seed_character()` — вставляет 9 навыков и строку `character_stats`.
- `bump_stats_version()` — `version = version + 1`.
- `join_chronicle(p_code text)` — security definer, ищет Хронику по `join_code`, создаёт членство с ролью `player`.
- `claim_gm(p_chronicle_id uuid, p_gm_code text)` — транзакция: проверить код, понизить старого ведущего до игрока, повысить вызывающего, обновить `chronicles.gm_id`, передать НПЦ новому ведущему.
- `leave_chronicle(p_chronicle_id uuid)` — запрещён ведущему без передачи роли; триггер помечает персонажей покинутыми.
- `get_chronicle_settings(p_chronicle_id uuid)` — отдаёт `join_code`, `gm_code` и webhook только ведущему.
- `regenerate_join_code(p_chronicle_id uuid)` — новый уникальный `join_code`, доступно ведущему.
- `apply_resource_delta(p_character_id uuid, p_field text, p_delta int)` — атомарно меняет ресурс с зажимом в `[0, max]`, возвращает новую строку.
- `assign_character(p_character_id uuid, p_user_id uuid)` — ведущий передаёт персонажа участнику; `owner_id` меняется, `abandoned_at` сбрасывается.
- `make_character_npc(p_character_id uuid)` — ведущий делает персонажа НПЦ.
- `return_character_to_player(p_character_id uuid, p_user_id uuid)` — ведущий возвращает НПЦ игроку.
- `update_archive_from_character(p_character_id uuid)` — находит архивную копию по `(owner_id, code)`; если нет — бросает `ARCHIVE_COPY_NOT_FOUND`. Для `abandoned_at is not null` запрещено.
- `create_archive_copy_from_character(p_character_id uuid)` — создаёт архивную копию с тем же кодом и связывает.
- `import_archive_entry(p_type archive_type, p_payload jsonb)` — проверяет `schema_version`, создаёт запись от текущего пользователя.
- `duplicate_archive_entry(p_type archive_type, p_id uuid)` — копия записи с суффиксом «(копия)»; для персонажа генерируется новый код.
- `get_character_bundle(p_character_id uuid)` — отдаёт персонажа и все дочерние данные одним JSON.
- `unlock_codex_admin(p_password text)` — проверяет пароль, создаёт сессию на 12 часов. Возвращает `{ ok, error?, expires_at?, failed_count?, locked_until? }`; не бросает исключение при неверном пароле, чтобы счётчик попыток не откатывался вместе с транзакцией.
- `lock_codex_admin()` — удаляет сессию.
- `change_codex_admin_password(p_old text, p_new text)` — меняет пароль при активной сессии.

### Realtime

Публикация `supabase_realtime` для: `characters`, `character_stats`, `character_skills`, `character_techniques`, `character_traits`, `character_containers`, `character_items`, `character_statuses`, `chronicles`, `chronicle_members`.

Для таблиц, где RLS проверяется на UPDATE/DELETE, выставить `replica identity full`. Клиент подписывается с фильтрами `character_id=eq.<id>` / `chronicle_id=eq.<id>` и обновляет кэш TanStack Query по событию.

### Миграции

1. `0001_extensions_enums_profiles.sql`
2. `0002_chronicles_members.sql`
3. `0003_characters_stats.sql`
4. `0004_character_content.sql` (skills, techniques, traits, containers, items, statuses)
5. `0005_archive.sql` (techniques, levels, traits, view)
6. `0006_codex.sql` (категории, записи, `platform_settings`, сессии и попытки администратора)
7. `0007_rls_helpers_policies.sql`
8. `0008_rpc.sql`
9. `0009_realtime_publication.sql`
10. `0010_storage_policies.sql`

Порядок важен: сначала таблицы и enum'ы, потом хелперы и политики, потом RPC и Realtime. Каждая миграция обратима вручную (drop-скрипт в комментарии), накатывается через `npx supabase db push`.

## 4. API-контракты

Клиент использует `supabase-js`. Прямые CRUD-запросы к таблицам разрешены только там, где RLS полностью покрывает правила. Сложные операции — через RPC.

### Типы

```ts
type ArchiveType = 'technique' | 'character' | 'trait';
type SkillKey = 'ninjutsu' | 'genjutsu' | 'fuinjutsu' | 'taijutsu'
  | 'kenjutsu' | 'shurikenjutsu' | 'iryo_ninjutsu' | 'senjutsu' | 'chakra_control';

interface ArchiveEntryRow {
  type: ArchiveType;
  id: string;
  owner_id: string;
  source_name: string;
  name: string;
  is_secret: boolean;
  updated_at: string;
  deleted_at: string | null;
}

interface CharacterBundle {
  character: Character;
  stats: CharacterStats;
  skills: CharacterSkill[];
  techniques: CharacterTechnique[];
  traits: CharacterTrait[];
  containers: CharacterContainer[];
  items: CharacterItem[];
  statuses: CharacterStatus[];
}
```

### Чтение

```ts
// Список Архива с фильтрами и сортировкой
supabase
  .from('archive_entries_with_source')
  .select('*', { count: 'exact' })
  .eq('deleted_at', null)          // или .not('deleted_at', 'is', null) для корзины
  .eq('type', type)                // опционально
  .ilike('name', `%${search}%`)    // опционально
  .in('owner_id', sourceIds)       // опционально
  .gte('updated_at', from)         // опционально
  .order(sortField, { ascending })
  .range(offset, offset + 49);

// Полный лист персонажа
const { data } = await supabase.rpc('get_character_bundle', { p_character_id: id });
```

`get_character_bundle` возвращает одним ответом персонажа, статы, навыки, техники, черты, контейнеры, предметы и статусы. Это меньше round-trip'ов и проще для Realtime-мержа.

### RPC

| Функция | Параметры | Возврат | Ошибки |
|---|---|---|---|
| `join_chronicle` | `p_code text` | `{ chronicle_id, name, role }` | `CODE_NOT_FOUND`; повторный вход возвращает текущую роль без ошибки |
| `claim_gm` | `p_chronicle_id uuid`, `p_gm_code text` | `{ chronicle_id, role: 'gm' }` | `WRONG_GM_CODE`; `NOT_MEMBER` не ошибка — можно стать ведущим без членства |
| `leave_chronicle` | `p_chronicle_id uuid` | `void` | `GM_MUST_TRANSFER` |
| `get_chronicle_settings` | `p_chronicle_id uuid` | `{ join_code, gm_code, discord_webhook_url }` | `FORBIDDEN` |
| `regenerate_join_code` | `p_chronicle_id uuid` | `{ join_code }` | `FORBIDDEN` |
| `apply_resource_delta` | `p_character_id uuid`, `p_field text`, `p_delta int` | `CharacterStats` | `FORBIDDEN`, `INVALID_FIELD` |
| `assign_character` | `p_character_id uuid`, `p_user_id uuid` | `Character` | `FORBIDDEN`, `NOT_MEMBER`, `NOT_CHRONICLE_CHARACTER` |
| `make_character_npc` | `p_character_id uuid` | `Character` | `FORBIDDEN` |
| `return_character_to_player` | `p_character_id uuid`, `p_user_id uuid` | `Character` | `FORBIDDEN`, `NOT_MEMBER` |
| `update_archive_from_character` | `p_character_id uuid` | `{ archive_character_id }` | `ARCHIVE_COPY_NOT_FOUND`, `FORBIDDEN`, `CHARACTER_ABANDONED` |
| `create_archive_copy_from_character` | `p_character_id uuid` | `{ archive_character_id }` | `ALREADY_EXISTS`, `FORBIDDEN`, `CHARACTER_ABANDONED` |
| `import_archive_entry` | `p_type archive_type`, `p_payload jsonb` | `{ id }` | `UNSUPPORTED_SCHEMA`, `VALIDATION_FAILED` |
| `duplicate_archive_entry` | `p_type archive_type`, `p_id uuid` | `{ id }` | `NOT_FOUND`, `FORBIDDEN` |
| `get_character_bundle` | `p_character_id uuid` | `CharacterBundle` | `FORBIDDEN` |
| `unlock_codex_admin` | `p_password text` | `{ ok, error?, expires_at?, failed_count?, locked_until? }` | ошибки в теле ответа: `WRONG_PASSWORD`, `LOCKED_OUT` |
| `lock_codex_admin` | — | `void` | — |
| `change_codex_admin_password` | `p_old text`, `p_new text` | `void` | `FORBIDDEN`, `WRONG_PASSWORD` |

Ошибки возвращаются как `{ code, message }` в `details`/`hint` Postgres-исключения. Клиент маппит коды в русские сообщения. Формат JSON-ошибки единый:

```json
{ "code": "ARCHIVE_COPY_NOT_FOUND", "message": "Архивная копия не найдена" }
```

### JSON-экспорт

```json
{
  "schema_version": 1,
  "type": "technique",
  "exported_at": "2026-12-02T12:00:00.000Z",
  "data": {
    "name": "Огненный шар",
    "rank": "B",
    "difficulty": "normal",
    "elements": ["fire"],
    "skill_keys": ["ninjutsu"],
    "description": "...",
    "levels": [
      { "level": 1, "xp_required": 100, "ap_cost": 2, "chakra_cost": 100, "damage": 20, "effects": {} }
    ]
  }
}
```

Импорт:

1. Прочитать файл, проверить размер (до 1 МБ).
2. Провалидировать Zod-схемой по `type`.
3. `import_archive_entry` создаёт запись с новым `id`, `owner_id = auth.uid()`, `is_secret = false`, `deleted_at = null`.
4. Для персонажа генерируется новый код; имя сохраняется, при совпадении добавляется «(импорт)».

### Realtime-контракт

```ts
const channel = supabase
  .channel(`character:${characterId}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'character_stats', filter: `character_id=eq.${characterId}` }, handler)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'character_techniques', filter: `character_id=eq.${characterId}` }, handler)
  // ... остальные дочерние таблицы
  .subscribe();
```

`handler` обновляет кэш через `queryClient.setQueryData`, без полного рефетча. При событии `SYSTEM` (переподключение) — `invalidateQueries`.

### Discord

В v1 URL вебхука хранится и редактируется в настройках Хроники, но отправка сообщений не реализуется. В v1.1 — Edge Function `notify-discord`, чтобы не зависеть от CORS и не светить URL в клиентских запросах.

## 5. Крайние случаи

| Сценарий | Ожидаемое поведение | Проверка |
|---|---|---|
| Секретная техника у другого игрока | Не видна в списке, прямой запрос по id возвращает пусто/404 | RLS-тест |
| Секретная техника скопирована в Хронику | Видна участникам Хроники: секретность действует только в Архиве | E2E |
| Двое одновременно меняют здоровье | `apply_resource_delta` атомарен, оба изменения складываются | SQL-тест |
| Двое сохраняют форму персонажа | Побеждает последняя запись по полю; UI показывает свежие данные после Realtime | E2E |
| Realtime-соединение упало | Показывается индикатор «нет связи», после переподключения — рефетч | Ручной сценарий |
| «Обновить в Архиве», копии нет | Ошибка `ARCHIVE_COPY_NOT_FOUND`, модалка «Создать копию в Архиве?» | E2E |
| «Обновить в Архиве», копия есть | Архивный персонаж перезаписывается текущей версией из Хроники | E2E |
| Удаление персонажа из Хроники | Архивная копия не удаляется; связь `archive_character_id` становится null | SQL-тест |
| Ведущий пытается выйти | Блокируется `GM_MUST_TRANSFER`, предлагается передать код | E2E |
| Ввод кода ведущего не участником | Создаётся членство с ролью `gm`, старый ведущий понижается, НПЦ переходят новому ведущему | SQL-тест |
| Перегенерация `join_code` | Старый код перестаёт работать, новый виден ведущему в настройках | E2E |
| Игрок вышел из Хроники | Его персонажи получают `abandoned_at`, остаются в списке с бейджем «Покинут» | SQL-тест |
| Ведущий передаёт персонажа игроку | `owner_id` меняется, `abandoned_at` сбрасывается, новый владелец может редактировать | E2E |
| Ведущий делает персонажа НПЦ | `is_npc = true`, `owner_id = gm_id`, бейдж «НПЦ» | E2E |
| «Обновить в Архиве» у покинутого персонажа | Кнопка неактивна с подсказкой «Сначала назначьте владельца» | UI-тест |
| Неверный пароль админа Кодекса | `WRONG_PASSWORD`, счётчик растёт; после 5 попыток — блокировка на 15 минут | SQL-тест |
| Сессия админа Кодекса истекла | Редактор скрывается, при попытке сохранить — `FORBIDDEN` | E2E |
| Дубликат кода | Генератор кодов повторяет попытку; уникальный индекс не даёт вставить | Юнит-тест |
| Импорт битого JSON | Ошибка валидации, ни одна запись не создаётся | Юнит-тест |
| Импорт чужого JSON | Создаётся копия от текущего пользователя | E2E |
| Корзина: восстановление | `deleted_at = null`, запись возвращается в список | E2E |
| Корзина: окончательное удаление | `DELETE`, CASCADE чистит `technique_levels` | SQL-тест |
| Пустой Архив | Заглушка «Пока ничего нет» и кнопка «+» | UI-тест |
| Большой список | Пагинация по 50, «Показать ещё» | UI-тест |
| Мобильный экран | Карточки сжимаются, при невозможности — горизонтальный скролл | Ручной сценарий |
| Проект Supabase заснул | Ошибка сети, понятное сообщение «Проект временно недоступен» | Ручной сценарий |
| Потеря сессии | Редирект на `/login?next=...`, после входа возврат | E2E |
| Ник занят | Ошибка регистрации, форма не очищается | E2E |
| Игрок удалён из Хроники | Персонажи помечаются «Покинут», остаются в списке; ведущий может передать или сделать НПЦ | SQL-тест |
| Удаление Хроники | Soft delete, участники теряют доступ, персонажи Хроники скрываются | SQL-тест |
| Арт удалён из Storage | `art_path = null`, заглушка | UI-тест |

## 6. План реализации по шагам

Порядок: сначала фундамент и БД, затем вертикальные срезы UI. Каждый шаг заканчивается проверяемым результатом.

1. **Каркас репозитория.**
   - `npm create vite@latest . -- --template react-ts`, ESLint, Prettier, Vitest.
   - `src/app`, `src/shared`, `src/features`, `src/pages`, `src/styles`.
   - `.env.example`, `README` с командами.
   - Проверка: `npm run dev`, `npm run build`, `npm run lint`.

2. **Supabase dev-проект и миграции 0001–0002.**
   - Создать проект в Dashboard (или через CLI после логина).
   - `npx supabase init`, `link`, `db push`.
   - Профили, Хроники, участники, enum'ы, хелперы `is_codex_admin`/`is_chronicle_member`.
   - Проверка: SQL-запросы создают профиль и Хронику; RLS-тест на чужую Хронику.

3. **Авторизация и сайдбар.**
   - `/login`: email, пароль, ник, вход/регистрация.
   - `RequireAuth`, `useSession`, профиль в сайдбаре.
   - `AppShell`: сайдбар, «Вернуться», мобильный drawer.
   - Проверка: регистрация → вход → `/chronicles`; выход; защищённый роут редиректит.

4. **UI kit и настройки.**
   - Реализовать токены и компоненты из `docs/design/2026-12-04-ui-kit.md`.
   - Модалка настроек: тема (светлая/тёмная), масштаб 80–120%, анимации вкл/выкл.
   - CSS-переменные, `data-theme`, `data-motion`, `font-size`.
   - Проверка: настройки применяются и сохраняются после перезагрузки; компоненты совпадают с шаблонами.

5. **Хроники: список и создание/вход.**
   - `/chronicles`: две колонки, realtime-подписка на `chronicle_members`.
   - Модалки «Создать» и «Присоединиться».
   - `join_chronicle`, `leave_chronicle`.
   - Проверка: два браузера — создание, вход по коду, выход, удаление.

6. **Окно Хроники.**
   - Карточка с `join_code`, `gm_code`, Discord webhook (секреты только ведущему).
   - Панели «Персонажи» и «НПЦ», контекстные меню, бейджи «Покинут» / «НПЦ».
   - Настройки Хроники, `claim_gm`, передача роли, `regenerate_join_code`.
   - `assign_character`, `make_character_npc`, `return_character_to_player`, триггер «Покинут».
   - Проверка: передача ведущего, смена кода, передача персонажа, НПЦ, покинутый игрок.

7. **Архив: таблица и корзина.**
   - `archive_entries_with_source`, фильтры, сортировка, пагинация, query-параметры.
   - Переключатель Архив/Корзина, soft delete/restore/purge.
   - Контекстное окно строки, «+» внизу.
   - Проверка: секретная запись видна только автору; корзина восстанавливает.

8. **Визарды v1: техника, черта, персонаж.**
   - Формы в новых вкладках, Zod, сохранение в Архив.
   - Уровни техники, стоимость, сложность, стихии, навыки.
   - Проверка: создание/редактирование/копирование/экспорт/импорт.

9. **Лист персонажа: каркас и данные.**
   - `get_character_bundle`, три колонки, панели показателей/характеристик/навыков.
   - Переключатели «Характеристики ↔ Черты», «Навыки ↔ Техники», «Арт ↔ Диаграмма».
   - Проверка: лист открывается в новой вкладке, данные из БД.

10. **Лист персонажа: действия и Realtime.**
    - Кнопки `+`/`−`, `apply_resource_delta`, регенерация, статусы.
    - Realtime-подписки, анимации, индикатор связи.
    - Техники: аккордеон, контекстное меню, «Применить» (списание ОД/чакры).
    - Проверка: два браузера — изменение здоровья видно без перезагрузки.

11. **Синхронизация Архив ↔ Хроника.**
    - `update_archive_from_character`, `create_archive_copy_from_character`, модалки.
    - Проверка: нет копии → предложение; есть → перезапись; код совпадает.

12. **Снаряжение.**
    - Рё, броня, контейнеры, предметы, модификаторы.
    - Проверка: добавление/удаление, пересчёт производных.

13. **Кодекс и админ-пароль.**
    - Три панели, Markdown, таблицы, сноски, `[[slug]]`, поиск.
    - `unlock_codex_admin`, `lock_codex_admin`, `change_codex_admin_password`.
    - Блок «Админ Кодекса» в настройках, редактор записей.
    - Проверка: неверный пароль, блокировка после 5 попыток, истечение сессии, публикация.

14. **Полировка и деплой.**
    - Мобильная адаптация: breakpoints 1280/768, horizontal scroll.
    - E2E Playwright, RLS-тесты.
    - GitHub Actions: lint → test → build → deploy Pages.
    - Проверка: прод-URL, два пользователя, Realtime.

Точки ревью: после шага 2 (схема и RLS), после шага 7 (Архив), после шага 11 (синхронизация), перед деплоем.

## 7. Риски и открытые вопросы

### Риски

| Риск                                          | Вероятность | Влияние | Смягчение                                                                   |
| --------------------------------------------- | ----------- | ------- | --------------------------------------------------------------------------- |
| Объём больше, чем кажется                     | Высокая     | Высокое | Вертикальные срезы; таланты/бой/тренировки вынесены                         |
| Сложные RLS-политики                          | Высокая     | Высокое | Хелперы security definer + SQL-тесты на каждую роль                         |
| Утечка секретных записей                      | Средняя     | Высокое | RLS на всех таблицах, тест «чужой не видит», запрет service role на клиенте |
| Конфликты Realtime                            | Средняя     | Среднее | Атомарные дельты для ресурсов, LWW для форм, рефетч при SYSTEM              |
| Лимиты Free (200 соединений, 2 млн сообщений) | Низкая      | Среднее | Батчинг, debounce; при росте — Pro                                          |
| Засыпание Free-проекта                        | Средняя     | Низкое  | Разбудить в Dashboard; прод активен                                         |
| GitHub Pages и SPA-роутинг                    | Средняя     | Низкое  | `404.html`-фолбэк, `base` в Vite                                            |
| Репозиторий приватный                         | Средняя     | Низкое  | GitHub Pages требует Pro; иначе Cloudflare Pages                            |
| Потеря кода ведущего                          | Низкая      | Высокое | Ведущий видит и может перегенерировать код                                  |
| Утечка Discord webhook                        | Низкая      | Среднее | Хранить только для ведущего, отправка через Edge Function                   |
| Арт на 1 ГБ Storage                           | Низкая      | Низкое  | Сжатие до 800 px, лимит 2 МБ                                                |
| Общий пароль админа Кодекса                   | Средняя     | Высокое | bcrypt, лимит попыток, сессия 12 ч, смена пароля, пароль не в репозитории   |

### Отложено в бэклог (не забыть)

1. **Таланты и деревья талантов** — экран, редактор древа, очки Фокуса, связь с Интеллектом. Отдельный пайплайн-документ.
2. **Внутренние механики навыков и характеристик** — моды, ранги, опыт, влияние на техники, производные параметры. Отдельный пайплайн-документ.
3. **Боевой пайплайн** — раунд, действия, инициатива, урон, защита, реакции.
4. **Режим тренировок и отдыха** — суточная активность, эффективность, прогресс 0–100%.
5. **Визард предметов** — после стабилизации инвентаря.
6. **Discord-уведомления** — Edge Function.
7. **Синхронизация настроек между устройствами** — `profiles.preferences`.

### Решённые вопросы

1. **Код присоединения.** Только `join_code`, без отдельного пароля Хроники. Ведущий может перегенерировать код в настройках.
2. **Несколько персонажей одного игрока в одной Хронике.** Разрешено.
3. **Права ведущего на персонажей игроков.** Полное редактирование.
4. **Выход игрока из Хроники.** Персонажи помечаются «Покинут» и остаются в списке. Ведущий через контекстное меню передаёт их другому игроку или делает НПЦ.
5. **Администратор Кодекса.** Общий пароль, вводится в настройках; сессия 12 часов, лимит попыток.
6. **«Применить» технику.** В v1 только списывает ОД/чакру и пишет в лог; эффекты применяются вручную до боевого пайплайна.
7. **Формулы производных параметров.** До пайплайна механик — «база + модификаторы снаряжения».
8. **Темы.** Светлая и тёмная; визуальные шаблоны описаны в UI kit.
9. **Арт.** Загрузка в приватный Storage + signed URL.
10. **Локализация.** Только русский, без i18n-каркаса.
11. **Секреты Архива.** Видит только автор; администратор Кодекса исключением не является.
12. **Синхронизация Архив ↔ Хроника.** Архивная копия принадлежит текущему `owner_id`; при передаче персонажа новому игроку синхронизация идёт в его Архив, старая копия остаётся снимком. У покинутого персонажа синхронизация недоступна до назначения владельца.

## 8. Тестирование

### Юнит (Vitest)

- Генерация кодов: длина, алфавит, отсутствие похожих символов (`0/O`, `1/I`).
- Zod-схемы импорта: валидные/невалидные payload'ы всех типов.
- Расчёт производных параметров (когда появятся формулы).
- Фильтры Архива: сериализация в query-параметры и обратно.
- Утилиты Realtime-мержа.

### База данных (SQL-скрипты)

- RLS: чужой не видит секретную технику; участник Хроники видит персонажа; не участник — нет.
- `join_chronicle`: верный/неверный код, повторный вход, перегенерация кода.
- `claim_gm`: передача роли, старый ведущий становится игроком, уникальность ведущего, переход НПЦ.
- `assign_character` / `make_character_npc`: смена владельца, сброс `abandoned_at`, права нового владельца.
- Триггер выхода из Хроники: персонажи получают `abandoned_at`.
- `apply_resource_delta`: зажим в границах, конкурентные апдейты.
- `update_archive_from_character`: копия есть/нет, совпадение кода, запрет для «Покинут».
- `unlock_codex_admin`: верный/неверный пароль, блокировка после 5 попыток, истечение сессии.
- Импорт: невалидный JSON не создаёт записей.

### Интеграционные (React Testing Library)

- Таблица Архива: фильтры, сортировка, пустое состояние, корзина.
- Формы визардов: валидация, сохранение, ошибки сервера.
- Лист персонажа: переключатели панелей, аккордеон техник.

### E2E (Playwright)

1. Регистрация → вход → создание техники → секретность.
2. Создание Хроники → второй пользователь входит по коду → видит Хронику в «Авторизованных».
3. Передача кода ведущего → роли меняются в двух браузерах.
4. Добавление персонажа в Хронику → открытие листа в новой вкладке.
5. Изменение здоровья в одном браузере → обновление во втором без перезагрузки.
6. «Обновить в Архиве» без копии → создание; с копией → перезапись.
7. Игрок выходит из Хроники → персонаж «Покинут»; ведущий передаёт его другому игроку и делает НПЦ.
8. Импорт/экспорт JSON.
9. Кодекс: неверный пароль админа, блокировка, успешный вход, переход по внутренней ссылке, подсказка.
10. Мобильный viewport: горизонтальный скролл, drawer.

### Критерии приёмки v1

- Все пять основных экранов работают: Хроники, Архив, Кодекс, Лист персонажа, Настройки.
- Два пользователя в разных браузерах видят изменения персонажа в реальном времени.
- Секретные записи не утекают.
- Импорт/экспорт JSON проходит валидацию.
- Приложение собрано и задеплоено на GitHub Pages, прод подключён к прод-Supabase.
- Таланты, бой и тренировки явно отсутствуют и перечислены в бэклоге.
