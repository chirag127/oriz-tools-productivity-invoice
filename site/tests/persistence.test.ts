import { beforeEach, expect, it, vi } from 'vitest'
import { usePersistentState } from '../src/components/usePersistentState'
import { parseInvoiceDoc, type InvoiceDoc } from '../src/lib/invoice'

const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], effects: [] as (() => void)[], cursor: 0, refCursor: 0 }))
vi.mock('react', () => ({
  useState: (initial: unknown) => {
    const index = hooks.cursor++
    if (!(index in hooks.states)) hooks.states[index] = initial
    return [hooks.states[index], (value: unknown) => { hooks.states[index] = typeof value === 'function' ? value(hooks.states[index]) : value }]
  },
  useRef: (current: unknown) => {
    const index = hooks.refCursor++
    if (!(index in hooks.refs)) hooks.refs[index] = { current }
    return hooks.refs[index]
  },
  useEffect: (effect: () => void) => { hooks.effects.push(effect) },
}))

beforeEach(() => {
  hooks.states = []
  hooks.refs = []
  hooks.effects = []
  hooks.cursor = 0
  hooks.refCursor = 0
  vi.stubGlobal('localStorage', { getItem: vi.fn(), setItem: vi.fn() })
})

const initial: InvoiceDoc = {
  from: { name: '', gstin: '', address: '', email: '', phone: '' },
  to: { name: '', gstin: '', address: '', email: '', phone: '' },
  items: [],
  meta: { number: 'TEST', date: '', dueDate: '', currency: 'INR', notes: '', terms: '', logo: '', discountPct: 0, shipping: 0, gstMode: 'none' },
}

function render() {
  hooks.cursor = 0
  hooks.refCursor = 0
  hooks.effects = []
  const result = usePersistentState('invoice-test', initial, parseInvoiceDoc)
  // Model mount loading once and persistence after each render; not a DOM/browser test.
  hooks.effects.slice(hooks.states[1] ? 1 : 0).forEach((effect) => effect())
  return result
}

it.each(['null', '{"items":[],"meta":{}}', '{"items":{}}', '{'])('preserves malformed saved data and warns: %s', (raw) => {
  vi.mocked(localStorage.getItem).mockReturnValue(raw)
  render()
  const [value, , loaded, error] = render()
  expect(value).toEqual(initial)
  expect(loaded).toBe(true)
  expect(error).toContain('stored copy is unchanged')
  expect(localStorage.setItem).not.toHaveBeenCalled()
})

it('restores a valid exported invoice without rewriting it', () => {
  const restored = { ...initial, from: { ...initial.from, name: 'Synthetic business' } }
  vi.mocked(localStorage.getItem).mockReturnValue(JSON.stringify(restored))
  render()
  expect(render()[0]).toEqual(restored)
  expect(localStorage.setItem).not.toHaveBeenCalled()
})

it.each([
  'https://example.invalid/logo.png',
  'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
  'data:image/png;base64,PHN2Zz48L3N2Zz4=',
])('does not restore or overwrite an invoice with an unsafe logo', (logo) => {
  const saved = { ...initial, meta: { ...initial.meta, logo } }
  vi.mocked(localStorage.getItem).mockReturnValue(JSON.stringify(saved))
  render()
  const [value, , loaded, error] = render()
  expect(value).toEqual(initial)
  expect(loaded).toBe(true)
  expect(error).toContain('stored copy is unchanged')
  expect(localStorage.setItem).not.toHaveBeenCalled()
})

it('restores an embedded raster logo without rewriting it', () => {
  const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aQAAAABJRU5ErkJggg=='
  const saved = { ...initial, meta: { ...initial.meta, logo } }
  vi.mocked(localStorage.getItem).mockReturnValue(JSON.stringify(saved))
  render()
  expect(render()[0].meta.logo).toBe(logo)
  expect(localStorage.setItem).not.toHaveBeenCalled()
})

it('reports a failed atomic save and recovers on a later edit', () => {
  vi.mocked(localStorage.getItem).mockReturnValue(JSON.stringify(initial))
  render()
  const [, setValue] = render()
  vi.mocked(localStorage.setItem).mockImplementationOnce(() => { throw new Error('quota') })
  setValue({ ...initial, meta: { ...initial.meta, number: 'EDIT-1' } })
  render()
  expect(hooks.states[2]).toContain('Changes are not saved')
  expect(hooks.states[0]).toMatchObject({ meta: { number: 'EDIT-1' } })
  setValue({ ...initial, meta: { ...initial.meta, number: 'EDIT-2' } })
  render()
  expect(hooks.states[2]).toBe('')
  expect(localStorage.setItem).toHaveBeenLastCalledWith('invoice-test', JSON.stringify(hooks.states[0]))
})
