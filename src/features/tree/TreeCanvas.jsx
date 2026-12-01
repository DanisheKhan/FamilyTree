import { useCallback, useEffect, useRef } from 'react'
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import { Button } from '../../components/ui/Button'
import { CARD_HEIGHT, ROW_HEIGHT } from '../../lib/treeLayout/householdTree'
import { PersonCard } from './PersonCard'

export const TREE_MIN_SCALE = 0.2
export const TREE_MAX_SCALE = 2.5

function UnionPill({ x, y, label }) {
  if (!label) return null
  return (
    <div
      style={{
        left: `${x}px`,
        top: `${y}px`,
        transform: 'translate(-50%, -125%)',
      }}
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-full border border-border bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-primary shadow-xs"
    >
      {label}
    </div>
  )
}

export function TreeCanvas({
  mode,
  layout,
  selectedPersonId,
  highlightedPersonId,
  zoomScale,
  fullBleed = false,
  onSelectCard,
  onScaleChange,
  registerControls,
}) {
  const transformRef = useRef(null)
  const containerRef = useRef(null)

  const fitToScreen = useCallback(() => {
    const api = transformRef.current
    const container = containerRef.current
    if (!api || !container || !layout.width || !layout.height) return

    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const scaleX = (rect.width - 40) / layout.width
    const scaleY = (rect.height - 40) / layout.height
    const nextScale = Math.max(TREE_MIN_SCALE, Math.min(1, Math.min(scaleX, scaleY)))
    const posX = (rect.width - layout.width * nextScale) / 2
    const posY = Math.max(24, (rect.height - layout.height * nextScale) / 2)
    api.setTransform(posX, posY, nextScale, 240, 'easeOut')
    onScaleChange?.(nextScale)
  }, [layout.width, layout.height, onScaleChange])

  const resetToActualSize = useCallback(() => {
    const api = transformRef.current
    const container = containerRef.current
    if (!api || !container) return
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const targetScale = 1
    const posX = (rect.width - layout.width * targetScale) / 2
    const posY = Math.max(24, (rect.height - layout.height * targetScale) / 2)
    api.setTransform(posX, posY, targetScale, 220, 'easeOut')
    onScaleChange?.(targetScale)
  }, [layout.width, layout.height, onScaleChange])

  const focusPoint = useCallback(
    (x, y) => {
      const api = transformRef.current
      const container = containerRef.current
      if (!api || !container) return
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const targetScale = 0.95
      const posX = rect.width / 2 - x * targetScale
      const posY = rect.height / 2 - y * targetScale
      api.setTransform(posX, posY, targetScale, 280, 'easeOut')
      onScaleChange?.(targetScale)
    },
    [onScaleChange],
  )

  useEffect(() => {
    registerControls?.({
      zoomIn: () => transformRef.current?.zoomIn(0.1, 140, 'easeOut'),
      zoomOut: () => transformRef.current?.zoomOut(0.1, 140, 'easeOut'),
      resetToActualSize,
      fitToScreen,
      focusPoint,
    })
  }, [registerControls, fitToScreen, resetToActualSize, focusPoint])

  useEffect(() => {
    const timer = window.setTimeout(fitToScreen, 60)
    return () => window.clearTimeout(timer)
  }, [fitToScreen, mode])

  const spousePills =
    mode === 'descendants'
      ? layout.nodes.flatMap((n) =>
          n.unions.map((u) => ({
            key: `pill-${u.union.id}`,
            x: u.dotX,
            y: u.isAdjacentToHost ? u.dotY : u.cardBottomY + 20,
            label: u.bloodLabel,
          })),
        )
      : layout.unionLines.map((u) => ({
          key: `pill-${u.key}`,
          x: u.dotX,
          y: u.y,
          label: u.bloodLabel,
        }))

  return (
    <div
      ref={containerRef}
      className={
        fullBleed
          ? 'relative h-[520px] min-h-[460px] w-full flex-1 cursor-grab overflow-hidden rounded-2xl border border-border bg-surface-muted active:cursor-grabbing lg:h-full lg:min-h-0 lg:rounded-none lg:border-0'
          : 'relative h-[540px] min-h-[500px] w-full cursor-grab overflow-hidden rounded-2xl border border-border bg-surface-muted active:cursor-grabbing lg:h-[calc(100vh-230px)]'
      }
    >
      {/* Floating zoom & fit controls inside the canvas section */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-xl border border-border bg-surface/95 p-1 shadow-xs backdrop-blur-[2px]">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => transformRef.current?.zoomOut(0.1, 140, 'easeOut')}
          aria-label="Zoom out"
          title="Zoom out"
          className="h-8 w-8 px-0"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <button
          type="button"
          onClick={resetToActualSize}
          title="Reset zoom to 100%"
          className="inline-flex h-8 min-w-[52px] cursor-pointer items-center justify-center rounded-lg px-2 font-mono text-xs font-medium text-text transition-colors hover:bg-surface-muted"
        >
          {Math.round(zoomScale * 100)}%
        </button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => transformRef.current?.zoomIn(0.1, 140, 'easeOut')}
          aria-label="Zoom in"
          title="Zoom in"
          className="h-8 w-8 px-0"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <div className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
        <Button
          variant="ghost"
          size="sm"
          onClick={fitToScreen}
          className="h-8 px-2.5 text-xs text-text"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Fit to screen</span>
        </Button>
      </div>

      <TransformWrapper
        ref={transformRef}
        minScale={TREE_MIN_SCALE}
        maxScale={TREE_MAX_SCALE}
        initialScale={0.85}
        centerOnInit={false}
        limitToBounds={false}
        disablePadding
        smooth
        wheel={{ step: 0.0006 }}
        zoomAnimation={{ disabled: false, size: 0, animationTime: 140 }}
        pinch={{ step: 4 }}
        doubleClick={{ mode: 'zoomIn', step: 0.2 }}
        keyboard={{ disabled: false, zoomStep: 0.08, panStep: 60 }}
        panning={{ velocityDisabled: false }}
        onInit={(ref) => onScaleChange?.(ref.state.scale)}
        onTransform={(_ref, state) => onScaleChange?.(state.scale)}
      >
        <TransformComponent
          wrapperStyle={{ width: '100%', height: '100%' }}
          contentStyle={{ width: `${layout.width}px`, height: `${layout.height}px` }}
        >
          <div
            className="relative"
            style={{ width: `${layout.width}px`, height: `${layout.height}px` }}
          >
            {/* SVG connector layer */}
            <svg
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              {mode === 'descendants' ? (
                <>
                  {layout.nodes.flatMap((node) =>
                    node.unions.map((u) => {
                      const isDashed =
                        u.union.status === 'divorced' || u.union.status === 'separated'

                      if (u.isAdjacentToHost) {
                        return (
                          <g key={`u-${u.union.id}`}>
                            <line
                              x1={u.leftX}
                              y1={u.dotY}
                              x2={u.rightX}
                              y2={u.dotY}
                              stroke="var(--tree-line)"
                              strokeWidth={2.2}
                              strokeDasharray={isDashed ? '6 4' : undefined}
                            />
                            <circle cx={u.dotX} cy={u.dotY} r={4.5} fill="var(--primary)" />
                          </g>
                        )
                      }

                      const bracketY = u.cardBottomY + 20
                      return (
                        <g key={`u-${u.union.id}`}>
                          <path
                            d={`M ${u.hostCenterX} ${u.cardBottomY} V ${bracketY} H ${u.spouseCenterX} V ${u.cardBottomY}`}
                            fill="none"
                            stroke="var(--tree-line)"
                            strokeWidth={2}
                            strokeDasharray={isDashed ? '6 4' : undefined}
                          />
                          <circle cx={u.dotX} cy={bracketY} r={4.5} fill="var(--primary)" />
                        </g>
                      )
                    }),
                  )}

                  {layout.childGroups.map((group) => {
                    if (!group.anchor || group.targets.length === 0) return null
                    const startX = group.anchor.x
                    const startY = group.anchor.y
                    const childTopY = group.targets[0].y
                    const barY = childTopY - (ROW_HEIGHT - CARD_HEIGHT) / 2
                    const minChildX = Math.min(...group.targets.map((t) => t.x))
                    const maxChildX = Math.max(...group.targets.map((t) => t.x))

                    return (
                      <g key={group.key}>
                        <line
                          x1={startX}
                          y1={startY}
                          x2={startX}
                          y2={barY}
                          stroke="var(--tree-line)"
                          strokeWidth={1.5}
                        />
                        {group.targets.length > 1 ? (
                          <line
                            x1={minChildX}
                            y1={barY}
                            x2={maxChildX}
                            y2={barY}
                            stroke="var(--tree-line)"
                            strokeWidth={1.5}
                          />
                        ) : null}
                        {group.targets.length === 1 && minChildX !== startX ? (
                          <line
                            x1={startX}
                            y1={barY}
                            x2={minChildX}
                            y2={barY}
                            stroke="var(--tree-line)"
                            strokeWidth={1.5}
                          />
                        ) : null}
                        {group.targets.map((t, idx) => (
                          <line
                            key={`${group.key}-c-${idx}`}
                            x1={t.x}
                            y1={barY}
                            x2={t.x}
                            y2={t.y}
                            stroke="var(--tree-line)"
                            strokeWidth={1.5}
                          />
                        ))}
                      </g>
                    )
                  })}
                </>
              ) : (
                <>
                  {layout.lines.map((line) => {
                    const midY = (line.y1 + line.y2) / 2
                    return (
                      <path
                        key={line.key}
                        d={`M ${line.x1} ${line.y1} V ${midY} H ${line.x2} V ${line.y2}`}
                        fill="none"
                        stroke="var(--tree-line)"
                        strokeWidth={1.5}
                      />
                    )
                  })}
                  {layout.unionLines.map((u) => {
                    const isDashed = u.status === 'divorced' || u.status === 'separated'
                    return (
                      <g key={u.key}>
                        <line
                          x1={u.x1}
                          y1={u.y}
                          x2={u.x2}
                          y2={u.y}
                          stroke="var(--tree-line)"
                          strokeWidth={2.2}
                          strokeDasharray={isDashed ? '6 4' : undefined}
                        />
                        <circle cx={u.dotX} cy={u.y} r={4.5} fill="var(--primary)" />
                      </g>
                    )
                  })}
                </>
              )}
            </svg>

            {/* Cousin marriage / blood relation pills */}
            {spousePills.map((pill) => (
              <UnionPill key={pill.key} x={pill.x} y={pill.y} label={pill.label} />
            ))}

            {/* HTML person cards */}
            {layout.cards.map((card) => (
              <PersonCard
                key={card.key}
                card={card}
                selected={selectedPersonId === card.person.id}
                highlighted={highlightedPersonId === card.person.id}
                onSelect={onSelectCard}
              />
            ))}
          </div>
        </TransformComponent>
      </TransformWrapper>

      {/* Subtle canvas interaction hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-border bg-surface/90 px-3 py-1 text-[11px] font-medium text-text-muted shadow-xs">
        Drag to pan · Scroll to zoom
      </div>
    </div>
  )
}
