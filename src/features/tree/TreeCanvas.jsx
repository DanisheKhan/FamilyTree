import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Info, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import { Badge } from '../../components/ui/Badge'
import { formatPrecisionDate, getFullName } from '../../lib/format'
import { buildRoundedStepPath, buildTopArchPath } from '../../lib/treeLayout/connectorPath'
import { CARD_HEIGHT, ROW_HEIGHT } from '../../lib/treeLayout/householdTree'
import {
  translateBloodLabel,
  translateLineageKind,
  translateUnionStatus,
} from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'
import { PersonCard } from './PersonCard'

export const TREE_MIN_SCALE = 0.2
export const TREE_MAX_SCALE = 2.5

function getZoomTier(scale) {
  if (scale < 0.54) return 'compact'
  if (scale > 0.92) return 'detailed'
  return 'standard'
}

function getEdgeStyle(kind, isActive) {
  if (isActive) {
    return {
      stroke: kind && kind !== 'biological' ? 'var(--tree-line-adopted)' : 'var(--tree-line-active)',
      strokeWidth: 2.6,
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

function formatUnionDateRange(union) {
  if (!union) return ''
  const start = union.start_date ? formatPrecisionDate(union.start_date, 'day') : null
  const end = union.end_date ? formatPrecisionDate(union.end_date, 'day') : null
  if (start && end) return `${start} – ${end}`
  if (start) return `m. ${start}`
  return ''
}

function getUnionStatusTone(status) {
  if (status === 'married') return 'living'
  if (status === 'divorced' || status === 'separated') return 'warning'
  return 'neutral'
}

function UnionPill({ x, y, label }) {
  const { language, isUrdu } = useLanguage()
  if (!label) return null
  const localized = translateBloodLabel(language, label)
  return (
    <div
      title={localized}
      style={{
        left: `${x}px`,
        top: `${y - 18}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className={`pointer-events-none absolute z-10 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-warning/40 bg-[#FFFDF7] px-2.5 text-[10px] font-semibold text-[#8A5A00] shadow-xs ring-2 ring-bg ${
        isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10.5px] leading-[1.5]' : 'py-0.5'
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
      <span>{localized}</span>
    </div>
  )
}

function LinkKindBadge({ x, y, kind }) {
  const { language, isUrdu } = useLanguage()
  if (!kind || kind === 'biological') return null
  return (
    <div
      style={{
        left: `${x}px`,
        top: `${y - 16}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-full border border-warning/40 bg-[#FFFDF7] px-2 text-[9.5px] font-semibold capitalize text-[#8A5A00] shadow-xs ring-2 ring-bg ${
        isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10px] leading-[1.5]' : 'py-0'
      }`}
    >
      {translateLineageKind(language, kind)}
    </div>
  )
}

function UnionMarker({ x, y, status, isActive }) {
  const strokeColor = isActive ? 'var(--tree-line-active)' : 'var(--primary)'
  if (status === 'divorced' || status === 'separated') {
    return (
      <g>
        <circle cx={x} cy={y} r={7.5} fill="var(--bg)" />
        <line
          x1={x - 3}
          y1={y + 4}
          x2={x + 1}
          y2={y - 4}
          stroke={strokeColor}
          strokeWidth={1.85}
          strokeLinecap="round"
        />
        <line
          x1={x}
          y1={y + 4}
          x2={x + 4}
          y2={y - 4}
          stroke={strokeColor}
          strokeWidth={1.85}
          strokeLinecap="round"
        />
      </g>
    )
  }
  if (status === 'widowed') {
    return (
      <rect
        x={x - 4.5}
        y={y - 4.5}
        width={9}
        height={9}
        transform={`rotate(45 ${x} ${y})`}
        fill="var(--surface)"
        stroke={isActive ? 'var(--tree-line-active)' : 'var(--tree-line-strong)'}
        strokeWidth={1.85}
      />
    )
  }
  return (
    <g>
      <circle
        cx={x}
        cy={y}
        r={5}
        fill="var(--surface)"
        stroke={strokeColor}
        strokeWidth={2}
      />
      <circle cx={x} cy={y} r={2} fill="var(--accent)" />
    </g>
  )
}

function UnionConnector({
  isArch,
  x1,
  x2,
  y,
  dotX,
  hostArchX,
  spouseCenterX,
  cardTopY,
  archY,
  status,
  active,
  dimmed,
  payload,
  onShowHover,
  onHideHover,
}) {
  const isDashed = status === 'divorced' || status === 'separated'
  const strokeColor = active ? 'var(--tree-line-active)' : 'var(--tree-line-strong)'
  const markerY = isArch ? archY : y
  const dashArray = isDashed ? '6 4' : undefined

  if (isArch) {
    const archD = buildTopArchPath(hostArchX, cardTopY, spouseCenterX, archY)
    return (
      <g opacity={dimmed ? 0.25 : 1}>
        <path
          d={archD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={active ? 2.6 : 2}
          strokeDasharray={dashArray}
          strokeLinecap="round"
        />
        <UnionMarker x={dotX} y={markerY} status={status} isActive={active} />
        <path
          d={archD}
          fill="none"
          stroke="transparent"
          strokeWidth={16}
          className="pointer-events-auto cursor-help"
          onMouseEnter={(e) => onShowHover(e, payload)}
          onMouseMove={(e) => onShowHover(e, payload)}
          onMouseLeave={onHideHover}
        />
        <circle
          cx={dotX}
          cy={markerY}
          r={12}
          fill="transparent"
          className="pointer-events-auto cursor-help"
          onMouseEnter={(e) => onShowHover(e, payload)}
          onMouseMove={(e) => onShowHover(e, payload)}
          onMouseLeave={onHideHover}
        />
      </g>
    )
  }

  return (
    <g opacity={dimmed ? 0.25 : 1}>
      <line
        x1={x1}
        y1={y}
        x2={x2}
        y2={y}
        stroke={strokeColor}
        strokeWidth={active ? 2.8 : 2.1}
        strokeDasharray={dashArray}
        strokeLinecap="round"
      />
      <UnionMarker x={dotX} y={markerY} status={status} isActive={active} />
      <line
        x1={x1}
        y1={y}
        x2={x2}
        y2={y}
        stroke="transparent"
        strokeWidth={16}
        className="pointer-events-auto cursor-help"
        onMouseEnter={(e) => onShowHover(e, payload)}
        onMouseMove={(e) => onShowHover(e, payload)}
        onMouseLeave={onHideHover}
      />
      <circle
        cx={dotX}
        cy={markerY}
        r={12}
        fill="transparent"
        className="pointer-events-auto cursor-help"
        onMouseEnter={(e) => onShowHover(e, payload)}
        onMouseMove={(e) => onShowHover(e, payload)}
        onMouseLeave={onHideHover}
      />
    </g>
  )
}

function getHoverCardPosition(x, y, containerWidth) {
  const maxW = containerWidth || 900
  const clampedX = Math.max(150, Math.min(maxW - 150, x))
  const placeBelow = y < 115
  const topPx = placeBelow ? y + 18 : y - 16
  return {
    left: `${clampedX}px`,
    top: `${topPx}px`,
    transform: placeBelow ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
  }
}

function RelationHoverCard({ hoveredEdge, cardRef }) {
  const { isUrdu } = useLanguage()
  if (!hoveredEdge) return null

  const posStyle = getHoverCardPosition(hoveredEdge.x, hoveredEdge.y, hoveredEdge.containerWidth)

  return (
    <div
      ref={cardRef}
      role="status"
      style={posStyle}
      className="pointer-events-none absolute z-30 w-68 rounded-2xl border border-border bg-surface p-3 text-left shadow-xl"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={hoveredEdge.statusTone} className={`text-[10.5px] ${isUrdu ? 'font-urdu text-xs' : ''}`}>
          {hoveredEdge.statusLabel}
        </Badge>
        {hoveredEdge.bloodLabel ? (
          <Badge tone="warning" className={`text-[10.5px] ${isUrdu ? 'font-urdu text-xs' : ''}`}>
            {hoveredEdge.bloodLabel}
          </Badge>
        ) : null}
      </div>

      <div className="mt-1.5 text-xs font-semibold text-text">{hoveredEdge.title}</div>

      {hoveredEdge.detail ? (
        <div className={`mt-1 text-[11px] leading-snug text-text-muted ${isUrdu ? 'font-urdu text-xs' : ''}`}>
          {hoveredEdge.detail}
        </div>
      ) : null}
    </div>
  )
}

function getMinimapMetrics(layout) {
  const mapW = 168
  const mapH = 104
  const scale = Math.min((mapW - 12) / layout.width, (mapH - 12) / layout.height)
  const offsetX = (mapW - layout.width * scale) / 2
  const offsetY = (mapH - layout.height * scale) / 2
  return { mapW, mapH, scale, offsetX, offsetY }
}

function applyMinimapViewportAttributes(rectEl, state, containerSize, layout) {
  if (!rectEl || !layout?.width || !layout?.height) return
  if (!containerSize?.width) {
    rectEl.setAttribute('visibility', 'hidden')
    return
  }
  const { scale } = getMinimapMetrics(layout)
  const zoom = state?.scale || 1
  rectEl.setAttribute('visibility', 'visible')
  rectEl.setAttribute('x', String(-(state?.positionX || 0) / zoom))
  rectEl.setAttribute('y', String(-(state?.positionY || 0) / zoom))
  rectEl.setAttribute('width', String(containerSize.width / zoom))
  rectEl.setAttribute('height', String(containerSize.height / zoom))
  rectEl.setAttribute('stroke-width', String(Math.max(8, 2 / scale)))
}

const TreeMinimap = memo(function TreeMinimap({
  layout,
  transformStateRef,
  containerSizeRef,
  viewportRectRef,
  onPanToCanvasPoint,
}) {
  useEffect(() => {
    if (!viewportRectRef?.current || !transformStateRef || !containerSizeRef) return
    applyMinimapViewportAttributes(
      viewportRectRef.current,
      transformStateRef.current,
      containerSizeRef.current,
      layout,
    )
  }, [layout, transformStateRef, containerSizeRef, viewportRectRef])

  if (!layout.width || !layout.height) return null
  const { mapW, mapH, scale, offsetX, offsetY } = getMinimapMetrics(layout)

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = (e.clientX - rect.left - offsetX) / scale
    const clickY = (e.clientY - rect.top - offsetY) / scale
    onPanToCanvasPoint(clickX, clickY)
  }

  return (
    <div className="mb-2 overflow-hidden rounded-2xl border border-border bg-surface/95 p-1.5 shadow-md">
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
              fill={
                card.isCenter
                  ? 'var(--primary)'
                  : card.person.gender === 'female'
                    ? 'var(--female-bar)'
                    : 'var(--male-bar)'
              }
              opacity={card.isLinkedDuplicate ? 0.45 : 0.78}
            />
          ))}
          <rect
            ref={viewportRectRef}
            x={0}
            y={0}
            width={0}
            height={0}
            visibility="hidden"
            fill="rgba(23, 59, 46, 0.08)"
            stroke="var(--primary)"
            strokeWidth={Math.max(8, 2 / scale)}
            rx={12}
          />
        </g>
      </svg>
    </div>
  )
})

function TreeLegendPopover({ onClose, onOpenFullGuide }) {
  const { isUrdu, t } = useLanguage()
  return (
    <div
      data-no-canvas-wheel="true"
      className="mb-2 w-80 rounded-2xl border border-border bg-surface p-4 text-xs shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <span className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
          {t('guideTitle')}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenFullGuide?.()
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-white"
          >
            <BookOpen className="h-3 w-3" />
            <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>{t('guide')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium text-text-muted hover:bg-surface-muted ${isUrdu ? 'font-urdu text-xs' : ''}`}
          >
            {t('close')}
          </button>
        </div>
      </div>

      <div className={`mt-3 space-y-2.5 text-[11.5px] text-text-muted ${isUrdu ? 'font-urdu text-xs' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-1.5 rounded-full bg-[var(--male-bar)]" />
            <span className="font-medium text-text">{t('male')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-1.5 rounded-full bg-[var(--female-bar)]" />
            <span className="font-medium text-text">{t('female')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span className="font-medium text-text">{t('living')}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <svg width="38" height="14" viewBox="0 0 38 14" aria-hidden="true">
            <line x1="2" y1="7" x2="36" y2="7" stroke="var(--tree-line-strong)" strokeWidth="2" />
            <circle cx="19" cy="7" r="4" fill="var(--surface)" stroke="var(--primary)" strokeWidth="1.7" />
            <circle cx="19" cy="7" r="1.5" fill="var(--accent)" />
          </svg>
          <span>{t('guideMarriedTitle')}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <svg width="38" height="14" viewBox="0 0 38 14" aria-hidden="true">
            <line x1="2" y1="7" x2="36" y2="7" stroke="var(--tree-line-strong)" strokeWidth="2" />
            <rect
              x="15.5"
              y="3.5"
              width="7"
              height="7"
              transform="rotate(45 19 7)"
              fill="var(--surface)"
              stroke="var(--tree-line-strong)"
              strokeWidth="1.6"
            />
          </svg>
          <span>{t('guideWidowedTitle')}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <svg width="38" height="14" viewBox="0 0 38 14" aria-hidden="true">
            <line
              x1="2"
              y1="7"
              x2="36"
              y2="7"
              stroke="var(--tree-line-strong)"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
          </svg>
          <span>{t('guideDivorcedTitle')}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <svg width="38" height="14" viewBox="0 0 38 14" aria-hidden="true">
            <line
              x1="2"
              y1="7"
              x2="36"
              y2="7"
              stroke="var(--tree-line-adopted)"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
          </svg>
          <span>{t('guideAdoptedTitle')} / {t('guideStepTitle')}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-block h-3.5 w-9 shrink-0 rounded border border-dashed border-primary/60 bg-surface-duplicate" />
          <span>{t('guideLinkedTitle')}</span>
        </div>
      </div>
    </div>
  )
}

const TreeScene = memo(function TreeScene({
  mode,
  layout,
  zoomTier,
  selectedPersonId,
  highlightedPersonId,
  lineageTrace,
  hoveredEdgeKey,
  generationByPersonId,
  canEdit,
  buildUnionHoverPayload,
  buildLineageHoverPayload,
  onShowEdgeHover,
  onHideEdgeHover,
  onSelectCard,
  onDoubleClickCard,
  onHoverPerson,
  onFocusPerson,
  onOpenProfile,
  onOpenPhoto,
  onQuickAdd,
  onToggleCollapseHost,
}) {
  const spousePills = useMemo(
    () =>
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
            y: u.isArch ? u.archY : u.y,
            label: u.bloodLabel,
          })),
    [mode, layout],
  )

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

  const childCountByUnionId = useMemo(() => {
    const map = new Map()
    if (mode === 'descendants') {
      for (const g of layout.childGroups) {
        map.set(g.unionId, g.targets.length)
      }
    }
    return map
  }, [mode, layout])

  const isEdgeHighlighted = useCallback(
    (idA, idB, edgeKey = '') => {
      if (hoveredEdgeKey && edgeKey && hoveredEdgeKey === edgeKey) return true
      if (!lineageTrace?.active) return false
      const target = lineageTrace.targetId
      if (idA === target || idB === target) return true
      return lineageTrace.personIds.has(idA) && lineageTrace.personIds.has(idB)
    },
    [lineageTrace, hoveredEdgeKey],
  )

  return (
    <div
      className="relative"
      style={{ width: `${layout.width}px`, height: `${layout.height}px` }}
    >
      {/* SVG connector layer with interactive relation hit-corridors */}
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
                const edgeKey = `u-${u.union.id}`
                const active = isEdgeHighlighted(u.union.partner1_id, u.union.partner2_id, edgeKey)
                const dimmed = lineageTrace?.active && !active
                const childCount = childCountByUnionId.get(u.union.id) || 0
                const payload = buildUnionHoverPayload(
                  edgeKey,
                  u.union.partner1_id,
                  u.union.partner2_id,
                  u.union.status,
                  u.bloodLabel,
                  u.union,
                  childCount,
                )

                return (
                  <UnionConnector
                    key={edgeKey}
                    isArch={!u.isAdjacentToHost}
                    x1={u.leftX}
                    x2={u.rightX}
                    y={u.dotY}
                    dotX={u.dotX}
                    hostArchX={u.hostArchX ?? u.hostCenterX}
                    spouseCenterX={u.spouseCenterX}
                    cardTopY={u.cardTopY}
                    archY={u.archY}
                    status={u.union.status}
                    active={active}
                    dimmed={dimmed}
                    payload={payload}
                    onShowHover={onShowEdgeHover}
                    onHideHover={onHideEdgeHover}
                  />
                )
              }),
            )}

            {layout.childGroups.map((group) => {
              if (!group.anchor || group.targets.length === 0) return null
              const startX = group.anchor.x
              const startY = group.anchor.y
              const childTopY = group.targets[0].y
              const staggerOffset = (group.unionIndex % 3) * -9
              const barY = childTopY - (ROW_HEIGHT - CARD_HEIGHT) / 2 + staggerOffset

              return (
                <g key={group.key}>
                  {group.targets.map((t, idx) => {
                    const edgeKey = `${group.key}-c-${idx}`
                    const active =
                      isEdgeHighlighted(group.parentId, t.childId, edgeKey) ||
                      (group.spouseId ? isEdgeHighlighted(group.spouseId, t.childId, edgeKey) : false)
                    const dimmed = lineageTrace?.active && !active
                    const style = getEdgeStyle(t.kind, active)
                    const d = buildRoundedStepPath(startX, startY, t.x, t.y, barY, 10)
                    const payload = buildLineageHoverPayload(
                      edgeKey,
                      group.parentId,
                      group.spouseId,
                      t.childId,
                      t.kind,
                    )

                    return (
                      <g key={edgeKey}>
                        <path
                          d={d}
                          fill="none"
                          stroke={style.stroke}
                          strokeWidth={style.strokeWidth}
                          strokeDasharray={style.strokeDasharray}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={dimmed ? 0.22 : 1}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={14}
                          className="pointer-events-auto cursor-help"
                          onMouseEnter={(e) => onShowEdgeHover(e, payload)}
                          onMouseMove={(e) => onShowEdgeHover(e, payload)}
                          onMouseLeave={onHideEdgeHover}
                        />
                      </g>
                    )
                  })}
                </g>
              )
            })}
          </>
        ) : (
          <>
            {layout.lines.map((line) => {
              const midY = line.midY ?? (line.y1 + line.y2) / 2
              const active =
                isEdgeHighlighted(line.fromId, line.toId, line.key) ||
                (line.fromPartnerId ? isEdgeHighlighted(line.fromPartnerId, line.toId, line.key) : false)
              const dimmed = lineageTrace?.active && !active
              const style = getEdgeStyle(line.kind, active)
              const d = buildRoundedStepPath(line.x1, line.y1, line.x2, line.y2, midY, 10)
              const payload = buildLineageHoverPayload(
                line.key,
                line.fromId,
                line.fromPartnerId,
                line.toId,
                line.kind,
              )

              return (
                <g key={line.key}>
                  <path
                    d={d}
                    fill="none"
                    stroke={style.stroke}
                    strokeWidth={style.strokeWidth}
                    strokeDasharray={style.strokeDasharray}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={dimmed ? 0.22 : 1}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    className="pointer-events-auto cursor-help"
                    onMouseEnter={(e) => onShowEdgeHover(e, payload)}
                    onMouseMove={(e) => onShowEdgeHover(e, payload)}
                    onMouseLeave={onHideEdgeHover}
                  />
                </g>
              )
            })}
            {layout.unionLines.map((u) => {
              const active = isEdgeHighlighted(u.partner1Id, u.partner2Id, u.key)
              const dimmed = lineageTrace?.active && !active
              const payload = buildUnionHoverPayload(
                u.key,
                u.partner1Id,
                u.partner2Id,
                u.status,
                u.bloodLabel,
              )

              return (
                <UnionConnector
                  key={u.key}
                  isArch={Boolean(u.isArch)}
                  x1={u.x1}
                  x2={u.x2}
                  y={u.y}
                  dotX={u.dotX}
                  hostArchX={u.hostArchX}
                  spouseCenterX={u.spouseCenterX}
                  cardTopY={u.cardTopY}
                  archY={u.archY}
                  status={u.status}
                  active={active}
                  dimmed={dimmed}
                  payload={payload}
                  onShowHover={onShowEdgeHover}
                  onHideHover={onHideEdgeHover}
                />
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

      {/* Branch collapse / expand pills */}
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
                  top: `${node.collapseAnchor.y + (node.unions.length === 1 ? 28 : 4)}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute z-10 inline-flex h-5 cursor-pointer items-center justify-center rounded-full border px-1.5 font-mono text-[10px] font-semibold shadow-xs transition-all ${
                  node.isCollapsed
                    ? 'border-primary bg-primary text-white hover:bg-primary-hover'
                    : 'border-border bg-surface text-text-muted opacity-85 hover:border-primary hover:text-primary hover:opacity-100'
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
            onOpenPhoto={onOpenPhoto}
            onQuickAdd={onQuickAdd}
          />
        )
      })}
    </div>
  )
})

export function TreeCanvas({
  mode,
  graph,
  layout,
  selectedPersonId,
  highlightedPersonId,
  lineageTrace,
  generationByPersonId,
  canEdit = false,
  hasInspectorOpen = false,
  onSelectCard,
  onDoubleClickCard,
  onHoverPerson,
  onFocusPerson,
  onOpenProfile,
  onOpenPhoto,
  onQuickAdd,
  onToggleCollapseHost,
  onClearSelection,
  onOpenGuide,
  registerControls,
}) {
  const { language, isUrdu, t } = useLanguage()
  const transformRef = useRef(null)
  const containerRef = useRef(null)
  const zoomLabelRef = useRef(null)
  const hoverCardRef = useRef(null)
  const minimapViewportRef = useRef(null)
  const transformStateRef = useRef({ scale: 0.85, positionX: 0, positionY: 0 })
  const containerSizeRef = useRef({ width: 0, height: 0 })
  const zoomTierRef = useRef('standard')
  const zoomTierTimerRef = useRef(null)
  const hoveredEdgeKeyRef = useRef('')
  const isInteractingRef = useRef(false)
  const interactionTimerRef = useRef(null)
  const wheelAnimRef = useRef({
    rafId: null,
    active: false,
    targetScale: 0.85,
    clientX: 0,
    clientY: 0,
    rectLeft: 0,
    rectTop: 0,
  })

  const [zoomTier, setZoomTier] = useState('standard')
  const [minimapOpen, setMinimapOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  const [hoveredEdge, setHoveredEdge] = useState(null)

  const syncZoomDisplay = useCallback((scale, immediateTier = false) => {
    const pct = Math.round(scale * 100)
    if (zoomLabelRef.current) {
      const nextText = `${pct}%`
      if (zoomLabelRef.current.textContent !== nextText) {
        zoomLabelRef.current.textContent = nextText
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
      zoomTierRef.current = nextTier
      setZoomTier(nextTier)
      return
    }
    if (zoomTierTimerRef.current) {
      window.clearTimeout(zoomTierTimerRef.current)
    }
    zoomTierTimerRef.current = window.setTimeout(() => {
      zoomTierTimerRef.current = null
      if (zoomTierRef.current !== nextTier) {
        zoomTierRef.current = nextTier
        setZoomTier(nextTier)
      }
    }, 130)
  }, [])

  const hideEdgeHover = useCallback(() => {
    if (!hoveredEdgeKeyRef.current) return
    hoveredEdgeKeyRef.current = ''
    setHoveredEdge(null)
  }, [])

  const beginInteraction = useCallback(() => {
    if (interactionTimerRef.current) {
      window.clearTimeout(interactionTimerRef.current)
      interactionTimerRef.current = null
    }
    if (!isInteractingRef.current) {
      isInteractingRef.current = true
      containerRef.current?.classList.add('tree-canvas-interacting')
    }
    hideEdgeHover()
  }, [hideEdgeHover])

  const scheduleEndInteraction = useCallback((delayMs = 140) => {
    if (interactionTimerRef.current) {
      window.clearTimeout(interactionTimerRef.current)
    }
    if (delayMs <= 0) {
      interactionTimerRef.current = null
      isInteractingRef.current = false
      containerRef.current?.classList.remove('tree-canvas-interacting')
      return
    }
    interactionTimerRef.current = window.setTimeout(() => {
      interactionTimerRef.current = null
      isInteractingRef.current = false
      containerRef.current?.classList.remove('tree-canvas-interacting')
    }, delayMs)
  }, [])

  const stopWheelAnim = useCallback((nextScale) => {
    const anim = wheelAnimRef.current
    if (anim.rafId) {
      window.cancelAnimationFrame(anim.rafId)
      anim.rafId = null
    }
    anim.active = false
    if (typeof nextScale === 'number') {
      anim.targetScale = nextScale
    }
  }, [])

  const showEdgeHover = useCallback((e, payload) => {
    if (isInteractingRef.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2
    const containerWidth = containerSizeRef.current.width || rect.width

    if (hoveredEdgeKeyRef.current === payload.edgeKey && hoverCardRef.current) {
      const pos = getHoverCardPosition(x, y, containerWidth)
      hoverCardRef.current.style.left = pos.left
      hoverCardRef.current.style.top = pos.top
      hoverCardRef.current.style.transform = pos.transform
      return
    }

    hoveredEdgeKeyRef.current = payload.edgeKey
    setHoveredEdge({ ...payload, x, y, containerWidth })
  }, [])

  const handleCardHoverChange = useCallback(
    (personId) => {
      if (isInteractingRef.current && personId) return
      onHoverPerson?.(personId)
    },
    [onHoverPerson],
  )

  const buildUnionHoverPayload = useCallback(
    (edgeKey, partner1Id, partner2Id, status, bloodLabel, unionObj = null, childCount = 0) => {
      const p1 = graph?.personById.get(partner1Id)
      const p2 = graph?.personById.get(partner2Id)
      const resolvedUnion =
        unionObj ||
        (graph?.unionsOf.get(partner1Id) || []).find(
          (u) => u.partner1_id === partner2Id || u.partner2_id === partner2Id,
        ) ||
        null

      const dateStr = formatUnionDateRange(resolvedUnion)
      const parts = [
        dateStr || null,
        childCount > 0
          ? t(childCount === 1 ? 'hoverChildSingular' : 'hoverChildren', { count: childCount })
          : null,
        resolvedUnion?.notes || null,
      ].filter(Boolean)

      return {
        edgeKey,
        kind: 'union',
        title: `${getFullName(p1)} & ${getFullName(p2)}`,
        statusLabel: translateUnionStatus(language, status),
        statusTone: getUnionStatusTone(status),
        bloodLabel: bloodLabel ? translateBloodLabel(language, bloodLabel) : null,
        detail: parts.join(' · ') || t('guideHoverDesc'),
      }
    },
    [graph, language, t],
  )

  const buildLineageHoverPayload = useCallback(
    (edgeKey, parentId, spouseId, childId, kind) => {
      const parent = graph?.personById.get(parentId)
      const spouse = spouseId ? graph?.personById.get(spouseId) : null
      const child = graph?.personById.get(childId)
      const parentsText = spouse
        ? `${getFullName(parent)} & ${getFullName(spouse)}`
        : getFullName(parent)

      let detail = t('guideBioDesc')
      if (kind === 'adopted') {
        detail = t('guideAdoptedDesc')
      } else if (kind === 'step' || kind === 'foster') {
        detail = t('guideStepDesc')
      }

      const statusLabel =
        kind === 'biological'
          ? t('guideBioTitle')
          : `${translateLineageKind(language, kind)}`

      return {
        edgeKey,
        kind: 'lineage',
        title: `${parentsText} → ${getFullName(child)}`,
        statusLabel,
        statusTone: kind && kind !== 'biological' ? 'warning' : 'neutral',
        bloodLabel: null,
        detail,
      }
    },
    [graph, language, t],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextSize = {
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        }
        containerSizeRef.current = nextSize
        applyMinimapViewportAttributes(
          minimapViewportRef.current,
          transformStateRef.current,
          nextSize,
          layout,
        )
      }
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [layout])

  useEffect(
    () => () => {
      if (zoomTierTimerRef.current) window.clearTimeout(zoomTierTimerRef.current)
      if (interactionTimerRef.current) window.clearTimeout(interactionTimerRef.current)
    },
    [],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined

    const stepZoom = () => {
      const anim = wheelAnimRef.current
      if (!anim.active) {
        anim.rafId = null
        return
      }
      const api = transformRef.current
      if (!api || !containerRef.current) {
        anim.active = false
        anim.rafId = null
        return
      }
      const state = api.instance?.state || api.state
      if (!state) {
        anim.active = false
        anim.rafId = null
        return
      }

      const cx = anim.clientX - anim.rectLeft
      const cy = anim.clientY - anim.rectTop
      const diff = anim.targetScale - state.scale

      let nextScale
      if (Math.abs(diff) < 0.0008) {
        nextScale = anim.targetScale
        anim.active = false
      } else {
        nextScale = state.scale + diff * 0.28
      }

      const ratio = nextScale / (state.scale || 1)
      const nextX = cx - (cx - state.positionX) * ratio
      const nextY = cy - (cy - state.positionY) * ratio
      api.setTransform(nextX, nextY, nextScale, 0)

      if (anim.active) {
        anim.rafId = window.requestAnimationFrame(stepZoom)
      } else {
        anim.rafId = null
        scheduleEndInteraction(80)
      }
    }

    const handleWheel = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-no-canvas-wheel="true"]')) {
        return
      }
      const api = transformRef.current
      const state = api?.instance?.state || api?.state
      if (!api || !state) return

      if (e.cancelable) e.preventDefault()
      beginInteraction()
      scheduleEndInteraction(160)

      const deltaPx =
        e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 360 : e.deltaY
      const clampedDelta = Math.max(-180, Math.min(180, deltaPx))

      const anim = wheelAnimRef.current
      if (!anim.active) {
        anim.targetScale = state.scale
      }
      const rect = el.getBoundingClientRect()
      anim.rectLeft = rect.left
      anim.rectTop = rect.top
      anim.targetScale = Math.max(
        TREE_MIN_SCALE,
        Math.min(TREE_MAX_SCALE, anim.targetScale * Math.exp(-clampedDelta * 0.0022)),
      )
      anim.clientX = e.clientX
      anim.clientY = e.clientY

      if (!anim.active) {
        anim.active = true
        anim.rafId = window.requestAnimationFrame(stepZoom)
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', handleWheel)
      stopWheelAnim()
    }
  }, [stopWheelAnim, beginInteraction, scheduleEndInteraction])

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
    stopWheelAnim(nextScale)
    api.setTransform(posX, posY, nextScale, 240, 'easeOut')
    syncZoomDisplay(nextScale, true)
  }, [layout.width, layout.height, stopWheelAnim, syncZoomDisplay])

  const resetToActualSize = useCallback(() => {
    const api = transformRef.current
    const container = containerRef.current
    if (!api || !container) return
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const targetScale = 1
    const posX = (rect.width - layout.width * targetScale) / 2
    const posY = Math.max(58, (rect.height - layout.height * targetScale) / 2)
    stopWheelAnim(targetScale)
    api.setTransform(posX, posY, targetScale, 220, 'easeOut')
    syncZoomDisplay(targetScale, true)
  }, [layout.width, layout.height, stopWheelAnim, syncZoomDisplay])

  const focusPoint = useCallback(
    (x, y, preferredScale = 0.95) => {
      const api = transformRef.current
      const container = containerRef.current
      if (!api || !container) return
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const targetScale = preferredScale
      const horizontalCenter =
        hasInspectorOpen && rect.width >= 1024 ? (rect.width - 376) / 2 : rect.width / 2
      const posX = horizontalCenter - x * targetScale
      const posY = rect.height / 2 - y * targetScale
      stopWheelAnim(targetScale)
      api.setTransform(posX, posY, targetScale, 260, 'easeOut')
      syncZoomDisplay(targetScale, true)
    },
    [hasInspectorOpen, stopWheelAnim, syncZoomDisplay],
  )

  useEffect(() => {
    registerControls?.({
      zoomIn: () => {
        stopWheelAnim()
        transformRef.current?.zoomIn(0.18, 160, 'easeOut')
      },
      zoomOut: () => {
        stopWheelAnim()
        transformRef.current?.zoomOut(0.18, 160, 'easeOut')
      },
      resetToActualSize,
      fitToScreen,
      focusPoint,
    })
  }, [registerControls, fitToScreen, resetToActualSize, focusPoint, stopWheelAnim])

  useEffect(() => {
    const timer = window.setTimeout(fitToScreen, 60)
    return () => window.clearTimeout(timer)
  }, [fitToScreen, mode])

  const handlePanToCanvasPoint = useCallback(
    (cx, cy) => focusPoint(cx, cy, transformStateRef.current.scale || 0.85),
    [focusPoint],
  )

  return (
    <div
      ref={containerRef}
      onClick={() => onClearSelection?.()}
      onMouseLeave={hideEdgeHover}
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
        wheel={{ disabled: true }}
        zoomAnimation={{ disabled: false, size: 0, animationTime: 160 }}
        pinch={{ step: 4 }}
        doubleClick={{ disabled: true }}
        keyboard={{ disabled: false, zoomStep: 0.08, panStep: 60 }}
        panning={{ velocityDisabled: false }}
        onPanningStart={() => {
          stopWheelAnim()
          hideEdgeHover()
        }}
        onPanning={(ref) => {
          if (ref.instance?.panGesture?.isDrag) {
            beginInteraction()
          }
        }}
        onPanningStop={() => {
          if (isInteractingRef.current) {
            scheduleEndInteraction(60)
          }
        }}
        onInit={(ref) => {
          transformStateRef.current = { ...ref.state }
          syncZoomDisplay(ref.state.scale, true)
          wheelAnimRef.current.targetScale = ref.state.scale
          applyMinimapViewportAttributes(
            minimapViewportRef.current,
            transformStateRef.current,
            containerSizeRef.current,
            layout,
          )
        }}
        onTransform={(_ref, state) => {
          transformStateRef.current = state
          syncZoomDisplay(state.scale)
          applyMinimapViewportAttributes(
            minimapViewportRef.current,
            state,
            containerSizeRef.current,
            layout,
          )
        }}
      >
        <TransformComponent
          wrapperStyle={{ width: '100%', height: '100%' }}
          contentStyle={{ width: `${layout.width}px`, height: `${layout.height}px` }}
        >
          <TreeScene
            mode={mode}
            layout={layout}
            zoomTier={zoomTier}
            selectedPersonId={selectedPersonId}
            highlightedPersonId={highlightedPersonId}
            lineageTrace={lineageTrace}
            hoveredEdgeKey={hoveredEdge?.edgeKey || ''}
            generationByPersonId={generationByPersonId}
            canEdit={canEdit}
            buildUnionHoverPayload={buildUnionHoverPayload}
            buildLineageHoverPayload={buildLineageHoverPayload}
            onShowEdgeHover={showEdgeHover}
            onHideEdgeHover={hideEdgeHover}
            onSelectCard={onSelectCard}
            onDoubleClickCard={onDoubleClickCard}
            onHoverPerson={handleCardHoverChange}
            onFocusPerson={onFocusPerson}
            onOpenProfile={onOpenProfile}
            onOpenPhoto={onOpenPhoto}
            onQuickAdd={onQuickAdd}
            onToggleCollapseHost={onToggleCollapseHost}
          />
        </TransformComponent>
      </TransformWrapper>

      {/* Screen-space Relation Hover Dialog (crisp at any zoom level!) */}
      <RelationHoverCard
        hoveredEdge={hoveredEdge}
        cardRef={hoverCardRef}
      />

      {/* Bottom-Left: Quick Lines & Relations Key + Full Guide Launcher */}
      <div
        className="absolute bottom-3 left-3 z-20 flex flex-col items-start"
        onClick={(e) => e.stopPropagation()}
      >
        {legendOpen ? (
          <TreeLegendPopover
            onClose={() => setLegendOpen(false)}
            onOpenFullGuide={onOpenGuide}
          />
        ) : null}
        <div className="flex items-center gap-1 rounded-full border border-border bg-surface p-1 text-[11px] font-medium text-text-muted shadow-sm">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-text transition-colors hover:bg-surface-muted"
          >
            <Info className="h-3.5 w-3.5 text-primary" />
            <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>{t('linesKey')}</span>
          </button>
          <span className="text-border" aria-hidden="true">|</span>
          <button
            type="button"
            onClick={onOpenGuide}
            title="Lines and relations visual guide"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-primary transition-colors hover:bg-surface-muted"
          >
            <BookOpen className="h-3 w-3" />
            <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>{t('guide')}</span>
          </button>
          <span className="hidden text-border xl:inline" aria-hidden="true">|</span>
          <span className={`hidden pr-2 xl:inline ${isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}`}>
            {t('hoverHint')}
          </span>
        </div>
      </div>

      {/* Bottom-Right: Minimap + Zoom Controls */}
      <div
        className={`absolute bottom-3 z-20 flex flex-col items-end transition-all duration-200 ${
          hasInspectorOpen ? 'right-3 lg:right-[384px]' : 'right-3'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {minimapOpen ? (
          <TreeMinimap
            layout={layout}
            transformStateRef={transformStateRef}
            containerSizeRef={containerSizeRef}
            viewportRectRef={minimapViewportRef}
            onPanToCanvasPoint={handlePanToCanvasPoint}
          />
        ) : null}

        <div className="flex items-center gap-0.5 rounded-2xl border border-border bg-surface p-1 shadow-sm">
          <button
            type="button"
            onClick={() => {
              stopWheelAnim()
              transformRef.current?.zoomOut(0.18, 160, 'easeOut')
            }}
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
            <span ref={zoomLabelRef}>85%</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopWheelAnim()
              transformRef.current?.zoomIn(0.18, 160, 'easeOut')
            }}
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
            <span className={`hidden sm:inline ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}>
              {t('fit')}
            </span>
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
