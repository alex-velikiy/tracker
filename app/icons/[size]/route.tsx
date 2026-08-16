import { ImageResponse } from 'next/og'

/**
 * Иконки приложения.
 *
 * Генерируются, а не лежат файлами: так они остаются в репозитории кодом, а не
 * бинарниками, и меняются правкой пары чисел.
 *
 * Только div-ы, без текста — Satori для текста требует шрифт, а рисунок из
 * прямоугольников обходится без этой зависимости.
 */

const ALLOWED_SIZES = [180, 192, 512] as const

export function generateStaticParams() {
  return ALLOWED_SIZES.map((size) => ({ size: String(size) }))
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ size: string }> },
) {
  const { size } = await context.params
  const px = Number(size)

  if (!ALLOWED_SIZES.includes(px as (typeof ALLOWED_SIZES)[number])) {
    return new Response('Not found', { status: 404 })
  }

  // Маскируемая иконка обрезается до круга: рисунок держим в центральных 80%.
  const padding = Math.round(px * 0.22)
  const gap = Math.round(px * 0.05)
  const barWidth = Math.round((px - padding * 2 - gap * 2) / 3)
  const maxHeight = px - padding * 2

  const bars = [0.45, 0.72, 1]

  return new ImageResponse(
    (
      <div
        style={{
          width: px,
          height: px,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap,
          padding,
          background: '#0f172a',
        }}
      >
        {bars.map((ratio) => (
          <div
            key={ratio}
            style={{
              width: barWidth,
              height: Math.round(maxHeight * ratio),
              borderRadius: Math.round(barWidth * 0.28),
              background: '#2a78d6',
            }}
          />
        ))}
      </div>
    ),
    {
      width: px,
      height: px,
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    },
  )
}
