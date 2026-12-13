import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  CameraOff,
  CircleHelp,
  Hand,
  Mic,
  MicOff,
  Maximize2,
  Mouse,
  MousePointer2,
  Newspaper,
  Scan,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { GlobeHandle } from './components/Globe'
import Intro from './components/Intro'
import Welcome from './components/Welcome'
import Transition from './components/Transition'
import CityList from './components/CityList'
import CityPanel from './components/CityPanel'
import BriefingDrawer from './components/BriefingDrawer'
import GestureController from './components/GestureController'
import VoiceAssistant from './components/VoiceAssistant'
import Subtitles from './components/Subtitles'
import Cursor from './components/Cursor'
import SideWave from './components/SideWave'
import { getMusicAnalyser } from './lib/bgMusic'
import { useVoiceAgent } from './hooks/useVoiceAgent'
import { setBgMuted } from './lib/bgMusic'
import { cities, type City } from './data/cities'
import { cityGeo } from './data/cityGeo'
import './App.css'

/** 地球与 Three.js 延后加载，开场 CG 期间先把首屏让出来 */
const Globe = lazy(() => import('./components/Globe'))

/** 沉浸模式星环可选的颜色 */
const RING_COLORS = ['#9fdcff', '#7c9fff', '#b48cff', '#ff7ac8', '#6fe0c0', '#ffd48a']

function App() {
  const globeRef = useRef<GlobeHandle>(null)
  const pointedCityRef = useRef<City | null>(null)
  const lastCandidateRef = useRef<{ city: City; at: number } | null>(null)
  const announceRef = useRef<((city: City) => void) | null>(null)
  const [selectedCity, setSelectedCity] = useState<City>(cities[0])
  const [focusDistance, setFocusDistance] = useState(4.45)
  const [pointedCity, setPointedCity] = useState<City | null>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [briefingOpen, setBriefingOpen] = useState(false)
  const [muted, setMuted] = useState(false)
  const [immersive, setImmersive] = useState(false)
  const [ringColor, setRingColor] = useState('#9fdcff')
  const [globeLoaded, setGlobeLoaded] = useState(false)

  // 开场 CG 先播，3 秒后再悄悄加载地球，避免和视频解码抢资源
  useEffect(() => {
    const timer = window.setTimeout(() => setGlobeLoaded(true), 3000)
    return () => window.clearTimeout(timer)
  }, [])
  const [stage, setStage] = useState<'intro' | 'welcome' | 'transition' | 'main'>('intro')

  const selectCity = useCallback((city: City, close = false) => {
    setSelectedCity(city)
    setFocusDistance(close ? 3.45 : 4.45)
    setPointedCity(null)
    setPointer(null)
    pointedCityRef.current = null
    lastCandidateRef.current = { city, at: Date.now() }
    // 语音助手开启时，任何方式选城都播报
    announceRef.current?.(city)
  }, [])

  const voice = useVoiceAgent(useCallback((city: City) => selectCity(city, true), [selectCity]))
  announceRef.current = voice.announceCity

  const handlePoint = useCallback((point: { x: number; y: number } | null) => {
    setPointer(point)
    if (!point) {
      pointedCityRef.current = null
      setPointedCity(null)
      return
    }
    const city = globeRef.current?.pickCity(point.x, point.y) ?? null
    pointedCityRef.current = city
    setPointedCity((current) => current?.id === city?.id ? current : city)
    if (city) lastCandidateRef.current = { city, at: Date.now() }
  }, [])

  const confirmSelection = useCallback(() => {
    const recent = lastCandidateRef.current
    const city = pointedCityRef.current
      ?? (recent && Date.now() - recent.at < 2500 ? recent.city : null)
    if (city) selectCity(city)
  }, [selectCity])

  const rotateGlobe = useCallback(
    (deltaX: number, deltaY: number) => globeRef.current?.rotateBy(deltaX, deltaY),
    [],
  )
  const zoomGlobe = useCallback((delta: number) => globeRef.current?.zoomBy(delta), [])

  // 沉浸模式：地球交给自动自转，Esc 退出
  useEffect(() => {
    globeRef.current?.setSpin(immersive)
  }, [immersive, globeLoaded])

  useEffect(() => {
    if (!immersive) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImmersive(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [immersive])

  return (
    <div className={`app-shell${immersive ? ' is-immersive' : ''}`}>
      {stage === 'intro' && <Intro onEnter={() => setStage('welcome')} />}
      {stage === 'welcome' && <Welcome onEnter={() => setStage('transition')} />}
      {stage === 'transition' && <Transition onDone={() => setStage('main')} />}
      <audio id="bg-music" src="/addicted.mp3" loop preload="auto" style={{ display: 'none' }} />
      <div className="ambient-glow" aria-hidden="true" />
      <div className="interface-grid" aria-hidden="true" />
      <div className="meteor-layer" aria-hidden="true">
        <span className="meteor meteor-a" />
        <span className="meteor meteor-b" />
        <span className="meteor meteor-c" />
      </div>

      <header className="app-header">
        <div className="brand">
          <div className="brand-symbol" aria-hidden="true">
            <svg viewBox="0 0 44 44" role="presentation">
              <circle className="brand-globe" cx="22" cy="22" r="15" />
              <ellipse className="brand-meridian" cx="22" cy="22" rx="6.4" ry="15" />
              <ellipse className="brand-parallel" cx="22" cy="22" rx="15" ry="5.4" />
              <circle className="brand-pin-ring" cx="28.2" cy="17" r="4.6" />
              <circle className="brand-pin" cx="28.2" cy="17" r="1.7" />
            </svg>
          </div>
          <div>
            <div className="brand-name">你好<span>！地球</span></div>
            <div className="brand-subtitle">HELLO EARTH</div>
          </div>
        </div>

        <div className="header-actions">
          <div className="render-status"><i /> REALTIME EXPERIENCE</div>
          <button
            type="button"
            className={`hud-btn ${voice.active ? 'is-active' : ''}`}
            onClick={() => (voice.active ? voice.stop() : voice.start())}
            disabled={!voice.supported}
            title={voice.supported ? '说「你好地球」唤醒语音助手' : '当前浏览器不支持语音识别'}
          >
            {voice.active ? <MicOff size={17} strokeWidth={1.25} /> : <Mic size={17} strokeWidth={1.25} />}
            <span className="hud-label">{voice.active ? '收听中' : '语音'}</span>
            <i className="hud-dot" />
          </button>
          <button
            type="button"
            className={`hud-btn ${muted ? 'is-active' : ''}`}
            onClick={() => {
              const next = !muted
              setMuted(next)
              setBgMuted(next)
            }}
            title={muted ? '恢复背景音乐' : '静音背景音乐'}
          >
            {muted ? <VolumeX size={17} strokeWidth={1.25} /> : <Volume2 size={17} strokeWidth={1.25} />}
            <span className="hud-label">{muted ? '已静音' : '音乐'}</span>
          </button>
          <button
            type="button"
            className={`hud-btn ${briefingOpen ? 'is-active' : ''}`}
            onClick={() => setBriefingOpen((open) => !open)}
            aria-expanded={briefingOpen}
            title="每日世界简报"
          >
            <Newspaper size={17} strokeWidth={1.25} />
            <span className="hud-label">简报</span>
          </button>
          <button
            type="button"
            className={`hud-btn ${guideOpen ? 'is-active' : ''}`}
            onClick={() => setGuideOpen((open) => !open)}
            aria-expanded={guideOpen}
            title="手势指南"
          >
            <CircleHelp size={17} strokeWidth={1.25} />
            <span className="hud-label">指南</span>
          </button>
          <button
            type="button"
            className={`hud-btn ${cameraActive ? 'is-active' : ''}`}
            onClick={() => setCameraActive((active) => !active)}
            title={cameraActive ? '关闭摄像头' : '开启摄像头'}
          >
            {cameraActive ? <CameraOff size={17} strokeWidth={1.25} /> : <Camera size={17} strokeWidth={1.25} />}
            <span className="hud-label">手势</span>
            <i className="hud-dot" />
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={() => {
              // 在用户手势里先建立音频分析，避免上下文挂起导致音乐静音
              getMusicAnalyser()
              setImmersive(true)
            }}
            title="沉浸模式：只看地球与音乐振幅，Esc 退出"
          >
            <Maximize2 size={17} strokeWidth={1.25} />
            <span className="hud-label">沉浸</span>
          </button>
        </div>
      </header>

      <CityList selectedCity={selectedCity} pointedCity={pointedCity} onSelect={selectCity} />

      <main className={`globe-stage ${voice.active || voice.error ? 'has-voice' : ''}`}>
        <div className="stage-kicker" aria-hidden="true">
          <span>03</span>
          <span>THE BLUE PLANET</span>
        </div>
        {globeLoaded && (
          <Suspense fallback={null}>
            <Globe
              ref={globeRef}
              selectedCity={selectedCity}
              focusDistance={focusDistance}
              pointedCity={pointedCity}
              onSelect={selectCity}
              ringColor={ringColor}
            />
          </Suspense>
        )}
        <div className="globe-caption" aria-hidden="true">
          <span className="caption-line" />
          <span>EARTH</span>
          <small>12,742 KM · SOLAR SYSTEM</small>
        </div>
        <VoiceAssistant
          active={voice.active}
          status={voice.status}
          heard={voice.heard}
          error={voice.error}
          onStop={voice.stop}
          onStart={voice.start}
          onSubmit={voice.submitText}
        />
      </main>

      <CityPanel city={selectedCity} />

      <BriefingDrawer open={briefingOpen} onClose={() => setBriefingOpen(false)} />

      <div className="geo-caption" key={selectedCity.id} aria-live="polite">
        <span className="geo-eyebrow">CLIMATE ZONE</span>
        <strong>{cityGeo[selectedCity.id]?.climate}</strong>
        <span className="geo-meta">
          {cityGeo[selectedCity.id]?.continentEn} · {cityGeo[selectedCity.id]?.continent}
        </span>
      </div>

      <GestureController
        active={cameraActive}
        onClose={() => setCameraActive(false)}
        onRotate={rotateGlobe}
        onZoom={zoomGlobe}
        onPoint={handlePoint}
        onConfirm={confirmSelection}
      />

      <SideWave active={immersive} color={ringColor} />

      {immersive && (
        <div className="immersive-palette" role="group" aria-label="星环颜色">
          {RING_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={`palette-dot${ringColor === color ? ' is-active' : ''}`}
              style={{ background: color, boxShadow: `0 0 14px ${color}` }}
              onClick={() => setRingColor(color)}
              title={`星环换成 ${color}`}
              aria-label={`星环换成 ${color}`}
            />
          ))}
        </div>
      )}

      {immersive && (
        <button
          type="button"
          className="immersive-exit"
          onClick={() => setImmersive(false)}
          title="退出沉浸模式（Esc）"
        >
          退出沉浸
          <span aria-hidden="true">ESC</span>
        </button>
      )}

      <Subtitles text={voice.caption} />

      <Cursor />

      {pointer && cameraActive && (
        <div
          className={`gesture-cursor ${pointedCity ? 'has-target' : ''}`}
          style={{ left: `${pointer.x * 100}%`, top: `${pointer.y * 100}%` }}
          aria-hidden="true"
        >
          <span />
          {pointedCity && <em>{pointedCity.name} · 双手张开确认</em>}
        </div>
      )}

      {guideOpen && (
        <section className="gesture-guide" aria-label="手势操作说明">
          <div className="guide-header">
            <div>
              <Hand size={17} strokeWidth={1.4} />
              <span>GESTURE GUIDE</span>
            </div>
            <button type="button" onClick={() => setGuideOpen(false)} aria-label="关闭手势指南">
              <X size={15} />
            </button>
          </div>
          <p className="guide-intro">开启摄像头或语音助手后，用自然手势和语音探索地球。所有功能仍可通过鼠标完成。</p>
          <div className="guide-list">
            <div><MousePointer2 size={18} /><span><strong>食指指向</strong><small>指哪转哪，指尖回到画面中心即停止</small></span><kbd>01</kbd></div>
            <div><ZoomIn size={18} /><span><strong>五指张开</strong><small>持续放大，粒子会重新聚合成地球</small></span><kbd>02</kbd></div>
            <div><ZoomOut size={18} /><span><strong>拇指与食指捏合</strong><small>持续缩小，到极限后地球散成粒子</small></span><kbd>03</kbd></div>
            <div><Scan size={18} /><span><strong>双手张开</strong><small>确认光标所在城市，打开信息面板</small></span><kbd>04</kbd></div>
            <div><Mic size={18} /><span><strong>语音唤醒</strong><small>说「你好地球」，再说「东京」，镜头会直接飞过去放大</small></span><kbd>05</kbd></div>
          </div>
          <div className="guide-note"><i /> 已启用稳定识别、防误触与动作冷却</div>
        </section>
      )}

      <footer className="app-footer">
        <span className="footer-edition">© 2026 杨博鑫</span>
        <div className="interaction-hints">
          <span><Mouse size={14} strokeWidth={1.4} /> 拖动旋转</span>
          <i />
          <span><ZoomIn size={14} strokeWidth={1.4} /> 滚轮缩放</span>
          <i />
          <span><MousePointer2 size={14} strokeWidth={1.4} /> 点击城市探索</span>
          {cameraActive && <><i /><span className="gesture-active-hint"><Hand size={14} /> 手势控制中</span></>}
        </div>
        <span className="footer-signature">DESIGNED TO <strong>EXPLORE</strong></span>
      </footer>
    </div>
  )
}

export default App
