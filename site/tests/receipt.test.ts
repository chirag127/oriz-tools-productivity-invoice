import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import Receipt from '../src/components/Receipt'
import { parseInvoiceDoc, type InvoiceDoc } from '../src/lib/invoice'

it('prints a reconciled discount and total after a valid JSON round-trip', () => {
  const party = { name: 'Synthetic business', gstin: '', address: '', email: '', phone: '' }
  const document: InvoiceDoc = {
    from: party,
    to: { ...party, name: 'Synthetic client' },
    items: [
      { id: 'a', description: 'First', qty: 1, rate: 0.05, taxPct: 0 },
      { id: 'b', description: 'Second', qty: 1, rate: 0.05, taxPct: 0 },
    ],
    meta: { number: 'TEST', date: '', dueDate: '', currency: 'INR', notes: '', terms: '', logo: '', discountPct: 10, shipping: 0, gstMode: 'none' },
  }
  const html = renderToStaticMarkup(createElement(Receipt, parseInvoiceDoc(JSON.stringify(document))))
  expect(html).toContain('Synthetic business')
  expect(html).toContain('Synthetic client')
  expect(html).toContain('<dt>Subtotal</dt><dd>₹0.10</dd>')
  expect(html).toContain('<dt>Discount (10%)</dt><dd>−₹0.01</dd>')
  expect(html).toContain('₹0.09')
  expect(html).toContain('Rupees Zero and Paise Nine only')
})

it.each([
  '',
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aQAAAABJRU5ErkJggg==',
])('renders an imported raster logo in the printable receipt only when present', (logo) => {
  const party = { name: '', gstin: '', address: '', email: '', phone: '' }
  const document: InvoiceDoc = {
    from: party, to: party, items: [],
    meta: { number: 'TEST', date: '', dueDate: '', currency: 'INR', notes: '', terms: '', logo, discountPct: 0, shipping: 0, gstMode: 'none' },
  }
  const html = renderToStaticMarkup(createElement(Receipt, parseInvoiceDoc(JSON.stringify(document))))
  if (logo) expect(html).toContain(`src="${logo}"`)
  else expect(html).not.toContain('class="rc-logo"')
})
