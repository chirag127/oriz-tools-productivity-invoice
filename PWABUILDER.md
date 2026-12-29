# PWABuilder — package oriz Invoice for the stores

Live URL: **https://oriz.in/apps/invoice/**

| Field | Value |
|---|---|
| Android package id | `in.oriz.invoice` |
| Signing SHA-256 | `0C:82:DB:11:57:7E:21:8D:62:1E:54:DF:3B:33:D1:29:6E:77:56:80:36:22:C1:99:36:DF:03:D3:6F:0D:30:36` |
| Digital Asset Links | https://oriz.in/.well-known/assetlinks.json |
| Manifest | https://oriz.in/apps/invoice/manifest.webmanifest |

## Steps

1. Open https://www.pwabuilder.com
2. Enter URL `https://oriz.in/apps/invoice/`
3. **Package For Stores**:
   - **Android** — use the existing signing key, package `in.oriz.invoice` (SHA-256 above; matches `assetlinks.json` for TWA verification).
   - **Windows** — MSIX package.
   - **iOS** — Xcode project.

The umbrella host owns the origin-level Digital Asset Links file. Verify its package entry and fingerprint before packaging. The fingerprint must match the key you sign the Android build with, else deep-link verification fails.
