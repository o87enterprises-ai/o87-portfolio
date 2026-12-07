import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { HH, R, isMobile, isModest, prefersReduced } from '../../config'
import { HAZE, ceilTexture, floorTexture } from '../../lib/textures'

const SIZE = (R + 4) * 2   // the square's corners sit outside the wall, where they cannot be seen

/** One square showing a window of the clip (u0, v0 from the bottom-left, w x h as fractions of the frame), shown once rather than tiled. */
function framed([u0, v0, w, h]: readonly [number, number, number, number], [sw, sh]: readonly [number, number]) {
  const geo = new THREE.PlaneGeometry(sw, sh)
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * w, v0 + uv.getY(k) * h)
  return geo
}

/** A looping muted clip as a texture; null until it can play, so the drawn texture stands in on slow devices. */
function useVideo(name: string, playing: boolean) {
  const video = useMemo(() => {
    const v = document.createElement('video')
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'
    v.src = `assets/video/${name}${isMobile() || isModest() ? '-lite' : ''}.mp4`
    return v
  }, [name])
  const [map, setMap] = useState<THREE.VideoTexture | null>(null)
  useEffect(() => {
    const t = new THREE.VideoTexture(video)
    t.colorSpace = THREE.SRGBColorSpace
    const ready = () => setMap(t)
    video.addEventListener('loadeddata', ready)
    if (video.readyState >= 2) ready()
    return () => { video.removeEventListener('loadeddata', ready); video.pause(); t.dispose(); setMap(null) }
  }, [video])
  useEffect(() => {
    if (!playing || prefersReduced()) { video.pause(); return }
    const play = () => { video.play().catch(() => { /* autoplay blocked: the next touch retries */ }) }
    play()
    window.addEventListener('pointerdown', play)
    return () => window.removeEventListener('pointerdown', play)
  }, [video, playing])
  return map
}

/** A glass-bottomed ship over the Earth. The floor is only seen ahead of the viewer, so a wide crop of the lower frame (the planet's
 *  surface and its curved limb, no sun) is laid out to start under the viewer's feet; the limb curves away ahead and the black of space melts into the wall.
 *  window = (u0, v0, w, h) of the 16:9 frame; size = the plane in world units, in the same proportions as that crop; ahead slides it forward. */
const EARTH_WINDOW = [0.38, 0, 0.62, 0.5833] as const
const EARTH_SIZE = [2270, 1200] as const
const EARTH_AHEAD = 700

/** Dark rim that melts a surface into the wall. */
function rimTexture(inner: number) {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!, gr = g.createRadialGradient(256, 256, inner * 256, 256, 256, 256)
  const stops: [number, number][] = [[0, 0], [0.3, 0.2], [0.6, 0.65], [0.85, 0.95], [0.96, 1], [1, 1]]   // eased, solid at the wall
  stops.forEach(([at, a]) => gr.addColorStop(at, `rgba(${HAZE},${a})`))
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

type Props = { name: string; y: number; face: 1 | -1; window: readonly [number, number, number, number]; size: readonly [number, number]; ahead: number; rimAt: number; fallback: () => THREE.Texture; playing: boolean }
function Surface({ name, y, face, window: crop, size, ahead, rimAt, fallback, playing }: Props) {
  const video = useVideo(name, playing)
  const drawn = useMemo(() => fallback(), [fallback])
  const rim = useMemo(() => rimTexture(rimAt), [rimAt])
  const geo = useMemo(() => framed(crop, size), [crop, size])
  const plain = useMemo(() => new THREE.PlaneGeometry(SIZE, SIZE), [])
  useEffect(() => () => { drawn.dispose(); rim.dispose(); geo.dispose(); plain.dispose() }, [drawn, rim, geo, plain])
  const turn = useRef<THREE.Group>(null)
  useFrame(({ camera }) => { if (turn.current) turn.current.rotation.y = camera.rotation.y })   // turns with the viewer, so it looks still
  return (
    <group ref={turn}>
    <group position={[0, y, 0]} rotation={[(-Math.PI / 2) * face, 0, 0]}>
      <mesh geometry={video ? geo : plain} position={[0, video ? ahead : 0, 0]}>
        <meshBasicMaterial key={video ? 'video' : 'drawn'} map={video ?? drawn} />
      </mesh>
      <mesh geometry={plain} position={[0, 0, 0.8]}>
        <meshBasicMaterial map={rim} transparent depthWrite={false} />
      </mesh>
    </group>
    </group>
  )
}

/** A dome round the viewer's head. The galaxy is projected like an endless flat sky and fades out above the paintings. */
function domeGeometry() {
  const geo = new THREE.SphereGeometry(500, 96, 40, 0, Math.PI * 2, 0, THREE.MathUtils.degToRad(80))
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv') as THREE.BufferAttribute
  const fade = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 500, y = pos.getY(i) / 500, z = pos.getZ(i) / 500, k = 0.4 / (y + 0.35)
    uv.setXY(i, 0.5 + x * k, 0.5 - z * k * (16 / 9))
    fade.fill(THREE.MathUtils.smoothstep(THREE.MathUtils.radToDeg(Math.asin(y)), 11, 24), i * 3, i * 3 + 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(fade, 3))
  return geo
}

/** Overhead: the galaxy clip, carried with the viewer so it holds still. A drawn star ceiling stands in until it loads. */
function Sky({ playing, visible }: { playing: boolean; visible: boolean }) {
  const video = useVideo('galaxy', playing)
  const drawn = useMemo(() => ceilTexture(), [])
  const geo = useMemo(() => domeGeometry(), [])
  const dome = useRef<THREE.Mesh>(null)
  useEffect(() => () => { drawn.dispose(); geo.dispose() }, [drawn, geo])
  useEffect(() => { if (video) video.wrapS = video.wrapT = THREE.MirroredRepeatWrapping }, [video])
  useFrame(({ camera }) => { dome.current?.position.copy(camera.position); if (dome.current) dome.current.rotation.y = camera.rotation.y })
  return (
    <>
      <mesh position={[0, HH, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 4, 128]} />
        <meshBasicMaterial key={video ? 'haze' : 'drawn'} map={video ? null : drawn} color={video ? `rgb(${HAZE})` : '#ffffff'} />
      </mesh>
      {video && (
        <mesh ref={dome} geometry={geo} renderOrder={3} visible={visible} frustumCulled={false}>
          <meshBasicMaterial map={video} vertexColors side={THREE.BackSide} transparent blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} />
        </mesh>
      )}
    </>
  )
}

/** Earth's horizon glowing underfoot, galaxy overhead (clips from Pixabay). The Earth clip plays forward then back, so it loops without a jump. */
export function VideoSurfaces({ playing, inside }: { playing: boolean; inside: boolean }) {
  return (
    <>
      <Surface name="earth" y={0} face={1} window={EARTH_WINDOW} size={EARTH_SIZE} ahead={EARTH_AHEAD} rimAt={0.62} fallback={floorTexture} playing={playing} />
      <Sky playing={playing} visible={!inside} />
    </>
  )
}
