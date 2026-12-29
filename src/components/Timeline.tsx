import { followPosition } from '../lib/follow'
import { useLayoutEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useProjectStore } from '../store/projectStore'
import type { TimelineClip } from '../types'

function clipColor(clip: TimelineClip): string {
  if (clip.kind === 'audio') return '#0f766e'
  if (clip.kind === 'text') return '#b45309'
  if (clip.kind === 'image') return '#4338ca'
  return '#1d4ed8'
}

export function Timeline() {
  const tracks = useProjectStore((state) => state.tracks)
  const clips = useProjectStore((state) => state.clips)
  const playhead = useProjectStore((state) => state.playhead)
  const pxPerSecond = useProjectStore((state) => state.pxPerSecond)
  const selectedClipId = useProjectStore((state) => state.selectedClipId)
  const duration = useProjectStore((state) => state.duration)
  const selectClip = useProjectStore((state) => state.selectClip)
  const setPlayhead = useProjectStore((state) => state.setPlayhead)
  const setPlaying = useProjectStore((state) => state.setPlaying)
  const moveClip = useProjectStore((state) => state.moveClip)
  const trimClip = useProjectStore((state) => state.trimClip)
  const persist = useProjectStore((state) => state.persist)
  const splitSelected = useProjectStore((state) => state.splitSelected)
  const deleteSelected = useProjectStore((state) => state.deleteSelected)
  const addTextOverlay = useProjectStore((state) => state.addTextOverlay)

  const laneWidth = Math.max(duration() * pxPerSecond + 240, 800)
  const dragRef = useRef<{
    clipId: string
    mode: 'move' | 'start' | 'end'
    originX: number
    originStart: number
    originEnd: number
  } | null>(null)

  const playing = useProjectStore((state) => state.playing)
  const lineRef = useRef<HTMLDivElement>(null)
  const manual = useRef(false)

  useLayoutEffect(() => {
    const pane = lineRef.current?.closest<HTMLElement>('.timeline-scroll')
    if (!playing || !pane) return
    manual.current = false
    const suspend = () => { manual.current = true }
    pane.addEventListener('wheel', suspend)
    pane.addEventListener('pointerdown', suspend)
    return () => {
      pane.removeEventListener('wheel', suspend)
      pane.removeEventListener('pointerdown', suspend)
    }
  }, [playing])

  useLayoutEffect(() => {
    const line = lineRef.current
    const pane = line?.closest<HTMLElement>('.timeline-scroll')
    if (!playing || manual.current || dragRef.current || !line || !pane) return
    const left = followPosition(line.offsetLeft, pane.scrollLeft, pane.clientWidth)
    if (left !== pane.scrollLeft) pane.scrollLeft = left
  }, [playing, playhead, pxPerSecond])

  const ticks = useMemo(() => {
    const total = Math.ceil(duration() + 4)
    return Array.from({ length: total + 1 }, (_, index) => index)
  }, [duration, clips])

  const timeFromEvent = (event: ReactPointerEvent | PointerEvent, lane: HTMLElement) => {
    const rect = lane.getBoundingClientRect()
    return Math.max(0, (event.clientX - rect.left) / pxPerSecond)
  }

  return (
    <section className="timeline">
      <div className="timeline-toolbar">
        <button className="btn" data-testid="split-clip" onClick={splitSelected}>
          Split at playhead
        </button>
        <button className="btn" data-testid="delete-clip" onClick={deleteSelected}>
          Delete
        </button>
        <button className="btn" data-testid="add-text" onClick={addTextOverlay}>
          Add Text Overlay
        </button>
        <span style={{ color: 'var(--muted)', fontSize: 12, marginLeft: 'auto' }}>
          Drag clips to move • drag edges to trim
        </span>
      </div>
      <div className="timeline-scroll">
        <div className="timeline-inner" style={{ width: laneWidth + 148 }}>
          <div
            ref={lineRef}
            className="playhead"
            style={{ left: 148 + playhead * pxPerSecond }}
            data-testid="playhead"
          />
          <div
            className="ruler"
            onPointerDown={(event) => {
              const lane = event.currentTarget
              const rect = lane.getBoundingClientRect()
              setPlaying(false)
              setPlayhead((event.clientX - rect.left - 148) / pxPerSecond)
            }}
          >
            {ticks.map((tick) => (
              <span
                key={tick}
                style={{
                  position: 'absolute',
                  left: 148 + tick * pxPerSecond,
                  top: 6,
                  color: 'var(--muted)',
                  fontSize: 11,
                }}
              >
                {tick}s
              </span>
            ))}
          </div>
          {tracks.map((track) => (
            <div className="track-row" key={track.id}>
              <div className="track-label">{track.name}</div>
              <div
                className="track-lane"
                data-track={track.kind}
                onPointerDown={(event) => {
                  if (event.target !== event.currentTarget) return
                  selectClip(null)
                  setPlaying(false)
                  setPlayhead(timeFromEvent(event, event.currentTarget))
                }}
              >
                {clips
                  .filter((clip) => clip.trackId === track.id)
                  .map((clip) => (
                    <div
                      key={clip.id}
                      className={`clip ${selectedClipId === clip.id ? 'selected' : ''}`}
                      data-testid={`clip-${clip.kind}`}
                      style={{
                        left: clip.start * pxPerSecond,
                        width: Math.max(clip.duration * pxPerSecond, 16),
                        background: clipColor(clip),
                      }}
                      onPointerDown={(event) => {
                        event.stopPropagation()
                        selectClip(clip.id)
                        const target = event.target as HTMLElement
                        const mode = target.dataset.handle === 'start'
                          ? 'start'
                          : target.dataset.handle === 'end'
                            ? 'end'
                            : 'move'
                        dragRef.current = {
                          clipId: clip.id,
                          mode,
                          originX: event.clientX,
                          originStart: clip.start,
                          originEnd: clip.start + clip.duration,
                        }
                        event.currentTarget.setPointerCapture(event.pointerId)
                      }}
                      onPointerMove={(event) => {
                        const drag = dragRef.current
                        if (!drag || drag.clipId !== clip.id) return
                        const delta = (event.clientX - drag.originX) / pxPerSecond
                        if (drag.mode === 'move') {
                          moveClip(clip.id, drag.originStart + delta)
                        } else if (drag.mode === 'start') {
                          trimClip(clip.id, 'start', drag.originStart + delta)
                        } else {
                          trimClip(clip.id, 'end', drag.originEnd + delta)
                        }
                      }}
                      onPointerUp={() => {
                        dragRef.current = null
                        persist()
                      }}
                    >
                      <span className="clip-handle start" data-handle="start" />
                      {clip.kind === 'text' ? clip.text : clip.name}
                      <span className="clip-handle end" data-handle="end" />
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
