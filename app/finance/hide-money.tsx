'use client'

import { useEffect, useState } from 'react'

const KEY = 'tracker:hide-money'

/**
 * «Скрыть суммы»: размывает все цифры с классом .money. Выбор помнится в
 * этом браузере. Защита от взгляда через плечо, не от взлома.
 */
export function HideMoney() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY) === '1'
    // eslint-disable-next-line react-hooks/set-state-in-effect -- читаем localStorage только в браузере
    setHidden(saved)
    if (saved) document.documentElement.dataset.hideMoney = '1'
  }, [])

  function toggle() {
    const next = !hidden
    setHidden(next)
    window.localStorage.setItem(KEY, next ? '1' : '0')
    if (next) document.documentElement.dataset.hideMoney = '1'
    else delete document.documentElement.dataset.hideMoney
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={hidden}
      className="rounded-xl border border-line-strong px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-sunken"
    >
      {hidden ? 'Показать суммы' : 'Скрыть суммы'}
    </button>
  )
}
