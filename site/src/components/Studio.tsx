import { useCallback, useMemo, useRef } from 'react'
import { downloadBlob, onDropZone, printToPdf, readAsDataURL } from '@chirag127/oz-file'
import { Plus, X } from 'lucide-react'
import { Alert, AlertDescription } from '@chirag127/oriz-ui/alert'
import { Badge } from '@chirag127/oriz-ui/badge'
import { Button } from '@chirag127/oriz-ui/button'
import { Card, CardContent, CardHeader } from '@chirag127/oriz-ui/card'
import { Input } from '@chirag127/oriz-ui/input'
import { Label } from '@chirag127/oriz-ui/label'
import { NativeSelect, NativeSelectOption } from '@chirag127/oriz-ui/native-select'
import { Separator } from '@chirag127/oriz-ui/separator'
import { Textarea } from '@chirag127/oriz-ui/textarea'
import {
  blankItem,
  CURRENCIES,
  computeTotals,
  formatMoney,
  isValidLogo,
  lineAmount,
  nextInvoiceNumber,
  parseInvoiceDoc,
  type InvoiceDoc,
  type InvoiceMeta,
  type LineItem,
  type Party,
} from '../lib/invoice'
import AiDraft from './AiDraft'
import Receipt from './Receipt'
import { usePersistentState } from './usePersistentState'

const KEY = 'oriz-invoice/v1'

const emptyParty = (): Party => ({ name: '', gstin: '', address: '', email: '', phone: '' })

const today = () => new Date().toISOString().slice(0, 10)

const seed = (): InvoiceDoc => ({
  from: { name: '', gstin: '', address: '', email: '', phone: '' },
  to: emptyParty(),
  items: [blankItem()],
  meta: {
    number: nextInvoiceNumber(),
    date: today(),
    dueDate: '',
    currency: 'INR',
    notes: '',
    terms: 'Payment due within 15 days. 1.5% monthly late fee on overdue balances.',
    logo: '',
    discountPct: 0,
    shipping: 0,
    gstMode: 'intra',
  },
})

const ROW_GRID = 'grid grid-cols-2 items-center gap-2 sm:grid-cols-[minmax(0,3fr)_0.9fr_1.2fr_1fr_1.2fr_2.25rem]'
const NUM = 'text-right font-mono'

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </Label>
      {children}
    </div>
  )
}

function Sub({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 mb-3 first:mt-0">
      <Separator className="mb-3 first:hidden" />
      <h3 className="text-xs font-bold tracking-widest text-primary uppercase">{children}</h3>
    </div>
  )
}

export default function Studio() {
  const [doc, setDoc, loaded, storageError] = usePersistentState(KEY, seed(), parseInvoiceDoc)
  const receiptRef = useRef<HTMLDivElement>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const logoSelection = useRef(0)

  const { from, to, items, meta } = doc
  const totals = useMemo(() => computeTotals(items, meta), [items, meta])

  const patch = useCallback(
    (fn: (d: InvoiceDoc) => InvoiceDoc) => {
      setDoc((d) => fn(structuredClone(d)))
    },
    [setDoc],
  )

  const setMeta = (k: keyof InvoiceMeta, v: string | number) => patch((d) => ({ ...d, meta: { ...d.meta, [k]: v } }))
  const setFrom = (k: keyof Party, v: string) => patch((d) => ({ ...d, from: { ...d.from, [k]: v } }))
  const setTo = (k: keyof Party, v: string) => patch((d) => ({ ...d, to: { ...d.to, [k]: v } }))

  const updateItem = (id: string, k: keyof LineItem, v: string | number) =>
    patch((d) => ({ ...d, items: d.items.map((it) => (it.id === id ? { ...it, [k]: v } : it)) }))
  const addItem = () => patch((d) => ({ ...d, items: [...d.items, blankItem()] }))
  const removeItem = (id: string) => patch((d) => ({ ...d, items: d.items.filter((it) => it.id !== id) }))

  const setLogoFile = useCallback(async (file: File) => {
    const selection = ++logoSelection.current
    try {
      const url = await readAsDataURL(file)
      if (selection !== logoSelection.current) return
      if (!url || !isValidLogo(url)) throw new Error('Invalid logo')
      patch((d) => ({ ...d, meta: { ...d.meta, logo: url } }))
    } catch {
      if (selection === logoSelection.current) alert('Choose a valid PNG, JPEG, GIF, WebP, BMP, or AVIF image for your logo.')
    }
  }, [patch])

  const dropRef = useCallback(
    (node: HTMLButtonElement | null) => {
      if (!node) return
      onDropZone(node, (files) => {
        if (files[0]) void setLogoFile(files[0])
      }, { dragClass: 'drag' })
    },
    [setLogoFile],
  )

  async function pickLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) await setLogoFile(f)
  }

  const exportJson = () => {
    downloadBlob(
      new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }),
      `${meta.number || 'invoice'}.json`,
    )
  }

  const importJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const parsed = parseInvoiceDoc(await f.text())
      logoSelection.current++
      patch(() => parsed)
    } catch {
      alert('Not a valid invoice JSON file.')
    }
    e.target.value = ''
  }

  const reset = () => {
    if (confirm('Clear this invoice and start fresh?')) {
      logoSelection.current++
      patch(() => seed())
    }
  }

  const cur = meta.currency
  const isGst = meta.gstMode !== 'none'
  const modes: { value: InvoiceMeta['gstMode']; label: string }[] = [
    { value: 'none', label: 'No tax' },
    { value: 'intra', label: 'CGST+SGST' },
    { value: 'inter', label: 'IGST' },
  ]

  return (
    <div className="studio mt-6">
      {/* ---------------- EDITOR ---------------- */}
      <Card id="editor" role="region" aria-label="Invoice editor" className="panel--editor no-print min-w-0 scroll-mt-4">
        <CardHeader className="flex items-center justify-between border-b pb-4">
          <h2 className="text-sm font-bold tracking-widest text-primary uppercase">Editor</h2>
          {loaded ? (
            <Badge variant={storageError ? 'destructive' : 'secondary'} className="font-mono">
              {storageError ? 'not saved' : 'autosave ready'}
            </Badge>
          ) : null}
        </CardHeader>
        <CardContent className="gap-0">
          {storageError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{storageError}</AlertDescription>
            </Alert>
          )}
          <Sub>Invoice</Sub>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
            <Field id="inv-no" label="Number">
              <Input id="inv-no" value={meta.number} onChange={(e) => setMeta('number', e.target.value)} />
            </Field>
            <Field id="inv-date" label="Date">
              <Input id="inv-date" type="date" value={meta.date} onChange={(e) => setMeta('date', e.target.value)} />
            </Field>
            <Field id="inv-due" label="Due date">
              <Input id="inv-due" type="date" value={meta.dueDate} onChange={(e) => setMeta('dueDate', e.target.value)} />
            </Field>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field id="inv-cur" label="Currency">
              <NativeSelect id="inv-cur" className="w-full" value={cur} onChange={(e) => setMeta('currency', e.target.value)}>
                {CURRENCIES.map((c) => (
                  <NativeSelectOption key={c.code} value={c.code}>
                    {c.code} · {c.symbol}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <div className="grid gap-1.5">
              <Label asChild className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <span id="tax-mode-label">Tax mode</span>
              </Label>
              <div role="group" aria-labelledby="tax-mode-label" className="flex flex-wrap gap-1">
                {modes.map((m) => (
                  <Button
                    key={m.value}
                    type="button"
                    size="sm"
                    variant={meta.gstMode === m.value ? 'default' : 'outline'}
                    aria-pressed={meta.gstMode === m.value}
                    onClick={() => setMeta('gstMode', m.value)}
                  >
                    {m.label}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Intra-state = CGST+SGST · Inter-state = IGST</p>
            </div>
          </div>

          <Sub>Logo</Sub>
          <Button
            ref={dropRef}
            type="button"
            variant="outline"
            className="logo-drop h-auto w-full flex-col gap-1 border-dashed py-4 whitespace-normal text-muted-foreground"
            onClick={() => logoInputRef.current?.click()}
          >
            {meta.logo ? <img src={meta.logo} alt="logo preview" className="max-h-16 max-w-full" /> : null}
            {meta.logo ? 'Click or drop to replace logo' : 'Click or drop an image for your logo'}
          </Button>
          <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif" hidden aria-label="Logo file" onChange={pickLogo} />
          {meta.logo && (
            <Button type="button" variant="ghost" size="sm" className="mt-2 w-fit" onClick={() => { logoSelection.current++; setMeta('logo', '') }}>
              Remove logo
            </Button>
          )}

          <Sub>From (your business)</Sub>
          <div className="grid gap-3">
            <Field id="f-name" label="Name">
              <Input id="f-name" value={from.name} onChange={(e) => setFrom('name', e.target.value)} placeholder="Acme Consulting" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="f-gstin" label="GSTIN">
                <Input id="f-gstin" value={from.gstin} onChange={(e) => setFrom('gstin', e.target.value)} />
              </Field>
              <Field id="f-email" label="Email">
                <Input id="f-email" type="email" value={from.email} onChange={(e) => setFrom('email', e.target.value)} />
              </Field>
              <Field id="f-phone" label="Phone">
                <Input id="f-phone" value={from.phone} onChange={(e) => setFrom('phone', e.target.value)} />
              </Field>
              <Field id="f-addr" label="Address">
                <Textarea id="f-addr" rows={2} value={from.address} onChange={(e) => setFrom('address', e.target.value)} />
              </Field>
            </div>
          </div>

          <Sub>Bill to (client)</Sub>
          <div className="grid gap-3">
            <Field id="t-name" label="Name">
              <Input id="t-name" value={to.name} onChange={(e) => setTo('name', e.target.value)} placeholder="Client Pvt Ltd" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="t-gstin" label="GSTIN">
                <Input id="t-gstin" value={to.gstin} onChange={(e) => setTo('gstin', e.target.value)} />
              </Field>
              <Field id="t-email" label="Email">
                <Input id="t-email" type="email" value={to.email} onChange={(e) => setTo('email', e.target.value)} />
              </Field>
              <Field id="t-phone" label="Phone">
                <Input id="t-phone" value={to.phone} onChange={(e) => setTo('phone', e.target.value)} />
              </Field>
              <Field id="t-addr" label="Address">
                <Textarea id="t-addr" rows={2} value={to.address} onChange={(e) => setTo('address', e.target.value)} />
              </Field>
            </div>
          </div>

          <Sub>Line items</Sub>
          <div className="overflow-hidden rounded-md border">
            <div className={`${ROW_GRID} hidden bg-primary px-3 py-2 text-[0.66rem] tracking-wider text-primary-foreground uppercase sm:grid`}>
              <span>Description</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Rate</span>
              <span className="text-right">{isGst ? 'Tax %' : '—'}</span>
              <span className="text-right">Amount</span>
              <span aria-hidden="true" />
            </div>
            {items.map((it) => (
              <div className={`${ROW_GRID} border-t px-3 py-2 first:border-t-0 sm:first:border-t`} key={it.id}>
                <Input
                  className="col-span-2 sm:col-span-1"
                  aria-label="Description"
                  value={it.description}
                  onChange={(e) => updateItem(it.id, 'description', e.target.value)}
                  placeholder="Service or product"
                />
                <Input
                  className={NUM}
                  aria-label="Quantity"
                  type="number"
                  min="0"
                  step="any"
                  value={it.qty}
                  onChange={(e) => updateItem(it.id, 'qty', Number(e.target.value))}
                />
                <Input
                  className={NUM}
                  aria-label="Rate"
                  type="number"
                  min="0"
                  step="any"
                  value={it.rate}
                  onChange={(e) => updateItem(it.id, 'rate', Number(e.target.value))}
                />
                <Input
                  className={NUM}
                  aria-label="Tax percent"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  disabled={!isGst}
                  value={it.taxPct}
                  onChange={(e) => updateItem(it.id, 'taxPct', Number(e.target.value))}
                />
                <span className="text-right font-mono text-sm font-semibold tabular-nums">{formatMoney(lineAmount(it), cur)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="hover:text-destructive"
                  aria-label="Remove line"
                  onClick={() => removeItem(it.id)}
                  disabled={items.length === 1}
                >
                  <X />
                </Button>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <Button type="button" onClick={addItem}>
              <Plus /> Add line
            </Button>
          </div>

          <Sub>Adjustments</Sub>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="disc" label="Discount %">
              <Input id="disc" className={NUM} type="number" min="0" max="100" step="any" value={meta.discountPct} onChange={(e) => setMeta('discountPct', Number(e.target.value))} />
            </Field>
            <Field id="ship" label="Shipping / other">
              <Input id="ship" className={NUM} type="number" min="0" step="any" value={meta.shipping} onChange={(e) => setMeta('shipping', Number(e.target.value))} />
            </Field>
          </div>

          <Sub>Notes &amp; terms</Sub>
          <div className="grid gap-3">
            <Field id="notes" label="Notes">
              <Textarea id="notes" rows={2} value={meta.notes} onChange={(e) => setMeta('notes', e.target.value)} placeholder="Bank details, PO reference…" />
            </Field>
            <Field id="terms" label="Payment terms / scope">
              <Textarea id="terms" rows={3} value={meta.terms} onChange={(e) => setMeta('terms', e.target.value)} />
            </Field>
          </div>
          <AiDraft
            context={`${items.map((i) => i.description).filter(Boolean).join(', ')} for ${to.name || 'a client'}`}
            onAccept={(text) => setMeta('terms', text)}
          />
        </CardContent>
      </Card>

      {/* ---------------- PREVIEW ---------------- */}
      <section id="preview" className="preview-wrap min-w-0 scroll-mt-4" aria-label="Preview and export">
        <div className="preview-actions no-print mb-4 flex flex-wrap gap-2">
          <Button type="button" onClick={() => printToPdf(receiptRef.current ?? undefined)}>
            Print / Save PDF
          </Button>
          <Button type="button" variant="secondary" onClick={exportJson}>
            Export JSON
          </Button>
          <Button type="button" variant="outline" onClick={() => importInputRef.current?.click()}>
            Import
          </Button>
          <input ref={importInputRef} type="file" accept="application/json" hidden aria-label="Invoice JSON file" onChange={importJson} />
          <Button type="button" variant="outline" onClick={reset}>
            Reset
          </Button>
        </div>
        <Receipt ref={receiptRef} from={from} to={to} items={items} meta={meta} />
        <p className="no-print mt-2 text-xs text-muted-foreground">
          Grand total: <strong>{formatMoney(totals.grandTotal, cur)}</strong> · {storageError ? 'not saved — export JSON to keep your work.' : 'autosaves to this browser only.'}
        </p>
      </section>
    </div>
  )
}
