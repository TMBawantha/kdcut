export function wheelDistance(event: WheelEvent, pane: HTMLElement) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.deltaX || event.defaultPrevented) return 0
  if (!event.shiftKey && pane.scrollHeight > pane.clientHeight) return 0
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pane.clientWidth : 1
  return event.deltaY * unit
}

export function bindWheel(pane: HTMLDivElement | null) {
  if (!pane) return
  function scroll(event: WheelEvent) {
    if (!pane) return
    const delta = wheelDistance(event, pane)
    if (!delta) return
    const before = pane.scrollLeft
    pane.scrollLeft += delta
    if (pane.scrollLeft !== before) event.preventDefault()
  }
  pane.addEventListener('wheel', scroll, { passive: false })
  return () => pane.removeEventListener('wheel', scroll)
}
