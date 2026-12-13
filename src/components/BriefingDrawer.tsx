import { useCallback, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { fetchWorldNews, type NewsItem } from '../lib/news'
import NewsDrum from './NewsDrum'

interface BriefingDrawerProps {
  open: boolean
  onClose: () => void
}

/** 主界面的世界简报抽屉：从右侧滑出，沿用欢迎页的点阵地图与翻页手势 */
export default function BriefingDrawer({ open, onClose }: BriefingDrawerProps) {
  const [news, setNews] = useState<NewsItem[] | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    fetchWorldNews()
      .then((items) => setNews(items))
      .catch(() => {
        setNews([])
        setFailed(true)
      })
  }, [])

  useEffect(load, [load])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <>
      <div
        className={`briefing-scrim ${open ? 'is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`briefing-drawer ${open ? 'is-open' : ''}`}
        aria-label="每日世界简报"
        aria-hidden={!open}
      >
        <div className="briefing-head">
          <span>DAILY BRIEFING</span>
          <button type="button" onClick={onClose} aria-label="关闭世界简报">
            <X size={15} strokeWidth={1.25} />
          </button>
        </div>
        <div className="briefing-body">
          <NewsDrum items={news} failed={failed} onRetry={load} />
        </div>
      </aside>
    </>
  )
}
