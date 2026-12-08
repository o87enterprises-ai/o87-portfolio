import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { HH, R, isMobile, isModest, prefersReduced } from '../../config'
import { HAZE, ceilTexture, floorTexture } from '../../lib/textures'

const SIZE = (R + 4) * 2   // the square's corners sit outside the wall, where they cannot be seen

/** The seabed, laid across the whole floor. Each cell shows the lower half of the clip, mirrored cell to cell, so it runs on in every
 *  direction without a seam. The unflipped cell has its lower-left corner at (ox, oy) in the plane's own units (x right, y ahead). */
function seabed(cw: number, ch: number, ox: number, oy: number, vMax: number) {
  const pos: number[] = [], uv: number[] = []
  for (let i = -1; i <= 1; i++) for (let j = -3; j <= 3; j++) {
    const x0 = ox + i * cw, y0 = oy + j * ch
    const fu = Math.abs(i) % 2, fv = Math.abs(j) % 2
    const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [x0 + a * cw, y0 + b * ch, fu ? 1 - a : a, (fv ? 1 - b : b) * vMax])
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(c[k][0], c[k][1], 0); uv.push(c[k][2], c[k][3]) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return geo
}

/** A looping muted clip as a texture; null until it can play, so the drawn texture stands in on slow devices. */
function useVideo(name: string, playing: boolean, rate = 1) {
  const video = useMemo(() => {
    const v = document.createElement('video')
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'
    v.defaultPlaybackRate = v.playbackRate = rate
    v.src = `assets/video/${name}${isMobile() || isModest() ? '-lite' : ''}.mp4`
    return v
  }, [name, rate])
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

/** A submerged observer. The lit seabed is the lower half of the clip, tiled over the whole floor (cells 2400 wide, the clip's own proportions,
 *  the first one starting just ahead of the viewer); the rippling surface is the upper part of the same shot, seen overhead,
 *  and runs 30% faster. The walls are a mosaic of three deep-sea scenes. */
const SEABED_W = 2400
const SEABED_H = SEABED_W * 540 / 1920   // the seabed clip is the lower half of the original frame, 1920 x 540
const SEABED_FROM = 100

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

type Props = { video: THREE.VideoTexture | null; y: number; face: 1 | -1; rimAt: number; fallback: () => THREE.Texture }
function Surface({ video, y, face, rimAt, fallback }: Props) {
  const drawn = useMemo(() => fallback(), [fallback])
  const rim = useMemo(() => rimTexture(rimAt), [rimAt])
  const geo = useMemo(() => seabed(SEABED_W, SEABED_H, -SEABED_W / 2, SEABED_FROM, 1), [])
  const plain = useMemo(() => new THREE.PlaneGeometry(SIZE, SIZE), [])
  useEffect(() => () => { drawn.dispose(); rim.dispose(); geo.dispose(); plain.dispose() }, [drawn, rim, geo, plain])
  const turn = useRef<THREE.Group>(null)
  useFrame(({ camera }) => { if (turn.current) turn.current.rotation.y = camera.rotation.y })   // turns with the viewer, so it looks still
  return (
    <group ref={turn}>
    <group position={[0, y, 0]} rotation={[(-Math.PI / 2) * face, 0, 0]}>
      <mesh geometry={video ? geo : plain}>
        <meshBasicMaterial key={video ? 'video' : 'drawn'} map={video ?? drawn} />
      </mesh>
      <mesh geometry={plain} position={[0, 0, 0.8]}>
        <meshBasicMaterial map={rim} transparent depthWrite={false} />
      </mesh>
    </group>
    </group>
  )
}

/** A dome round the viewer's head. The water's surface, seen from below, is projected like an endless flat sky and fades out above the paintings. */
function domeGeometry() {
  const geo = new THREE.SphereGeometry(500, 96, 40, 0, Math.PI * 2, 0, THREE.MathUtils.degToRad(80))
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv') as THREE.BufferAttribute
  const fade = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 500, y = pos.getY(i) / 500, z = pos.getZ(i) / 500, k = 0.4 / (y + 0.35)
    uv.setXY(i, 0.22 + x * k * 0.5, 0.556 - z * k * 1.98)   // the surface clip is 1920 x 486, so v runs 3.95x faster than u
    fade.fill(THREE.MathUtils.smoothstep(THREE.MathUtils.radToDeg(Math.asin(y)), 11, 24), i * 3, i * 3 + 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(fade, 3))
  return geo
}

/** Overhead: the underside of the water, carried with the viewer so it holds still. A drawn star ceiling stands in until it loads. */
function Sky({ video, visible }: { video: THREE.VideoTexture | null; visible: boolean }) {
  const drawn = useMemo(() => ceilTexture(), [])
  const geo = useMemo(() => domeGeometry(), [])
  const dome = useRef<THREE.Mesh>(null)
  useEffect(() => () => { drawn.dispose(); geo.dispose() }, [drawn, geo])
  useFrame(({ camera }) => { dome.current?.position.copy(camera.position); if (dome.current) dome.current.rotation.y = camera.rotation.y })
  return (
    <>
      <mesh position={[0, HH, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 4, 128]} />
        <meshBasicMaterial key={video ? 'haze' : 'drawn'} map={video ? null : drawn} color={video ? `rgb(${HAZE})` : '#ffffff'} />
      </mesh>
      {video && (
        <mesh ref={dome} geometry={geo} renderOrder={3} visible={visible} frustumCulled={false}>
          <meshBasicMaterial map={video} color="#5d8199" vertexColors side={THREE.BackSide} transparent blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} />
        </mesh>
      )}
    </>
  )
}

/** The walls: three deep-sea scenes (jellyfish and glowing flora, squid, octopus) fused with soft fades, repeated three times round the room.
 *  Each scene slowly dissolves into a related one. A dark water gradient melts the top and bottom edges into the sky and the floor. */
function SeaWall({ video }: { video: THREE.VideoTexture | null }) {
  const fade = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256
    const g = c.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 256)
    const stops: [number, number][] = [[0, 1], [0.1, 0.8], [0.3, 0], [0.7, 0], [0.9, 0.8], [1, 1]]
    stops.forEach(([at, a]) => gr.addColorStop(at, `rgba(${HAZE},${a})`))
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => { if (video) { video.wrapS = THREE.RepeatWrapping; video.repeat.set(3, 1) } }, [video])
  useEffect(() => () => fade.dispose(), [fade])
  return (
    <>
      <mesh position={[0, HH / 2, 0]}>
        <cylinderGeometry args={[R, R, HH, 160, 1, true]} />
        <meshBasicMaterial key={video ? 'video' : 'plain'} map={video} color={video ? '#b4c4d0' : `rgb(${HAZE})`} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, HH / 2, 0]} renderOrder={1}>
        <cylinderGeometry args={[R - 1, R - 1, HH, 160, 1, true]} />
        <meshBasicMaterial map={fade} side={THREE.BackSide} transparent depthWrite={false} />
      </mesh>
    </>
  )
}

/** One shot, three views: the lit seabed underfoot, the water's surface overhead and the deep-sea mosaic all round, as seen by an observer
 *  deep under the sea (clips from Pixabay). Every clip plays forward then back, so it loops without a jump. */
export function VideoSurfaces({ playing, inside }: { playing: boolean; inside: boolean }) {
  const seabedVideo = useVideo('seabed', playing)
  const surface = useVideo('surface', playing, 1.3)
  const wall = useVideo('wall', playing)
  useEffect(() => { if (surface) surface.wrapS = surface.wrapT = THREE.MirroredRepeatWrapping }, [surface])
  return (
    <>
      <SeaWall video={wall} />
      <Surface video={seabedVideo} y={0} face={1} rimAt={0.72} fallback={floorTexture} />
      <Sky video={surface} visible={!inside} />
    </>
  )
}
