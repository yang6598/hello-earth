import { useRef, useState, type WheelEvent } from 'react'
import { cities, type City } from '../data/cities'
import { formatCityTime, useNow } from '../hooks/useCityTime'

interface CityListProps {
  selectedCity: City
  pointedCity: City | null
  onSelect: (city: City) => void
}

const STEP = 360 / cities.length
const RADIUS = 123

export default function CityList({ selectedCity, pointedCity, onSelect }: CityListProps) {
  const now = useNow(1000)
  const [spinIndex, setSpinIndex] = useState<number | null>(null)
  const settleRef = useRef(0)
  const activeIndex = cities.findIndex((city) => city.id === selectedCity.id)
  const currentIndex = spinIndex ?? activeIndex

  /** 滚轮转动唱片，停稳后再确认选城，避免连续播报 */
  const handleWheel = (event: WheelEvent<HTMLElement>) => {
    if (Math.abs(event.deltaY) < 2) return
    const base = spinIndex ?? activeIndex
    const next = base + (event.deltaY > 0 ? 1 : -1)
    setSpinIndex(next)
    window.clearTimeout(settleRef.current)
    settleRef.current = window.setTimeout(() => {
      setSpinIndex(null)
      onSelect(cities[((next % cities.length) + cities.length) % cities.length])
    }, 320)
  }

  return (
    <aside className="city-navigation" aria-label="城市选择" onWheel={handleWheel}>
      <div className="rail-heading">
        <span>DESTINATIONS</span>
        <span className="rail-count">{String(cities.length).padStart(2, '0')} CITIES</span>
      </div>
      <nav className="city-list">
        <div
          key={selectedCity.id}
          className="city-disc-backdrop"
          style={{ backgroundImage: `url("${selectedCity.attractions[0]?.image ?? ''}")` }}
          aria-hidden="true"
        />
        {cities.map((city, index) => {
          const isActive = selectedCity.id === city.id
          const isPointed = pointedCity?.id === city.id
          // 环形偏移：首尾相接，让最后一个城市出现在第一个城市上方
          const raw = index - currentIndex
          const offset = ((raw + cities.length / 2 + cities.length) % cities.length) - cities.length / 2
          const distance = Math.abs(offset)
          const hidden = distance > 4
          return (
            <button
              key={city.id}
              type="button"
              className={`city-list-item ${isActive ? 'is-active' : ''} ${isPointed ? 'is-pointed' : ''}`}
              onClick={() => onSelect(city)}
              aria-current={isActive ? 'true' : undefined}
              style={{
                transform: `rotateX(${-offset * STEP}deg) translateZ(${RADIUS}px)`,
                opacity: hidden ? 0 : Math.max(0.16, 1 - distance * 0.22),
                pointerEvents: hidden ? 'none' : 'auto',
              }}
            >
              <span className="city-list-name">
                <strong>{city.name}</strong>
                <small>{city.chineseName}</small>
              </span>
              <span className="city-time">{formatCityTime(city.timeZone, now)}</span>
            </button>
          )
        })}
      </nav>
      <div className="rail-footnote">
        <span className="tiny-cross">+</span>
        <span>SCROLL TO SPIN · CLICK TO LAND</span>
      </div>
    </aside>
  )
}
