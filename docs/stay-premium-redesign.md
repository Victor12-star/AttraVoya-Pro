# Premium Stay page: baseline audit and proposed design

Status: Phase 1 source review and Phase 2 layout proposal. No runtime changes.
Design brief: owner-provided Premium Stay Page Redesign and Development, 27 sections, and resort/bedroom/cabin reference imagery.

## Verified baseline

| Area                         | Source                                                                                                 | Current capability and limit                                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stay entry                   | `apps/web/src/app/(main)/stays/page.jsx`                                                               | Interim FeaturePage shell, StandardSearch and three static inspiration photos; no hero or clickable category gallery.                                                                      |
| Standard search              | `apps/web/src/features/flights/standard-search.jsx`                                                    | Local validated drafts and consent-dependent recent search restoration.                                                                                                                    |
| Form and validation          | `apps/web/src/features/flights/travel-search-draft-form.jsx`, `travel-search-draft.js`                 | City, dates, adults, rooms, comma-separated child ages; no stay autocomplete or live search submission. Preserve current validation and history.                                           |
| Search route                 | `apps/web/src/app/(main)/search/page.jsx`                                                              | Explore mode resolves destinations. Other modes display an unavailable state, not inventory.                                                                                               |
| Property directory           | `apps/web/src/features/destinations/accommodation-page.jsx`                                            | Backend nearby-accommodation request, hotel/guesthouse/hostel/short-term rental filters, distance ordering, provider photo gallery, failure recovery. Not date-specific booking inventory. |
| Budget journey               | `apps/web/src/features/home/travel-paths.jsx`, `apps/web/src/features/planner/stay-budget-options.jsx` | Separate budget route and estimated stay ranges, nearby property comparison. Keep budget totals and replacement logic separate from standard booking.                                      |
| Supplier test rates          | `apps/web/src/features/flights/sandbox-stay-picker.jsx`                                                | Duffel TEST-mode references and rate validation; not bookable. Do not activate live checkout.                                                                                              |
| Destination inspiration      | `apps/web/src/features/planner/trip-ideas.jsx`, `featured-cities.js`, `trip-catalog.js`                | Reusable curated destination catalog, interest matching, three featured destination images; not evidence of inventory or prices.                                                           |
| Existing regression coverage | `apps/web/tests/unit/standard-history.test.jsx`                                                        | Standard draft restoration and independent search fields. Expand with Stay-specific tests.                                                                                                 |

This is a targeted source audit, not a complete mobile/backend/security audit or a live provider certification. Production capabilities, photo rights, all provider fields and Android rendering need independent verification.

## Proposed visual direction

Use the existing design tokens first; apply Stay-scoped tokens only where needed. Ocean blue, travel blue, emerald and amber are accents; preserve the current light/dark theme and keyboard focus styles. Reuse typography and avoid changing global navigation.

Desktop, wide view:

1. Existing header and navigation.
2. Wide rounded resort photograph, left-aligned heading "Find your perfect stay", short supporting copy and sufficient contrast.
3. Existing stay form in a light/dark-aware panel below or overlapping the hero without hiding inputs. Keep truthful validation-only notice until search is actually wired.
4. Distinct actions: standard accommodation discovery and "Stay within my budget" linking to the existing planner.
5. Accommodation-type image cards in a responsive grid. Initially link only to working discovery or supported filters; do not imply unsupported inventory.
6. Popular destinations with photographs and country names, routed through the existing explore destination resolver.
7. Inspiration collections (family, budget, African stays, nature, villas) labelled as inspiration, not live offers.
8. Recent search restoration and links to existing functionality.

Mobile:

- Single-column hero with a shorter crop; readable heading outside or over a tested contrast surface.
- Stack inputs and actions without horizontal scrolling; preserve guest ages and room controls.
- Two-column photo grid where space allows, one column on narrow displays.
- Keep visible keyboard focus, touch targets, accessible labels and reduced motion.
- Maintain Android compatibility; validate actual application rendering separately.

## Photography

Use the reference images as composition guidance, not as licensed assets. Do not copy the TUI photograph or screenshot branding into the product without documented rights. Existing family beach asset and reviewed category assets may be reused after source/license review. New category and hero imagery must have documented rights or original brand-generated provenance. Category photos are illustrative; real property photos come only from the provider or authorized owner, with a neutral fallback on failure. Use responsive dimensions, an optimized hero, lazy below-fold images, stable aspect ratios and explicit accessibility treatment. Do not add a remote photo domain or broaden security policy without reviewing the need.

## Implementation and safety gates

1. Confirm this visual direction; implement a dedicated Stay landing component and scoped stylesheet, keeping the existing StandardSearch intact.
2. Introduce the reviewed image catalog and category/destination cards. Use real explore routes, or label unsupported types as inspiration until provider mapping is supported. Preserve recent search restoration.
3. Connect independent stay discovery to the destination resolver and existing directory. Add autocomplete with cancellation and validation. Do not call directory results live availability.
4. Improve result cards, gallery and provider-backed property details. Only surface fields actually present. Keep the existing provider boundary.
5. Add comparison, Family Fit, True Stay Cost, Stay Recovery and Budget Guard integration incrementally. Never infer occupancy, fees or accessibility from imagery or missing fields. Compare equivalent dates, occupancy and currency; refresh supplier rates before checkout.
6. Keep supplier-managed payment and support responsibilities explicit. No direct payment collection, no nightclub discovery, no unapproved live provider activation.
7. Verify regression, accessibility, mobile/desktop layout, dark theme, image failures, security and performance. Each focused PR requires the five existing CI checks and staging review; no production deployment without approval.

## Next implementation acceptance

- Existing `/stays` URL and standard form behavior preserved.
- `/plan-by-budget` remains a separate journey.
- No changes to authentication, database, flight search, checkout or provider credentials for the initial presentation change.
- Category and destination images have provenance; all controls work or are explicitly informational.
- No fake hotel listings, prices, availability, ratings or partnerships.
- A visual review on actual desktop and mobile is required before claiming design completion.

## Owner reference screenshots: layout acceptance criteria

The seven additional screenshots supplied on 2026-12-15 clarify the visual direction. They are design references, not verified property content or licensed production assets. This section supersedes the earlier draft ordering where different.

### Stay landing (/stays)

- Hero and existing stay search first. Preserve dates, guests, rooms, child ages, validation and recent-search restoration.
- Browse by accommodation type second: nine core landscape-photo cards (hotels, apartments, resorts, villas, guesthouses, cabins, hostels, camping/glamping, all-inclusive). Three equal columns on desktop, two on typical mobile widths, one when needed. Rounded images, title beneath, no unnecessary card chrome. Link categories to supported filtering or clearly identified discovery; unsupported types must not imply live availability. Additional family, budget and African inspiration belongs in a separate collection.
- Two accommodation journeys third: separate cards with bed and wallet icons, short descriptions and distinct blue Find a stay and emerald Plan from budget actions. Standard booking does not require a trip budget; the budget action reuses /plan-by-budget. Preserve accessible theme-aware contrast.
- Popular destinations fourth: horizontally scrollable portrait 3:4 image cards with city and country beneath. Start with Stockholm, Paris, Dubai, Lagos, Barcelona and Cape Town, then additional catalog destinations. Desktop shows multiple cards with previous/next controls; mobile supports native swipe and keyboard access. No autoplay. Do not invent rates or popularity rankings; the section is a curated discovery collection. Reuse the destination resolver and accommodation directory.
- Additional discovery/inspiration collections below, clearly distinguished from actual available properties.

### Accommodation results

The fictional Nordic Waterfront Hotel screenshot is a layout example, not a listing. Evolve the existing provider-backed accommodation directory rather than replacing it. Each result should prioritize a real property photograph, name, location and supported facts; show stars, review score/count, amenities, cancellation and price only when provider data supports them. Present total cost for the selected dates and occupancy prominently, with per-night amount secondary. Do not duplicate or estimate mandatory fees as confirmed. Add functional save and compare actions only with persistence and equivalent-query validation. Use View details or Explore property for directory-only results; use View availability only when the corresponding provider flow is available. Preserve existing filters, photo fallback and safe website links.

### Individual accommodation details

On property selection, a dedicated detail view should reuse the existing gallery and verified provider identity. The reference shows one large image to the left and two smaller images stacked on the right, with a gallery action; adapt to one prominent image and an accessible gallery on mobile. Show provider-supported description, rooms, bed configurations, occupancy, facilities, check-in/out, cancellation/refund policy, reviews, accessibility, taxes, fees, total and supplier/payment support information. Unknown information stays explicitly unconfirmed. Nearby activities and map/directions reuse existing destination features: restaurants, museums, beaches, parks, family activities and bars; no nightclubs. Supplier-managed booking remains the only approved payment model.

### Delivery gates

The first landing implementation (PR #707) is a presentation increment, not a complete implementation of these screenshots. Align category ordering, card proportions, journey buttons and destination carousel in a focused follow-up; then connect supported discovery, result and detail flows. Do not copy fictional prices or images from the screenshots into live listings. Validate licensed stock assets, provider images, responsive layout, light/dark mode, keyboard navigation, error states and regression tests before claiming completion. No unapproved production deployment.
