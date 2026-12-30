import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@chirag127/oriz-ui/alert'
import { Badge } from '@chirag127/oriz-ui/badge'
import { Button } from '@chirag127/oriz-ui/button'
import { Card, CardContent } from '@chirag127/oriz-ui/card'
import { Textarea } from '@chirag127/oriz-ui/textarea'

interface Props {
  /** short context: what the invoice is for */
  context: string
  /** called with generated text when the user accepts it */
  onAccept: (text: string) => void
}

type Kind = 'terms' | 'item'

/**
 * Optional AI polish. Lazy-imports @chirag127/oriz-ai only when triggered, so the
 * AI client never touches first paint. If every provider is down it
 * shows an error and the core tool keeps working.
 */
export default function AiDraft({ context, onAccept }: Props) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [draft, setDraft] = useState('')

  async function run(kind: Kind) {
    setBusy(true)
    setErr('')
    setDraft('')
    try {
      // Keep the optional AI bundle off first paint; load only after the user's action.
      const { createAiClient } = await import('@chirag127/oriz-ai')
      const desc = context.trim() || 'a general professional service'
      const prompt =
        kind === 'terms'
          ? `Write concise, professional invoice payment-terms and scope-of-work notes for: ${desc}. 2-4 short sentences. Include payment window and late-fee note. Plain text, no markdown, no preamble.`
          : `Suggest one clear, professional invoice line-item description for: ${desc}. Under 12 words. Plain text only, no quotes, no preamble.`
      const text = await createAiClient().chat({
        messages: [
          { role: 'system', content: 'You are a precise invoicing assistant. Output only the requested text. Never add commentary.' },
          { role: 'user', content: prompt },
        ],
        privacy: 'no-log',
      }).text
      setDraft(text.trim())
    } catch {
      setErr('AI unavailable right now — all providers busy. Type it manually; the invoice works without AI.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card size="sm" className="no-print mt-4">
      <CardContent>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="tracking-wider uppercase">
            AI draft
          </Badge>
          <Button type="button" variant="outline" size="sm" onClick={() => run('terms')} disabled={busy} aria-describedby="invoice-ai-privacy">
            Draft terms / scope
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => run('item')} disabled={busy} aria-describedby="invoice-ai-privacy">
            Suggest line wording
          </Button>
          {busy && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> thinking…
            </span>
          )}
        </div>
        <p id="invoice-ai-privacy" className="mt-2 text-sm text-muted-foreground">Optional AI sends your line-item descriptions and client name in a prompt to an eligible AI provider. This may be an on-device model, a configured local server, or a provider marked nonlogging; a local server may keep logs. The rest of the invoice is not sent by this action.</p>
        {err && (
          <Alert variant="destructive">
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}
        {draft && (
          <div className="grid gap-2">
            <Textarea aria-label="AI draft text" value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onAccept(draft)
                  setDraft('')
                }}
              >
                Use this
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setDraft('')}>
                Discard
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
