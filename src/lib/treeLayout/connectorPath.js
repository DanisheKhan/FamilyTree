/**
 * Builds an orthogonal SVG path from (x1, y1) -> horizontal segment at midY -> (x2, y2)
 * with smooth quadratic corner arcs so connector lines look architectural and easy to trace.
 */
export function buildRoundedStepPath(x1, y1, x2, y2, midY, radius = 10) {
  const dx = x2 - x1
  if (Math.abs(dx) < 0.75) {
    return `M ${x1} ${y1} L ${x2} ${y2}`
  }

  const dy1 = midY - y1
  const dy2 = y2 - midY
  const dirX = dx > 0 ? 1 : -1
  const dirY1 = dy1 >= 0 ? 1 : -1
  const dirY2 = dy2 >= 0 ? 1 : -1

  const r1 = Math.min(radius, Math.abs(dx) / 2, Math.abs(dy1))
  const r2 = Math.min(radius, Math.abs(dx) / 2, Math.abs(dy2))

  const corner1Y = midY - dirY1 * r1
  const corner1EndX = x1 + dirX * r1
  const corner2StartX = x2 - dirX * r2
  const corner2Y = midY + dirY2 * r2

  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${corner1Y}`,
    `Q ${x1} ${midY} ${corner1EndX} ${midY}`,
    `L ${corner2StartX} ${midY}`,
    `Q ${x2} ${midY} ${x2} ${corner2Y}`,
    `L ${x2} ${y2}`,
  ].join(' ')
}

/**
 * Builds an upper arch connector above two partner cards when >= 3 spouses cannot sit adjacent.
 */
export function buildTopArchPath(x1, yBase, x2, archY, radius = 10) {
  const dx = x2 - x1
  if (Math.abs(dx) < 1) {
    return `M ${x1} ${yBase} L ${x2} ${archY}`
  }
  const dirX = dx > 0 ? 1 : -1
  const vertSpan = Math.abs(yBase - archY)
  const r = Math.min(radius, Math.abs(dx) / 2, vertSpan)

  return [
    `M ${x1} ${yBase}`,
    `L ${x1} ${archY + r}`,
    `Q ${x1} ${archY} ${x1 + dirX * r} ${archY}`,
    `L ${x2 - dirX * r} ${archY}`,
    `Q ${x2} ${archY} ${x2} ${archY + r}`,
    `L ${x2} ${yBase}`,
  ].join(' ')
}
