import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAppStore } from '../../stores/app-store'
import { useMinimizeAnimation } from '../../hooks/useMinimizeAnimation'
import { useFitWindowToViewport } from '../../hooks/useFitWindowToViewport'
import { TrafficLights } from '../../components/TrafficLights'
import { WINDOW_SHADOW } from '../../styles/window-shadow'
import { MENU_BAR_H, DOCK_H, MOBILE_BREAKPOINT, TITLE_BAR_BG } from '../../constants/window-chrome'

/**
 * Contact card.
 *
 * Deliberately the simplest window on the desktop: fixed size, no resize
 * handles, no fullscreen. Everything else here is a convincing app, which is
 * the point of the site; this one exists so a visitor who wants to reach
 * Emily can do it in one click from the dock instead of finding the LinkedIn
 * chip inside Arc's sidebar. Dragging and minimizing still work so it behaves
 * like the other windows rather than like a modal bolted on top.
 */

const EMAIL = 'emilyhlouie@gmail.com'

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const CARD_W = 360
const CARD_H = 380

function initialRect(): Rect {
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (vw < MOBILE_BREAKPOINT) {
    const w = Math.min(CARD_W, vw - 24)
    const h = Math.min(CARD_H, vh - MENU_BAR_H - DOCK_H - 24)
    return { x: (vw - w) / 2, y: MENU_BAR_H + 16, w, h }
  }
  // Offset from dead centre so it doesn't sit exactly on top of whatever
  // window is already open behind it.
  return {
    x: Math.round(vw / 2 - CARD_W / 2) - 40,
    y: Math.round(vh / 2 - CARD_H / 2) - 20,
    w: CARD_W,
    h: CARD_H,
  }
}

function clampMove(r: Rect): Rect {
  const vw = window.innerWidth
  let { x, y } = r
  // Keep a grabbable strip of the title bar on screen in every direction.
  x = Math.min(Math.max(x, -r.w + 80), vw - 80)
  y = Math.min(Math.max(y, MENU_BAR_H), window.innerHeight - 40)
  return { ...r, x, y }
}

function LinkRow({ label, value, href }: { label: string; value: string; href: string }) {
  const external = !href.startsWith('mailto:')
  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      className="flex items-baseline justify-between gap-3 rounded-lg px-3 py-2 no-underline transition-colors hover:bg-white/[0.06]"
      style={{ color: 'inherit' }}
    >
      <span className="shrink-0 text-[12px]" style={{ color: 'rgba(255,255,255,0.45)' }}>
        {label}
      </span>
      <span className="truncate text-[13px]" style={{ color: '#4DA3FF' }}>
        {value}
      </span>
    </a>
  )
}

export function ContactWindow({ onFocus, zIndex }: { onFocus: () => void; zIndex: number }) {
  const closeApp = useAppStore((s) => s.closeApp)

  const [rect, setRect] = useState<Rect>(initialRect)
  const [dragging, setDragging] = useState(false)
  const [copied, setCopied] = useState(false)

  const rectRef = useRef<Rect>(rect)
  const windowRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ startX: number; startY: number; startRect: Rect } | null>(null)

  useLayoutEffect(() => {
    rectRef.current = rect
  }, [rect])

  useFitWindowToViewport(setRect, {
    menuBarH: MENU_BAR_H,
    dockH: DOCK_H,
    minW: 260,
    minH: 280,
  })

  const handleClose = useCallback(() => closeApp('contact'), [closeApp])
  const { outerRef, handleMinimize } = useMinimizeAnimation('contact', rectRef, windowRef)

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      e.stopPropagation()
      onFocus()
      dragRef.current = { startX: e.clientX, startY: e.clientY, startRect: { ...rectRef.current } }
      setDragging(true)
    },
    [onFocus],
  )

  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return
      const { startX, startY, startRect } = dragRef.current
      setRect(clampMove({ ...startRect, x: startRect.x + (e.clientX - startX), y: startRect.y + (e.clientY - startY) }))
    }
    const onUp = () => {
      dragRef.current = null
      setDragging(false)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging])

  const copyEmail = useCallback(() => {
    // Clipboard API is unavailable over plain http and in some embedded
    // webviews; the mailto link above is the path that always works, so a
    // failed copy just leaves the button label alone.
    navigator.clipboard?.writeText(EMAIL).then(
      () => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      },
      () => {},
    )
  }, [])

  return (
    <div
      ref={outerRef}
      className="absolute"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        zIndex,
        userSelect: dragging ? 'none' : undefined,
      }}
      onPointerDown={onFocus}
    >
      <div
        ref={windowRef}
        className="relative flex h-full w-full flex-col overflow-hidden"
        style={{ borderRadius: 18, background: '#1E1E1E', boxShadow: WINDOW_SHADOW }}
      >
        <div
          className="flex shrink-0 items-center px-3"
          style={{ height: 38, background: TITLE_BAR_BG, touchAction: 'none' }}
          onPointerDown={startDrag}
        >
          <TrafficLights onClose={handleClose} onMinimize={handleMinimize} />
          <span
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[13px] font-medium"
            style={{ color: 'rgba(255,255,255,0.75)' }}
          >
            Contact
          </span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
          <div>
            <h1 className="text-[17px] font-semibold" style={{ color: '#F5F5F5' }}>
              Emily Louie
            </h1>
            <p className="mt-0.5 text-[13px]" style={{ color: 'rgba(255,255,255,0.5)' }}>
              Product Designer, Roblox
            </p>
          </div>

          <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)' }}>
            I design for Roblox Build, empowering users to be game creators with words and text.
            The fastest way to reach me is email.
          </p>

          <div className="flex flex-col">
            <LinkRow label="Email" value={EMAIL} href={`mailto:${EMAIL}`} />
            <LinkRow label="LinkedIn" value="emilyhlouie" href="https://www.linkedin.com/in/emilyhlouie/" />
            <LinkRow label="GitHub" value="emuhlez" href="https://github.com/emuhlez" />
          </div>

          <button
            type="button"
            onClick={copyEmail}
            className="mt-auto w-full rounded-lg py-2 text-[13px] font-medium transition-colors"
            style={{
              background: copied ? 'rgba(77,163,255,0.18)' : 'rgba(255,255,255,0.08)',
              color: copied ? '#4DA3FF' : 'rgba(255,255,255,0.8)',
            }}
          >
            {copied ? 'Copied' : 'Copy email address'}
          </button>
        </div>
      </div>
    </div>
  )
}
