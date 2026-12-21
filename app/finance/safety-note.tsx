/** Одно и то же правило на всех страницах финансов, коротко. */
export function SafetyNote() {
  return (
    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
      Здесь только названия мест и суммы. Номера карт и счетов, адреса кошельков, сид-фразы, ключи бирж и
      пароли сюда не вписывай — такие поля нарочно не принимаются.
    </p>
  )
}
