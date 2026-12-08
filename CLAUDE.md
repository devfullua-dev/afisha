# CLAUDE.md — «Афіша»

Тестове завдання: афіша подій міста. Next.js 15.5 (App Router) + React 19 + TypeScript strict + SQLite (`better-sqlite3`). Повний опис рішень — у `README.md` (українською, як і UI).

## Команди

```bash
pnpm i && pnpm dev            # dev, http://localhost:3000; БД створюється й сідиться сама
pnpm build && pnpm start      # production
FAIL_RATE=0.5 pnpm start      # імітація збоїв записів
pnpm seed                     # перестворити БД (потім перезапустити сервер — кеш у пам'яті)
pnpm typecheck                # tsc --noEmit
pnpm lint                     # eslint (no-explicit-any = error)
pnpm test                     # vitest (unit + інтеграційні з тимчасовою SQLite)
pnpm test:e2e                 # playwright: сам робить build + start на :3100 з data/e2e.db
pnpm check                    # typecheck + lint + test
```

Перед здачею змін: `pnpm check`, `pnpm test:e2e` і `pnpm build` мають бути зеленими.

## Архітектура (коротко)

- `src/lib/storage.ts` — **єдина** точка доступу до SQLite з застосунку: `storageRead` (+300 мс) / `storageWrite` (+500 мс, `FAIL_RATE`, транзакція). Кожен виклик логується `[storage] READ|WRITE <що> (<мс>)`. Не звертатися до `getDb()` напряму з app-коду, окрім сіду/тестів.
- `src/lib/db/repo.ts` — чистий синхронний SQL без затримок/кешу.
- `src/lib/data/queries.ts` — кешовані читання (`unstable_cache` + теги з `data/tags.ts`), батчинг промахів сутностей в один `WHERE id IN (…)`. `src/lib/data/mutations.ts` — записи + точкова інвалідація.
- `cache-handler.cjs` — in-memory cache handler Next (логує інвалідації; `LOG_CACHE=1` — hit/miss).
- `src/lib/tickets/service.ts` — заглушка сервісу білетів: 2 с, фоновий таймер змінює місця, стан на `globalThis`.
- `src/lib/going/controller.ts` — чиста логіка «Пойду» (черга, оптимізм, відкат); `going/client.ts` — реєстр контролерів на вкладку + fetch.
- `src/lib/auth/` — HMAC-підписана HttpOnly cookie (`token.ts`), чиста політика доступу (`policy.ts`), guards для сторінок (`session.ts`).
- Сторінки: `/`, `/events/[id]`, `/login`, `/me`, `/studio`, `/studio/[id]`; API: `/api/session`, `/api/events/[id]/{going,comments,seats}`; `/events/[id]/seats` — HTML для `<noscript>` iframe.

## Правила кешування

- Кешуємо **дані**, не HTML: усі сторінки динамічні (сесія), `Cache-Control: private, no-store` (middleware).
- Списки кешують **лише id** (тег `events:ids`), сутності — окремо (`event:{id}`). Правка події інвалідує тільки `event:{id}`; `events:ids` — лише якщо змінилась дата (впливає на сортування/фільтр).
- Персональні дані кешуються тільки з id користувача з перевіреної сесії в ключі й тегу (`user:{id}:going`). Ніяких модульних змінних «поточний користувач».
- Вільні місця **ніколи** не кешуються; на сторінці події — тільки всередині `<Suspense>` (не блокують опис).
- Нові записи → новий тег у `data/tags.ts` + `revalidateTag` у мутації. TTL — лише страховка.

## Правила логування

- Усі звернення до сховища — через `storageRead/storageWrite` (лог автоматично). Усі виклики сервісу білетів — через `getAvailableSeats` (лог автоматично).
- Формат: `HH:MM:SS.mmm [scope] повідомлення (тривалість)` через `log()` з `src/lib/log.ts`.

## Код

- TypeScript strict, **без `any`** (і без `as any`); `noUncheckedIndexedAccess` увімкнено.
- Серверні модулі імпортують `server-only`. Клієнтські компоненти не імпортують `lib/data`, `lib/storage`, `lib/db`.
- Записи «Піду» — ідемпотентне «встановити», не «перемкнути». Коментарі — ідемпотентні за `(user_id, client_id)`.
- Валідація форми кабінету — одна zod-схема `src/lib/validation.ts` для клієнта й сервера; серверні помилки повертаються по полях.
- UI-тексти — українською.

## Обмеження

- **Не комітити файли БД**: `data/`, `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite*` — у `.gitignore`. БД створюється автоматично.
- Не комітити `.env*` (крім `.env.example`), `node_modules`, `.next`, `test-results`, `playwright-report`.
- **Ніколи не виконувати `git push` і не завантажувати код на GitHub** (не створювати remote-репозиторії, PR тощо). Пуш робить власник проєкту вручну. Локальні коміти — дозволено.
- pnpm 10: нативні збірки дозволені лише для `better-sqlite3` і `esbuild` (`pnpm.onlyBuiltDependencies`).
- Обкладинки — тільки локальні SVG з `public/covers` (генеруються `pnpm covers`); список дозволених — `ALL_COVERS`.

Це типова помилка dev-режиму Next.js: **`.next` зіпсувався**. Код тут, найімовірніше, ні до чого: розібраний на частини проєкт («чанки») у теці `.next` не збігається з тим, що зараз запущено.

**Найчастіша причина:** `pnpm build` або `pnpm test:e2e` (він теж робить build) запустили, **поки працював `pnpm dev`**. Dev і build пишуть в одну теку `.next` і перезаписують файли одне одного. Таке також буває, коли локальний Claude Code робив зміни і прогоняв збірку, а dev-сервер у цей час працював.

**Як виправити** (у теці проєкту):

1. Зупиніть dev-сервер: у терміналі, де він запущений, натисніть `Ctrl+C`.
2. Видаліть теку `.next`:
   ```powershell
   Remove-Item -Recurse -Force .next
   ```
3. Запустіть знову:
   ```powershell
   pnpm dev
   ```
4. У браузері оновіть сторінку з очищенням кешу: `Ctrl+Shift+R`.

**Як уникати надалі:**

- Не запускайте `pnpm build`, `pnpm start` і `pnpm test:e2e`, поки працює `pnpm dev`. Спершу зупиніть dev.
- Якщо працюєте з локальним Claude Code, скажіть йому: «перед build або e2e зупини dev-сервер, а після — видали `.next` і перезапусти dev». Можна додати це правилом у `CLAUDE.md`.

**Про «Next.js 15.5.29 (outdated)».** Це лише підказка, що вийшла новіша версія (16.x). На помилку вона не впливає, і оновлювати зараз не треба: перехід на 16 змінює API і може щось зламати перед рев'ю.

перед build або e2e зупини dev-сервер, а після — видали .next і перезапусти dev.
