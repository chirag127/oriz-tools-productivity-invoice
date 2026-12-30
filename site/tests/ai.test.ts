import { beforeEach, expect, it, vi } from 'vitest'
import type { ReactElement, ReactNode } from 'react'
import type * as React from 'react'

// Shallow hook harness: exercise the actual user event handlers without a browser or provider.
const hooks = vi.hoisted(() => {
  const states = new Map<string, unknown[]>()
  let owner = 'main'
  let cursor = 0
  return {
    reset() { states.clear(); owner = 'main'; cursor = 0 },
    render(name = 'main') { owner = name; cursor = 0 },
    useState(initial: unknown) {
      let slots = states.get(owner)
      if (!slots) { slots = []; states.set(owner, slots) }
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], (value: unknown) => {
        slots![index] = typeof value === 'function' ? value(slots![index]) : value
      }]
    },
    useRef(initial: unknown) { return this.useState({ current: initial })[0] },
  }
})
const transport = vi.hoisted(() => ({ chat: vi.fn(), create: vi.fn() }))
vi.mock('@chirag127/oriz-ai', () => ({ createAiClient: transport.create }))
vi.mock('react', async (original) => ({
  ...await original<typeof React>(),
  useState: hooks.useState,
  useRef: (initial: unknown) => hooks.useState({ current: initial })[0],
  useMemo: (factory: () => unknown) => factory(),
  useCallback: (callback: unknown) => callback,
  useEffect: () => {},
}))
vi.mock('@chirag127/oriz-ui/alert', () => ({ Alert: 'Alert', AlertDescription: 'AlertDescription' }))
vi.mock('@chirag127/oriz-ui/button', () => ({ Button: 'Button' }))
vi.mock('@chirag127/oriz-ui/card', () => ({ Card: 'Card', CardContent: 'CardContent', CardAction: 'CardAction', CardHeader: 'CardHeader', CardTitle: 'CardTitle' }))
vi.mock('@chirag127/oriz-ui/input', () => ({ Input: 'Input' }))
vi.mock('@chirag127/oriz-ui/label', () => ({ Label: 'Label' }))
vi.mock('@chirag127/oriz-ui/textarea', () => ({ Textarea: 'Textarea' }))
vi.mock('@chirag127/oriz-ui/badge', () => ({ Badge: 'Badge' }))
vi.mock('@chirag127/oriz-ui/native-select', () => ({ NativeSelect: 'NativeSelect', NativeSelectOption: 'NativeSelectOption' }))

type Element = ReactElement<Record<string, any>>
function elements(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!node || typeof node !== 'object' || !('props' in node)) return []
  const element = node as Element
  return [element, ...elements(element.props.children)]
}
function control(tree: Element[], predicate: (element: Element) => boolean) {
  const element = tree.find(predicate)
  if (!element) throw new Error('Missing user control')
  return element.props
}
function button(tree: Element[], label: string) {
  return control(tree, e => e.type === 'Button' && e.props.children === label)
}
function text(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join('')
  if (node && typeof node === 'object' && 'props' in node) return text((node as Element).props.children)
  return typeof node === 'string' || typeof node === 'number' ? String(node) : ''
}
beforeEach(() => {
  hooks.reset()
  transport.chat.mockReset()
  transport.create.mockReset().mockReturnValue({ chat: transport.chat })
})

import AiDraft from '../src/components/AiDraft'
const accept = vi.fn()
function render() { hooks.render(); return elements(AiDraft({ context: 'Design work for Ada', onAccept: accept })) }
beforeEach(() => accept.mockReset())

it('discloses the AI prompt context and possible local-server logging at both actions', () => {
  const tree = render()
  const disclosure = control(tree, e => e.props.id === 'invoice-ai-privacy')
  expect(text(disclosure.children)).toContain('line-item descriptions and client name')
  expect(text(disclosure.children)).toContain('local server may keep logs')
  expect(button(tree, 'Draft terms / scope')['aria-describedby']).toBe('invoice-ai-privacy')
  expect(button(tree, 'Suggest line wording')['aria-describedby']).toBe('invoice-ai-privacy')
  expect(transport.create).not.toHaveBeenCalled()
})

it('generates only on request and requires separate acceptance of the personal-data draft', async () => {
  render()
  expect(transport.create).not.toHaveBeenCalled()
  transport.chat.mockReturnValue({ text: Promise.resolve('  Payment due within 30 days.  ') })
  await button(render(), 'Draft terms / scope').onClick()
  expect(transport.chat.mock.calls[0][0].privacy).toBe('no-log')
  expect(transport.chat.mock.calls[0][0].messages[1].content).toContain('Design work for Ada')
  expect(control(render(), e => e.props['aria-label'] === 'AI draft text').value).toBe('Payment due within 30 days.')
  expect(accept).not.toHaveBeenCalled()
  button(render(), 'Use this').onClick()
  expect(accept).toHaveBeenCalledWith('Payment due within 30 days.')
})

it('allows manual wording when providers fail without accepting a draft', async () => {
  transport.chat.mockImplementation(() => ({ text: Promise.reject(new Error('offline')) }))
  await button(render(), 'Suggest line wording').onClick()
  expect(render().some(e => text(e).includes('Type it manually; the invoice works without AI.'))).toBe(true)
  expect(render().some(e => e.props['aria-label'] === 'AI draft text')).toBe(false)
  expect(accept).not.toHaveBeenCalled()
})
