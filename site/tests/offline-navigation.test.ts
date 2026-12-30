import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { expect, it, vi } from 'vitest'
import { invoiceNavigationAllowlist } from '../astro.config.mjs'

it('serves the offline shell only for invoice navigation, not legal or static resources', async () => {
  vi.stubGlobal('self', { __WB_DISABLE_DEV_LOGS: true })
  const require = createRequire(import.meta.url)
  const astroRequire = createRequire(require.resolve('@vite-pwa/astro/package.json'))
  const routing = astroRequire.resolve('@vite-pwa/workbox-swkit/routing')
  // Resolve Astro's pinned transitive Workbox module after installing the service-worker global.
  const { NavigationRoute } = await import(/* @vite-ignore */ pathToFileURL(routing).href)
  const route = new NavigationRoute(() => new Response('shell'), { allowlist: invoiceNavigationAllowlist })

  for (const path of ['/apps/invoice/', '/apps/invoice/?offline=1', '/apps/invoice']) {
    expect(route.match({ url: new URL(path, 'https://oriz.in'), request: { mode: 'navigate' } })).toBe(true)
  }
  for (const path of [
    '/apps/invoice/THIRD_PARTY_NOTICES.txt',
    '/apps/invoice/THIRD_PARTY_NOTICES.txt?download=1',
    '/apps/invoice/legal/privacy/',
    '/apps/invoice/legal/missing',
    '/apps/invoice/_astro/missing.js',
    '/apps/invoice/icons/missing.png',
    '/apps/invoice/.well-known/missing',
    '/apps/invoice/missing',
    '/legal/privacy/',
  ]) {
    expect(route.match({ url: new URL(path, 'https://oriz.in'), request: { mode: 'navigate' } }), path).toBe(false)
  }
  expect(route.match({ url: new URL('/apps/invoice/', 'https://oriz.in'), request: { mode: 'same-origin' } })).toBe(false)
  vi.unstubAllGlobals()
})
