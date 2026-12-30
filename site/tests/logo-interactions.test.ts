import { beforeEach, expect, it, vi } from 'vitest'
import type { ReactElement, ReactNode } from 'react'
import type * as React from 'react'
import type { InvoiceDoc } from '../src/lib/invoice'

const harness = vi.hoisted(() => ({
  doc: undefined as InvoiceDoc | undefined,
  drop: undefined as ((files: File[]) => void) | undefined,
  read: vi.fn(),
  refs: [] as { current: unknown }[],
  refIndex: 0,
}))

vi.mock('react', async (original) => ({
  ...await original<typeof React>(),
  useRef: (current: unknown) => {
    const index = harness.refIndex++
    return harness.refs[index] ??= { current }
  },
  useMemo: (factory: () => unknown) => factory(),
  useCallback: (callback: unknown) => callback,
}))
vi.mock('../src/components/usePersistentState', () => ({
  usePersistentState: (_key: string, initial: InvoiceDoc) => {
    harness.doc ??= initial
    return [harness.doc, (update: (doc: InvoiceDoc) => InvoiceDoc) => { harness.doc = update(harness.doc!) }, true, '']
  },
}))
vi.mock('@chirag127/oz-file', () => ({
  downloadBlob: vi.fn(),
  printToPdf: vi.fn(),
  readAsDataURL: harness.read,
  onDropZone: (_node: unknown, callback: (files: File[]) => void) => { harness.drop = callback },
}))
vi.mock('@chirag127/oriz-ui/alert', () => ({ Alert: 'Alert', AlertDescription: 'AlertDescription' }))
vi.mock('@chirag127/oriz-ui/badge', () => ({ Badge: 'Badge' }))
vi.mock('@chirag127/oriz-ui/button', () => ({ Button: 'Button' }))
vi.mock('@chirag127/oriz-ui/card', () => ({ Card: 'Card', CardContent: 'CardContent', CardHeader: 'CardHeader' }))
vi.mock('@chirag127/oriz-ui/input', () => ({ Input: 'Input' }))
vi.mock('@chirag127/oriz-ui/label', () => ({ Label: 'Label' }))
vi.mock('@chirag127/oriz-ui/native-select', () => ({ NativeSelect: 'NativeSelect', NativeSelectOption: 'NativeSelectOption' }))
vi.mock('@chirag127/oriz-ui/separator', () => ({ Separator: 'Separator' }))
vi.mock('@chirag127/oriz-ui/textarea', () => ({ Textarea: 'Textarea' }))
vi.mock('../src/components/Receipt', () => ({ default: 'Receipt' }))
vi.mock('../src/components/AiDraft', () => ({ default: 'AiDraft' }))

import Studio from '../src/components/Studio'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aQAAAABJRU5ErkJggg=='
const svg = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='
const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

type Element = ReactElement<Record<string, any>>
function elements(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!node || typeof node !== 'object' || !('props' in node)) return []
  const element = node as Element
  return [element, ...elements(element.props.children)]
}
function render() {
  harness.refIndex = 0
  return elements(Studio())
}
function control(tree: Element[], label: string) {
  const element = tree.find((e) => e.props['aria-label'] === label)
  if (!element) throw new Error(`Missing ${label}`)
  return element.props
}
function receiptLogo(tree: Element[]) {
  return tree.find((e) => e.type === 'Receipt')!.props.meta.logo
}
function previewLogo(tree: Element[]) {
  return tree.find((e) => e.type === 'img' && e.props.alt === 'logo preview')?.props.src
}

beforeEach(() => {
  harness.doc = undefined
  harness.drop = undefined
  harness.refs = []
  harness.refIndex = 0
  harness.read.mockReset()
  vi.stubGlobal('alert', vi.fn())
})

it('imports only a safe logo and leaves the existing preview intact on rejection', async () => {
  let tree = render()
  const initial = harness.doc!
  const importLogo = async (logo: string) => {
    const target = { files: [{ text: async () => JSON.stringify({ ...initial, meta: { ...initial.meta, logo } }) }], value: 'selected' }
    await control(render(), 'Invoice JSON file').onChange({ target })
    expect(target.value).toBe('')
  }
  await importLogo(png)
  tree = render()
  expect(previewLogo(tree)).toBe(png)
  expect(receiptLogo(tree)).toBe(png)
  for (const unsafe of ['https://example.invalid/logo.png', svg, 'data:image/png;base64,PHN2Zz48L3N2Zz4=']) {
    await importLogo(unsafe)
    tree = render()
    expect(previewLogo(tree)).toBe(png)
    expect(receiptLogo(tree)).toBe(png)
    expect(alert).toHaveBeenLastCalledWith('Not a valid invoice JSON file.')
  }
  await importLogo('')
  tree = render()
  expect(previewLogo(tree)).toBeUndefined()
  expect(receiptLogo(tree)).toBe('')
})

it('accepts a raster selection and rejects SVG and misleading image data without changing the logo', async () => {
  const file = { type: 'image/png' } as File
  const select = async (data: string) => {
    harness.read.mockResolvedValueOnce(data)
    const target = { files: [file], value: 'selected' }
    await control(render(), 'Logo file').onChange({ target })
    expect(target.value).toBe('')
  }
  await select(png)
  expect(previewLogo(render())).toBe(png)
  expect(receiptLogo(render())).toBe(png)
  for (const unsafe of [svg, 'data:image/png;base64,PHN2Zz48L3N2Zz4=', 'https://example.invalid/logo.png']) {
    await select(unsafe)
    expect(previewLogo(render())).toBe(png)
    expect(receiptLogo(render())).toBe(png)
    expect(alert).toHaveBeenLastCalledWith('Choose a valid PNG, JPEG, GIF, WebP, BMP, or AVIF image for your logo.')
  }
})

it('keeps the previous logo and reports a failed file read', async () => {
  harness.read.mockResolvedValueOnce(png)
  await control(render(), 'Logo file').onChange({ target: { files: [{}], value: 'selected' } })
  harness.read.mockRejectedValueOnce(new Error('unreadable'))
  const target = { files: [{}], value: 'selected' }
  await control(render(), 'Logo file').onChange({ target })
  expect(target.value).toBe('')
  expect(previewLogo(render())).toBe(png)
  expect(receiptLogo(render())).toBe(png)
  expect(alert).toHaveBeenCalledWith('Choose a valid PNG, JPEG, GIF, WebP, BMP, or AVIF image for your logo.')
})

it('does not replace a newer logo with an older file that finishes reading later', async () => {
  const old = Promise.withResolvers<string>()
  harness.read.mockReturnValueOnce(old.promise)
  const first = control(render(), 'Logo file').onChange({ target: { files: [{}], value: 'old' } })
  harness.read.mockResolvedValueOnce(png)
  await control(render(), 'Logo file').onChange({ target: { files: [{}], value: 'new' } })
  old.resolve(gif)
  await first
  expect(previewLogo(render())).toBe(png)
  expect(receiptLogo(render())).toBe(png)
  expect(alert).not.toHaveBeenCalled()
})

it('does not reintroduce a logo after an import clears it', async () => {
  const pending = Promise.withResolvers<string>()
  harness.read.mockReturnValueOnce(pending.promise)
  const upload = control(render(), 'Logo file').onChange({ target: { files: [{}], value: 'selected' } })
  const invoice = harness.doc!
  await control(render(), 'Invoice JSON file').onChange({
    target: { files: [{ text: async () => JSON.stringify(invoice) }], value: 'selected' },
  })
  pending.resolve(png)
  await upload
  expect(previewLogo(render())).toBeUndefined()
  expect(receiptLogo(render())).toBe('')
})

it('does not reintroduce a logo after removal while another selection is reading', async () => {
  harness.read.mockResolvedValueOnce(png)
  await control(render(), 'Logo file').onChange({ target: { files: [{}], value: 'selected' } })
  const pending = Promise.withResolvers<string>()
  harness.read.mockReturnValueOnce(pending.promise)
  const upload = control(render(), 'Logo file').onChange({ target: { files: [{}], value: 'selected' } })
  render().find((e) => e.type === 'Button' && e.props.children === 'Remove logo')!.props.onClick()
  pending.resolve(gif)
  await upload
  expect(previewLogo(render())).toBeUndefined()
  expect(receiptLogo(render())).toBe('')
})

it('applies the same validation to dropped files and allows removing the logo', async () => {
  const tree = render()
  const dropZone = tree.find((e) => e.type === 'Button' && e.props.className?.includes('logo-drop'))!
  dropZone.props.ref({})
  const file = { type: 'image/svg+xml' } as File
  harness.read.mockResolvedValueOnce(svg)
  harness.drop!([file])
  await Promise.resolve()
  expect(previewLogo(render())).toBeUndefined()
  expect(receiptLogo(render())).toBe('')
  expect(alert).toHaveBeenCalled()
  harness.read.mockResolvedValueOnce(png)
  harness.drop!([{ type: 'image/png' } as File])
  await Promise.resolve()
  expect(previewLogo(render())).toBe(png)
  expect(receiptLogo(render())).toBe(png)
  const remove = render().find((e) => e.type === 'Button' && e.props.children === 'Remove logo')!
  remove.props.onClick()
  expect(previewLogo(render())).toBeUndefined()
  expect(receiptLogo(render())).toBe('')
})
