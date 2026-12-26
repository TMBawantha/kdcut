import { useEffect, useRef } from 'react'
import { mediaRuntime } from '../engine/runtime'
import { formatTimecode } from '../lib/time'
import { useProjectStore } from '../store/projectStore'

export function Preview() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const width = useProjectStore((state) => state.width)
  const height = useProjectStore((state) => state.height)
  const playing = useProjectStore((state) => state.playing)
  const playhead = useProjectStore((state) => state.playhead)
  const volume = useProjectStore((state) => state.volume)
  const muted = useProjectStore((state) => state.muted)
  const duration = useProjectStore((state) => state.duration)
  const togglePlay = useProjectStore((state) => state.togglePlay)
  const setPlayhead = useProjectStore((state) => state.setPlayhead)
  const setPlaying = useProjectStore((state) => state.setPlaying)
  const setVolume = useProjectStore((state) => state.setVolume)
  const toggleMute = useProjectStore((state) => state.toggleMute)

  const rate = useProjectStore((state) => state.playbackRate)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let frame = 0
    let last = performance.now()

    const tick = (now: number) => {
      const current = useProjectStore.getState()
      if (current.exportProgress !== null) {
        last = now
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = (now - last) / 1000
      last = now

      if (current.playing) {
        const next = current.playhead + dt * current.playbackRate
        const total = Math.max(
          current.clips.reduce((max, clip) => Math.max(max, clip.start + clip.duration), 0),
          1,
        )
        if (next >= total) {
          useProjectStore.setState({ playhead: total, playing: false })
        } else {
          useProjectStore.setState({ playhead: next })
        }
      }

      const latest = useProjectStore.getState()
      mediaRuntime.sync(
        latest.clips,
        latest.assets,
        latest.playhead,
        latest.playing,
        latest.volume,
        latest.muted,
        latest.playbackRate,
      )
      mediaRuntime.draw(ctx, latest.clips, latest.assets, latest.playhead, latest.width, latest.height)
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <section className="preview-column">
      <div className="preview-stage">
        <div className="preview-frame">
          <canvas ref={canvasRef} width={width} height={height} data-testid="preview-canvas" />
        </div>
      </div>
      <div className="transport">
        <button className="btn btn-primary" data-testid="play-pause" onClick={togglePlay}>
          {playing ? (rate > 1 ? 'Pause 2x' : 'Pause') : 'Play'}
        </button>
        <button
          className="btn"
          onClick={() => {
            setPlaying(false)
            setPlayhead(0)
          }}
        >
          Stop
        </button>
        <div className="timecode" data-testid="timecode">
          {formatTimecode(playhead)} / {formatTimecode(duration())}
        </div>
        <input
          type="range"
          min={0}
          max={duration()}
          step={0.01}
          value={Math.min(playhead, duration())}
          onChange={(event) => {
            setPlaying(false)
            setPlayhead(Number(event.target.value))
          }}
          style={{ flex: 1 }}
          aria-label="Scrub playhead"
        />
        <button className="btn" onClick={toggleMute} data-testid="mute-button">
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          aria-label="Volume"
          style={{ width: 90 }}
        />
      </div>
    </section>
  )
}
