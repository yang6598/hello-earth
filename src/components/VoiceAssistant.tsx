import { useState, type FormEvent } from 'react'
import { ArrowRight, X } from 'lucide-react'
import type { VoiceStatus } from '../hooks/useVoiceAgent'

const LABELS: Record<VoiceStatus, string> = {
  off: '语音已关闭',
  starting: '正在连接语音服务',
  wake: '待唤醒 · 说「地球」',
  listening: '我在听 · 说出城市名',
  speaking: '正在回应',
  error: '语音暂不可用',
}

interface VoiceAssistantProps {
  active: boolean
  status: VoiceStatus
  heard: string
  error: string
  onStop: () => void
  onStart: () => void
  onSubmit: (value: string) => boolean
}

export default function VoiceAssistant({
  active,
  status,
  heard,
  error,
  onStop,
  onStart,
  onSubmit,
}: VoiceAssistantProps) {
  const [query, setQuery] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [expanded, setExpanded] = useState(false)

  if (!active && !error) return null

  const label = error ? LABELS.error : LABELS[status]
  const hint = error
    ? error
    : heard
      ? `听到：${heard}`
      : '说「你好地球」唤醒，再说城市名直接前往'
  // 收音、播报或出错时自动展开，其余时间收成一颗小地球
  const open = expanded || error !== '' || status === 'speaking'

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const matched = onSubmit(query)
    setNotFound(!matched)
    if (matched) setQuery('')
  }

  return (
    <div className={`voice-dock ${status} ${open ? 'is-open' : ''}`} role="status" aria-live="polite">
      <span className="voice-dock-hint">{label}</span>
      <button
        type="button"
        className="voice-orb"
        aria-label={open ? '收起语音助手' : '展开语音助手'}
        aria-expanded={open}
        onClick={() => setExpanded((value) => !value)}
      >
        <i />
        <svg className="voice-orb-earth" viewBox="0 0 42 42" aria-hidden="true">
          <defs>
            <radialGradient id="orb-ocean" cx="35%" cy="28%" r="80%">
              <stop offset="0%" stopColor="#bfe6ff" />
              <stop offset="42%" stopColor="#3f8fc9" />
              <stop offset="100%" stopColor="#0a2c48" />
            </radialGradient>
            <linearGradient id="orb-land" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8fe8bb" />
              <stop offset="100%" stopColor="#2e9c72" />
            </linearGradient>
          </defs>
          <circle cx="21" cy="21" r="19.5" fill="none" stroke="rgba(150,215,255,0.35)" strokeWidth="0.6" />
          <circle cx="21" cy="21" r="17.5" fill="url(#orb-ocean)" />
          <g fill="url(#orb-land)" opacity="0.92">
            <path d="M12 12c3-3 8-4 10-2 1.6 1.6-.4 3.4-1.8 4.6-1.2 1-1 2.6-2.4 3.2-1.6.6-2.4-.6-3.4-.2-1.2.4-1.8 1.8-3 1.4-1.6-.6-1.4-2.6-.8-4 .4-1 1-2 1.4-3z" />
            <path d="M24 24c2.4-1.4 5.4-1 6.4.8.8 1.6-.2 3.4-1.6 4.6-1.2 1-2.8 1-3.8 2.2-1 1.4-.6 3.4-2.2 3.8-1.8.4-2.8-1.4-2.6-3 .2-1.4 1.4-2.2 1.8-3.6.4-1.6.6-3.6 2-4.8z" />
          </g>
          <g fill="none" stroke="rgba(220,240,255,0.16)" strokeWidth="0.5">
            <ellipse cx="21" cy="21" rx="17.5" ry="6.4" />
            <ellipse cx="21" cy="21" rx="6.4" ry="17.5" />
          </g>
          <ellipse cx="15" cy="12" rx="7" ry="4.6" fill="rgba(255,255,255,0.22)" transform="rotate(-24 15 12)" />
        </svg>
      </button>

      {open && (
        <div className="voice-card">
          <div className="voice-copy">
            <strong>EARTH · {label}</strong>
            <small>{hint}</small>
          </div>
          <button type="button" className="voice-close" onClick={onStop} aria-label="关闭语音助手">
            <X size={14} />
          </button>

          {error && !active && (
            <>
              <button type="button" className="voice-retry" onClick={onStart}>
                重新开启
              </button>
              <form className="voice-fallback" onSubmit={handleSubmit}>
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setNotFound(false)
                  }}
                  placeholder={notFound ? '没找到这个城市，试试：东京' : '或在这里输入城市名，如：东京'}
                  aria-label="输入城市名"
                />
                <button type="submit" aria-label="前往该城市">
                  <ArrowRight size={14} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  )
}
