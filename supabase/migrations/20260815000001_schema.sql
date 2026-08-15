-- Этап 1: доменная схема (CLAUDE.md, раздел 3).
--
-- Соглашения:
--   * имена в snake_case;
--   * user_id есть в каждой таблице и ссылается на auth.users — это ось RLS;
--   * никаких физических удалений в модели: архивирование через archived_at;
--   * ссылки между таблицами составные (id, user_id), чтобы нельзя было
--     повесить свою строку на чужую сферу/задачу/сезон.

create type public.task_kind as enum ('daily', 'adhoc');

create type public.entry_status as enum (
  'full',
  'min',
  'missed',
  'rest',
  'adhoc',
  'adjustment'
);


-- 3.5 UserSettings ----------------------------------------------------------

create table public.user_settings (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  timezone            text        not null default 'Asia/Almaty',
  -- час смены дня: 4, а не 0. Полночь как граница наказывает за поздний отбой дважды.
  day_cutoff_hour     smallint    not null default 4,
  -- null означает «приложение ещё ни разу не закрывало день»; раздел 4 полагается
  -- именно на null, чтобы не оштрафовать пользователя за прошлое при первом запуске.
  last_processed_date date,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint user_settings_day_cutoff_hour_check
    check (day_cutoff_hour between 0 and 23),
  constraint user_settings_timezone_check
    check (length(timezone) > 0)
);


-- 3.4 Season ----------------------------------------------------------------

create table public.seasons (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  name        text        not null,
  start_date  date        not null,
  length_days integer     not null,
  ended_at    timestamptz,
  created_at  timestamptz not null default now(),

  constraint seasons_name_check        check (length(btrim(name)) > 0),
  constraint seasons_length_days_check check (length_days > 0),
  -- нужен как цель для составных внешних ключей из entries
  constraint seasons_id_user_id_key    unique (id, user_id)
);

-- Активный сезон у пользователя ровно один.
create unique index seasons_one_active_per_user
  on public.seasons (user_id)
  where ended_at is null;


-- 3.1 Sphere ----------------------------------------------------------------

create table public.spheres (
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null references auth.users (id) on delete cascade,
  name          text        not null,
  color         text        not null,
  sort_order    integer     not null default 0,
  -- сколько XP на один уровень; level = floor(max(0, xp) / xp_per_level)
  xp_per_level  integer     not null,
  -- пол по XP: ниже этой границы отображаемое значение не опускается.
  -- Без пола пользователь уходит в -300 и перестаёт открывать приложение.
  hp_floor      integer     not null default -50,
  is_active     boolean     not null default true,
  created_at    timestamptz not null default now(),
  archived_at   timestamptz,

  constraint spheres_name_check         check (length(btrim(name)) > 0),
  constraint spheres_color_check        check (color ~ '^#[0-9a-fA-F]{6}$'),
  constraint spheres_xp_per_level_check check (xp_per_level > 0),
  constraint spheres_hp_floor_check     check (hp_floor <= 0),
  constraint spheres_id_user_id_key     unique (id, user_id)
);

create index spheres_user_sort_idx
  on public.spheres (user_id, sort_order)
  where archived_at is null;


-- 3.2 Task ------------------------------------------------------------------

create table public.tasks (
  id                 uuid        primary key default gen_random_uuid(),
  user_id            uuid        not null references auth.users (id) on delete cascade,
  sphere_id          uuid        not null,
  title              text        not null,
  notes              text,
  kind               public.task_kind not null,

  -- daily: награда за полное выполнение
  xp_full            integer,
  -- daily: награда за «минимальную версию», null если механика выключена
  xp_min             integer,
  -- daily: ОТДЕЛЬНОЕ число, штраф за пропуск (<= 0). Не выводится из xp_full —
  -- асимметрия намеренная (CLAUDE.md 3.2).
  xp_miss            integer,

  -- adhoc: значение при отметке, может быть отрицательным
  xp_value           integer,
  -- adhoc с положительным xp_value: максимум начислений в день (защита от фарма)
  daily_cap          integer,

  rest_days_per_week integer     not null default 0,
  is_active          boolean     not null default true,
  -- задача не влияет на дни до этой даты
  created_date       date        not null,
  created_at         timestamptz not null default now(),
  archived_at        timestamptz,

  constraint tasks_sphere_fk foreign key (sphere_id, user_id)
    references public.spheres (id, user_id),
  constraint tasks_id_user_id_key unique (id, user_id),

  constraint tasks_title_check check (length(btrim(title)) > 0),
  constraint tasks_rest_days_check check (rest_days_per_week between 0 and 7),

  -- Набор осмысленных полей зависит от kind. Держим это в базе, а не только в Zod.
  constraint tasks_daily_shape_check check (
    kind <> 'daily' or (
      xp_full is not null and xp_full > 0
      and xp_miss is not null and xp_miss <= 0
      and xp_value is null
      and daily_cap is null
    )
  ),
  constraint tasks_adhoc_shape_check check (
    kind <> 'adhoc' or (
      xp_value is not null and xp_value <> 0
      and xp_full is null
      and xp_min is null
      and xp_miss is null
      -- кап имеет смысл только для положительных adhoc
      and (daily_cap is null or (daily_cap > 0 and xp_value > 0))
    )
  ),
  -- минимальная версия должна быть настоящим «меньше», но не нулём:
  -- ноль обесценивает механику торга вниз
  constraint tasks_xp_min_check check (
    xp_min is null or (xp_min > 0 and xp_min <= xp_full)
  )
);

create index tasks_user_active_idx
  on public.tasks (user_id, kind)
  where archived_at is null and is_active;

create index tasks_sphere_idx on public.tasks (sphere_id);


-- 3.3 Entry (журнал, append-only) -------------------------------------------

create table public.entries (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users (id) on delete cascade,
  sphere_id  uuid        not null,
  -- null допустим: ручная корректировка (adjustment) может не относиться к задаче
  task_id    uuid,
  season_id  uuid        not null,
  -- дата в таймзоне пользователя, к которой относится событие
  date       date        not null,
  status     public.entry_status not null,
  -- зафиксирован в момент записи; при изменении весов задачи не пересчитывается
  xp_delta   integer     not null,
  note       text,
  created_at timestamptz not null default now(),

  constraint entries_sphere_fk foreign key (sphere_id, user_id)
    references public.spheres (id, user_id),
  constraint entries_task_fk foreign key (task_id, user_id)
    references public.tasks (id, user_id),
  constraint entries_season_fk foreign key (season_id, user_id)
    references public.seasons (id, user_id),

  -- статусы дневного цикла всегда привязаны к задаче
  constraint entries_task_required_check check (
    status = 'adjustment' or task_id is not null
  )
);

-- Главная защита от двойного начисления штрафа при открытии с двух устройств
-- и опора для ON CONFLICT DO NOTHING при закрытии дня (CLAUDE.md, раздел 4).
create unique index entries_task_date_uniq
  on public.entries (task_id, date)
  where status in ('full', 'min', 'missed', 'rest');

create index entries_user_date_idx on public.entries (user_id, date desc);
create index entries_season_sphere_idx on public.entries (user_id, season_id, sphere_id);
