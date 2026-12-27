'use client'

import { useState } from 'react'

import { setDiaryArchived } from '@/app/diary/actions'
import { DiaryForm } from '@/app/diary/diary-form'
import type { DiaryEntry } from '@/lib/types/domain'

const buttonClass = 'rounded-lg px-2 py-1.5 text-xs text-muted transition-colors hover:bg-sunken hover:text-ink'

/**
 * Одна запись. Слова человека — обычная карточка, наблюдение Claude — на
 * подложке и с подписью: кто это написал, видно и без цвета.
 */
export function DiaryItem({ entry, today }: { entry: DiaryEntry; today: string }) {
  const [isEditing, setIsEditing] = useState(false)
  const mine = entry.author === 'me'
  const archived = entry.archivedAt !== null

  return (
    <li className={mine ? 'card p-4' : 'rounded-2xl border border-line bg-accent-soft p-4'}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs font-semibold ${mine ? 'text-ink-2' : 'text-accent'}`}>
          {mine ? 'Мои слова' : 'Наблюдение Claude'}
        </p>
        <div className="-my-1.5 -mr-2 flex">
          {/* Наблюдение можно убрать, но не переписать: иначе потом не понять, чьё оно. */}
          {mine && !archived ? (
            <button type="button" onClick={() => setIsEditing((value) => !value)} className={buttonClass}>
              {isEditing ? 'Свернуть' : 'Изменить'}
            </button>
          ) : null}
          <form action={setDiaryArchived}>
            <input type="hidden" name="id" value={entry.id} />
            <input type="hidden" name="archived" value={archived ? 'false' : 'true'} />
            <button type="submit" className={buttonClass}>
              {archived ? 'Вернуть' : 'Убрать'}
            </button>
          </form>
        </div>
      </div>
      {isEditing ? (
        <div className="mt-3">
          <DiaryForm today={today} entry={entry} onDone={() => setIsEditing(false)} />
        </div>
      ) : (
        <p className="mt-1.5 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink">{entry.body}</p>
      )}
    </li>
  )
}
