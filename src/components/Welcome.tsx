import { useCallback, useEffect, useRef, useState } from 'react'
import { Clock, MapPin } from 'lucide-react'
import { applyAiVoice, bindCaption } from '../lib/aiVoice'
import { fetchWorldNews, type NewsItem } from '../lib/news'
import { useNow } from '../hooks/useCityTime'
import NewsDrum from './NewsDrum'

interface WelcomeProps {
  onEnter: () => void
}

function speakText(text: string) {
  if (!('speechSynthesis' in window)) return
  const utterance = new SpeechSynthesisUtterance(text)
  applyAiVoice(utterance)
  bindCaption(utterance, text)
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

/** 首次进入后的欢迎页：EARTH 报到位置与时间，五条世界新闻用翻转盒查看 */
export default function Welcome({ onEnter }: WelcomeProps) {
  const now = useNow(1000)
  const [location, setLocation] = useState<string | null>(null)
  const [located, setLocated] = useState(false)
  const [news, setNews] = useState<NewsItem[] | null>(null)
  const [newsFailed, setNewsFailed] = useState(false)
  const spokenRef = useRef(false)

  // 位置：浏览器定位 + 免费逆地理；失败则退回本地时区
  useEffect(() => {
    let cancelled = false
    const fallback = () => {
      if (cancelled) return
      setLocation(null)
      setLocated(true)
    }
    if (!('geolocation' in navigator)) {
      fallback()
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=zh`,
        )
          .then((res) => res.json())
          .then((data: { city?: string; locality?: string; principalSubdivision?: string }) => {
            if (cancelled) return
            setLocation(data.city || data.locality || data.principalSubdivision || null)
            setLocated(true)
          })
          .catch(fallback)
      },
      fallback,
      { timeout: 5000, maximumAge: 600000 },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const loadNews = useCallback(() => {
    setNewsFailed(false)
    fetchWorldNews()
      .then((items) => setNews(items))
      .catch(() => {
        setNews([])
        setNewsFailed(true)
      })
  }, [])

  useEffect(loadNews, [loadNews])

  // 播报：位置与新闻都有结果后说一句完整的话，最迟 9 秒开口
  useEffect(() => {
    if (spokenRef.current) return
    const ready = located && news !== null
    const timer = window.setTimeout(
      () => {
        if (spokenRef.current) return
        spokenRef.current = true
        const at = new Date()
        const timeText = `${at.getHours()}点${at.getMinutes()}分`
        const placeText = location ? `你现在位于${location}，` : ''
        let text = `欢迎回家，主人。${placeText}当地时间${timeText}。`
        if (news && news.length > 0) {
          const titles = news.map((item, i) => `第${['一', '二', '三', '四', '五'][i]}条，${item.title}`).join('。')
          text += `为你播报五条世界新闻。${titles}。`
        } else if (newsFailed) {
          text += '世界新闻暂时无法接入，你可以稍后再看。'
        }
        speakText(text)
      },
      ready ? 350 : 9000,
    )
    return () => window.clearTimeout(timer)
  }, [located, news, newsFailed, location])

  return (
    <div className="welcome-overlay">
      <video
        className="welcome-video"
        src="/nebula.mp4"
        poster="/nebula-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      <div className="welcome-inner">
        <section className="welcome-left">
          <div className="welcome-atlas"><i /> EARTH</div>
          <h1 className="welcome-title">欢迎回家<span>，主人</span></h1>
          <div className="welcome-meta">
            <span>
              <MapPin size={13} strokeWidth={1.5} />
              {located ? (location ?? '地球 · 本地时区') : '正在定位'}
            </span>
            <span>
              <Clock size={13} strokeWidth={1.5} />
              {now.toLocaleTimeString('zh-CN', { hour12: false })} · 当地时间
            </span>
          </div>
          <button type="button" className="welcome-enter" onClick={onEnter}>
            <span>进入地球</span>
            <i aria-hidden="true" />
          </button>
          <p className="welcome-hint">右侧上下滚动，翻阅今日世界</p>
        </section>

        <section className="welcome-news">
          <NewsDrum items={news} failed={newsFailed} onRetry={loadNews} />
        </section>
      </div>
    </div>
  )
}
