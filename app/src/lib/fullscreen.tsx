import { useEffect, useState } from 'react'

/** Whether the business card has its page expanded (it outlives one project, so the next one opens already expanded). */
let cardFull = false

/** On the business card the card page does the expanding (it already has a full-page mode, which also works on phones); anywhere else the whole page goes full screen, so the tour's own controls and the way back stay on screen. */
const inCard = () => { try { return window.parent !== window && document.documentElement.classList.contains('in-card') } catch { return false } }
export const canFullScreen = () => !!document.documentElement.requestFullscreen || inCard()
const isFull = () => cardFull || !!document.fullscreenElement

export function toggleFullScreen() {
  if (inCard()) { cardFull = !cardFull; window.parent.postMessage({ source: 'o87-portfolio', type: 'fullscreen', on: cardFull }, location.origin); window.dispatchEvent(new Event('o87:fs')); return }
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}

/** Current full-screen state, kept in step with the browser and with the card page. */
export function useFullScreen() {
  const [full, setFull] = useState(isFull)
  useEffect(() => {
    const sync = () => setFull(isFull())
    const card = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.source === 'o87-card' && e.data.type === 'full-state') { cardFull = !!e.data.on; sync() } }
    window.addEventListener('message', card); window.addEventListener('o87:fs', sync); document.addEventListener('fullscreenchange', sync)
    sync()
    return () => { window.removeEventListener('message', card); window.removeEventListener('o87:fs', sync); document.removeEventListener('fullscreenchange', sync) }
  }, [])
  return full
}

export function FullScreenButton({ className = 'viewer__fs' }: { className?: string }) {
  const full = useFullScreen()
  if (!canFullScreen()) return null
  return (
    <button type="button" className={className} onClick={toggleFullScreen} aria-label={full ? 'Exit full screen' : 'Expand to full screen'} title={full ? 'Exit full screen' : 'Full screen'}>
      {full ? '⤡ Exit full screen' : '⤢ Full screen'}
    </button>
  )
}