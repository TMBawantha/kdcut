import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false } })
after(() => server.close())
const { useProjectStore: store } = await server.ssrLoadModule('/src/store/projectStore.ts')
const state = store.getState
let saved
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { setItem: (_, value) => { saved = JSON.parse(value) }, getItem: () => JSON.stringify(saved) },
})
beforeEach(() => store.setState(store.getInitialState(), true))

test('undo and redo media insertion, split and deletion with selection', () => {
  store.setState({ assets: [{ id: 'asset', name: 'example.webm', kind: 'video', duration: 5 }] })
  state().addAssetToTimeline('asset')
  const original = state().clips
  state().setPlayhead(2)
  state().splitSelected()
  const split = state().clips
  assert.equal(split.length, 2)
  state().deleteSelected()
  assert.equal(state().clips.length, 1)
  state().undo()
  assert.deepEqual(state().clips, split)
  assert.equal(state().selectedClipId, split[1].id)
  state().undo()
  assert.deepEqual(state().clips, original)
  state().undo()
  assert.deepEqual(saved.clips, [])
  assert.equal(state().assets.length, 1)
  state().redo()
  state().redo()
  assert.deepEqual(saved.clips, split)
  assert.equal('past' in saved, false)
})

test('group moves, ignore no-ops and discard redo after a new trim', () => {
  state().addTextOverlay()
  const id = state().selectedClipId
  state().beginEdit()
  state().moveClip(id, 1)
  state().moveClip(id, 2)
  state().endEdit()
  state().setPlayhead(5)
  state().undo()
  assert.equal(state().clips[0].start, 0)
  assert.equal(state().playhead, 3)
  state().moveClip(id, 0)
  state().redo()
  assert.equal(state().clips[0].start, 2)
  state().undo()
  state().trimClip(id, 'end', 2)
  state().redo()
  assert.equal(state().clips[0].duration, 2)
  state().undo()
  assert.equal(state().clips[0].duration, 3)
})

test('group text input and clear history on project restore', async () => {
  state().addTextOverlay()
  const id = state().selectedClipId
  const original = state().clips[0].text
  state().beginEdit()
  state().updateClip(id, { text: 'A' })
  state().updateClip(id, { text: 'AB' })
  state().endEdit()
  state().undo()
  assert.equal(state().clips[0].text, original)
  state().redo()
  assert.equal(state().clips[0].text, 'AB')
  await state().hydrate()
  assert.deepEqual(state().past, [])
})

test('retain only the latest 100 edits', () => {
  state().addTextOverlay()
  for (let i = 1; i <= 105; i++) state().moveClip(state().selectedClipId, i)
  assert.equal(state().past.length, 100)
})

test('frame stepping pauses and respects timeline bounds without drift', () => {
  state().togglePlay()
  state().stepFrame(-1)
  assert.equal(state().playing, false)
  assert.equal(state().playhead, 0)
  for (let i = 1; i <= 30; i++) {
    state().stepFrame(1)
    assert.equal(state().playhead, i / 30)
  }
  state().stepFrame(1)
  assert.equal(state().playhead, 1)
  state().stepFrame(-1)
  assert.equal(state().playhead, 29 / 30)
})

test('normal playback resumes at 1x after fast playback', () => {
  store.setState({ playing: true, playbackRate: 2 })
  state().stepFrame(1)
  state().togglePlay()
  assert.equal(state().playbackRate, 1)
  assert.equal(state().playing, true)
})
