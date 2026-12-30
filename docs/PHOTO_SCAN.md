# RiyaLog photo scanning · Phase 1

Open **Add record** from Home, the floating button or the sidebar. Choose one image or use the camera on mobile. Review the vehicle, type and extracted fields. Keep the source image only when required. A scan stays in memory until confirmation. If recognition fails, the driver can still use the photo alongside the manual fields.

## Build and release

1. In `autocare-fe`, run `yarn install --frozen-lockfile`. Its postinstall generates `assets/ocr/reader.html` from the locked Tesseract WASM cores (SIMD, and a plain one for older phones), fflate and English, Sinhala and Tamil models. Rebuild with `node scripts/build-ocr.cjs` after editing the runtime or if install scripts were disabled. The generated asset is ignored by Git. It is about 10.5 MB uncompressed and fetched on demand on web. No OCR key or external OCR service is required.
2. In `autocare-be`, install dependencies, run `yarn prisma:generate` and `yarn build`. Before releasing the new API, apply migrations using `yarn prisma migrate deploy` against the intended database. Review pending migrations first. The new migration is `20261222090000_scan_confirmations`. Release the API before the client.
3. Rebuild native clients with the new WebView dependency. Export web using the existing Expo build. Ensure the fingerprinted reader asset is served as a static file. A first web scan requires access to that asset. The browser executes the program in a dedicated local worker. Mobile uses a disposable WebView with a bundled program and no remote script sources.
4. The feature is on by default. Build with `EXPO_PUBLIC_PHOTO_SCAN=off` to disable the scan entry points while preserving manual forms.

## Data flow

- The picker re-encodes a JPEG up to 2,000 px on the long side. OCR, classification and source line cropping run on the client. Raw text and the image never enter navigation params. A signed-in user sends the reviewed fields to `POST /api/vehicles/:id/scan-confirmations`. Only an explicit attachment sends JPEG data. Guests use the local store and wait for the persistence queue.
- The API accepts a discriminated payload for meter, service, receipt, licence or driver. It checks the owned vehicle, plan, registration, prior values and allowed effects inside a transaction. Request IDs provide replay protection. The confirmation table stores a digest and result IDs, without image copies or OCR text. The document upload path no longer runs the old empty OCR hook.
- An older service can be recorded without moving the current odometer. An optional higher reading and receipt link commit with the service. Cost reports count the record once. The printed next-service figure is guidance only.
- Revenue licence expiry feeds the existing vehicle reminders. The vehicle date and archive copy are independent. A driving licence can be stored in Documents or used to create a personal date reminder under the selected vehicle. It never updates the vehicle licence.
- Printed text recognition can fail on glare, handwriting, seven-segment displays and unfamiliar layouts. Retake, crop or rotate the photo and check the highlighted fields. A standalone number is flagged for verification. Ambiguous dates require a choice. The current large-jump check uses 10,000 km above a nonzero previous reading.

## Verification

Run `yarn typecheck` and `yarn test:scan` in each project. Frontend tests read six synthetic JPEGs through the packaged engine, including bilingual licence headings. The backend database test is opt-in. With both projects installed and the backend built, point the following command at a migrated disposable local PostgreSQL database, with no production data.

```sh
DATABASE_URL="$LOCAL_TEST_URL" DATABASE_URL_UNPOOLED="$LOCAL_TEST_URL" SCAN_TEST_DATABASE_URL="$LOCAL_TEST_URL" \
  node --experimental-strip-types --test tests/scan.test.cjs
```

The integration test creates an isolated test owner, reads the JPEG fixtures, posts reviewed values over authenticated loopback HTTP and checks the stored rows, retry, duplicate and rollback behaviour. It removes the test owner afterwards.

The local browser check supplied four synthetic files through a temporary picker harness and verified a corrected meter, a historical receipt, separate licence dates, confirmation, attachment selection and persistence after restart. The platform exports are build checks. Before release, test real camera and photo picker permissions on iPhone and Android, denied access, a first web load on a slow link, camera roll cancellation, mixed-script receipts, sunlight on digital meters and low-memory devices. Quality targets in the [design plan](design/SCAN_FROM_PHOTO.md) require a representative photo set.
