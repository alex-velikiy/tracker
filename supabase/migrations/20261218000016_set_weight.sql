-- Вес на подход: с гантелями, жилетом или поясом важно не только сколько раз,
-- но и с каким весом. Пусто — работа со своим весом.
--
-- Колонка необязательная, старые подходы остаются как были. Права на таблицу
-- выданы целиком, отдельный grant не нужен.

alter table public.workout_sets
  add column weight numeric;

alter table public.workout_sets
  add constraint workout_sets_weight_check check (weight is null or (weight >= 0 and weight < 1000));
