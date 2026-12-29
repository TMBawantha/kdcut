import assert from 'node:assert/strict'
import test from 'node:test'
import { wheelDistance } from '../src/lib/timelineWheel.ts'
test('wheel units and native scroll exceptions', () => {
  const pane = { scrollHeight: 100, clientHeight: 100, clientWidth: 500 }
  const wheel = options => wheelDistance({ deltaY: 2, ...options }, pane)
  assert.equal(wheel(), 2)
  assert.equal(wheel({ deltaMode: 1 }), 32)
  assert.equal(wheel({ deltaMode: 2 }), 1000)
  for (const option of [{ ctrlKey: true }, { metaKey: true }, { deltaX: 1 }]) assert.equal(wheel(option), 0)
  pane.scrollHeight++
  assert.equal(wheel(), 0)
  assert.equal(wheel({ shiftKey: true }), 2)
})
