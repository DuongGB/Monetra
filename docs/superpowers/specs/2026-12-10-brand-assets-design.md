# Monetra logo and favicon

Use the supplied emerald ribbon artwork to make Monetra recognizable in its existing navigation, authentication screens, 404 page, and browser tabs.

## Approaches

The approved approach uses the supplied full wordmark on light surfaces and pairs the supplied ribbon mark with light Monetra text on dark surfaces. The light version preserves the original lettering, and the dark version keeps the name legible. Using the full PNG on every surface would preserve the lettering everywhere at the cost of contrast on dark backgrounds.

## Design

Update the shared `BrandLogo` component to cover desktop, mobile, authentication, and 404 placements. Preserve its compact size and support for the dark authentication panel. Keep one accessible Monetra name per placement. Use a small square version of the supplied ribbon as the root browser icon through Next.js file-based metadata. Match the existing layout and preserve the source artwork in `src/assets`.
