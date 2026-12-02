---
name: github-workflow
description: Use for any Git or GitHub work in this repository - creating branches, staging and committing changes, writing commit messages, opening or updating pull requests, and checking CI/review status. Applies whenever the task involves git, gh, commits, branches, PRs, code review, merge conflicts, or pushing code to GitHub.
---

# GitHub Workflow

Единый процесс работы с Git и GitHub через CLI (`git`, `gh`). Цель — читаемая история,
маленькие проверяемые изменения и Pull Request'ы, которые можно отревьюить за минуты.

## 0. Подготовка

```bash
git --version
gh --version
gh auth status
```

- Если `gh` не установлен: `winget install --id GitHub.cli` (Windows) или
  `brew install gh` (macOS), затем `gh auth login`. Без `gh` работай через `git` +
  веб-интерфейс и явно предупреди об этом пользователя.
- Перед началом: `git status`, `git branch --show-current`, `git log --oneline -10`.
- Никогда не коммить секреты: `.env`, ключи Supabase (`service_role`), токены,
  дампы БД. Проверяй `git diff --cached` перед коммитом.

## 1. Ветки

- `main` — защищённая ветка. Прямые коммиты и push в `main` запрещены.
- Одна ветка = одна задача. Ответвляйся от актуального `main`:

```bash
git switch main
git pull --ff-only
git switch -c feat/character-wizard
```

Формат имени: `<type>/<kebab-slug>` — коротко, по-английски, 2–5 слов,
опционально с номером задачи.

| Префикс     | Когда                                   |
| ----------- | --------------------------------------- |
| `feat/`     | новая функциональность                  |
| `fix/`      | исправление бага                        |
| `refactor/` | изменение структуры без смены поведения |
| `perf/`     | производительность                      |
| `docs/`     | документация                            |
| `test/`     | тесты                                   |
| `chore/`    | зависимости, конфиги, тулинг            |
| `ci/`       | CI/CD                                   |

Примеры: `feat/technique-filters`, `fix/chronicle-join-code`, `chore/update-supabase-js`.

## 2. Коммиты

### Атомарность

- Один коммит = одно логическое изменение, которое собирается и проходит тесты.
- Не смешивай рефакторинг и фичу; не смешивай форматирование с логикой.
- Стейджируй точечно: `git add -p <file>` или `git add <file1> <file2>`,
  избегай `git add -A` вслепую.
- Перед коммитом: линтер, типы, тесты (если есть): `npm run lint`, `npm run typecheck`,
  `npm test`. Не коммить заведомо красный код.

### Conventional Commits

```
<type>(<scope>)!: <короткое описание в императиве>

<тело: что и почему, а не как>

<футер: BREAKING CHANGE, Closes #12, Refs #34>
```

- `type` — из таблицы ниже; `scope` — модуль/домен (`characters`, `archive`,
  `db`, `auth`), опционален, но полезен.
- Заголовок: императив («add», «fix», «remove», не «added»), без точки в конце,
  до 72 символов, со строчной буквы после двоеточия.
- Тело — зачем понадобилось изменение и что важно знать ревьюеру. Обязательно,
  если изменение неочевидно.
- Ломающее изменение: `!` после scope и футер `BREAKING CHANGE: <что сломано>`.
- Ссылки на задачи: `Closes #12`, `Refs #34`.

| type       | Назначение                          |
| ---------- | ----------------------------------- |
| `feat`     | новая функциональность              |
| `fix`      | исправление бага                    |
| `docs`     | документация                        |
| `style`    | форматирование без изменения логики |
| `refactor` | рефакторинг без смены поведения     |
| `perf`     | производительность                  |
| `test`     | тесты                               |
| `build`    | сборка, зависимости                 |
| `ci`       | CI-конфигурация                     |
| `chore`    | прочее обслуживание                 |

Хорошо:

```
feat(archive): filter techniques by rank and element

Ranks and elements were baked into separate selects that reset each other.
Replaced them with a shared filter store so all filters combine and survive
navigation.

Closes #42
```

Плохо: `fix`, `update files`, `WIP`, `feat: added new stuff and refactor`.

## 3. Pull Request

Перед созданием:

```bash
git fetch origin
git rebase origin/main      # конфликты решай локально, не в PR
git push -u origin HEAD
```

Создание (тело — в файл, чтобы не ломать кавычки в PowerShell):

```bash
gh pr create --base main --title "feat(archive): filter techniques by rank and element" --body-file pr-body.md
```

Шаблон тела PR:

```markdown
## Что изменено
- ...

## Зачем
Проблема/задача и ссылка: Closes #42

## Как проверять
1. ...
2. Ожидаемый результат: ...

## Скриншоты / запись
(для UI-изменений: до/после)

## Влияние
- БД/миграции: да/нет, какие
- RLS/права: да/нет
- Обратная совместимость: да/нет
- Переменные окружения: какие нужны

## Чек-лист
- [ ] Линтер и типы проходят
- [ ] Тесты добавлены/обновлены и проходят
- [ ] Миграции проверены на чистой БД
- [ ] Нет секретов в диффе
- [ ] Документация обновлена (если нужно)
```

Правила: заголовок PR — по Conventional Commits; PR маленький (ориентир до ~400
строк диффа); один PR — одна задача; черновик для незаконченного — `gh pr create
--draft`; описание заполняется всегда, без «см. коммиты».

## 4. Проверки и ревью

```bash
gh pr checks                 # статус чеков
gh pr checks --watch         # ждать завершения
gh pr view --json statusCheckRollup,reviewDecision,mergeable
gh run view <run-id> --log-failed   # почему упал CI
gh pr view <number> --comments      # комментарии
gh pr diff <number>
gh api repos/{owner}/{repo}/pulls/<number>/reviews
```

- Красный CI — чинить новыми коммитами; не перезапускай вслепую и не отключай тесты.
- Запросить ревью: `gh pr edit <number> --add-reviewer <login>`.
- Свой PR не апрувишь. Отвечай на каждый комментарий: исправлено (со ссылкой на
  коммит) или аргументированно отклонено.
- После правок: `git push`, затем снова `gh pr checks --watch`.
- Force-push допустим только в свою личную ветку и только если это согласовано;
  в общие ветки — никогда.

## 5. Мерж и уборка

Мерж только когда: CI зелёный, есть необходимые апрувы, конфликтов нет.

```bash
gh pr merge <number> --squash --delete-branch
git switch main
git pull --ff-only
git branch -d feat/character-wizard
```

Для релизов/стеков PR — `--merge` или `--rebase` по договорённости проекта;
по умолчанию squash, чтобы `main` оставался линейным.

## 6. Чего не делать

- Не коммить прямо в `main`, не пушить `--force` в `main`/общие ветки.
- Не смешивать несвязанные изменения в одном коммите или PR.
- Не оставлять `console.log`, закомментированный код и временные файлы.
- Не коммить `.env`, ключи, `node_modules`, артефакты сборки.
- Не игнорировать упавшие чеки и незакрытые комментарии ревью.
- Не описывать PR фразой «мелкие правки» — пиши, что и зачем.

## 7. Чек-лист перед push

- [ ] Ветка названа по схеме и ответвлена от свежего `main`.
- [ ] Коммиты атомарные, сообщения по Conventional Commits.
- [ ] Линтер, типы и тесты проходят локально.
- [ ] `git diff --cached` просмотрен, секретов нет.
- [ ] PR создан с полным описанием и ссылкой на задачу.
- [ ] `gh pr checks` зелёный, ревью-комментарии обработаны.
