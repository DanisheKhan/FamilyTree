import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Info, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import { buildRoundedStepPath, buildTopArchPath } from '../../lib/treeLayout/connectorPath'
import { CARD_HEIGHT, ROW_HEIGHT } from '../../lib/treeLayout/householdTree'
import { PersonCard } from './PersonCard'

export const TREE_MIN_SCALE = 0.2
export const TREE_MAX_SCALE = 2.5

function getZoomTier(scale) {
  if (scale < 0.56) return 'compact'
  if (scale > 0.92) return 'detailed'
  return 'standard'
}

function getEdgeStyle(kind, isActive) {
  if (isActive) {
    return {
      stroke: kind && kind !== 'biological' ? 'var(--tree-line-adopted)' : 'var(--tree-line-active)',
      strokeWidth: 2.5,
      strokeDasharray: kind === 'adopted' ? '5 4' : kind === 'step' || kind === 'foster' ? '2 3' : undefined,
    }
  }
  if (kind === 'adopted') {
    return {
      stroke: 'var(--tree-line-adopted)',
      strokeWidth: 1.75,
      strokeDasharray: '5 4',
    }
  }
  if (kind === 'step' || kind === 'foster') {
    return {
      stroke: 'var(--tree-line-adopted)',
      strokeWidth: 1.5,
      strokeDasharray: '2 3',
    }
  }
  return {
    stroke: 'var(--tree-line)',
    strokeWidth: 1.65,
    strokeDasharray: undefined,
  }
}

function UnionPill({ x, y, label }) {
  if (!label) return null
  return (
    <div
      style={{
        left: `${x}px`,
        top: `${y - 17}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-full border border-border bg-surface/95 px-2.5 py-0.5 text-[10px] font-semibold text-primary shadow-xs ring-2 ring-bg"
    >
      {label}
    </div>
  )
}

function LinkKindBadge({ x, y, kind }) {
  if (!kind || kind === 'biological') return null
  return (
    <div
      style={{
        left: `${x}px`,
        top: `${y - 16}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-full border border-warning/35 bg-surface/95 px-2 py-0 text-[9.5px] font-semibold capitalize text-warning shadow-xs ring-2 ring-bg"
    >
      {kind}
    </div>
  )
}

function UnionMarker({ x, y, status, isActive }) {
  const strokeColor = isActive ? 'var(--tree-line-active)' : 'var(--primary)'
  if (status === 'divorced' || status === 'separated') {
    return (
      <g>
        <circle cx={x} cy={y} r={7} fill="var(--bg)" />
        <line
          x1={x - 3}
          y1={y + 4}
          x2={x + 1}
          y2={y - 4}
          stroke={strokeColor}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
        <line
          x1={x}
          y1={y + 4}
          x2={x + 4}
          y2={y - 4}
          stroke={strokeColor}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
      </g>
    )
  }
  if (status === 'widowed') {
    return (
      <rect
        x={x - 4}
        y={y - 4}
        width={8}
        height={8}
        transform={`rotate(45 ${x} ${y})`}
        fill="var(--surface)"
        stroke={strokeColor}
        strokeWidth={1.75}
      />
    )
  }
  return (
    <circle
      cx={x}
      cy={y}
      r={4.5}
      fill="var(--surface)"
      stroke={strokeColor}
      strokeWidth={2}
    />
  )
}

function TreeMinimap({ layout, transformState, containerSize, onPanToCanvasPoint }) {
  if (!layout.width || !layout.height) return null
  const mapW = 168
  const mapH = 104
  const scale = Math.min((mapW - 12) / layout.width, (mapH - 12) / layout.height)
  const offsetX = (mapW - layout.width * scale) / 2
  const offsetY = (mapH - layout.height * scale) / 2

  const viewW = containerSize.width / (transformState.scale || 1)
  const viewH = containerSize.height / (transformState.scale || 1)
  const viewX = -transformState.positionX / (transformState.scale || 1)
  const viewY = -transformState.positionY / (transformState.scale || 1)

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = (e.clientX - rect.left - offsetX) / scale
    const clickY = (e.clientY - rect.top - offsetY) / scale
    onPanToCanvasPoint(clickX, clickY)
  }

  return (
    <div className="mb-2 overflow-hidden rounded-2xl border border-border bg-surface/95 p-1.5 shadow-md backdrop-blur-xs">
      <svg
        width={mapW}
        height={mapH}
        onClick={handleClick}
        className="cursor-crosshair rounded-xl bg-surface-muted/60"
      >
        <g transform={`translate(${offsetX}, ${offsetY}) scale(${scale})`}>
          {layout.cards.map((card) => (
            <rect
              key={`mini-${card.key}`}
              x={card.x}
              y={card.y}
              width={card.width}
              height={card.height}
              rx={16}
              fill={card.isCenter ? 'var(--primary)' : card.person.gender === 'female' ? 'var(--female-bar)' : 'var(--male-bar)'}
              opacity={card.isLinkedDuplicate ? 0.45 : 0.78}
            />
          ))}
          {containerSize.width > 0 ? (
            <rect
              x={viewX}
              y={viewY}
              width={viewW}
              height={viewH}
              fill="rgba(23, 59, 46, 0.08)"
              stroke="var(--primary)"
              strokeWidth={Math.max(8, 2 / scale)}
              rx={12}
            />
          ) : null}
        </g>
      </svg>
    </div>
  )
}

function TreeLegendPopover({ onClose }) {
  return (
    <div className="mb-2 w-72 rounded-2xl border border-border bg-surface/98 p-3.5 text-xs shadow-lg backdrop-blur-xs">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <span className="eyebrow">TREE LEGEND</span>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-medium text-text-muted hover:bg-surface-muted"
        >
          Close
        </button>
      </div>
      <div className="mt-2.5 space-y-2 text-[11.5px] text-text-muted">
        <div className="flex items-center gap-2.5">
          <span className="h-3.5 w-1.5 rounded-full bg-[var(--male-bar)]" />
          <span>Male member</span>
          <span className="ml-2 h-3.5 w-1.5 rounded-full bg-[var(--female-bar)]" />
          <span>Female member</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-3 w-5 rounded border border-dashed border-primary/60 bg-surface-duplicate" />
          <span>Cousin spouse (click to jump to parents)</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-0.5 w-6 bg-[var(--tree-line-strong)]" />
          <span>Married</span>
          <span className="ml-2 inline-block h-0.5 w-6 border-t-2 border-dashed border-[var(--tree-line-strong)]" />
          <span>Divorced / Separated</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-0.5 w-6 border-t-2 border-dashed border-[var(--tree-line-adopted)]" />
          <span>Adopted / Step / Foster lineage</span>
        </div>
      </div>
    </div>
  )
}

export function TreeCanvas({
  mode,
  layout,
  selectedPersonId,
  highlightedPersonId,
  lineageTrace,
  generationByPersonId,
  zoomScale,
  canEdit = false,
  hasInspectorOpen = false,
  onSelectCard,
  onDoubleClickCard,
  onHoverPerson,
  onFocusPerson,
  onOpenProfile,
  onQuickAdd,
  onToggleCollapseHost,
  onClearSelection,
  onScaleChange,
  registerControls,
}) {
  const transformRef = useRef(null)
  const containerRef = useRef(null)
  const [minimapOpen, setMinimapOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  const [transformState, setTransformState] = useState({ scale: 0.85, positionX: 0, positionY: 0 })
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        })
      }
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const fitToScreen = useCallback(() => {
    const api = transformRef.current
    const container = containerRef.current
    if (!api || !container || !layout.width || !layout.height) return

    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const scaleX = (rect.width - 48) / layout.width
    const scaleY = (rect.height - 84) / layout.height
    const nextScale = Math.max(TREE_MIN_SCALE, Math.min(1, Math.min(scaleX, scaleY)))
    const posX = (rect.width - layout.width * nextScale) / 2
    const posY = Math.max(58, (rect.height - layout.height * nextScale) / 2)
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
    const posY = Math.max(58, (rect.height - layout.height * targetScale) / 2)
    api.setTransform(posX, posY, targetScale, 220, 'easeOut')
    onScaleChange?.(targetScale)
  }, [layout.width, layout.height, onScaleChange])

  const focusPoint = useCallback(
    (x, y, preferredScale = 0.95) => {
      const api = transformRef.current
      const container = containerRef.current
      if (!api || !container) return
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const targetScale = preferredScale
      const horizontalCenter = hasInspectorOpen && rect.width >= 1024 ? (rect.width - 376) / 2 : rect.width / 2
      const posX = horizontalCenter - x * targetScale
      const posY = rect.height / 2 - y * targetScale
      api.setTransform(posX, posY, targetScale, 280, 'easeOut')
      onScaleChange?.(targetScale)
    },
    [hasInspectorOpen, onScaleChange],
  )

  useEffect(() => {
    registerControls?.({
      zoomIn: () => transformRef.current?.zoomIn(0.12, 140, 'easeOut'),
      zoomOut: () => transformRef.current?.zoomOut(0.12, 140, 'easeOut'),
      resetToActualSize,
      fitToScreen,
      focusPoint,
    })
  }, [registerControls, fitToScreen, resetToActualSize, focusPoint])

  useEffect(() => {
    const timer = window.setTimeout(fitToScreen, 60)
    return () => window.clearTimeout(timer)
  }, [fitToScreen, mode])

  const zoomTier = useMemo(() => getZoomTier(zoomScale), [zoomScale])

  const spousePills =
    mode === 'descendants'
      ? layout.nodes.flatMap((n) =>
          n.unions.map((u) => ({
            key: `pill-${u.union.id}`,
            x: u.dotX,
            y: u.isAdjacentToHost ? u.dotY : u.archY,
            label: u.bloodLabel,
          })),
        )
      : layout.unionLines.map((u) => ({
          key: `pill-${u.key}`,
          x: u.dotX,
          y: u.y,
          label: u.bloodLabel,
        }))

  const specialChildLabels = useMemo(() => {
    if (mode === 'descendants') {
      return layout.childGroups.flatMap((group) =>
        group.targets
          .filter((t) => t.kind && t.kind !== 'biological')
          .map((t) => ({ key: `kind-${group.key}-${t.childId}`, x: t.x, y: t.y, kind: t.kind })),
      )
    }
    return layout.lines
      .filter((l) => l.kind && l.kind !== 'biological')
      .map((l) => ({ key: `kind-${l.key}`, x: l.x2, y: l.y2, kind: l.kind }))
  }, [mode, layout])

  const isEdgeHighlighted = useCallback(
    (idA, idB) => {
      if (!lineageTrace?.active) return false
      const target = lineageTrace.targetId
      if (idA === target || idB === target) return true
      return lineageTrace.personIds.has(idA) && lineageTrace.personIds.has(idB)
    },
    [lineageTrace],
  )

  return (
    <div
      ref={containerRef}
      onClick={() => onClearSelection?.()}
      className="tree-canvas-grid relative h-full min-h-[480px] w-full flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
    >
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
        doubleClick={{ disabled: true }}
        keyboard={{ disabled: false, zoomStep: 0.08, panStep: 60 }}
        panning={{ velocityDisabled: false }}
        onInit={(ref) => {
          onScaleChange?.(ref.state.scale)
          if (minimapOpen) setTransformState({ ...ref.state })
        }}
        onTransform={(_ref, state) => {
          onScaleChange?.(state.scale)
          if (minimapOpen) setTransformState({ ...state })
        }}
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
                  {/* Union lines */}
                  {layout.nodes.flatMap((node) =>
                    node.unions.map((u) => {
                      const isDashed =
                        u.union.status === 'divorced' || u.union.status === 'separated'
                      const active = isEdgeHighlighted(u.union.partner1_id, u.union.partner2_id)
                      const dimmed = lineageTrace?.active && !active
                      const strokeColor = active
                        ? 'var(--tree-line-active)'
                        : 'var(--tree-line-strong)'

                      if (u.isAdjacentToHost) {
                        return (
                          <g key={`u-${u.union.id}`} opacity={dimmed ? 0.25 : 1}>
                            <line
                              x1={u.leftX}
                              y1={u.dotY}
                              x2={u.rightX}
                              y2={u.dotY}
                              stroke={strokeColor}
                              strokeWidth={active ? 2.8 : 2.1}
                              strokeDasharray={isDashed ? '6 4' : undefined}
                              strokeLinecap="round"
                            />
                            <UnionMarker
                              x={u.dotX}
                              y={u.dotY}
                              status={u.union.status}
                              isActive={active}
                            />
                          </g>
                        )
                      }

                      return (
                        <g key={`u-${u.union.id}`} opacity={dimmed ? 0.25 : 1}>
                          <path
                            d={buildTopArchPath(u.hostCenterX, u.cardTopY, u.spouseCenterX, u.archY)}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={active ? 2.6 : 2}
                            strokeDasharray={isDashed ? '6 4' : undefined}
                            strokeLinecap="round"
                          />
                          <UnionMarker
                            x={u.dotX}
                            y={u.archY}
                            status={u.union.status}
                            isActive={active}
                          />
                        </g>
                      )
                    }),
                  )}

                  {/* Parent-child rounded orthogonal forks */}
                  {layout.childGroups.map((group) => {
                    if (!group.anchor || group.targets.length === 0) return null
                    const startX = group.anchor.x
                    const startY = group.anchor.y
                    const childTopY = group.targets[0].y
                    const staggerOffset = group.unionIndex % 2 === 1 ? -10 : 0
                    const barY = childTopY - (ROW_HEIGHT - CARD_HEIGHT) / 2 + staggerOffset

                    return (
                      <g key={group.key}>
                        {group.targets.map((t, idx) => {
                          const active =
                            isEdgeHighlighted(group.parentId, t.childId) ||
                            (group.spouseId ? isEdgeHighlighted(group.spouseId, t.childId) : false)
                          const dimmed = lineageTrace?.active && !active
                          const style = getEdgeStyle(t.kind, active)
                          return (
                            <path
                              key={`${group.key}-c-${idx}`}
                              d={buildRoundedStepPath(startX, startY, t.x, t.y, barY, 10)}
                              fill="none"
                              stroke={style.stroke}
                              strokeWidth={style.strokeWidth}
                              strokeDasharray={style.strokeDasharray}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              opacity={dimmed ? 0.22 : 1}
                            />
                          )
                        })}
                      </g>
                    )
                  })}
                </>
              ) : (
                <>
                  {layout.lines.map((line) => {
                    const midY = (line.y1 + line.y2) / 2
                    const active =
                      isEdgeHighlighted(line.fromId, line.toId) ||
                      (line.fromPartnerId ? isEdgeHighlighted(line.fromPartnerId, line.toId) : false)
                    const dimmed = lineageTrace?.active && !active
                    const style = getEdgeStyle(line.kind, active)
                    return (
                      <path
                        key={line.key}
                        d={buildRoundedStepPath(line.x1, line.y1, line.x2, line.y2, midY, 10)}
                        fill="none"
                        stroke={style.stroke}
                        strokeWidth={style.strokeWidth}
                        strokeDasharray={style.strokeDasharray}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={dimmed ? 0.22 : 1}
                      />
                    )
                  })}
                  {layout.unionLines.map((u) => {
                    const isDashed = u.status === 'divorced' || u.status === 'separated'
                    const active = isEdgeHighlighted(u.partner1Id, u.partner2Id)
                    const dimmed = lineageTrace?.active && !active
                    return (
                      <g key={u.key} opacity={dimmed ? 0.25 : 1}>
                        <line
                          x1={u.x1}
                          y1={u.y}
                          x2={u.x2}
                          y2={u.y}
                          stroke={active ? 'var(--tree-line-active)' : 'var(--tree-line-strong)'}
                          strokeWidth={active ? 2.8 : 2.1}
                          strokeDasharray={isDashed ? '6 4' : undefined}
                          strokeLinecap="round"
                        />
                        <UnionMarker x={u.dotX} y={u.y} status={u.status} isActive={active} />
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

            {/* Adopted / Step / Foster edge badges */}
            {specialChildLabels.map((item) => (
              <LinkKindBadge key={item.key} x={item.x} y={item.y} kind={item.kind} />
            ))}

            {/* Branch collapse / expand pills in Descendants mode */}
            {mode === 'descendants'
              ? layout.nodes
                  .filter((n) => n.directChildCount > 0 && n.collapseAnchor)
                  .map((node) => (
                    <button
                      key={`collapse-${node.id}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleCollapseHost?.(node.id)
                      }}
                      title={
                        node.isCollapsed
                          ? `Expand ${node.hiddenDescendantsCount} hidden descendants`
                          : 'Collapse branch'
                      }
                      aria-label={
                        node.isCollapsed
                          ? `Expand ${node.hiddenDescendantsCount} descendants`
                          : 'Collapse branch'
                      }
                      style={{
                        left: `${node.collapseAnchor.x}px`,
                        top: `${node.collapseAnchor.y + (node.unions.length === 1 ? 18 : 2)}px`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={`absolute z-10 inline-flex h-5 cursor-pointer items-center justify-center rounded-full border px-1.5 font-mono text-[10px] font-semibold shadow-xs transition-all ${
                        node.isCollapsed
                          ? 'border-primary bg-primary text-white hover:bg-primary-hover'
                          : 'border-border bg-surface text-text-muted opacity-80 hover:border-primary hover:text-primary hover:opacity-100'
                      }`}
                    >
                      {node.isCollapsed ? (
                        `+${node.hiddenDescendantsCount}`
                      ) : (
                        <Minus className="h-2.5 w-2.5" />
                      )}
                    </button>
                  ))
              : null}

            {/* HTML person cards */}
            {layout.cards.map((card) => {
              const isSelected = selectedPersonId === card.person.id
              const isHighlighted = highlightedPersonId === card.person.id
              const dimmed =
                lineageTrace?.active && !lineageTrace.personIds.has(card.person.id)

              return (
                <PersonCard
                  key={card.key}
                  card={card}
                  selected={isSelected}
                  highlighted={isHighlighted}
                  dimmed={Boolean(dimmed)}
                  zoomTier={zoomTier}
                  generation={generationByPersonId?.get(card.person.id)}
                  canEdit={canEdit}
                  onSelect={onSelectCard}
                  onDoubleClick={onDoubleClickCard}
                  onHoverChange={onHoverPerson}
                  onFocusPerson={onFocusPerson}
                  onOpenProfile={onOpenProfile}
                  onQuickAdd={onQuickAdd}
                />
              )
            })}
          </div>
        </TransformComponent>
      </TransformWrapper>

      {/* Bottom-Left: Legend Popover + Shortcut Hint */}
      <div
        className="absolute bottom-3 left-3 z-20 flex flex-col items-start"
        onClick={(e) => e.stopPropagation()}
      >
        {legendOpen ? <TreeLegendPopover onClose={() => setLegendOpen(false)} /> : null}
        <div className="flex items-center gap-1.5 rounded-full border border-border bg-surface/95 px-2.5 py-1 text-[11px] font-medium text-text-muted shadow-xs backdrop-blur-xs">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 text-text transition-colors hover:bg-surface-muted"
          >
            <Info className="h-3 w-3 text-primary" />
            <span>Legend</span>
          </button>
          <span className="hidden text-border sm:inline">|</span>
          <span className="hidden sm:inline">Drag · Scroll · / Search · Double-click focus</span>
        </div>
      </div>

      {/* Bottom-Right: Minimap + Zoom Controls (shifts left cleanly if right drawer is open on desktop) */}
      <div
        className={`absolute bottom-3 z-20 flex flex-col items-end transition-all duration-200 ${
          hasInspectorOpen ? 'right-3 lg:right-[384px]' : 'right-3'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {minimapOpen ? (
          <TreeMinimap
            layout={layout}
            transformState={transformState}
            containerSize={containerSize}
            onPanToCanvasPoint={(cx, cy) => focusPoint(cx, cy, transformState.scale || 0.85)}
          />
        ) : null}

        <div className="flex items-center gap-0.5 rounded-2xl border border-border bg-surface/95 p-1 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={() => transformRef.current?.zoomOut(0.12, 140, 'easeOut')}
            aria-label="Zoom out"
            title="Zoom out"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetToActualSize}
            title="Reset zoom to 100%"
            className="inline-flex h-8 min-w-[48px] cursor-pointer items-center justify-center rounded-xl px-2 font-mono text-xs font-medium text-text transition-colors hover:bg-surface-muted"
          >
            {Math.round(zoomScale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => transformRef.current?.zoomIn(0.12, 140, 'easeOut')}
            aria-label="Zoom in"
            title="Zoom in"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
          >
            <Plus className="h-4 w-4" />
          </button>
          <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
          <button
            type="button"
            onClick={fitToScreen}
            title="Fit tree to screen"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </button>
          <button
            type="button"
            onClick={() => setMinimapOpen((v) => !v)}
            title="Toggle minimap"
            aria-label="Toggle minimap"
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors ${
              minimapOpen
                ? 'bg-primary text-white'
                : 'text-text-muted hover:bg-surface-muted hover:text-text'
            }`}
          >
            <MapIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
