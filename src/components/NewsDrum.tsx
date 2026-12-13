import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { RefreshCw } from 'lucide-react'
import { relativeTime, type NewsItem } from '../lib/news'
import DotMap from './DotMap'

interface NewsDrumProps {
  items: NewsItem[] | null
  failed: boolean
  onRetry: () => void
}

/** 世界新闻翻转盒：点阵地图 + 上下翻页，欢迎页与主界面抽屉共用 */
export default function NewsDrum({ items, failed, onRetry }: NewsDrumProps) {
  const [index, setIndex] = useState(0)
  const lockRef = useRef(0)
  const dragRef = useRef<number | null>(null)

  const count = items?.length ?? 0
  const step = 360 / Math.max(count, 1)
  const radius = Math.round(150 / Math.tan(Math.PI / Math.max(count, 2)))

  useEffect(() => {
    if (count > 0) setIndex((current) => Math.min(current, count - 1))
  }, [count])

  const flip = useCallback(
    (direction: number) => {
      if (count <= 1) return
      const time = performance.now()
      if (time < lockRef.current) return
      lockRef.current = time + 600
      setIndex((current) => Math.min(count - 1, Math.max(0, current + direction)))
    },
    [count],
  )

  return (
    <>
      <DotMap index={index} />
      <div className="news-heading">
        <span>WORLD BRIEFING</span>
        {failed && (
          <button type="button" onClick={onRetry} aria-label="重试新闻">
            <RefreshCw size={12} strokeWidth={1.5} /> 重试
          </button>
        )}
      </div>
      <div
        className="news-drum"
        tabIndex={0}
        role="region"
        aria-label="世界新闻，滚动切换"
        onWheel={(event) => {
          if (Math.abs(event.deltaY) < 12) return
          flip(event.deltaY > 0 ? 1 : -1)
        }}
        onPointerDown={(event) => {
          dragRef.current = event.clientY
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerUp={(event) => {
          if (dragRef.current === null) return
          const delta = event.clientY - dragRef.current
          dragRef.current = null
          if (Math.abs(delta) > 36) flip(delta < 0 ? 1 : -1)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') flip(1)
          if (event.key === 'ArrowUp') flip(-1)
        }}
      >
        <div
          className="news-track"
          style={{ '--news-index': index, '--news-step': `${step}deg`, '--news-radius': `${radius}px` } as CSSProperties}
        >
          {items === null && (
            <article className="news-face is-active" style={{ '--face-index': 0 } as CSSProperties}>
              <span className="news-source">EARTH</span>
              <h3>正在接入世界信号…</h3>
            </article>
          )}
          {failed && (
            <article className="news-face is-active" style={{ '--face-index': 0 } as CSSProperties}>
              <span className="news-source">EARTH</span>
              <h3>新闻暂时无法接入，点击右上角重试</h3>
            </article>
          )}
          {items?.map((item, i) => (
            <article
              key={item.link || item.title}
              className={`news-face ${i === index ? 'is-active' : ''}`}
              style={{ '--face-index': i } as CSSProperties}
              aria-hidden={i !== index}
            >
              <span className="news-source">{item.source} · {relativeTime(item.publishedAt)}</span>
              <h3>{item.title}</h3>
              {item.link && (
                <a href={item.link} target="_blank" rel="noreferrer" className="news-link">
                  查看原文 ↗
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
      {count > 1 && (
        <div
          className="news-progress"
          aria-hidden="true"
          style={{ '--news-index': index, '--news-count': count } as CSSProperties}
        >
          <i />
        </div>
      )}
    </>
  )
}
