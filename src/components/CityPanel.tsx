import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type WheelEvent,
  useCallback,
  useRef,
  useState,
} from 'react'
import {
  Clock,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Wind,
} from 'lucide-react'
import { type City } from '../data/cities'
import { formatCityTime, formatUtcOffset, useNow } from '../hooks/useCityTime'
import { getWeatherLabel, useWeather } from '../hooks/useWeather'

interface CityPanelProps {
  city: City
}

const LAST_SECTION = 2
const SETTLE_MS = 620

function WeatherGlyph({ code, isDay, size = 34 }: { code: number; isDay: boolean; size?: number }) {
  const props = { size, strokeWidth: 1.25, 'aria-hidden': true as const }
  if (code === 0) return isDay ? <Sun {...props} /> : <Moon {...props} />
  if ([1, 2].includes(code)) return <CloudSun {...props} />
  if (code === 3) return <Cloud {...props} />
  if ([45, 48].includes(code)) return <CloudFog {...props} />
  if ([51, 53, 55, 56, 57].includes(code)) return <CloudDrizzle {...props} />
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return <CloudRain {...props} />
  if ([71, 73, 75, 77, 85, 86].includes(code)) return <CloudSnow {...props} />
  return <CloudLightning {...props} />
}

export default function CityPanel({ city }: CityPanelProps) {
  const { data, loading, error, refresh } = useWeather(city)
  const now = useNow(1000)
  const [section, setSection] = useState(0)
  const lockRef = useRef(0)
  const wheelRef = useRef(0)
  const dragRef = useRef<number | null>(null)

  const step = useCallback((direction: number) => {
    const time = performance.now()
    if (time < lockRef.current) return
    lockRef.current = time + SETTLE_MS
    setSection((current) => Math.min(LAST_SECTION, Math.max(0, current + direction)))
  }, [])

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    wheelRef.current += event.deltaY
    if (Math.abs(wheelRef.current) < 22) return
    const direction = wheelRef.current > 0 ? 1 : -1
    wheelRef.current = 0
    step(direction)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = event.clientY
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current === null) return
    const delta = event.clientY - dragRef.current
    if (Math.abs(delta) < 42) return
    dragRef.current = event.clientY
    step(delta < 0 ? 1 : -1)
  }

  const handlePointerUp = () => {
    dragRef.current = null
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'PageDown') {
      event.preventDefault()
      step(1)
    } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
      event.preventDefault()
      step(-1)
    }
  }

  return (
    <aside className="city-panel" aria-label={`${city.name} 城市信息`}>
      <div
        className="panel-drum"
        tabIndex={0}
        role="region"
        aria-label="城市信息板块，滚动或上下滑动切换"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <div
          className="panel-drum-track"
          style={{ '--drum-index': section } as CSSProperties}
        >
          <section
            className={`drum-face drum-profile ${section === 0 ? 'is-active' : ''}`}
            style={{ '--face-index': 0 } as CSSProperties}
            aria-hidden={section !== 0}
          >
            <div className="panel-eyebrow">
              <span>CITY PROFILE</span>
            </div>
            <div className="city-title-row">
              <h2>{city.name}</h2>
              <span>{city.chineseName}</span>
            </div>
            <div className="city-location">
              <MapPin size={13} strokeWidth={1.5} />
              <span>{city.country}</span>
              <span className="location-dot">·</span>
              <span>{Math.abs(city.lat).toFixed(2)}° {city.lat >= 0 ? 'N' : 'S'}</span>
              <span>{Math.abs(city.lon).toFixed(2)}° {city.lon >= 0 ? 'E' : 'W'}</span>
            </div>
            <div className="city-clock">
              <Clock size={13} strokeWidth={1.5} />
              <span className="city-clock-time">{formatCityTime(city.timeZone, now, true)}</span>
              <span className="city-clock-zone">
                当地时间 · {formatUtcOffset(city.timeZone, now)}
              </span>
            </div>
          </section>

          <section
            className={`drum-face drum-weather ${section === 1 ? 'is-active' : ''}`}
            style={{ '--face-index': 1 } as CSSProperties}
            aria-hidden={section !== 1}
            aria-live="polite"
          >
            <div className="section-heading">
              <span>LOCAL WEATHER</span>
              <span className="live-label"><i /> LIVE</span>
            </div>
            {loading && (
              <div className="weather-loading">
                <span className="weather-skeleton large" />
                <span className="weather-skeleton" />
              </div>
            )}
            {error && !loading && (
              <div className="weather-error">
                <Cloud size={26} strokeWidth={1.25} />
                <div>
                  <strong>暂时无法连接天气服务</strong>
                  <span>请检查网络后重新获取</span>
                </div>
                <button type="button" onClick={refresh}>重试</button>
              </div>
            )}
            {data && !loading && (
              <>
                <div className="weather-primary">
                  <div className="weather-glyph">
                    <WeatherGlyph code={data.weatherCode} isDay={data.isDay} size={38} />
                  </div>
                  <div className="temperature-value">
                    {Math.round(data.temperature)}<sup>°C</sup>
                  </div>
                  <div className="weather-summary">
                    <strong>{getWeatherLabel(data.weatherCode)}</strong>
                    <span>体感 {Math.round(data.apparentTemperature)}°</span>
                  </div>
                </div>
                <div className="weather-metrics">
                  <div>
                    <Droplets size={16} strokeWidth={1.4} />
                    <span>湿度</span>
                    <strong>{Math.round(data.humidity)}<small>%</small></strong>
                  </div>
                  <div>
                    <Wind size={17} strokeWidth={1.4} />
                    <span>风速</span>
                    <strong>{data.windSpeed.toFixed(1)}<small> km/h</small></strong>
                  </div>
                </div>
                <div className="weather-updated">
                  <span>
                    实时天气 · 更新于 {data.updatedAt.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <button type="button" onClick={refresh} aria-label="刷新天气" title="刷新实时天气">
                    <RefreshCw size={12} strokeWidth={1.5} />
                  </button>
                </div>
              </>
            )}
          </section>

          <section
            className={`drum-face drum-landmarks ${section === 2 ? 'is-active' : ''}`}
            style={{ '--face-index': 2 } as CSSProperties}
            aria-hidden={section !== 2}
          >
            <div className="section-heading">
              <span>CURATED LANDMARKS</span>
            </div>
            <div className="landmark-list">
              {city.attractions.map((attraction) => (
                <article className="landmark-card" key={attraction.name}>
                  <div className="landmark-image-wrap">
                    <img
                      src={attraction.image}
                      alt={attraction.name}
                      className="landmark-image"
                      loading="lazy"
                    />
                  </div>
                  <div className="landmark-copy">
                    <div className="landmark-title">
                      <h3>{attraction.name}</h3>
                      <span>{attraction.englishName}</span>
                    </div>
                    <p>{attraction.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </aside>
  )
}
