import { useCallback, useEffect, useRef, useState } from 'react'
import { cities, type City } from '../data/cities'
import { applyAiVoice, bindCaption, setCaptionListener } from '../lib/aiVoice'
import { buildWeatherBriefing, fetchCityWeather, getCachedCityWeather } from './useWeather'

export type VoiceStatus = 'off' | 'starting' | 'wake' | 'listening' | 'speaking' | 'error'

interface RecognitionAlternative {
  transcript: string
}

interface RecognitionResult {
  isFinal: boolean
  length: number
  [index: number]: RecognitionAlternative
}

interface RecognitionEvent {
  resultIndex: number
  results: {
    length: number
    [index: number]: RecognitionResult
  }
}

interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  onresult: ((event: RecognitionEvent) => void) | null
}

type RecognitionCtor = new () => RecognitionLike

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

const ALIASES: Record<string, string[]> = {
  paris: ['巴黎', 'paris'],
  london: ['伦敦', 'london'],
  'new-york': ['纽约', 'newyork', 'new york'],
  tokyo: ['东京', 'tokyo'],
  beijing: ['北京', 'beijing', 'peking'],
  shanghai: ['上海', 'shanghai'],
  dubai: ['迪拜', 'dubai'],
  rome: ['罗马', 'rome', 'roma'],
  xian: ['西安', 'xian', "xi'an"],
  cairo: ['开罗', 'cairo'],
  'cape-town': ['开普敦', 'capetown', 'cape town'],
  moscow: ['莫斯科', 'moscow'],
  singapore: ['新加坡', 'singapore'],
  sydney: ['悉尼', 'sydney'],
  rio: ['里约', '里约热内卢', 'rio', 'rio de janeiro'],
  mcmurdo: ['南极', '麦克默多', 'mcmurdo', 'antarctica'],
  'los-angeles': ['洛杉矶', 'los angeles', 'losangeles'],
}

const WAKE_WORD = '地球'
const COMMAND_WINDOW = 10000
const FOLLOWUP_WINDOW = 4000
const COMMAND_COOLDOWN = 900

let audioCtx: AudioContext | null = null

/** 唤醒提示音，不占用麦克风，也不会挡住后续指令 */
function playCue() {
  try {
    const Ctor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    audioCtx ??= new Ctor()
    if (audioCtx.state === 'suspended') void audioCtx.resume()
    const now = audioCtx.currentTime
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, now)
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    osc.connect(gain)
    gain.connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.18)
  } catch {
    // 音频被浏览器限制时静默忽略
  }
}

const normalize = (value: string) =>
  value.toLowerCase().replace(/[\s，。！？、,.?!：:；;"'“”‘’]/g, '')

export function useVoiceAgent(onCity: (city: City) => void) {
  const onCityRef = useRef(onCity)
  useEffect(() => {
    onCityRef.current = onCity
  }, [onCity])

  const [supported] = useState(() => getRecognitionCtor() !== null)
  const [active, setActive] = useState(false)
  const [status, setStatus] = useState<VoiceStatus>('off')
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const [caption, setCaption] = useState<string | null>(null)

  // 任何播报（含欢迎页）都会通过这里把字幕送到界面
  useEffect(() => {
    setCaptionListener(setCaption)
    return () => setCaptionListener(null)
  }, [])

  const recognitionRef = useRef<RecognitionLike | null>(null)
  const announceCityRef = useRef<((city: City) => void) | null>(null)
  const activeRef = useRef(false)
  const pausedRef = useRef(false)
  const modeRef = useRef<'wake' | 'command'>('wake')
  const commandTimerRef = useRef(0)
  const restartTimerRef = useRef(0)
  const lastCommandAtRef = useRef(0)

  const stop = useCallback(() => {
    activeRef.current = false
    pausedRef.current = false
    modeRef.current = 'wake'
    announceCityRef.current = null
    window.clearTimeout(commandTimerRef.current)
    window.clearTimeout(restartTimerRef.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    const recognition = recognitionRef.current
    recognitionRef.current = null
    try {
      recognition?.abort()
    } catch {
      // 识别已停止时忽略
    }
    setActive(false)
    setStatus('off')
    setCaption(null)
    setHeard('')
    setError('')
  }, [])

  const start = useCallback((silent = false) => {
    if (activeRef.current) return
    if (!window.isSecureContext) {
      setStatus('error')
      setError('当前页面不是安全上下文。请用 http://localhost:5173 或 https 地址打开后再试。')
      return
    }
    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      setStatus('error')
      setError('当前浏览器不支持语音识别。')
      return
    }

    const recognition = new Ctor()
    recognition.lang = 'zh-CN'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognitionRef.current = recognition
    activeRef.current = true
    pausedRef.current = false
    modeRef.current = 'wake'
    setActive(true)
    setStatus('starting')
    setHeard('')
    setError('')

    let speechSeq = 0
    // 唤醒问候不暂停收音，用回声守卫忽略它自己被识别到的内容
    const echoGuard = { text: '', until: 0 }
    let ignoreMissUntil = 0

    const greet = (text: string) => {
      if (!('speechSynthesis' in window)) return
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      applyAiVoice(utterance)
      echoGuard.text = normalize(text)
      echoGuard.until = Date.now() + Math.max(1500, text.length * 400)
      setCaption(text)
      bindCaption(utterance, text)
      window.speechSynthesis.speak(utterance)
      setStatus('listening')
    }

    const speak = (text: string) =>
      new Promise<void>((resolve) => {
        if (!('speechSynthesis' in window)) {
          setStatus(modeRef.current === 'command' ? 'listening' : 'wake')
          resolve()
          return
        }
        const seq = ++speechSeq
        window.clearTimeout(restartTimerRef.current)
        // 先停识别，避免把自己的声音当成指令
        pausedRef.current = true
        try {
          recognition.abort()
        } catch {
          // 忽略
        }
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        applyAiVoice(utterance)
        let finished = false
        const finish = () => {
          if (finished) return
          finished = true
          window.clearTimeout(watchdog)
          if (seq === speechSeq) setCaption(null)
          resolve()
          // 已有新的播报接管，旧的那次不再恢复收音
          if (seq !== speechSeq) return
          pausedRef.current = false
          if (!activeRef.current) return
          setStatus(modeRef.current === 'command' ? 'listening' : 'wake')
          restartTimerRef.current = window.setTimeout(() => {
            if (!activeRef.current || pausedRef.current) return
            try {
              recognition.start()
            } catch {
              // 已在运行
            }
          }, 120)
        }
        // 某些环境不会触发 onend，用看护定时器保证一定能恢复收音
        const watchdog = window.setTimeout(finish, Math.max(3000, text.length * 300 + 1200))
        utterance.onend = finish
        utterance.onerror = finish
        setStatus('speaking')
        bindCaption(utterance, text)
        try {
          window.speechSynthesis.speak(utterance)
        } catch {
          finish()
        }
      })

    /** 目的地与天气合并成一句播报，避免两段语音之间的停顿 */
    const announce = async (city: City) => {
      const head = `主人，正在前往${city.chineseName}。`
      // 有缓存直接开口，做到点击后立刻播报
      const cached = getCachedCityWeather(city)
      if (cached) {
        await speak(head + buildWeatherBriefing(city, cached))
        return
      }
      const weatherTask = fetchCityWeather(city).catch(() => null)
      // 最多等 400ms 天气数据，接口慢时先报目的地，不让主人久等
      const weather = await Promise.race([
        weatherTask,
        new Promise<null>((resolve) => {
          window.setTimeout(() => resolve(null), 400)
        }),
      ])
      if (weather) {
        await speak(head + buildWeatherBriefing(city, weather))
        return
      }
      await speak(head)
      const lateWeather = await weatherTask
      if (lateWeather) {
        await speak(`主人，${buildWeatherBriefing(city, lateWeather)}`)
      }
    }

    // 暴露给外部：鼠标点击、手势确认城市时也走同一套播报
    announceCityRef.current = (city) => {
      void announce(city)
    }

    const backToWake = () => {
      modeRef.current = 'wake'
      if (!pausedRef.current) setStatus('wake')
    }

    const openCommandWindow = (duration = COMMAND_WINDOW) => {
      modeRef.current = 'command'
      setStatus('listening')
      window.clearTimeout(commandTimerRef.current)
      commandTimerRef.current = window.setTimeout(backToWake, duration)
    }

    const tryCity = (text: string) => {
      for (const city of cities) {
        const aliases = ALIASES[city.id]
        if (!aliases?.some((alias) => text.includes(alias))) continue
        if (Date.now() - lastCommandAtRef.current < COMMAND_COOLDOWN) return true
        lastCommandAtRef.current = Date.now()
        openCommandWindow(FOLLOWUP_WINDOW)
        // 选中回调里会触发播报，这里不再重复
        onCityRef.current(city)
        return true
      }
      return false
    }

    recognition.onstart = () => {
      setStatus(modeRef.current === 'command' ? 'listening' : 'wake')
    }

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1]
      const transcript = result?.[0]?.transcript ?? ''
      const text = normalize(transcript)
      if (!text) return
      // 忽略刚唤醒时 TTS 自己被麦克风收回来的内容
      if (Date.now() < echoGuard.until && echoGuard.text.includes(text)) return
      setHeard(transcript.trim())

      if (/关闭语音|停止语音|不听了|再见/.test(text)) {
        stop()
        return
      }

      if (modeRef.current === 'wake') {
        // 支持「地球」「你好地球」「嗨地球」「小地球」等，只要句子里带“地球”即唤醒
        const index = text.indexOf(WAKE_WORD)
        if (index < 0) return
        const rest = text.slice(index + WAKE_WORD.length)
        if (rest && tryCity(rest)) return
        // 唤醒：回一句「你好主人」，但不停收音，随后说的城市名仍能立刻识别
        playCue()
        openCommandWindow()
        ignoreMissUntil = Date.now() + 2800
        greet('你好主人')
        return
      }

      if (tryCity(text)) return
      if (result?.isFinal && Date.now() > ignoreMissUntil) {
        speak('主人，没听清，请再说一次城市名')
      }
    }

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        activeRef.current = false
        setActive(false)
        setStatus('error')
        setError(silent
          ? '浏览器要求至少一次点击才能开麦。点「重新开启」即可，之后打开页面会自动待唤醒。'
          : '麦克风权限未开启，请在浏览器地址栏允许访问。')
        return
      }
      if (event.error === 'network') {
        activeRef.current = false
        setActive(false)
        setStatus('error')
        setError('语音识别服务连不上：Chrome 的识别会把录音送到 Google 服务器，国内网络通常访问不了。开代理后重试、换 Edge，或在下方直接输入城市名。')
      }
    }

    recognition.onend = () => {
      if (!activeRef.current || pausedRef.current) return
      restartTimerRef.current = window.setTimeout(() => {
        if (!activeRef.current || pausedRef.current) return
        try {
          recognition.start()
        } catch {
          // 已在运行
        }
      }, 150)
    }

    try {
      recognition.start()
    } catch {
      setStatus('error')
      setError('语音识别启动失败，请重新尝试。')
    }
  }, [stop])

  /** 语音不可用时的兜底：直接按文字前往城市 */
  const submitText = useCallback((raw: string) => {
    const text = normalize(raw)
    if (!text) return false
    const city = cities.find((item) => ALIASES[item.id]?.some((alias) => text.includes(alias)))
    if (!city) return false
    onCityRef.current(city)
    return true
  }, [])

  /** 供外部（点击城市、手势确认）复用同一套播报 */
  const announceCity = useCallback((city: City) => {
    announceCityRef.current?.(city)
  }, [])

  // 进入页面就自动尝试开启麦克风，进入待唤醒状态
  useEffect(() => {
    if (!supported) return
    const timer = window.setTimeout(() => start(true), 600)
    return () => window.clearTimeout(timer)
  }, [supported, start])

  useEffect(() => () => {
    activeRef.current = false
    try {
      recognitionRef.current?.abort()
    } catch {
      // 忽略
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  return { supported, active, status, heard, error, caption, start, stop, submitText, announceCity }
}
