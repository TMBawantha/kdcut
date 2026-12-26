import { useEffect, useRef } from 'react'
import { Header } from './components/Header'
import { Inspector } from './components/Inspector'
import { MediaBin } from './components/MediaBin'
import { Preview } from './components/Preview'
import { Timeline } from './components/Timeline'
import { useProjectStore } from './store/projectStore'

export default function App() {
  const help = useRef<HTMLDialogElement>(null)
  const hydrate = useProjectStore((state) => state.hydrate)
  const hydrated = useProjectStore((state) => state.hydrated)
  const persist = useProjectStore((state) => state.persist)
  const deleteSelected = useProjectStore((state) => state.deleteSelected)
  const togglePlay = useProjectStore((state) => state.togglePlay)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.defaultPrevented || event.isComposing || target?.isContentEditable) return
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      const state = useProjectStore.getState()
      if (!state.hydrated || state.busyLabel || help.current?.open) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        const { undo, redo } = useProjectStore.getState()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const key = event.shiftKey && event.key === '/' ? '?' : event.key.toLowerCase()
      if (key === ' ' && target?.closest('button, a')) return
      if (!['?', ' ', 'j', 'k', 'l', 'arrowleft', 'arrowright', 'delete', 'backspace'].includes(key)) return
      event.preventDefault()
      if (key === 'j' || key === 'arrowleft') return state.stepFrame(-1)
      if (key === 'arrowright') return state.stepFrame(1)
      if (event.repeat) return
      if (key === '?') help.current?.showModal()
      else if (key === ' ') togglePlay()
      else if (key === 'k') state.setPlaying(false)
      else if (key === 'l') {
        if (state.playing) useProjectStore.setState({ playbackRate: 2 })
        else togglePlay()
      } else deleteSelected()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deleteSelected, togglePlay])

  useEffect(() => {
    const id = window.setInterval(() => persist(), 1500)
    return () => window.clearInterval(id)
  }, [persist])

  if (!hydrated) {
    return (
      <div className="app-shell" style={{ placeItems: 'center', display: 'grid' }}>
        Loading KDCut…
      </div>
    )
  }

  return (
    <div className="app-shell" data-testid="app-shell">
      <Header onHelp={() => help.current?.showModal()} />
      <dialog ref={help} aria-labelledby="shortcut-title" className="shortcut-help">
        <h2 id="shortcut-title">Keyboard shortcuts</h2>
        <dl>
          <dt>Space</dt><dd>Play or pause</dd>
          <dt>J / Left</dt><dd>Previous frame</dd>
          <dt>Right</dt><dd>Next frame</dd>
          <dt>K</dt><dd>Pause</dd>
          <dt>L</dt><dd>Play, press again for 2x</dd>
          <dt>Ctrl / Cmd + Z</dt><dd>Undo, add Shift to redo</dd>
          <dt>Del / Backspace</dt><dd>Delete selected clip</dd>
          <dt>?</dt><dd>Show shortcuts</dd>
        </dl>
        <button className="btn" onClick={() => help.current?.close()}>Close (Esc)</button>
      </dialog>
      <div className="workspace">
        <MediaBin />
        <Preview />
        <Inspector />
      </div>
      <Timeline />
    </div>
  )
}
