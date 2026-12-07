import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Code2, Info, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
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
import { applyMinimapViewportAttributes, useViewportCamera } from './useViewportCamera'

export const TREE_MIN_SCALE = 0.12
export const TREE_MAX_SCALE = 2.5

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
      className={`pointer-events-none absolute z-10 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-warning/40 bg-[#FFFDF7] px-2.5 text-[10px] font-semibold text-[#8A5A00] ring-2 ring-bg ${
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
      className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-full border border-warning/40 bg-[#FFFDF7] px-2 text-[9.5px] font-semibold capitalize text-[#8A5A00] ring-2 ring-bg ${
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

function CreatorCreditPill({ creatorPerson, compact = false, onSelectCreator }) {
  const { isUrdu, t } = useLanguage()
  if (!creatorPerson) return null
  const fullName = getFullName(creatorPerson)
  return (
    <button
      type="button"
      onClick={() => onSelectCreator?.(creatorPerson.id)}
      title={`${t('createdByPrefix')} ${fullName} — ${t('creatorBadge')}`}
      className={`inline-flex max-w-full cursor-pointer items-center whitespace-nowrap rounded-full border border-warning/50 bg-surface font-medium text-text shadow-sm transition-all hover:border-primary/45 hover:shadow-md ${
        compact
          ? 'h-9 gap-1.5 py-1 pr-3 pl-1.5 text-[11px]'
          : 'h-10 gap-2 py-1 pr-3.5 pl-1.5 text-xs'
      }`}
    >
      <Avatar
        person={creatorPerson}
        size="pill"
        circle
        className="shrink-0 ring-1 ring-warning/40"
      />
      <Code2 className="h-3.5 w-3.5 shrink-0 text-warning" />
      <span className={`text-text-muted ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
        {t('createdByPrefix')}
      </span>
      <span className="truncate font-semibold text-primary">{fullName}</span>
    </button>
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
    <div className="mb-2 max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-md">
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
      className="mb-2 w-[calc(100vw-24px)] max-w-80 rounded-2xl border border-border bg-surface p-4 text-xs shadow-xl"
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
  sceneRef,
  mode,
  layout,
  selectedPersonId,
  highlightedPersonId,
  creatorPersonId,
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

  // Consolidate inactive connector strokes into compound SVG <path> strings so Skia draws
  // all standard edges in minimal batches, while keeping highlighted paths & lazy hit targets crisp.
  const svgModel = useMemo(() => {
    const bioNormal = []
    const adoptedNormal = []
    const stepNormal = []
    const unionSolidNormal = []
    const unionDashedNormal = []
    const activeLines = []
    const activeUnions = []
    const markers = []
    const hitCorridors = []
    const hitCircles = []
    const edgeSpecs = []

    const pushLineBucket = (kind, d) => {
      if (kind === 'adopted') {
        adoptedNormal.push(d)
      } else if (kind === 'step' || kind === 'foster') {
        stepNormal.push(d)
      } else {
        bioNormal.push(d)
      }
    }

    const pushUnion = ({
      edgeKey,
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
      partner1Id,
      partner2Id,
      bloodLabel,
      unionObj,
      childCount,
    }) => {
      const active = isEdgeHighlighted(partner1Id, partner2Id, edgeKey)
      const dimmed = Boolean(lineageTrace?.active && !active)
      const isDashed = status === 'divorced' || status === 'separated'
      const markerY = isArch ? archY : y
      const d = isArch
        ? buildTopArchPath(hostArchX, cardTopY, spouseCenterX, archY)
        : `M ${x1} ${y} L ${x2} ${y}`

      if (active) {
        activeUnions.push({ key: edgeKey, d, isDashed })
      } else if (isDashed) {
        unionDashedNormal.push(d)
      } else {
        unionSolidNormal.push(d)
      }

      markers.push({ key: `m-${edgeKey}`, x: dotX, y: markerY, status, active, dimmed })

      const specIdx = edgeSpecs.length
      edgeSpecs.push({
        type: 'union',
        edgeKey,
        partner1Id,
        partner2Id,
        status,
        bloodLabel,
        unionObj,
        childCount,
      })
      hitCorridors.push({ key: `hc-${edgeKey}`, d, width: 16, specIdx })
      hitCircles.push({ key: `hd-${edgeKey}`, cx: dotX, cy: markerY, specIdx })
    }

    const pushChildEdge = ({ edgeKey, d, parentId, spouseId, childId, kind }) => {
      const active =
        isEdgeHighlighted(parentId, childId, edgeKey) ||
        (spouseId ? isEdgeHighlighted(spouseId, childId, edgeKey) : false)

      if (active) {
        activeLines.push({ key: edgeKey, d, kind })
      } else {
        pushLineBucket(kind, d)
      }

      const specIdx = edgeSpecs.length
      edgeSpecs.push({
        type: 'lineage',
        edgeKey,
        parentId,
        spouseId,
        childId,
        kind,
      })
      hitCorridors.push({ key: `hc-${edgeKey}`, d, width: 14, specIdx })
    }

    if (mode === 'descendants') {
      for (const node of layout.nodes) {
        for (const u of node.unions) {
          const edgeKey = `u-${u.union.id}`
          pushUnion({
            edgeKey,
            isArch: !u.isAdjacentToHost,
            x1: u.leftX,
            x2: u.rightX,
            y: u.dotY,
            dotX: u.dotX,
            hostArchX: u.hostArchX ?? u.hostCenterX,
            spouseCenterX: u.spouseCenterX,
            cardTopY: u.cardTopY,
            archY: u.archY,
            status: u.union.status,
            partner1Id: u.union.partner1_id,
            partner2Id: u.union.partner2_id,
            bloodLabel: u.bloodLabel,
            unionObj: u.union,
            childCount: childCountByUnionId.get(u.union.id) || 0,
          })
        }
      }

      for (const group of layout.childGroups) {
        if (!group.anchor || group.targets.length === 0) continue
        const startX = group.anchor.x
        const startY = group.anchor.y
        const childTopY = group.targets[0].y
        const staggerOffset = (group.unionIndex % 3) * -9
        const barY = childTopY - (ROW_HEIGHT - CARD_HEIGHT) / 2 + staggerOffset

        group.targets.forEach((t, idx) => {
          const edgeKey = `${group.key}-c-${idx}`
          const d = buildRoundedStepPath(startX, startY, t.x, t.y, barY, 10)
          pushChildEdge({
            edgeKey,
            d,
            parentId: group.parentId,
            spouseId: group.spouseId,
            childId: t.childId,
            kind: t.kind,
          })
        })
      }
    } else {
      for (const line of layout.lines) {
        const midY = line.midY ?? (line.y1 + line.y2) / 2
        const d = buildRoundedStepPath(line.x1, line.y1, line.x2, line.y2, midY, 10)
        pushChildEdge({
          edgeKey: line.key,
          d,
          parentId: line.fromId,
          spouseId: line.fromPartnerId,
          childId: line.toId,
          kind: line.kind,
        })
      }
      for (const u of layout.unionLines) {
        pushUnion({
          edgeKey: u.key,
          isArch: Boolean(u.isArch),
          x1: u.x1,
          x2: u.x2,
          y: u.y,
          dotX: u.dotX,
          hostArchX: u.hostArchX,
          spouseCenterX: u.spouseCenterX,
          cardTopY: u.cardTopY,
          archY: u.archY,
          status: u.status,
          partner1Id: u.partner1Id,
          partner2Id: u.partner2Id,
          bloodLabel: u.bloodLabel,
          unionObj: null,
          childCount: 0,
        })
      }
    }

    return {
      bioNormalD: bioNormal.join(' '),
      adoptedNormalD: adoptedNormal.join(' '),
      stepNormalD: stepNormal.join(' '),
      unionSolidNormalD: unionSolidNormal.join(' '),
      unionDashedNormalD: unionDashedNormal.join(' '),
      activeLines,
      activeUnions,
      markers,
      hitCorridors,
      hitCircles,
      edgeSpecs,
    }
  }, [mode, layout, lineageTrace, childCountByUnionId, isEdgeHighlighted])

  const buildPayloadForSpec = useCallback(
    (spec) => {
      if (!spec) return null
      if (spec.type === 'union') {
        return buildUnionHoverPayload(
          spec.edgeKey,
          spec.partner1Id,
          spec.partner2Id,
          spec.status,
          spec.bloodLabel,
          spec.unionObj,
          spec.childCount,
        )
      }
      return buildLineageHoverPayload(
        spec.edgeKey,
        spec.parentId,
        spec.spouseId,
        spec.childId,
        spec.kind,
      )
    },
    [buildUnionHoverPayload, buildLineageHoverPayload],
  )

  const handleHitPointer = useCallback(
    (e) => {
      const idxStr = e.currentTarget.getAttribute('data-edge-idx')
      if (idxStr == null) return
      const spec = svgModel.edgeSpecs[Number(idxStr)]
      const payload = buildPayloadForSpec(spec)
      if (payload) onShowEdgeHover(e, payload)
    },
    [svgModel.edgeSpecs, buildPayloadForSpec, onShowEdgeHover],
  )

  const hasTrace = Boolean(lineageTrace?.active)

  return (
    <div
      ref={sceneRef}
      data-zoom-tier="standard"
      className="relative"
      style={{ width: `${layout.width}px`, height: `${layout.height}px` }}
    >
      {/* Batched SVG connector layer with deferred interactive hit-corridors */}
      <svg
        width={layout.width}
        height={layout.height}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <g opacity={hasTrace ? 0.24 : 1}>
          {svgModel.bioNormalD ? (
            <path
              d={svgModel.bioNormalD}
              fill="none"
              stroke="var(--tree-line)"
              strokeWidth={1.65}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {svgModel.adoptedNormalD ? (
            <path
              d={svgModel.adoptedNormalD}
              fill="none"
              stroke="var(--tree-line-adopted)"
              strokeWidth={1.75}
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {svgModel.stepNormalD ? (
            <path
              d={svgModel.stepNormalD}
              fill="none"
              stroke="var(--tree-line-adopted)"
              strokeWidth={1.5}
              strokeDasharray="2 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {svgModel.unionSolidNormalD ? (
            <path
              d={svgModel.unionSolidNormalD}
              fill="none"
              stroke="var(--tree-line-strong)"
              strokeWidth={2.05}
              strokeLinecap="round"
            />
          ) : null}
          {svgModel.unionDashedNormalD ? (
            <path
              d={svgModel.unionDashedNormalD}
              fill="none"
              stroke="var(--tree-line-strong)"
              strokeWidth={2.05}
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
          ) : null}
        </g>

        {svgModel.activeLines.map((item) => (
          <path
            key={item.key}
            d={item.d}
            fill="none"
            stroke={item.kind && item.kind !== 'biological' ? 'var(--tree-line-adopted)' : 'var(--tree-line-active)'}
            strokeWidth={2.6}
            strokeDasharray={
              item.kind === 'adopted' ? '5 4' : item.kind === 'step' || item.kind === 'foster' ? '2 3' : undefined
            }
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {svgModel.activeUnions.map((item) => (
          <path
            key={item.key}
            d={item.d}
            fill="none"
            stroke="var(--tree-line-active)"
            strokeWidth={2.6}
            strokeDasharray={item.isDashed ? '6 4' : undefined}
            strokeLinecap="round"
          />
        ))}

        {svgModel.markers.map((m) => (
          <g key={m.key} opacity={m.dimmed ? 0.25 : 1}>
            <UnionMarker x={m.x} y={m.y} status={m.status} isActive={m.active} />
          </g>
        ))}

        <g className="tree-hit-layer">
          {svgModel.hitCorridors.map((hc) => (
            <path
              key={hc.key}
              d={hc.d}
              data-edge-idx={hc.specIdx}
              fill="none"
              stroke="transparent"
              strokeWidth={hc.width}
              className="pointer-events-auto cursor-help"
              onMouseEnter={handleHitPointer}
              onMouseMove={handleHitPointer}
              onMouseLeave={onHideEdgeHover}
            />
          ))}
          {svgModel.hitCircles.map((hd) => (
            <circle
              key={hd.key}
              cx={hd.cx}
              cy={hd.cy}
              r={12}
              data-edge-idx={hd.specIdx}
              fill="transparent"
              className="pointer-events-auto cursor-help"
              onMouseEnter={handleHitPointer}
              onMouseMove={handleHitPointer}
              onMouseLeave={onHideEdgeHover}
            />
          ))}
        </g>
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
                className={`absolute z-10 inline-flex h-5 cursor-pointer items-center justify-center rounded-full border px-1.5 font-mono text-[10px] font-semibold transition-colors ${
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
        const isCreator = Boolean(creatorPersonId && creatorPersonId === card.person.id)
        const dimmed =
          lineageTrace?.active && !lineageTrace.personIds.has(card.person.id)

        return (
          <PersonCard
            key={card.key}
            card={card}
            selected={isSelected}
            highlighted={isHighlighted}
            isCreator={isCreator}
            dimmed={Boolean(dimmed)}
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
  creatorPersonId = '',
  creatorPerson = null,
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
  onSelectCreator,
  registerControls,
}) {
  const { language, isUrdu, t } = useLanguage()
  const hoverCardRef = useRef(null)
  const hoveredEdgeKeyRef = useRef('')
  const hasFittedInitialRef = useRef(false)
  const hasUserInteractedRef = useRef(false)
  const lastViewportWidthRef = useRef(0)

  const [minimapOpen, setMinimapOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  const [hoveredEdge, setHoveredEdge] = useState(null)

  const hideEdgeHover = useCallback(() => {
    if (!hoveredEdgeKeyRef.current) return
    hoveredEdgeKeyRef.current = ''
    setHoveredEdge(null)
  }, [])

  const handleInteractionBegin = useCallback(() => {
    hasUserInteractedRef.current = true
    onHoverPerson?.(null)
    hideEdgeHover()
  }, [onHoverPerson, hideEdgeHover])

  const {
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
  } = useViewportCamera({
    layout,
    minScale: TREE_MIN_SCALE,
    maxScale: TREE_MAX_SCALE,
    initialScale: 0.85,
    onInteractionBegin: handleInteractionBegin,
  })

  const showEdgeHover = useCallback(
    (e, payload) => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(hover: none) and (pointer: coarse)').matches
      ) {
        return
      }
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
    },
    [isInteractingRef, containerRef, containerSizeRef],
  )

  const handleCardHoverChange = useCallback(
    (personId) => {
      if (isInteractingRef.current && personId) return
      onHoverPerson?.(personId)
    },
    [isInteractingRef, onHoverPerson],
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

  const fitToScreen = useCallback(
    (immediate = false, markUserAction = false) => {
      const container = containerRef.current
      if (!container || !layout.width || !layout.height) return
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      if (markUserAction) hasUserInteractedRef.current = true
      const isNarrow = rect.width < 640
      const padX = isNarrow ? 24 : 48
      const padY = isNarrow ? 72 : 84
      const topPad = isNarrow ? 58 : 58
      const scaleX = (rect.width - padX) / layout.width
      const scaleY = (rect.height - padY) / layout.height
      const nextScale = Math.max(TREE_MIN_SCALE, Math.min(1, Math.min(scaleX, scaleY)))
      const posX = (rect.width - layout.width * nextScale) / 2
      const posY = Math.max(topPad, (rect.height - layout.height * nextScale) / 2)
      easeTo(posX, posY, nextScale, immediate ? 0 : 210)
    },
    [containerRef, layout.width, layout.height, easeTo],
  )

  const fitInitialView = useCallback(
    (immediate = false) => {
      const container = containerRef.current
      if (!container || !layout.width || !layout.height) return
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      lastViewportWidthRef.current = rect.width

      const isNarrow = rect.width < 640
      const padX = isNarrow ? 24 : 48
      const padY = isNarrow ? 72 : 84
      const fitScale = Math.max(
        TREE_MIN_SCALE,
        Math.min(1, Math.min((rect.width - padX) / layout.width, (rect.height - padY) / layout.height)),
      )

      // On narrow mobile screens with wide multi-generation trees, frame the root couple
      // or focus person at a legible scale instead of shrinking to tiny unreadable dots.
      if (isNarrow && fitScale < 0.46) {
        if (mode === 'focus') {
          const centerCard = layout.cards?.find((c) => c.isCenter) || layout.cards?.[0]
          if (centerCard) {
            const targetScale = 0.62
            const posX = rect.width / 2 - (centerCard.x + centerCard.width / 2) * targetScale
            const posY = rect.height * 0.44 - (centerCard.y + centerCard.height / 2) * targetScale
            easeTo(posX, posY, targetScale, immediate ? 0 : 210)
            return
          }
        } else {
          const rootNode = layout.nodes?.[0]
          const firstCard = layout.cards?.[0]
          if (rootNode || firstCard) {
            const targetScale = 0.56
            const centerX = rootNode
              ? rootNode.x + rootNode.width / 2
              : firstCard.x + firstCard.width / 2
            const topY = rootNode ? rootNode.y : firstCard.y
            const posX = rect.width / 2 - centerX * targetScale
            const posY = 74 - topY * targetScale
            easeTo(posX, posY, targetScale, immediate ? 0 : 210)
            return
          }
        }
      }

      fitToScreen(immediate, false)
    },
    [containerRef, layout.width, layout.height, layout.cards, layout.nodes, mode, easeTo, fitToScreen],
  )

  const resetToActualSize = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    hasUserInteractedRef.current = true
    const targetScale = 1
    const posX = (rect.width - layout.width * targetScale) / 2
    const posY = Math.max(58, (rect.height - layout.height * targetScale) / 2)
    easeTo(posX, posY, targetScale, 200)
  }, [containerRef, layout.width, layout.height, easeTo])

  const focusPoint = useCallback(
    (x, y, preferredScale = 0.95) => {
      const container = containerRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const targetScale = preferredScale
      const horizontalCenter =
        hasInspectorOpen && rect.width >= 1024 ? (rect.width - 376) / 2 : rect.width / 2
      const verticalCenter =
        hasInspectorOpen && rect.width < 1024 ? rect.height * 0.23 : rect.height / 2
      const posX = horizontalCenter - x * targetScale
      const posY = verticalCenter - y * targetScale
      easeTo(posX, posY, targetScale, 230, horizontalCenter, verticalCenter)
    },
    [containerRef, hasInspectorOpen, easeTo],
  )

  useEffect(() => {
    registerControls?.({
      zoomIn: () => {
        hasUserInteractedRef.current = true
        zoomByFactor(1.22)
      },
      zoomOut: () => {
        hasUserInteractedRef.current = true
        zoomByFactor(1 / 1.22)
      },
      resetToActualSize,
      fitToScreen: (immediate) => fitToScreen(immediate, true),
      focusPoint: (x, y, preferredScale) => {
        hasUserInteractedRef.current = true
        focusPoint(x, y, preferredScale)
      },
    })
  }, [registerControls, zoomByFactor, fitToScreen, resetToActualSize, focusPoint])

  useEffect(() => {
    hasUserInteractedRef.current = false
    const timer = window.setTimeout(() => {
      const immediate = !hasFittedInitialRef.current
      hasFittedInitialRef.current = true
      fitInitialView(immediate)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [fitInitialView, mode])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const obs = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width
      if (!width) return
      if (
        !hasUserInteractedRef.current &&
        Math.abs(width - lastViewportWidthRef.current) > 24
      ) {
        fitInitialView(true)
      }
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [containerRef, fitInitialView])

  const handlePanToCanvasPoint = useCallback(
    (cx, cy) => focusPoint(cx, cy, transformStateRef.current.scale || 0.85),
    [focusPoint, transformStateRef],
  )

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onClick={() => onClearSelection?.()}
      onMouseLeave={hideEdgeHover}
      className="tree-canvas-grid relative h-full min-h-0 w-full flex-1 cursor-grab overflow-hidden outline-none select-none active:cursor-grabbing"
    >
      <div
        ref={stageRef}
        className="tree-stage"
        style={{ width: `${layout.width}px`, height: `${layout.height}px` }}
      >
        <TreeScene
          sceneRef={sceneRef}
          mode={mode}
          layout={layout}
          selectedPersonId={selectedPersonId}
          highlightedPersonId={highlightedPersonId}
          creatorPersonId={creatorPersonId}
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
      </div>

      {/* Screen-space Relation Hover Dialog (crisp at any zoom level!) */}
      <RelationHoverCard
        hoveredEdge={hoveredEdge}
        cardRef={hoverCardRef}
      />

      {/* Bottom Controls Container: Mobile stacks Creator pill cleanly above the controls row; md+ places all 3 inline */}
      <div
        className={`pointer-events-none absolute inset-x-2.5 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex-col gap-2 transition-all duration-200 sm:inset-x-3 ${
          hasInspectorOpen ? 'hidden lg:right-[384px] lg:flex' : 'flex'
        }`}
      >
        {/* Mobile Bottom-Center Creator Pill */}
        {creatorPerson && !legendOpen && !minimapOpen ? (
          <div
            data-canvas-overlay="true"
            data-no-canvas-wheel="true"
            className="tree-overlay-bar pointer-events-auto flex justify-center md:hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <CreatorCreditPill
              creatorPerson={creatorPerson}
              compact
              onSelectCreator={onSelectCreator}
            />
          </div>
        ) : null}

        {/* Bottom Controls Row: Left (Lines Key & Guide), Center (Creator Credit on md+), Right (Minimap & Zoom) */}
        <div className="flex w-full items-end justify-between gap-2">
          {/* Bottom-Left: Quick Lines & Relations Key + Full Guide Launcher */}
          <div
            data-canvas-overlay="true"
            data-no-canvas-wheel="true"
            className="tree-overlay-bar pointer-events-auto flex shrink-0 flex-col items-start"
            onClick={(e) => e.stopPropagation()}
          >
            {legendOpen ? (
              <TreeLegendPopover
                onClose={() => setLegendOpen(false)}
                onOpenFullGuide={onOpenGuide}
              />
            ) : null}
            <div className="flex h-9 items-center gap-0.5 rounded-full border border-border bg-surface p-1 text-[11px] font-medium text-text-muted shadow-sm sm:h-10 sm:gap-1">
              <button
                type="button"
                onClick={() => setLegendOpen((v) => !v)}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-text transition-colors hover:bg-surface-muted sm:h-8 sm:gap-1.5 sm:px-2.5"
              >
                <Info className="h-3.5 w-3.5 text-primary" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>{t('linesKey')}</span>
              </button>
              <span className="text-border" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={onOpenGuide}
                title="Lines and relations visual guide"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-primary transition-colors hover:bg-surface-muted sm:h-8 sm:px-2.5"
              >
                <BookOpen className="h-3 w-3" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>{t('guide')}</span>
              </button>
              <span className="hidden text-border xl:inline" aria-hidden="true">|</span>
              <span className={`hidden pr-2.5 xl:inline ${isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}`}>
                {t('hoverHint')}
              </span>
            </div>
          </div>

          {/* Bottom-Center: Creator & Developer Credit Pill (md+) */}
          {creatorPerson ? (
            <div
              data-canvas-overlay="true"
              data-no-canvas-wheel="true"
              className="tree-overlay-bar pointer-events-auto hidden min-w-0 justify-center md:flex"
              onClick={(e) => e.stopPropagation()}
            >
              <CreatorCreditPill
                creatorPerson={creatorPerson}
                onSelectCreator={onSelectCreator}
              />
            </div>
          ) : null}

          {/* Bottom-Right: Minimap + Zoom Controls */}
          <div
            data-canvas-overlay="true"
            data-no-canvas-wheel="true"
            className="tree-overlay-bar pointer-events-auto flex shrink-0 flex-col items-end"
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

            <div className="flex h-9 items-center gap-0.5 rounded-full border border-border bg-surface p-1 text-[11px] font-medium text-text-muted shadow-sm sm:h-10">
              <button
                type="button"
                onClick={() => zoomByFactor(1 / 1.22)}
                aria-label="Zoom out"
                title="Zoom out"
                className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-text sm:inline-flex sm:h-8 sm:w-8"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetToActualSize}
                title="Reset zoom to 100%"
                className="inline-flex h-7 w-[44px] cursor-pointer items-center justify-center rounded-full px-1 font-mono text-[11px] font-medium text-text transition-colors hover:bg-surface-muted sm:h-8 sm:w-[50px] sm:px-1.5 sm:text-xs"
              >
                <span ref={zoomLabelRef} className="tree-zoom-readout inline-block w-full text-center">
                  85%
                </span>
              </button>
              <button
                type="button"
                onClick={() => zoomByFactor(1.22)}
                aria-label="Zoom in"
                title="Zoom in"
                className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-text sm:inline-flex sm:h-8 sm:w-8"
              >
                <Plus className="h-4 w-4" />
              </button>
              <div className="mx-0.5 hidden h-4 w-px bg-border sm:mx-1 sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => fitToScreen(false, true)}
                title="Fit tree to screen"
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[11px] font-medium text-text transition-colors hover:bg-surface-muted sm:h-8 sm:px-2.5 sm:text-xs"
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
                className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8 ${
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
      </div>
    </div>
  )
}
