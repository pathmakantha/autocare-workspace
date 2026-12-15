# Vehicle default illustrations

The [inventory](vehicle-art-inventory.csv) lists all 247 current picker entries. Dedicated illustration is available on 169 entries (168 unique images: Toyota KDH shares its Toyota HiAce KDH illustration). The other 78 and custom models use category/body-style art, not a purported match to the model. Sedan and scooter also have dedicated generic fallbacks.

Art is illustrative, not a guarantee of a specific model year, trim, color, or configuration. Real photos uploaded by vehicle owners always take precedence. Default art is selected consistently in the garage, shared primary vehicle hero, and vehicle form. Built-in assets are locally bundled and do not send vehicle information to an external image provider.

To add art, place a transparent WebP in `autocare-fe/assets/vehicles/models` using the normalized make and model, then run `node autocare-fe/scripts/generate-vehicle-art-index.mjs` from repository root. The generator rejects asset filenames that do not map to a catalog entry.
