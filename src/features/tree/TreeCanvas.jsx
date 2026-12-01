import { useCallback, useEffect, useRef } from 'react'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import { CARD_HEIGHT, ROW_HEIGHT } from '../../lib/treeLayout/householdTree'
import { PersonCard } from './PersonCard'

function UnionPill({ x, y, label }) {
  if (!label) return null
  return (
    <div
      style={{
        left: `${x}px`,
        top: `${y}px`,
        transform: 'translate(-50%, -125%)',
      }}
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-primary shadow-xs"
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
  onSelectCard,
  registerControls,
}) {
  const transformRef = useRef(null)
  const containerRef = useRef(null)

  const fitToScreen = useCallback(() => {
    const api = transformRef.current
    const container = containerRef.current
    if (!api || !container || !layout.width || !layout.height) return

    const rect = container.getBoundingClientRect()
    const scaleX = (rect.width - 32) / layout.width
    const scaleY = (rect.height - 32) / layout.height
    const nextScale = Math.max(0.28, Math.min(1, Math.min(scaleX, scaleY)))
    const posX = Math.max(16, (rect.width - layout.width * nextScale) / 2)
    const posY = Math.max(16, (rect.height - layout.height * nextScale) / 2)
    api.setTransform(posX, posY, nextScale, 250)
  }, [layout.width, layout.height])

  const focusPoint = useCallback((x, y) => {
    const api = transformRef.current
    const container = containerRef.current
    if (!api || !container) return
    const rect = container.getBoundingClientRect()
    const targetScale = 0.95
    const posX = rect.width / 2 - x * targetScale
    const posY = rect.height / 2 - y * targetScale
    api.setTransform(posX, posY, targetScale, 300)
  }, [])

  useEffect(() => {
    registerControls?.({
      zoomIn: () => transformRef.current?.zoomIn(0.2, 200),
      zoomOut: () => transformRef.current?.zoomOut(0.2, 200),
      fitToScreen,
      focusPoint,
    })
  }, [registerControls, fitToScreen, focusPoint])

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
      className="relative h-[640px] w-full overflow-hidden rounded-2xl border border-border bg-surface-muted"
    >
      <TransformWrapper
        ref={transformRef}
        minScale={0.22}
        maxScale={1.8}
        initialScale={0.85}
        centerOnInit={false}
        limitToBounds={false}
        wheel={{ step: 0.08 }}
        pinch={{ step: 5 }}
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
                  {/* Marriage bars & union dots */}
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

                      // Non-adjacent spouse (3rd+ marriage): clean under-bracket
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

                  {/* Orthogonal parent->children connectors */}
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
    </div>
  )
}
