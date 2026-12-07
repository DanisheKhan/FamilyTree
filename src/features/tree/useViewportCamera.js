import { useCallback, useEffect, useRef } from 'react'

function getZoomTier(scale) {
  if (scale < 0.54) return 'compact'
  if (scale > 0.92) return 'detailed'
  return 'standard'
}

function easeOutCubic(t) {
  const u = 1 - t
  return 1 - u * u * u
}

export function applyMinimapViewportAttributes(rectEl, state, containerSize, layout) {
  if (!rectEl || !layout?.width || !layout?.height) return
  if (!containerSize?.width) {
    rectEl.setAttribute('visibility', 'hidden')
    return
  }
  const mapW = 168
  const mapH = 104
  const fitScale = Math.min((mapW - 12) / layout.width, (mapH - 12) / layout.height)
  const zoom = state?.scale || 1
  rectEl.setAttribute('visibility', 'visible')
  rectEl.setAttribute('x', String(-(state?.positionX || 0) / zoom))
  rectEl.setAttribute('y', String(-(state?.positionY || 0) / zoom))
  rectEl.setAttribute('width', String(containerSize.width / zoom))
  rectEl.setAttribute('height', String(containerSize.height / zoom))
  rectEl.setAttribute('stroke-width', String(Math.max(8, 2 / fitScale)))
}

export function useViewportCamera({
  layout,
  minScale,
  maxScale,
  initialScale = 0.85,
  onInteractionBegin,
}) {
  const containerRef = useRef(null)
  const stageRef = useRef(null)
  const sceneRef = useRef(null)
  const zoomLabelRef = useRef(null)
  const minimapViewportRef = useRef(null)
  const transformStateRef = useRef({ scale: initialScale, positionX: 0, positionY: 0 })
  const containerSizeRef = useRef({ width: 0, height: 0 })
  const containerRectRef = useRef({ left: 0, top: 0 })
  const isInteractingRef = useRef(false)

  const zoomTierRef = useRef('standard')
  const zoomTierTimerRef = useRef(null)
  const interactionTimerRef = useRef(null)
  const lastPctRef = useRef(-1)

  const camRef = useRef({
    x: 0,
    y: 0,
    scale: initialScale,
    tx: 0,
    ty: 0,
    tScale: initialScale,
    mode: 'idle', // 'idle' | 'drag' | 'pinch' | 'wheel' | 'ease' | 'momentum'
    anchorX: 0,
    anchorY: 0,
    worldX: 0,
    worldY: 0,
    vx: 0,
    vy: 0,
    dirtyDrag: false,
    dragX: 0,
    dragY: 0,
    dirtyPinch: false,
    pinchX: 0,
    pinchY: 0,
    pinchScale: initialScale,
    easeDuration: 200,
    easeStartTime: 0,
    easeStartLogScale: Math.log(initialScale),
    easeEndLogScale: Math.log(initialScale),
    easeAnchorX: 0,
    easeAnchorY: 0,
    easeStartWorldX: 0,
    easeStartWorldY: 0,
    easeEndWorldX: 0,
    easeEndWorldY: 0,
    lastFrameTime: 0,
    rafId: null,
  })

  const dragRef = useRef({
    pointers: new Map(),
    primaryId: null,
    startX: 0,
    startY: 0,
    baseCamX: 0,
    baseCamY: 0,
    moved: false,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    pinchDist: 0,
    pinchWorldX: 0,
    pinchWorldY: 0,
    pinchBaseScale: initialScale,
  })

  const lastTapRef = useRef({ time: 0, x: 0, y: 0 })

  const layoutRef = useRef(layout)
  useEffect(() => {
    layoutRef.current = layout
  }, [layout])

  const clampScale = useCallback(
    (s) => Math.max(minScale, Math.min(maxScale, s)),
    [minScale, maxScale],
  )

  const applyZoomTierDom = useCallback((tier) => {
    zoomTierRef.current = tier
    if (sceneRef.current && sceneRef.current.dataset.zoomTier !== tier) {
      sceneRef.current.dataset.zoomTier = tier
    }
  }, [])

  const syncZoomDisplay = useCallback(
    (scale, immediateTier = false) => {
      const pct = Math.round(scale * 100)
      if (pct !== lastPctRef.current) {
        lastPctRef.current = pct
        if (zoomLabelRef.current) {
          zoomLabelRef.current.textContent = `${pct}%`
        }
      }
      const nextTier = getZoomTier(scale)
      if (nextTier === zoomTierRef.current) {
        if (zoomTierTimerRef.current) {
          window.clearTimeout(zoomTierTimerRef.current)
          zoomTierTimerRef.current = null
        }
        return
      }
      if (immediateTier) {
        if (zoomTierTimerRef.current) {
          window.clearTimeout(zoomTierTimerRef.current)
          zoomTierTimerRef.current = null
        }
        applyZoomTierDom(nextTier)
        return
      }
      if (zoomTierTimerRef.current) {
        window.clearTimeout(zoomTierTimerRef.current)
      }
      zoomTierTimerRef.current = window.setTimeout(() => {
        zoomTierTimerRef.current = null
        if (zoomTierRef.current !== nextTier) {
          applyZoomTierDom(nextTier)
        }
      }, 140)
    },
    [applyZoomTierDom],
  )

  const beginInteraction = useCallback(() => {
    if (interactionTimerRef.current) {
      window.clearTimeout(interactionTimerRef.current)
      interactionTimerRef.current = null
    }
    if (!isInteractingRef.current) {
      isInteractingRef.current = true
      containerRef.current?.classList.add('tree-canvas-interacting')
    }
    onInteractionBegin?.()
  }, [onInteractionBegin])

  const snapRestingStagePosition = useCallback(() => {
    const cam = camRef.current
    if (cam.mode !== 'idle') return
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1
    const snappedX = Math.round(cam.x * dpr) / dpr
    const snappedY = Math.round(cam.y * dpr) / dpr
    if (snappedX !== cam.x || snappedY !== cam.y) {
      cam.x = snappedX
      cam.y = snappedY
      transformStateRef.current.positionX = snappedX
      transformStateRef.current.positionY = snappedY
      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(${snappedX}px, ${snappedY}px, 0) scale(${cam.scale})`
      }
    }
  }, [])

  const scheduleEndInteraction = useCallback(
    (delayMs = 100) => {
      if (interactionTimerRef.current) {
        window.clearTimeout(interactionTimerRef.current)
      }
      if (delayMs <= 0) {
        interactionTimerRef.current = null
        isInteractingRef.current = false
        snapRestingStagePosition()
        containerRef.current?.classList.remove('tree-canvas-interacting')
        return
      }
      interactionTimerRef.current = window.setTimeout(() => {
        interactionTimerRef.current = null
        isInteractingRef.current = false
        snapRestingStagePosition()
        containerRef.current?.classList.remove('tree-canvas-interacting')
      }, delayMs)
    },
    [snapRestingStagePosition],
  )

  const commitTransform = useCallback(
    (x, y, scale, immediateTier = false) => {
      const cam = camRef.current
      cam.x = x
      cam.y = y
      cam.scale = scale

      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`
      }

      const state = transformStateRef.current
      state.positionX = x
      state.positionY = y
      state.scale = scale

      syncZoomDisplay(scale, immediateTier)
      if (minimapViewportRef.current) {
        applyMinimapViewportAttributes(
          minimapViewportRef.current,
          state,
          containerSizeRef.current,
          layoutRef.current,
        )
      }
    },
    [syncZoomDisplay],
  )

  const cancelAnimation = useCallback(() => {
    const cam = camRef.current
    if (cam.rafId) {
      window.cancelAnimationFrame(cam.rafId)
      cam.rafId = null
    }
    cam.mode = 'idle'
    cam.lastFrameTime = 0
    cam.vx = 0
    cam.vy = 0
  }, [])

  const stepFrame = useCallback(
    function tick(now) {
      const cam = camRef.current
      if (cam.mode === 'idle') {
        cam.rafId = null
        cam.lastFrameTime = 0
        return
      }

      const dt = cam.lastFrameTime ? Math.min(40, Math.max(4, now - cam.lastFrameTime)) : 16.67
      cam.lastFrameTime = now

      if (cam.mode === 'drag') {
        if (cam.dirtyDrag) {
          cam.dirtyDrag = false
          commitTransform(cam.dragX, cam.dragY, cam.scale)
        }
        // Keep loop warm while pointer drag is active so coalesced moves render on next vSync
        cam.rafId = window.requestAnimationFrame(tick)
        return
      }

      if (cam.mode === 'pinch') {
        if (cam.dirtyPinch) {
          cam.dirtyPinch = false
          commitTransform(cam.pinchX, cam.pinchY, cam.pinchScale)
        }
        // Keep loop warm while 2-finger pinch is active so updates commit once per vSync
        cam.rafId = window.requestAnimationFrame(tick)
        return
      }

      if (cam.mode === 'wheel') {
        const curLog = Math.log(cam.scale)
        const targetLog = Math.log(cam.tScale)
        const logDiff = targetLog - curLog

        if (Math.abs(logDiff) <= 0.0008) {
          const finalScale = cam.tScale
          const finalX = cam.anchorX - cam.worldX * finalScale
          const finalY = cam.anchorY - cam.worldY * finalScale
          cam.mode = 'idle'
          cam.rafId = null
          cam.lastFrameTime = 0
          commitTransform(finalX, finalY, finalScale)
          scheduleEndInteraction(80)
          return
        }

        const alpha = 1 - Math.exp(-dt * 0.024)
        const nextScale = Math.exp(curLog + logDiff * alpha)
        const nextX = cam.anchorX - cam.worldX * nextScale
        const nextY = cam.anchorY - cam.worldY * nextScale
        commitTransform(nextX, nextY, nextScale)
        cam.rafId = window.requestAnimationFrame(tick)
        return
      }

      if (cam.mode === 'ease') {
        if (!cam.easeStartTime) cam.easeStartTime = now
        const rawT = Math.min(1, (now - cam.easeStartTime) / Math.max(1, cam.easeDuration))
        const p = easeOutCubic(rawT)

        const nextScale = Math.exp(
          cam.easeStartLogScale + (cam.easeEndLogScale - cam.easeStartLogScale) * p,
        )
        const worldX = cam.easeStartWorldX + (cam.easeEndWorldX - cam.easeStartWorldX) * p
        const worldY = cam.easeStartWorldY + (cam.easeEndWorldY - cam.easeStartWorldY) * p
        const nextX = cam.easeAnchorX - worldX * nextScale
        const nextY = cam.easeAnchorY - worldY * nextScale

        if (rawT >= 1) {
          cam.mode = 'idle'
          cam.rafId = null
          cam.lastFrameTime = 0
          commitTransform(cam.tx, cam.ty, cam.tScale, true)
          scheduleEndInteraction(60)
          return
        }

        commitTransform(nextX, nextY, nextScale)
        cam.rafId = window.requestAnimationFrame(tick)
        return
      }

      if (cam.mode === 'momentum') {
        const friction = Math.exp(-dt * 0.006)
        cam.vx *= friction
        cam.vy *= friction
        const nextX = cam.x + cam.vx * dt
        const nextY = cam.y + cam.vy * dt
        commitTransform(nextX, nextY, cam.scale)

        if (Math.hypot(cam.vx, cam.vy) < 0.02) {
          cam.vx = 0
          cam.vy = 0
          cam.mode = 'idle'
          cam.rafId = null
          cam.lastFrameTime = 0
          scheduleEndInteraction(60)
          return
        }

        cam.rafId = window.requestAnimationFrame(tick)
      }
    },
    [commitTransform, scheduleEndInteraction],
  )

  const ensureLoop = useCallback(() => {
    const cam = camRef.current
    if (!cam.rafId && cam.mode !== 'idle') {
      cam.lastFrameTime = 0
      cam.rafId = window.requestAnimationFrame(stepFrame)
    }
  }, [stepFrame])

  const easeTo = useCallback(
    (targetX, targetY, targetScale, durationMs = 200, anchorX = null, anchorY = null) => {
      const cam = camRef.current
      const clampedScale = clampScale(targetScale)
      if (durationMs <= 0) {
        cancelAnimation()
        cam.tx = targetX
        cam.ty = targetY
        cam.tScale = clampedScale
        commitTransform(targetX, targetY, clampedScale, true)
        scheduleEndInteraction(0)
        return
      }

      const size = containerSizeRef.current
      const ax = anchorX ?? (size.width ? size.width / 2 : 450)
      const ay = anchorY ?? (size.height ? size.height / 2 : 300)

      beginInteraction()
      cam.tx = targetX
      cam.ty = targetY
      cam.tScale = clampedScale
      cam.easeAnchorX = ax
      cam.easeAnchorY = ay
      cam.easeStartWorldX = (ax - cam.x) / (cam.scale || 1)
      cam.easeStartWorldY = (ay - cam.y) / (cam.scale || 1)
      cam.easeEndWorldX = (ax - targetX) / (clampedScale || 1)
      cam.easeEndWorldY = (ay - targetY) / (clampedScale || 1)
      cam.easeStartLogScale = Math.log(cam.scale || initialScale)
      cam.easeEndLogScale = Math.log(clampedScale)
      cam.easeDuration = durationMs
      cam.easeStartTime = 0
      cam.mode = 'ease'
      ensureLoop()
    },
    [beginInteraction, cancelAnimation, clampScale, commitTransform, ensureLoop, initialScale, scheduleEndInteraction],
  )

  const zoomByFactor = useCallback(
    (factor) => {
      const cam = camRef.current
      const size = containerSizeRef.current
      const anchorX = size.width ? size.width / 2 : 450
      const anchorY = size.height ? size.height / 2 : 300

      beginInteraction()
      const baseScale = cam.mode === 'wheel' ? cam.tScale : cam.scale
      const baseX = cam.mode === 'wheel' ? cam.tx : cam.x
      const baseY = cam.mode === 'wheel' ? cam.ty : cam.y
      const worldX = (anchorX - baseX) / (baseScale || 1)
      const worldY = (anchorY - baseY) / (baseScale || 1)
      const rawNextScale = clampScale(baseScale * factor)
      const nextScale = Math.abs(rawNextScale - 1) < 0.008 ? 1 : rawNextScale

      cam.mode = 'wheel'
      cam.anchorX = anchorX
      cam.anchorY = anchorY
      cam.worldX = worldX
      cam.worldY = worldY
      cam.tScale = nextScale
      cam.tx = anchorX - worldX * nextScale
      cam.ty = anchorY - worldY * nextScale
      ensureLoop()
    },
    [beginInteraction, clampScale, ensureLoop],
  )

  const panBy = useCallback(
    (dx, dy) => {
      const cam = camRef.current
      easeTo(cam.x + dx, cam.y + dy, cam.scale, 120)
    },
    [easeTo],
  )

  // Apply initial transform & sync cached viewport geometry
  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined

    commitTransform(camRef.current.x, camRef.current.y, camRef.current.scale, true)

    const syncGeometry = () => {
      const rect = el.getBoundingClientRect()
      containerRectRef.current = { left: rect.left, top: rect.top }
      const nextSize = { width: rect.width, height: rect.height }
      containerSizeRef.current = nextSize
      if (minimapViewportRef.current) {
        applyMinimapViewportAttributes(
          minimapViewportRef.current,
          transformStateRef.current,
          nextSize,
          layoutRef.current,
        )
      }
    }
    syncGeometry()

    const obs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            for (const entry of entries) {
              const rect = el.getBoundingClientRect()
              containerRectRef.current = { left: rect.left, top: rect.top }
              const nextSize = {
                width: entry.contentRect.width,
                height: entry.contentRect.height,
              }
              containerSizeRef.current = nextSize
              if (minimapViewportRef.current) {
                applyMinimapViewportAttributes(
                  minimapViewportRef.current,
                  transformStateRef.current,
                  nextSize,
                  layoutRef.current,
                )
              }
            }
          })
        : null
    obs?.observe(el)
    window.addEventListener('resize', syncGeometry)
    window.addEventListener('scroll', syncGeometry, { passive: true, capture: true })
    return () => {
      obs?.disconnect()
      window.removeEventListener('resize', syncGeometry)
      window.removeEventListener('scroll', syncGeometry, { capture: true })
    }
  }, [commitTransform])

  // Attach native non-passive wheel, pointer pan/pinch, and keyboard handlers
  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined

    const swallowNextClick = () => {
      const swallow = (clickEvt) => {
        if (!el.contains(clickEvt.target)) return
        clickEvt.preventDefault()
        clickEvt.stopPropagation()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => {
        window.removeEventListener('click', swallow, { capture: true })
      }, 0)
    }

    const handleWheel = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-no-canvas-wheel="true"]')) {
        return
      }
      if (e.cancelable) e.preventDefault()

      const cam = camRef.current
      if (cam.mode !== 'wheel') {
        const rect = el.getBoundingClientRect()
        containerRectRef.current = { left: rect.left, top: rect.top }
        containerSizeRef.current = { width: rect.width, height: rect.height }
      }

      beginInteraction()

      const deltaPx =
        e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 360 : e.deltaY
      const clampedDelta = Math.max(-160, Math.min(160, deltaPx))
      const sensitivity = e.ctrlKey ? 0.0085 : 0.002

      const rect = containerRectRef.current
      const anchorX = e.clientX - rect.left
      const anchorY = e.clientY - rect.top
      const baseScale = cam.mode === 'wheel' ? cam.tScale : cam.scale
      const baseX = cam.mode === 'wheel' ? cam.tx : cam.x
      const baseY = cam.mode === 'wheel' ? cam.ty : cam.y
      const worldX = (anchorX - baseX) / (baseScale || 1)
      const worldY = (anchorY - baseY) / (baseScale || 1)
      const rawNextScale = clampScale(baseScale * Math.exp(-clampedDelta * sensitivity))
      const nextScale = Math.abs(rawNextScale - 1) < 0.008 ? 1 : rawNextScale

      cam.mode = 'wheel'
      cam.anchorX = anchorX
      cam.anchorY = anchorY
      cam.worldX = worldX
      cam.worldY = worldY
      cam.tScale = nextScale
      cam.tx = anchorX - worldX * nextScale
      cam.ty = anchorY - worldY * nextScale
      ensureLoop()
    }

    const handlePointerDown = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-no-canvas-wheel="true"]')) {
        return
      }
      if (e.target instanceof Element && e.target.closest('[data-canvas-overlay="true"]')) {
        return
      }
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return

      const drag = dragRef.current
      const cam = camRef.current
      drag.pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY })

      if (drag.pointers.size === 1) {
        const rect = el.getBoundingClientRect()
        containerRectRef.current = { left: rect.left, top: rect.top }
        containerSizeRef.current = { width: rect.width, height: rect.height }
        drag.primaryId = e.pointerId
        drag.startX = e.clientX
        drag.startY = e.clientY
        drag.baseCamX = cam.x
        drag.baseCamY = cam.y
        drag.moved = false
        drag.lastX = e.clientX
        drag.lastY = e.clientY
        drag.lastTime = performance.now()
      } else if (drag.pointers.size === 2) {
        const rect = el.getBoundingClientRect()
        containerRectRef.current = { left: rect.left, top: rect.top }
        containerSizeRef.current = { width: rect.width, height: rect.height }
        const pts = Array.from(drag.pointers.values())
        const dx = pts[1].clientX - pts[0].clientX
        const dy = pts[1].clientY - pts[0].clientY
        const midX = (pts[0].clientX + pts[1].clientX) / 2 - containerRectRef.current.left
        const midY = (pts[0].clientY + pts[1].clientY) / 2 - containerRectRef.current.top
        drag.pinchDist = Math.max(1, Math.hypot(dx, dy))
        drag.pinchBaseScale = cam.scale
        drag.pinchWorldX = (midX - cam.x) / (cam.scale || 1)
        drag.pinchWorldY = (midY - cam.y) / (cam.scale || 1)
        drag.moved = true
        cancelAnimation()
        beginInteraction()
        cam.mode = 'pinch'
        cam.dirtyPinch = false
        cam.pinchX = cam.x
        cam.pinchY = cam.y
        cam.pinchScale = cam.scale
        ensureLoop()
      }
    }

    const handlePointerMove = (e) => {
      const drag = dragRef.current
      if (!drag.pointers.has(e.pointerId)) return
      drag.pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY })

      const cam = camRef.current

      if (drag.pointers.size === 2) {
        const pts = Array.from(drag.pointers.values())
        const dx = pts[1].clientX - pts[0].clientX
        const dy = pts[1].clientY - pts[0].clientY
        const dist = Math.max(1, Math.hypot(dx, dy))
        const midX = (pts[0].clientX + pts[1].clientX) / 2 - containerRectRef.current.left
        const midY = (pts[0].clientY + pts[1].clientY) / 2 - containerRectRef.current.top
        const nextScale = clampScale(drag.pinchBaseScale * (dist / drag.pinchDist))
        cam.pinchX = midX - drag.pinchWorldX * nextScale
        cam.pinchY = midY - drag.pinchWorldY * nextScale
        cam.pinchScale = nextScale
        cam.dirtyPinch = true
        if (cam.mode !== 'pinch') {
          cam.mode = 'pinch'
        }
        ensureLoop()
        return
      }

      if (e.pointerId !== drag.primaryId) return
      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      const moveThresholdSq = e.pointerType === 'touch' ? 64 : 16

      if (!drag.moved) {
        if (dx * dx + dy * dy <= moveThresholdSq) return
        drag.moved = true
        cancelAnimation()
        beginInteraction()
        cam.mode = 'drag'
        drag.baseCamX = cam.x
        drag.baseCamY = cam.y
        drag.startX = e.clientX
        drag.startY = e.clientY
        drag.lastX = e.clientX
        drag.lastY = e.clientY
        drag.lastTime = performance.now()
        el.style.cursor = 'grabbing'
        ensureLoop()
        return
      }

      const now = performance.now()
      const dt = now - drag.lastTime
      if (dt > 0 && dt < 120) {
        const instVx = (e.clientX - drag.lastX) / dt
        const instVy = (e.clientY - drag.lastY) / dt
        cam.vx = cam.vx * 0.45 + instVx * 0.55
        cam.vy = cam.vy * 0.45 + instVy * 0.55
      }
      drag.lastX = e.clientX
      drag.lastY = e.clientY
      drag.lastTime = now

      cam.dragX = drag.baseCamX + (e.clientX - drag.startX)
      cam.dragY = drag.baseCamY + (e.clientY - drag.startY)
      cam.dirtyDrag = true
      if (cam.mode !== 'drag') {
        cam.mode = 'drag'
      }
      ensureLoop()
    }

    const handlePointerEnd = (e) => {
      const drag = dragRef.current
      if (!drag.pointers.has(e.pointerId)) return
      const wasMoved = drag.moved
      const cam = camRef.current
      drag.pointers.delete(e.pointerId)

      // Smooth 2-finger pinch -> 1-finger pan handoff without losing drag continuity
      if (drag.pointers.size === 1) {
        const [remainingId, remainingPt] = drag.pointers.entries().next().value
        if (cam.dirtyPinch) {
          cam.dirtyPinch = false
          commitTransform(cam.pinchX, cam.pinchY, cam.pinchScale)
        }
        drag.primaryId = remainingId
        drag.startX = remainingPt.clientX
        drag.startY = remainingPt.clientY
        drag.baseCamX = cam.x
        drag.baseCamY = cam.y
        drag.lastX = remainingPt.clientX
        drag.lastY = remainingPt.clientY
        drag.lastTime = performance.now()
        drag.moved = true
        cam.vx = 0
        cam.vy = 0
        cam.dirtyDrag = false
        cam.mode = 'drag'
        ensureLoop()
        return
      }

      if (drag.pointers.size === 0) {
        drag.primaryId = null
        drag.moved = false
        el.style.cursor = ''

        if (wasMoved) {
          swallowNextClick()
          if (cam.dirtyPinch) {
            cam.dirtyPinch = false
            commitTransform(cam.pinchX, cam.pinchY, cam.pinchScale)
          }
          if (cam.dirtyDrag) {
            cam.dirtyDrag = false
            commitTransform(cam.dragX, cam.dragY, cam.scale)
          }
          const recent = performance.now() - drag.lastTime < 75
          const speed = Math.hypot(cam.vx, cam.vy)
          if (recent && speed > 0.08) {
            const maxV = 2.6
            if (speed > maxV) {
              const s = maxV / speed
              cam.vx *= s
              cam.vy *= s
            }
            cam.mode = 'momentum'
            ensureLoop()
          } else {
            cam.mode = 'idle'
            cam.vx = 0
            cam.vy = 0
            scheduleEndInteraction(80)
          }
        } else if (e.type === 'pointerup' && e.pointerType === 'touch') {
          const isInteractiveTarget =
            e.target instanceof Element &&
            Boolean(e.target.closest('.tree-card-item, button, a, [data-canvas-overlay="true"]'))
          if (!isInteractiveTarget) {
            const now = performance.now()
            const prev = lastTapRef.current
            const distSq = (e.clientX - prev.x) ** 2 + (e.clientY - prev.y) ** 2
            if (now - prev.time < 280 && distSq < 784) {
              lastTapRef.current = { time: 0, x: 0, y: 0 }
              swallowNextClick()
              const anchorX = e.clientX - containerRectRef.current.left
              const anchorY = e.clientY - containerRectRef.current.top
              const worldX = (anchorX - cam.x) / (cam.scale || 1)
              const worldY = (anchorY - cam.y) / (cam.scale || 1)
              const nextScale = cam.scale >= 1.15 ? 0.75 : clampScale(cam.scale * 1.65)
              easeTo(
                anchorX - worldX * nextScale,
                anchorY - worldY * nextScale,
                nextScale,
                220,
                anchorX,
                anchorY,
              )
            } else {
              lastTapRef.current = { time: now, x: e.clientX, y: e.clientY }
            }
          }
        }
      }
    }

    const handleKeyDown = (e) => {
      if (e.target !== el) return
      if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        zoomByFactor(1.18)
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault()
        zoomByFactor(1 / 1.18)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        panBy(60, 0)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        panBy(-60, 0)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        panBy(0, 60)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        panBy(0, -60)
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    el.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerEnd)
    window.addEventListener('pointercancel', handlePointerEnd)
    el.addEventListener('keydown', handleKeyDown)

    return () => {
      el.removeEventListener('wheel', handleWheel)
      el.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerEnd)
      window.removeEventListener('pointercancel', handlePointerEnd)
      el.removeEventListener('keydown', handleKeyDown)
    }
  }, [
    beginInteraction,
    cancelAnimation,
    clampScale,
    commitTransform,
    easeTo,
    ensureLoop,
    panBy,
    scheduleEndInteraction,
    zoomByFactor,
  ])

  useEffect(
    () => () => {
      cancelAnimation()
      if (zoomTierTimerRef.current) window.clearTimeout(zoomTierTimerRef.current)
      if (interactionTimerRef.current) window.clearTimeout(interactionTimerRef.current)
    },
    [cancelAnimation],
  )

  return {
    containerRef,
    stageRef,
    sceneRef,
    zoomLabelRef,
    minimapViewportRef,
    transformStateRef,
    containerSizeRef,
    isInteractingRef,
    easeTo,
    zoomByFactor,
  }
}
