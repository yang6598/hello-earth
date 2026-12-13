import { useCallback, useEffect, useState } from 'react'
import type { City } from '../data/cities'

export interface WeatherData {
  temperature: number
  apparentTemperature: number
  humidity: number
  windSpeed: number
  weatherCode: number
  isDay: boolean
  updatedAt: Date
}

interface OpenMeteoResponse {
  current: {
    temperature_2m: number
    relative_humidity_2m: number
    apparent_temperature: number
    is_day: number
    weather_code: number
    wind_speed_10m: number
  }
}

interface MetNoResponse {
  properties: {
    timeseries: Array<{
      time: string
      data: {
        instant: {
          details: {
            air_temperature: number
            relative_humidity: number
            wind_speed: number
          }
        }
        next_1_hours?: { summary?: { symbol_code?: string } }
        next_6_hours?: { summary?: { symbol_code?: string } }
      }
    }>
  }
}

const cache = new Map<string, { data: WeatherData; fetchedAt: number }>()
const CACHE_DURATION = 10 * 60 * 1000
const STORAGE_KEY = 'earth:weather:v1'
const inflight = new Map<string, Promise<WeatherData>>()

const RAIN_CODES = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]

// 刷新页面后仍能立刻显示上次的天气，不必重新请求
try {
  const raw = sessionStorage.getItem(STORAGE_KEY)
  if (raw) {
    const stored = JSON.parse(raw) as Record<
      string,
      { data: Omit<WeatherData, 'updatedAt'> & { updatedAt: string }; fetchedAt: number }
    >
    Object.entries(stored).forEach(([id, entry]) => {
      cache.set(id, {
        data: { ...entry.data, updatedAt: new Date(entry.data.updatedAt) },
        fetchedAt: entry.fetchedAt,
      })
    })
  }
} catch {
  // 存储不可用时忽略
}

function persist() {
  try {
    const plain: Record<string, unknown> = {}
    cache.forEach((entry, id) => {
      plain[id] = entry
    })
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(plain))
  } catch {
    // 忽略
  }
}

export function getWeatherLabel(code: number) {
  if (code === 0) return '晴朗'
  if (code === 1) return '大致晴朗'
  if (code === 2) return '局部多云'
  if (code === 3) return '阴天'
  if ([45, 48].includes(code)) return '有雾'
  if ([51, 53, 55, 56, 57].includes(code)) return '细雨'
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return '降雨'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '降雪'
  if ([95, 96, 99].includes(code)) return '雷暴'
  return '天气变化中'
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const isAbort = (value: unknown) => value instanceof DOMException && value.name === 'AbortError'

async function requestOpenMeteo(city: City, signal?: AbortSignal): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(city.lat),
    longitude: String(city.lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
    timezone: 'auto',
  })
  const url = `https://api.open-meteo.com/v1/forecast?${params}`
  let lastError: unknown = null

  // 主源被限流（429）时短暂等待重试一次
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, { signal })
      if (response.ok) {
        const result = (await response.json()) as OpenMeteoResponse
        return {
          temperature: result.current.temperature_2m,
          apparentTemperature: result.current.apparent_temperature,
          humidity: result.current.relative_humidity_2m,
          windSpeed: result.current.wind_speed_10m,
          weatherCode: result.current.weather_code,
          isDay: result.current.is_day === 1,
          updatedAt: new Date(),
        }
      }
      lastError = new Error(`Open-Meteo ${response.status}`)
      if (response.status !== 429 && response.status < 500) break
    } catch (error) {
      if (isAbort(error)) throw error
      lastError = error
    }
    if (attempt === 0) await sleep(700)
  }

  throw lastError instanceof Error ? lastError : new Error('Open-Meteo unavailable')
}

/** met.no 的 symbol_code 映射回 Open-Meteo 的天气代码，保证文案一致 */
function symbolToCode(symbol: string) {
  if (symbol.includes('thunder')) return 95
  if (symbol.includes('sleet')) return 66
  if (symbol.includes('snow')) return 71
  if (symbol.includes('heavyrain')) return 65
  if (symbol.includes('rain')) return 61
  if (symbol.includes('drizzle')) return 51
  if (symbol.includes('fog')) return 45
  if (symbol.includes('partlycloudy')) return 2
  if (symbol.includes('cloudy')) return 3
  if (symbol.includes('fair')) return 1
  if (symbol.includes('clear')) return 0
  return 2
}

// symbol_code 带 _day / _night 后缀时直接可用，否则按经度估算当地白天
function isDayFromSymbol(symbol: string, lon: number) {
  if (symbol.endsWith('night')) return false
  if (symbol.endsWith('day')) return true
  const localHour = (new Date().getUTCHours() + new Date().getUTCMinutes() / 60 + lon / 15 + 24) % 24
  return localHour >= 6 && localHour < 18
}

async function requestMetNo(city: City, signal?: AbortSignal): Promise<WeatherData> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${city.lat.toFixed(4)}&lon=${city.lon.toFixed(4)}`
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`met.no ${response.status}`)

  const result = (await response.json()) as MetNoResponse
  const current = result.properties.timeseries[0]
  if (!current) throw new Error('met.no empty')

  const details = current.data.instant.details
  const symbol =
    current.data.next_1_hours?.summary?.symbol_code ??
    current.data.next_6_hours?.summary?.symbol_code ??
    'partlycloudy_day'

  return {
    temperature: details.air_temperature,
    apparentTemperature: details.air_temperature,
    humidity: details.relative_humidity,
    windSpeed: details.wind_speed * 3.6,
    weatherCode: symbolToCode(symbol),
    isDay: isDayFromSymbol(symbol, city.lon),
    updatedAt: new Date(),
  }
}

export function fetchCityWeather(city: City, signal?: AbortSignal): Promise<WeatherData> {
  // 同一个城市同时只发一次请求，避免重复消耗额度
  const running = inflight.get(city.id)
  if (running) return running

  const task = (async () => {
    let weather: WeatherData
    try {
      weather = await requestOpenMeteo(city, signal)
    } catch (error) {
      if (isAbort(error)) throw error
      weather = await requestMetNo(city, signal)
    }
    cache.set(city.id, { data: weather, fetchedAt: Date.now() })
    persist()
    return weather
  })()

  inflight.set(city.id, task)
  const clear = () => inflight.delete(city.id)
  task.then(clear, clear)
  return task
}

/** 同步读取缓存天气，语音播报可以不等网络直接开口（过期也先用） */
export function getCachedCityWeather(city: City): WeatherData | null {
  const cached = cache.get(city.id)
  return cached ? cached.data : null
}

/** 语音播报用的天气简报：天气、温度、体感、湿度、风速、穿衣建议 */
export function buildWeatherBriefing(city: City, weather: WeatherData) {
  const label = getWeatherLabel(weather.weatherCode)
  const temp = Math.round(weather.temperature)
  const feels = Math.round(weather.apparentTemperature)
  const humidity = Math.round(weather.humidity)
  const wind = Math.round(weather.windSpeed)

  let clothing = '建议穿轻薄透气的衣服'
  if (feels <= 0) clothing = '建议穿羽绒服'
  else if (feels <= 8) clothing = '建议穿厚外套'
  else if (feels <= 15) clothing = '建议穿外套'
  else if (feels <= 22) clothing = '建议穿薄外套'
  else if (feels <= 28) clothing = '建议穿短袖'

  const umbrella = RAIN_CODES.includes(weather.weatherCode) ? '，记得带伞' : ''
  return `${city.chineseName}现在${label}，${temp}度，体感${feels}度，湿度${humidity}%，风速${wind}公里每小时。${clothing}${umbrella}。`
}

export function useWeather(city: City) {
  const [data, setData] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [refreshIndex, setRefreshIndex] = useState(0)

  const refresh = useCallback(() => setRefreshIndex((value) => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    const cached = cache.get(city.id)
    const fresh = !!cached && Date.now() - cached.fetchedAt < CACHE_DURATION

    if (cached) {
      // 先把上次的数据摆上去，请求失败也不会空白
      setData(cached.data)
      if (fresh && refreshIndex === 0) {
        setLoading(false)
        setError(false)
        return () => controller.abort()
      }
    } else {
      setData(null)
    }

    setLoading(true)
    setError(false)

    fetchCityWeather(city, controller.signal)
      .then((weather) => {
        setData(weather)
        setLoading(false)
      })
      .catch((requestError: unknown) => {
        if (isAbort(requestError)) return
        const stale = cache.get(city.id)
        if (stale) {
          setData(stale.data)
          setError(false)
        } else {
          setError(true)
        }
        setLoading(false)
      })

    return () => controller.abort()
  }, [city, refreshIndex])

  return { data, loading, error, refresh }
}
