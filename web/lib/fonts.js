import localFont from "next/font/local";

/** Same Manrope family, vendored under SIL OFL. Builds work without Google Fonts. */
export const manrope = localFont({
  src: [
    { path: "../public/fonts/manrope/400.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/manrope/500.ttf", weight: "500", style: "normal" },
    { path: "../public/fonts/manrope/600.ttf", weight: "600", style: "normal" },
    { path: "../public/fonts/manrope/700.ttf", weight: "700", style: "normal" },
    { path: "../public/fonts/manrope/800.ttf", weight: "800", style: "normal" },
  ],
  display: "swap",
  variable: "--font-manrope",
});
