# Vehicle default illustrations

The [inventory](vehicle-art-inventory.csv) lists all 247 current picker entries. Every listed make/model has matching default artwork (246 unique images; Toyota KDH shares its Toyota HiAce KDH illustration). Custom models not in the catalog continue to use the closest known body style. Sedan and scooter have their own generic fallbacks.

Art is illustrative, not a guarantee of a specific model year, trim, color, or configuration. Real photos uploaded by vehicle owners always take precedence. Default art is selected consistently in the garage, primary vehicle hero, and vehicle form. Built-in assets are locally bundled and do not send vehicle information to an external image provider.

To add art, place a transparent WebP in `autocare-fe/assets/vehicles/models` using the normalized make and model, then run `node autocare-fe/scripts/generate-vehicle-art-index.mjs` from repository root. The generator rejects asset filenames that do not map to a catalog entry.

To verify that the checked-in manifest is current and every catalog entry is covered, run `node autocare-fe/scripts/generate-vehicle-art-index.mjs --check --require-full-coverage`.
