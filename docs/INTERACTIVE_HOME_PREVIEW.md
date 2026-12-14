# Interactive homepage preview

Review route: `/preview/drive`. The production homepage is unchanged.

## Experience

The car and architectural environment are separate raster layers, composed in CSS. Scroll position controls the approach, background perspective and three chapters. Pointer parallax is supplementary. A range input and chapter buttons provide keyboard and pointer alternatives. Motion can be disabled and the OS reduced-motion setting is respected. This is a **2.5D composition**, not a video or a freely rotatable 3D vehicle model.

The catalogue loads the existing `/cars` endpoint, with fresh arrivals, a RUB 3 million filter and new cars. Listing links open the live company catalogue. Existing price components remain the price source. If loading fails, the page shows a recovery action rather than invented inventory.

The quote form collects model, budget, delivery city, name and phone. It uses the existing `/requests/freeform-lead` schema, consent version and independent consent checkboxes. It does not calculate or promise an invented turnkey price. `DD-HOME` identifies requests from this design.

## Brand and assets

Existing tokens remain the source: accent `#0EA5E9`, hover `#0284C7`, ink `#0F172A`, soft accent `#E0F2FE`, background `#F1F5F9`. Existing AVTOVOZOM logo files are reused.

`public/drive/zeekr-007.webp` is an AI-assisted advertising cutout based on the existing `public/promo/hero-zeekr007-full.png` photograph. It is labelled a visualization, not evidence of a specific sale vehicle. `pavilion.webp` is a generated architectural environment. Both were made using the built-in image generation tool, then converted to WebP. Combined size is about 330 KB. Original generation files stay outside source control. No third-party 3D model or runtime animation package was introduced.

Manrope is now vendored from Google Fonts under SIL OFL in `public/fonts/manrope`. This preserves the typeface and allows builds without downloading fonts. The local preview cache flag is opt-in: `AVTOVOZOM_PREVIEW_NO_CACHE=1`.

## Isolated hosted preview

The source baseline uses Next.js 14.2.13. A dependency audit on 2026-12-14 reported critical Next.js advisories and three high-severity dependency entries. This branch does not resolve the framework upgrade. Do not expose this baseline's Next.js server as a new public preview, or merge a production release without addressing the existing advisories.

`scripts/package-drive-preview.mjs` creates a separate Cloudflare Worker from the built static preview HTML and allowlisted public assets. Build with `NEXT_PUBLIC_API_URL=/api` and `SERVER_API_URL=https://api.avtovozom.com`. The Worker serves no Next.js runtime and contains no environment files, signing material, server source or source maps. It forwards only catalogue/site-mode reads and the public lead endpoint to the fixed company API. Cookies and authorization headers are never forwarded. Images redirect to the existing public media service. Owner-only hosting is configured separately through Sites.

Standard production pages continue on avtovozom.com. The actual React implementation stays in this GitHub branch, independent of the generated review deployment.

## Validation

`npm run build` passes for the full project. Desktop 1440×900 and mobile 390×844 were reviewed in the browser. Catalogue filtering, chapter navigation, motion control, accordion and invalid form feedback were exercised. No real lead was sent during QA. The export's isolated tests stub every upstream call and verify route restrictions, request limits, consent gating and removal of incoming credentials.

Before production integration: obtain visual acceptance, resolve existing framework advisories, check the current live branch for integration conflicts and verify one explicitly identified test lead end to end.
