# Interactive homepage preview

Review route: `/preview/drive`. The production homepage is unchanged.

## Experience

The hero renders a BMW M4 Competition in WebGL with Three.js. Scroll drives wheel travel, camera position and three chapters. Horizontal dragging and the arrow keys rotate the car. Buttons and a range input select chapters. The exact damped response preserves velocity between scroll events. The first draw warms the GPU before the visible approach. Rendering stops while idle or hidden. Pause and OS reduced motion are supported. Small screens and devices with four or fewer logical cores skip the mirror pass and dynamic shadow map, keeping contact shadows.

The catalogue loads the existing `/cars` endpoint, with fresh arrivals, a RUB 3 million filter and new cars. Listing links open the live company catalogue. Existing price components remain the price source. If loading fails, the page shows a recovery action rather than invented inventory.

The quote form collects model, budget, delivery city, name and phone. It uses the existing `/requests/freeform-lead` schema, consent version and independent consent checkboxes. It does not calculate or promise an invented turnkey price. `DD-HOME` identifies requests from this design.

## Brand and assets

Existing tokens remain the source: accent `#0EA5E9`, hover `#0284C7`, ink `#0F172A`, soft accent `#E0F2FE`, background `#F1F5F9`. Existing AVTOVOZOM logo files are reused.

`public/drive/3d/credits.txt` lists the model provenance, licenses and derivatives. The GLB metadata and upstream attribution identify SRT Performance and CC BY 4.0. The original Sketchfab listing was unavailable on 2026-12-14. Verify the rights independently before a commercial launch. A real Shanghai Bund HDR panorama lights the vehicle. The generated 1923×818 Shanghai terrace is a background plate, not a photograph of sale inventory. Wheel pivots, lighting, materials and the ground reflection are rendered at runtime. The main GLB weighs about 5.8 MB, the HDR 1.6 MB and the background about 0.5 MB. Earlier Zeekr and pavilion assets are excluded from the hosted build.

Manrope is now vendored from Google Fonts under SIL OFL in `public/fonts/manrope`. This preserves the typeface and allows builds without downloading fonts. The local preview cache flag is opt-in: `AVTOVOZOM_PREVIEW_NO_CACHE=1`.

## Isolated hosted preview

The source baseline uses Next.js 14.2.13. A dependency audit on 2026-12-14 reported critical Next.js advisories and three high-severity dependency entries. This branch does not resolve the framework upgrade. Do not expose this baseline's Next.js server as a new public preview, or merge a production release without addressing the existing advisories.

`scripts/package-drive-preview.mjs` creates a separate Cloudflare Worker from the built static preview HTML and allowlisted public assets. Build with `NEXT_PUBLIC_API_URL=/api` and `SERVER_API_URL=https://api.avtovozom.com`. The Worker serves no Next.js runtime and contains no environment files, signing material, server source or source maps. It forwards only catalogue/site-mode reads and the public lead endpoint to the fixed company API. Cookies and authorization headers are never forwarded. Images redirect to the existing public media service. Owner-only hosting is configured separately through Sites.

Standard production pages continue on avtovozom.com. The actual React implementation stays in this GitHub branch, independent of the generated review deployment.

## Validation

`npm run build` passes for the full project. Desktop 1440×900 and mobile 390×844 were reviewed in the browser. Catalogue filtering, chapter navigation, motion control, accordion and invalid form feedback were exercised. No real lead was sent during QA. The export's isolated tests stub every upstream call and verify route restrictions, request limits, consent gating and removal of incoming credentials.

Before production integration: obtain visual acceptance, resolve existing framework advisories, check the current live branch for integration conflicts and verify one explicitly identified test lead end to end.
