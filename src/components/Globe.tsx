import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { cities, type City } from '../data/cities'
import { getAudioState, updateAudioLevel } from '../lib/audioLevel'

export interface GlobeHandle {
  rotateBy: (deltaX: number, deltaY?: number) => void
  zoomBy: (delta: number) => void
  pickCity: (normalizedX: number, normalizedY: number) => City | null
  setSpin: (enabled: boolean) => void
}

interface GlobeProps {
  selectedCity: City
  focusDistance: number
  pointedCity: City | null
  onSelect: (city: City) => void
  /** 沉浸模式星环的颜色 */
  ringColor?: string
}

interface MarkerPosition {
  city: City
  x: number
  y: number
  visible: boolean
}

interface FlyAnimation {
  startedAt: number
  startPosition: THREE.Vector3
  endPosition: THREE.Vector3
  startDirection: THREE.Vector3
  rotation: THREE.Quaternion
}

const EARTH_RADIUS = 1.48
const MIN_DISTANCE = 3.1
const MAX_DISTANCE = 9.4
const DISPERSE_START = 6.9
const PARTICLE_COUNT = 7000

const OUTER_COUNTRIES = [
  'CHINA', 'UNITED STATES', 'BRAZIL', 'INDIA', 'RUSSIA', 'JAPAN', 'GERMANY', 'FRANCE',
  'UNITED KINGDOM', 'ITALY', 'CANADA', 'AUSTRALIA', 'EGYPT', 'SOUTH AFRICA', 'MEXICO', 'ARGENTINA',
]
const INNER_COUNTRIES = [
  'SAUDI ARABIA', 'TURKEY', 'SOUTH KOREA', 'INDONESIA', 'THAILAND', 'SPAIN', 'NORWAY',
  'KENYA', 'CHILE', 'NEW ZEALAND', 'MOROCCO', 'VIETNAM', 'SWEDEN', 'PERU',
]

function locationToVector(lat: number, lon: number, radius: number) {
  const latitude = THREE.MathUtils.degToRad(lat)
  const longitude = THREE.MathUtils.degToRad(lon)
  return new THREE.Vector3(
    radius * Math.cos(latitude) * Math.sin(longitude),
    radius * Math.sin(latitude),
    radius * Math.cos(latitude) * Math.cos(longitude),
  )
}

/** 按当前 UTC 时间计算太阳直射点方向，驱动真实昼夜交界线 */
function getSunDirection(date: Date) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1)
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86400000) + 1
  const declination =
    -23.44 * Math.cos(THREE.MathUtils.degToRad((360 / 365) * (dayOfYear + 10)))
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  const subsolarLongitude = (12 - utcHours) * 15
  return locationToVector(declination, subsolarLongitude, 1)
}

/** 柔和的圆点星贴图，避免默认方形点看起来像噪点 */
function createStarTexture() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (context) {
    const center = size / 2
    const gradient = context.createRadialGradient(center, center, 0, center, center, center)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)')
    gradient.addColorStop(0.62, 'rgba(198, 224, 255, 0.2)')
    gradient.addColorStop(1, 'rgba(198, 224, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, size, size)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const Globe = forwardRef<GlobeHandle, GlobeProps>(function Globe(
  { selectedCity, focusDistance, pointedCity, onSelect, ringColor },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const markerRefs = useRef(new Map<string, HTMLButtonElement>())
  const markerLayerRef = useRef<HTMLDivElement | null>(null)
  const countryRingRef = useRef<HTMLDivElement | null>(null)
  const markerPositions = useRef<MarkerPosition[]>([])
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const flyRef = useRef<FlyAnimation | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [webglError, setWebglError] = useState(false)

  const spinRef = useRef(false)
  const ringColorRef = useRef(ringColor ?? '#9fdcff')
  const ringsRef = useRef<THREE.Points[]>([])

  // 色盘换色：直接改两圈星环的材质颜色，不重建场景
  useEffect(() => {
    const color = ringColor ?? '#9fdcff'
    ringColorRef.current = color
    ringsRef.current.forEach((ring) => {
      const material = ring.material as THREE.PointsMaterial
      material.color.set(color)
    })
  }, [ringColor])

  useImperativeHandle(ref, () => ({
    setSpin(enabled: boolean) {
      spinRef.current = enabled
    },
    rotateBy(deltaX, deltaY = 0) {
      const camera = cameraRef.current
      const controls = controlsRef.current
      if (!camera || !controls) return
      if (Math.abs(deltaX) < 0.0002 && Math.abs(deltaY) < 0.0002) return
      flyRef.current = null
      controls.enabled = true
      const spherical = new THREE.Spherical().setFromVector3(camera.position)
      spherical.theta -= THREE.MathUtils.clamp(deltaX, -0.05, 0.05) * 3.6
      spherical.phi = THREE.MathUtils.clamp(
        spherical.phi - THREE.MathUtils.clamp(deltaY, -0.05, 0.05) * 2.4,
        0.32,
        Math.PI - 0.32,
      )
      camera.position.setFromSpherical(spherical)
      camera.lookAt(0, 0, 0)
      controls.update()
    },
    zoomBy(delta) {
      const camera = cameraRef.current
      const controls = controlsRef.current
      if (!camera || !controls || Math.abs(delta) < 0.001) return
      flyRef.current = null
      controls.enabled = true
      const distance = THREE.MathUtils.clamp(
        camera.position.length() + THREE.MathUtils.clamp(delta, -0.12, 0.12),
        MIN_DISTANCE,
        MAX_DISTANCE,
      )
      camera.position.setLength(distance)
      camera.lookAt(0, 0, 0)
      controls.update()
    },
    pickCity(normalizedX, normalizedY) {
      const pointerX = normalizedX * window.innerWidth
      const pointerY = normalizedY * window.innerHeight
      let nearest: City | null = null
      let nearestDistance = 62

      markerPositions.current.forEach((marker) => {
        if (!marker.visible) return
        const distance = Math.hypot(marker.x - pointerX, marker.y - pointerY)
        if (distance < nearestDistance) {
          nearest = marker.city
          nearestDistance = distance
        }
      })
      return nearest
    },
  }), [])

  useEffect(() => {
    flyRef.current = null
    const camera = cameraRef.current
    if (!camera) return

    const startPosition = camera.position.clone()
    const endPosition = locationToVector(selectedCity.lat, selectedCity.lon, focusDistance)
    const startDirection = startPosition.clone().normalize()
    const endDirection = endPosition.clone().normalize()
    const rotation = new THREE.Quaternion().setFromUnitVectors(startDirection, endDirection)

    flyRef.current = {
      startedAt: performance.now(),
      startPosition,
      endPosition,
      startDirection,
      rotation,
    }
  }, [selectedCity, focusDistance])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let active = true
    let animationFrame = 0
    let renderer: THREE.WebGLRenderer

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglError(true)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.setAttribute('aria-label', '可拖动旋转和缩放的三维地球')
    container.prepend(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    )
    camera.position.set(0, 0.18, 5.45)
    cameraRef.current = camera

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.enablePan = false
    controls.minDistance = MIN_DISTANCE
    controls.maxDistance = MAX_DISTANCE
    controls.rotateSpeed = 0.5
    controls.zoomSpeed = 0.75
    controls.addEventListener('start', () => {
      flyRef.current = null
      controls.enabled = true
    })
    controlsRef.current = controls

    scene.add(new THREE.AmbientLight(0x6c86a8, 0.46))
    const sunlight = new THREE.DirectionalLight(0xf6f9ff, 3.0)
    sunlight.position.set(5.2, 1.8, 3.2)
    scene.add(sunlight)
    const rimLight = new THREE.DirectionalLight(0x2f7dff, 1.55)
    rimLight.position.set(-4.2, -0.4, -2.4)
    scene.add(rimLight)

    const textureLoader = new THREE.TextureLoader()
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy()
    const dayTexture = textureLoader.load('/textures/earth-day-4k.jpg', () => {
      if (active) setLoaded(true)
    })
    const normalTexture = textureLoader.load('/textures/earth-normal.jpg')
    const specularTexture = textureLoader.load('/textures/earth-water-4k.png')
    const cloudTexture = textureLoader.load('/textures/earth-clouds-4k.png')
    const lightsTexture = textureLoader.load('/textures/earth-lights.png')
    dayTexture.colorSpace = THREE.SRGBColorSpace
    lightsTexture.colorSpace = THREE.SRGBColorSpace
    cloudTexture.colorSpace = THREE.SRGBColorSpace
    ;[dayTexture, normalTexture, specularTexture, cloudTexture, lightsTexture].forEach((texture) => {
      texture.anisotropy = maxAnisotropy
    })

    const earthGeometry = new THREE.SphereGeometry(EARTH_RADIUS, 160, 160)
    const earthMaterial = new THREE.MeshPhongMaterial({
      map: dayTexture,
      normalMap: normalTexture,
      normalScale: new THREE.Vector2(0.85, 0.85),
      specularMap: specularTexture,
      specular: new THREE.Color(0x6f9fc4),
      shininess: 24,
      emissiveMap: lightsTexture,
      emissive: new THREE.Color(0x9dc6ef),
      emissiveIntensity: 0.34,
      transparent: true,
    })
    const earth = new THREE.Mesh(earthGeometry, earthMaterial)
    earth.rotation.y = -Math.PI / 2
    scene.add(earth)

    // 极淡的经纬网格，只留一点仪表盘暗示
    const graticulePoints: number[] = []
    const graticuleRadius = EARTH_RADIUS * 1.004
    const ringSegments = 128
    for (let lat = -75; lat <= 75; lat += 15) {
      const phi = THREE.MathUtils.degToRad(lat)
      const y = Math.sin(phi) * graticuleRadius
      const radius = Math.cos(phi) * graticuleRadius
      for (let index = 0; index < ringSegments; index += 1) {
        const start = (index / ringSegments) * Math.PI * 2
        const end = ((index + 1) / ringSegments) * Math.PI * 2
        graticulePoints.push(
          Math.cos(start) * radius, y, Math.sin(start) * radius,
          Math.cos(end) * radius, y, Math.sin(end) * radius,
        )
      }
    }
    for (let lon = 0; lon < 360; lon += 15) {
      const theta = THREE.MathUtils.degToRad(lon)
      for (let index = 0; index < 64; index += 1) {
        const start = (index / 64) * Math.PI
        const end = ((index + 1) / 64) * Math.PI
        graticulePoints.push(
          Math.sin(start) * Math.cos(theta) * graticuleRadius,
          Math.cos(start) * graticuleRadius,
          Math.sin(start) * Math.sin(theta) * graticuleRadius,
          Math.sin(end) * Math.cos(theta) * graticuleRadius,
          Math.cos(end) * graticuleRadius,
          Math.sin(end) * Math.sin(theta) * graticuleRadius,
        )
      }
    }
    const graticuleGeometry = new THREE.BufferGeometry()
    graticuleGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(graticulePoints, 3),
    )
    const graticuleMaterial = new THREE.LineBasicMaterial({
      color: 0x5fb8e6,
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const graticule = new THREE.LineSegments(graticuleGeometry, graticuleMaterial)
    earth.add(graticule)

    const cloudMaterial = new THREE.MeshLambertMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    })
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.012, 128, 128),
      cloudMaterial,
    )
    scene.add(clouds)

    const sunDirection = sunlight.position.clone().normalize()
    const atmosphereMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1 },
        uSunDir: { value: sunDirection },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uSunDir;
        varying vec3 vNormal;
        varying vec3 vWorldNormal;
        void main() {
          float rim = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.4);
          float sun = smoothstep(-0.5, 0.85, dot(normalize(vWorldNormal), normalize(uSunDir)));
          vec3 color = mix(vec3(0.02, 0.12, 0.45), vec3(0.18, 0.52, 1.0), sun);
          gl_FragColor = vec4(color, 1.0) * rim * uOpacity * (0.35 + sun * 0.95);
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    })
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.075, 128, 128),
      atmosphereMaterial,
    )
    scene.add(atmosphere)

    // 贴地的一层薄雾，让边缘更立体
    const innerAtmosphereMaterial = atmosphereMaterial.clone()
    innerAtmosphereMaterial.uniforms.uOpacity.value = 0.5
    const innerAtmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.018, 96, 96),
      innerAtmosphereMaterial,
    )
    scene.add(innerAtmosphere)

    // 太阳位置跟随真实时间
    const applySunPosition = () => {
      const direction = getSunDirection(new Date())
      sunlight.position.copy(direction).multiplyScalar(14)
      atmosphereMaterial.uniforms.uSunDir.value.copy(direction)
      innerAtmosphereMaterial.uniforms.uSunDir.value.copy(direction)
    }
    applySunPosition()
    const sunTimer = window.setInterval(applySunPosition, 60000)

    // 地球周围的轨道环，填补粒子出现前的空白
    const orbitGroup = new THREE.Group()
    const orbitLines: { material: THREE.LineBasicMaterial; base: number }[] = []
    const orbitSatellites: { mesh: THREE.Mesh; radius: number; speed: number; angle: number }[] = []

    const addOrbit = (radius: number, tiltX: number, tiltY: number, opacity: number, speed: number) => {
      const points: THREE.Vector3[] = []
      const segments = 192
      for (let index = 0; index < segments; index += 1) {
        const angle = (index / segments) * Math.PI * 2
        points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius))
      }
      const lineMaterial = new THREE.LineBasicMaterial({
        color: 0x66aede,
        transparent: true,
        opacity,
        depthWrite: false,
      })
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), lineMaterial)
      ring.rotation.x = tiltX
      ring.rotation.y = tiltY
      orbitGroup.add(ring)
      orbitLines.push({ material: lineMaterial, base: opacity })

      const satellite = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0xbfe6ff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      ring.add(satellite)
      orbitSatellites.push({ mesh: satellite, radius, speed, angle: Math.random() * Math.PI * 2 })
    }

    addOrbit(EARTH_RADIUS * 1.22, THREE.MathUtils.degToRad(76), THREE.MathUtils.degToRad(-14), 0.18, 0.0028)
    addOrbit(EARTH_RADIUS * 1.4, THREE.MathUtils.degToRad(104), THREE.MathUtils.degToRad(26), 0.1, -0.002)

    scene.add(orbitGroup)

    // 稀疏的星空：三层大小与亮度，避免密集噪点感
    const starTexture = createStarTexture()
    const starField = new THREE.Group()
    const starLayers = [
      { count: 1600, size: 0.34, opacity: 0.9, inner: 26, outer: 46 },
      { count: 500, size: 0.5, opacity: 0.95, inner: 26, outer: 46 },
      { count: 160, size: 0.72, opacity: 1, inner: 28, outer: 46 },
    ]
    const starColor = new THREE.Color()
    starLayers.forEach(({ count, size, opacity, inner, outer }) => {
      const positions = new Float32Array(count * 3)
      const colors = new Float32Array(count * 3)
      for (let index = 0; index < count; index += 1) {
        const radius = inner + (outer - inner) * Math.cbrt(Math.random())
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        positions[index * 3] = radius * Math.sin(phi) * Math.cos(theta)
        positions[index * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
        positions[index * 3 + 2] = radius * Math.cos(phi)

        starColor.setHSL(0.58, 0.12 + Math.random() * 0.18, 0.78 + Math.random() * 0.22)
        colors[index * 3] = starColor.r
        colors[index * 3 + 1] = starColor.g
        colors[index * 3 + 2] = starColor.b
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      starField.add(new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          map: starTexture,
          size,
          vertexColors: true,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          sizeAttenuation: true,
        }),
      ))
    })
    scene.add(starField)

    const orbitPoints: THREE.Vector3[] = []
    for (let index = 0; index <= 180; index += 1) {
      const angle = (index / 180) * Math.PI * 2
      orbitPoints.push(new THREE.Vector3(Math.cos(angle) * 1.94, Math.sin(angle) * 1.94, 0))
    }
    const orbit = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(orbitPoints),
      new THREE.LineBasicMaterial({ color: 0x4b8ecd, transparent: true, opacity: 0.14 }),
    )
    orbit.rotation.set(1.18, 0.18, -0.32)
    scene.add(orbit)

    // 缩放极限时的粒子态：与地球表面一一对应的点云
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3)
    const particleScatter = new Float32Array(PARTICLE_COUNT * 3)
    const particleColors = new Float32Array(PARTICLE_COUNT * 3)
    const particleSizes = new Float32Array(PARTICLE_COUNT)
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    const coolColor = new THREE.Color('#2f7fbf')
    const warmColor = new THREE.Color('#dcf3ff')
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const y = 1 - (index / (PARTICLE_COUNT - 1)) * 2
      const ring = Math.sqrt(Math.max(1 - y * y, 0))
      const theta = goldenAngle * index
      const x = Math.cos(theta) * ring
      const z = Math.sin(theta) * ring
      particlePositions[index * 3] = x * EARTH_RADIUS * 1.004
      particlePositions[index * 3 + 1] = y * EARTH_RADIUS * 1.004
      particlePositions[index * 3 + 2] = z * EARTH_RADIUS * 1.004
      const spread = 2.2 + Math.random() * 2.6
      particleScatter[index * 3] = x * spread + (Math.random() - 0.5) * 1.3
      particleScatter[index * 3 + 1] = y * spread + (Math.random() - 0.5) * 1.3
      particleScatter[index * 3 + 2] = z * spread + (Math.random() - 0.5) * 1.3
      const tone = coolColor.clone().lerp(warmColor, Math.random() * Math.random())
      particleColors[index * 3] = tone.r
      particleColors[index * 3 + 1] = tone.g
      particleColors[index * 3 + 2] = tone.b
      particleSizes[index] = 0.9 + Math.random() * 1.8
    }
    const particleGeometry = new THREE.BufferGeometry()
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    particleGeometry.setAttribute('aScatter', new THREE.BufferAttribute(particleScatter, 3))
    particleGeometry.setAttribute('aColor', new THREE.BufferAttribute(particleColors, 3))
    particleGeometry.setAttribute('aSize', new THREE.BufferAttribute(particleSizes, 1))

    const particleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uDispersion: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
      },
      vertexShader: `
        attribute vec3 aScatter;
        attribute vec3 aColor;
        attribute float aSize;
        uniform float uDispersion;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vFade;
        void main() {
          vec3 mixed = mix(position, aScatter, uDispersion);
          vec4 viewPosition = modelViewMatrix * vec4(mixed, 1.0);
          gl_PointSize = aSize * uPixelRatio * (30.0 / max(-viewPosition.z, 0.1));
          gl_Position = projectionMatrix * viewPosition;
          vColor = aColor;
          vFade = smoothstep(0.05, 0.55, uDispersion);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vFade;
        void main() {
          vec2 offset = gl_PointCoord - vec2(0.5);
          float falloff = 1.0 - clamp(length(offset) * 2.0, 0.0, 1.0);
          if (falloff <= 0.0) discard;
          gl_FragColor = vec4(vColor, falloff * falloff * vFade * 0.9);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    const particles = new THREE.Points(particleGeometry, particleMaterial)
    particles.frustumCulled = false
    scene.add(particles)

    // 沉浸模式的音频星环：两圈星尘沿着轨道分布，重音时整体向外扩散
    const audioRings: THREE.Points[] = []
    const ringSpecs = [
      { radius: EARTH_RADIUS * 1.24, tiltX: 14, tiltZ: -76, count: 780, size: 0.013 },
      { radius: EARTH_RADIUS * 1.42, tiltX: -26, tiltZ: 104, count: 520, size: 0.011 },
    ]
    ringSpecs.forEach((spec) => {
      const positions = new Float32Array(spec.count * 3)
      for (let i = 0; i < spec.count; i += 1) {
        const angle = Math.random() * Math.PI * 2
        const jitter = 1 + (Math.random() - 0.5) * 0.04
        positions[i * 3] = Math.cos(angle) * spec.radius * jitter
        positions[i * 3 + 1] = (Math.random() - 0.5) * 0.022
        positions[i * 3 + 2] = Math.sin(angle) * spec.radius * jitter
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      const material = new THREE.PointsMaterial({
        color: ringColorRef.current,
        size: spec.size,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      })
      const ring = new THREE.Points(geometry, material)
      ring.rotation.x = THREE.MathUtils.degToRad(spec.tiltX)
      ring.rotation.z = THREE.MathUtils.degToRad(spec.tiltZ)
      scene.add(ring)
      audioRings.push(ring)
    })
    ringsRef.current = audioRings

    const localPositions = new Map(
      cities.map((city) => [city.id, locationToVector(city.lat, city.lon, EARTH_RADIUS * 1.035)]),
    )
    const projected = new THREE.Vector3()
    const cameraDirection = new THREE.Vector3()
    let stageRect = container.getBoundingClientRect()
    let dispersion = 0

    const resize = () => {
      const width = container.clientWidth
      const height = container.clientHeight
      if (!width || !height) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      stageRect = container.getBoundingClientRect()
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)

    const render = (time: number) => {
      if (!active) return
      animationFrame = requestAnimationFrame(render)
      // 沉浸模式：镜头绕地轴缓慢自转，形成地球自转的观感
      if (spinRef.current && !flyRef.current) {
        const spin = new THREE.Spherical().setFromVector3(camera.position)
        spin.theta -= 0.0011
        camera.position.setFromSpherical(spin)
        camera.lookAt(0, 0, 0)
      }

      // 音频星环（audioRings 在前面的场景搭建中已创建）：
      // 亮度跟随低频能量，重音时整体向外推开再回落
      updateAudioLevel(performance.now())
      const audio = getAudioState()
      const ringTarget = spinRef.current ? 0.26 + audio.energy * 0.55 : 0
      const ringScale = 1 + audio.pulse * 0.055
      for (let i = 0; i < audioRings.length; i += 1) {
        const ring = audioRings[i]
        const ringMaterial = ring.material as THREE.PointsMaterial
        ringMaterial.opacity += (ringTarget - ringMaterial.opacity) * 0.1
        ring.scale.setScalar(ringScale)
        ring.rotation.y += 0.0004
      }
      clouds.rotation.y = -Math.PI / 2 + time * 0.000007
      starField.rotation.y = time * 0.0000015

      const targetDispersion = THREE.MathUtils.smoothstep(
        camera.position.length(),
        DISPERSE_START,
        MAX_DISTANCE,
      )
      dispersion += (targetDispersion - dispersion) * 0.1
      particleMaterial.uniforms.uDispersion.value = dispersion

      // 拉近到一定程度后显示全部城市中文标签，拉远只保留光点
      const zoomDistance = camera.position.distanceTo(controls.target)
      markerLayerRef.current?.classList.toggle('is-zoomed', zoomDistance < 4.2)
      // 地球散成粒子后，外围浮现国家数据环
      countryRingRef.current?.classList.toggle('is-visible', dispersion > 0.55)
      earthMaterial.opacity = 1 - dispersion * 0.97
      cloudMaterial.opacity = 0.3 * (1 - dispersion)
      atmosphereMaterial.uniforms.uOpacity.value = 1 - dispersion
      innerAtmosphereMaterial.uniforms.uOpacity.value = 0.4 * (1 - dispersion)
      particles.rotation.y = time * 0.000035

      // 轨道环随地球一起转动，散开成粒子时淡出
      const orbitFade = Math.max(0, 1 - dispersion / 0.5)
      orbitGroup.visible = orbitFade > 0.01
      orbitGroup.rotation.y = time * 0.000006
      orbitLines.forEach((item) => {
        item.material.opacity = item.base * orbitFade
      })
      orbitSatellites.forEach((item) => {
        item.angle += item.speed
        item.mesh.position.set(Math.cos(item.angle) * item.radius, 0, Math.sin(item.angle) * item.radius)
        ;(item.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * orbitFade
      })

      const fly = flyRef.current
      if (fly) {
        const progress = Math.min((time - fly.startedAt) / 1550, 1)
        const eased = progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2
        const partialRotation = new THREE.Quaternion().slerp(fly.rotation, eased)
        const direction = fly.startDirection.clone().applyQuaternion(partialRotation)
        const distance = THREE.MathUtils.lerp(
          fly.startPosition.length(),
          fly.endPosition.length(),
          eased,
        )
        camera.position.copy(direction.multiplyScalar(distance))
        camera.lookAt(0, 0, 0)
        if (progress === 1) {
          flyRef.current = null
          controls.enabled = true
        }
      }

      controls.update()
      cameraDirection.copy(camera.position).normalize()
      const nextPositions: MarkerPosition[] = []

      cities.forEach((city) => {
        const element = markerRefs.current.get(city.id)
        const localPosition = localPositions.get(city.id)
        if (!element || !localPosition) return
        projected.copy(localPosition).project(camera)
        const x = (projected.x * 0.5 + 0.5) * stageRect.width
        const y = (-projected.y * 0.5 + 0.5) * stageRect.height
        const visible = dispersion < 0.32
          && localPosition.clone().normalize().dot(cameraDirection) > 0.08
          && projected.z < 1
        element.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
        element.style.opacity = visible ? '1' : '0'
        element.style.pointerEvents = visible ? 'auto' : 'none'
        element.dataset.side = x > stageRect.width - 145 ? 'left' : 'right'
        nextPositions.push({
          city,
          x: stageRect.left + x,
          y: stageRect.top + y,
          visible,
        })
      })
      markerPositions.current = nextPositions
      renderer.render(scene, camera)
    }
    animationFrame = requestAnimationFrame(render)

    return () => {
      active = false
      cancelAnimationFrame(animationFrame)
      window.clearInterval(sunTimer)
      resizeObserver.disconnect()
      controls.dispose()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      ;[dayTexture, normalTexture, specularTexture, cloudTexture, lightsTexture].forEach((texture) => {
        texture.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
      cameraRef.current = null
      controlsRef.current = null
    }
  }, [])

  return (
    <div className="globe-component">
      <div ref={containerRef} className="globe-canvas" />
      <div className="country-ring" ref={countryRingRef} aria-hidden="true">
        <div className="country-orbit is-outer">
          {OUTER_COUNTRIES.map((name, index) => (
            <div
              className="country-orbit-item"
              key={name}
              style={{ '--angle': `${(360 / OUTER_COUNTRIES.length) * index}deg` } as CSSProperties}
            >
              <span>{name}</span>
            </div>
          ))}
        </div>
        <div className="country-orbit is-inner">
          {INNER_COUNTRIES.map((name, index) => (
            <div
              className="country-orbit-item"
              key={name}
              style={{ '--angle': `${(360 / INNER_COUNTRIES.length) * index}deg` } as CSSProperties}
            >
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>
      {!loaded && !webglError && (
        <div className="globe-loading">
          <span className="loading-orbit" />
          <span>INITIALIZING EARTH</span>
        </div>
      )}
      {webglError && (
        <div className="globe-loading">当前浏览器无法启动 WebGL，请启用硬件加速后重试。</div>
      )}
      <div className="marker-layer" aria-label="地球城市标记" ref={markerLayerRef}>
        {cities.map((city) => (
          <button
            key={city.id}
            ref={(element) => {
              if (element) markerRefs.current.set(city.id, element)
              else markerRefs.current.delete(city.id)
            }}
            type="button"
            className={`map-marker ${selectedCity.id === city.id ? 'is-selected' : ''} ${pointedCity?.id === city.id ? 'is-pointed' : ''}`}
            onClick={() => onSelect(city)}
            aria-label={`探索${city.chineseName}`}
            tabIndex={selectedCity.id === city.id || pointedCity?.id === city.id ? 0 : -1}
          >
            <span className="marker-target">
              <span className="marker-core" />
            </span>
            <span className="marker-label">
              <span>{city.chineseName}</span>
              <small>{city.countryCode}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
})

export default Globe
