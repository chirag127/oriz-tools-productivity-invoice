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
