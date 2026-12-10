# Fuel Pass to Wallet

The user imports the QR from their **official** National Fuel Pass (a screenshot, or a
photo taken with the camera). AutoCare decodes it **on the device**, shows the same QR on
the Fuel screen, and can put it into Apple Wallet or Google Wallet.

AutoCare never creates a fuel pass QR. The only QR content it handles is the text
decoded from the user's own image, copied byte for byte into the pass barcode.

## How it works

| Step | Where | Code |
| --- | --- | --- |
| Pick a screenshot / take a photo | app | `expo-image-picker` |
| Decode the QR | app, offline | web: `jsqr` (`src/utils/qrDecode.web.ts`), native: `expo-camera` `scanFromURLAsync` |
| Confirm and save | app, device storage only (`autocare:fuelPasses`) | `FuelPassWalletCard.tsx`, `fuelSlice.ts` |
| Apple Wallet | API signs a `.pkpass` | `POST /api/wallet/apple` (`src/wallet/apple.ts`) |
| Google Wallet | API signs a "Save to Google Wallet" JWT link | `POST /api/wallet/google` (`src/wallet/google.ts`) |
| Which wallets are switched on | API | `GET /api/wallet/status` |

The API does not store or log the QR. Wallet endpoints need no account (guests can use
them) and are rate limited to 30 requests per 15 minutes per IP.

On the web, Apple Wallet uses a form post (not `fetch`), because Safari only offers
"Add to Apple Wallet" for a pass that arrives from a page navigation. This also keeps the
QR out of URLs and logs. In the native iOS app, adding a `.pkpass` needs a file-sharing
step that is not built yet, so the app points iOS users to the web for Apple Wallet.

## Credentials to set on the backend (Vercel project for `autocare-be`)

### Apple Wallet

1. An **Apple Developer Program** membership (USD 99/year).
2. developer.apple.com > Certificates, IDs & Profiles > Identifiers > **Pass Type IDs** >
   register one, e.g. `pass.lk.autocare.fuelpass` → `APPLE_PASS_TYPE_ID`.
3. Create a **Pass Type ID certificate** for it (upload a CSR made in Keychain Access),
   download the `.cer`, import it, and export certificate + key as a `.p12`. Convert:
   ```sh
   openssl pkcs12 -in pass.p12 -clcerts -nokeys -out pass-cert.pem -legacy
   openssl pkcs12 -in pass.p12 -nocerts -out pass-key.pem -legacy   # sets a passphrase
   base64 -i pass-cert.pem   # → APPLE_PASS_CERT
   base64 -i pass-key.pem    # → APPLE_PASS_KEY, passphrase → APPLE_PASS_KEY_PASSPHRASE
   ```
4. Download Apple's **WWDR G4** intermediate certificate
   (apple.com/certificateauthority), then
   `openssl x509 -inform der -in AppleWWDRCAG4.cer -out wwdr.pem && base64 -i wwdr.pem`
   → `APPLE_WWDR_CERT`.
5. Your 10-character **Team ID** (Membership page) → `APPLE_TEAM_ID`.

### Google Wallet

1. pay.google.com/business/console → create a **Google Wallet API issuer** account.
   The numeric **Issuer ID** → `GOOGLE_WALLET_ISSUER_ID`.
2. In Google Cloud: enable the **Google Wallet API**, create a **service account**, and
   create a JSON key for it. `client_email` → `GOOGLE_WALLET_SA_EMAIL`,
   `private_key` → `GOOGLE_WALLET_SA_PRIVATE_KEY`.
3. Back in the Wallet console > Users, invite the service account email as a
   **Developer**.
4. New issuers start in **demo mode**: only test users added in the console can save
   passes. Request **publishing access** in the console before launch.

### Also check

- `CORS_ORIGINS` on the backend includes the web app's origin (the Google button calls
  the API with `fetch`).
- After setting the variables, redeploy and open `/api/wallet/status`: it should return
  `{"apple":true,"google":true}`.

## Before launch

- Replace the plain buttons with the official **Add to Apple Wallet** and **Add to
  Google Wallet** badges (both have brand guidelines).
- Passes are static: if the user's official QR changes, they import it again and add the
  new pass.
