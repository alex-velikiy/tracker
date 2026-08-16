# Tracker

Персональная система саморазвития с механикой RPG. Продуктовые решения и
доменная модель описаны в [CLAUDE.md](./CLAUDE.md) — он источник правды,
этот файл только про запуск.

Текущее состояние: **этап 8** — схема БД, RLS, вход по magic link, настройка
сфер и событий, чек-лист с отметками, XP и уровни, закрытие дня, серии,
rest-дни, пол по XP, история с графиками, сезоны, PWA. Остался экспорт.

## Стек

Next.js 16 (App Router) · TypeScript strict · Tailwind 4 · Supabase (Postgres,
Auth, RLS) · Zod · date-fns · Vitest

## Первый запуск

### 1. Создать проект Supabase

1. https://supabase.com/dashboard → **New project**. Регион — ближайший,
   пароль от БД сохранить.
2. Project Settings → **API**: скопировать **Project URL** и **anon** (он же
   publishable) ключ.
3. Project Settings → **General**: скопировать **Reference ID**.

### 2. Переменные окружения

```bash
cp .env.example .env.local
```

Заполнить `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### 3. Применить миграции

```bash
npm install
npx supabase login
npx supabase link --project-ref <reference-id>
npm run db:push
npm run db:types     # перегенерировать lib/supabase/database.types.ts
```

### 4. Настроить Auth в дашборде

**Authentication → URL Configuration**

| Поле | Значение |
|---|---|
| Site URL | `http://localhost:3000` |
| Redirect URLs | `http://localhost:3000/**` |

Шаблон письма менять **не нужно** — приложение работает с дефолтным.

Дефолтный шаблон ведёт на `{{ .ConfirmationURL }}`, то есть на
`/auth/v1/verify`; GoTrue проверяет токен и возвращает пользователя на
`/auth/confirm?code=…`, где `exchangeCodeForSession` завершает вход. Редактор
шаблонов на бесплатном тарифе закрыт, и это ничему не мешает.

Есть один побочный эффект PKCE: **ссылку из письма нужно открывать в том же
браузере**, где запрашивался вход — там лежит кука с `code_verifier`. Иначе
будет ошибка «PKCE code verifier not found in storage». На экране «письмо
отправлено» об этом написано.

Если когда-нибудь появится платный тариф или свой SMTP, можно перевести письмо
на более короткий путь — `/auth/confirm` обрабатывает и его:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Войти</a>
```

> Встроенный SMTP Supabase ограничен несколькими письмами в час. Для одного
> пользователя этого хватает; при активной отладке стоит подключить свой SMTP.

### 5. Запустить

```bash
npm run dev
```

## Команды

```bash
npm run dev          # локальная разработка
npm run build        # прод-сборка, должна проходить без ошибок TS
npm run typecheck    # tsc --noEmit
npm run lint
npm run test         # vitest
npm run db:push      # применить миграции
npm run db:types     # перегенерировать типы БД
```

## Структура

```
app/
  page.tsx              дашборд (защищён)
  spheres/              CRUD сфер: карточки, порядок, архив
  tasks/                CRUD событий, сгруппированных по сферам
  history/              график XP по сферам + журнал по дням
  season/               текущий сезон, итоги прошлых, завершение
  login/                форма входа + Server Action signIn
  auth/confirm/         приземление magic link (code / token_hash)
  auth/actions.ts       signOut
  offline/              заглушка, когда в кэше нет нужного экрана
  icons/[size]/         PNG-иконки, генерируются ImageResponse
  manifest.ts           манифест PWA
components/
  nav.tsx               навигация между экранами
  service-worker.tsx    регистрация sw.js, только в проде
  ui/form.tsx           примитивы форм
public/sw.js            service worker: сеть первая, кэш как страховка
proxy.ts                защита маршрутов и обновление сессии
                        (в Next 16 это бывший middleware.ts)
lib/
  supabase/             клиенты: server / client / session, типы БД
  db/                   чтение данных + слой snake_case ↔ camelCase
  dates/                арифметика дней с явной таймзоной
  validation/           Zod-схемы форм, общие для Server Actions и UI
  types/domain.ts       доменные типы
supabase/migrations/    схема, RLS, bootstrap пользователя
```

## PWA

Устанавливается на домашний экран. Офлайн работает **только на чтение**:
кэшируются GET-навигации и статика, стратегия «сеть первая» — показать
вчерашний чек-лист как сегодняшний хуже, чем подождать полсекунды.

Server Actions ходят через POST и в кэш не попадают вовсе: отметка без сети не
сохраняется тихо, а честно не проходит.

Страницы содержат личные данные, поэтому при попадании на `/login` (то есть
когда сессии нет) service worker получает команду стереть кэш страниц.

`sw.js`, `manifest.webmanifest` и `/icons/*` исключены из matcher в `proxy.ts`:
браузер запрашивает их без учёта сессии, и редирект на `/login` сделал бы
приложение неустанавливаемым.

## Что гарантирует база

- **RLS на всех таблицах** — доступ только к своим строкам через `auth.uid()`.
- **`entries` без политик update/delete** — журнал append-only, откат делается
  компенсирующей записью.
- **`spheres` / `tasks` / `seasons` без политики delete** — данные не удаляются
  физически, только `archived_at`.
- **`entries_task_date_auto_uniq`** — уникальность `(task_id, date)` для
  `missed` и `rest`: защита от двойного штрафа при открытии с двух устройств.
  Ручные `full` и `min` под индекс не попадают, иначе промах по кнопке было бы
  нечем исправить.
- **`end_season`** — закрытие текущего сезона и открытие следующего одной
  транзакцией под `FOR UPDATE`. Частичный индекс `seasons_one_active_per_user`
  разрешает ровно один активный сезон: вставка до закрытия упала бы, а закрытие
  без вставки оставило бы пользователя без сезона, и отмечаться стало бы некуда.
- **`close_days`** — закрытие пропущенных дней. Записи и `last_processed_date`
  меняются одной транзакцией, `ON CONFLICT DO NOTHING` делает повторный вызов
  безопасным, `greatest` не даёт откатить счётчик назад при смене таймзоны.
  Что именно писать, решает чистая функция `planDayClosing` — она покрыта
  тестами, включая все обязательные из раздела 4 CLAUDE.md.
- **`mark_daily` / `mark_adhoc`** — отметки идут только через эти функции.
  Переотметка пишет компенсирующую запись на минус уже начисленного и новую
  отметку, всё в одной транзакции под `FOR UPDATE` на строке задачи. Журнал
  остаётся append-only, статус дня берётся из последней записи. Дневной кап
  разового события проверяется под той же блокировкой.
- **CHECK-ограничения на `tasks`** — набор полей должен соответствовать `kind`.
- **Триггер `on_auth_user_created`** — при регистрации создаёт настройки и
  первый сезон; `last_processed_date` остаётся `null`, чтобы закрытие дня не
  оштрафовало за прошлое.
