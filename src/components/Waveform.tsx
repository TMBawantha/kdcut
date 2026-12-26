import { useEffect, useState } from 'react'
import type { MediaAsset } from '../types'

// Share peaks across split clips without retaining the decoded PCM.
const cache = new WeakMap<MediaAsset, Promise<number[]>>()

async function peaks(asset: MediaAsset) {
  const bytes = await (await fetch(asset.objectUrl)).arrayBuffer()
  const context = new OfflineAudioContext(1, 1, 8000)
  const audio = await context.decodeAudioData(bytes)
  const samples = audio.getChannelData(0)
  const bins = Math.min(2048, Math.ceil(audio.duration * 100))
  const result = new Array<number>(bins).fill(0)
  for (let i = 0; i < samples.length; i++) {
    const bin = Math.floor(i * bins / samples.length)
    result[bin] = Math.max(result[bin], Math.abs(samples[i]))
  }
  const max = Math.max(.001, ...result)
  return result.map(value => value / max)
}

export function Waveform({ asset, start, duration }: {
  asset: MediaAsset
  start: number
  duration: number
}) {
  const [values, setValues] = useState<number[]>([])
  useEffect(() => {
    // Keep the optional preview bounded on low-memory devices.
    if (!(asset.duration > 0 && asset.duration <= 300) || asset.size > 16 * 1024 * 1024) return
    let active = true
    if (!cache.has(asset)) cache.set(asset, peaks(asset).catch(() => []))
    cache.get(asset)?.then(data => { if (active) setValues(data) })
    return () => { active = false }
  }, [asset])

  if (!values.length) return null
  const scale = values.length / asset.duration
  return (
    <svg className="waveform" aria-hidden="true" preserveAspectRatio="none"
      viewBox={`${start * scale} -1 ${Math.max(.01, duration * scale)} 2`}>
      <path d={values.map((peak, i) => `M${i} -${peak}V${peak}`).join('')} stroke="currentColor" strokeWidth=".65" />
    </svg>
  )
}
