-- Сужение прав на функции отметки.
--
-- revoke ... from public оказалось недостаточно: Supabase раздаёт права на
-- функции схемы public роли anon явным грантом, а явный грант отзывом у PUBLIC
-- не снимается. Анонимный вызов mark_daily доходил до тела функции и падал
-- только на RLS таблицы tasks.
--
-- Второй рубеж отработал, но полагаться на него не нужно: неаутентифицированный
-- вызов должен отклоняться сразу.

revoke all on function public.mark_daily(uuid, date, public.entry_status) from anon;
revoke all on function public.mark_adhoc(uuid, date) from anon;
