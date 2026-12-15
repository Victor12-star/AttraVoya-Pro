# AttraVoya Pro engineering standards

These rules apply to new work and code touched during maintenance across web, mobile, admin, server and shared packages. Improve existing code incrementally; do not make unrelated rewrites merely to satisfy style preferences.

## Readability and maintainability

- Follow existing architecture, naming, formatting and module boundaries. Prefer small focused functions, descriptive names, explicit inputs and outputs, shared validation and reusable components. Avoid duplicate logic, unnecessary abstractions and unexplained magic numbers.
- Write comments for non-obvious intent, business rules, security boundaries, asynchronous lifecycle decisions, provider limitations and trade-offs. Explain why the implementation is necessary, not what each obvious line does.
- Document public or shared contracts with JSDoc or types where useful, including expected inputs, return values, failure behavior and units. Update comments when behavior changes; do not leave obsolete commented-out code.
- Keep provider-specific behavior behind adapters. Keep normal booking and budget-based trip planning separate. Preserve localization, accessibility and existing product behavior unless a change is explicitly intended.

## Failure handling and security

- Treat external responses and user input as untrusted; validate shape, limits and values at the boundary. Distinguish an empty result from an unavailable service or invalid response.
- Give users actionable, localized error states and safe retry paths. Optional content such as photos must degrade independently of essential features. Never fabricate data or hide a critical failure behind a success state.
- Use bounded timeouts and cancellation for asynchronous requests where supported. Prevent stale results and duplicate side effects; retry transient failures only when safe, with limits and backoff as appropriate. Never blindly retry payment or booking operations.
- Use the existing structured logging and correlation mechanisms on the server. Record actionable context without passwords, tokens, payment details, personal information or raw provider responses. Do not expose internal stack traces to users.
- Validate authorization on the server, keep credentials server-side, use least privilege, preserve existing security controls and use parameterized database operations. Do not weaken checks to make builds pass.

## Where to investigate destination discovery

| Symptom | Start here |
| --- | --- |
| Missing category or incorrect provider mapping | packages/constants/src/place-categories.js; apps/server/src/integrations/places/place-categories.js |
| Nightlife search, loading, retry or empty results | apps/web/src/features/destinations/nightlife.jsx |
| Invalid coordinates, duplicates, unsafe websites | apps/web/src/features/destinations/venue-results.js |
| Incorrect or missing venue-specific photo | apps/web/src/features/destinations/world-photos.js |
| Photo fallback, attribution or directions | apps/web/src/features/destinations/place-visit.jsx |
| Browser API routing | apps/web/src/lib/api-client.js |
| Photo sourcing and licensing | apps/web/place-photos.md |

Follow the request from UI to API client, server route and provider adapter before changing a shared contract. Keep exact venue photos distinct from illustrative examples.

## Verification and release

Run the repository's existing checks (see package.json): pnpm format:check, pnpm lint, pnpm check:js, pnpm test and pnpm build. Add focused regression tests for changed behavior, including malformed inputs, unavailable dependencies and relevant failure or cancellation paths. Check the existing security, database and provider checks in GitHub Actions. Use synthetic fixtures for deterministic tests; do not describe them as live verification.

Use a focused branch and pull request. Explain the problem, implementation, affected modules, test evidence, remaining risks and any migration or rollback requirements. Do not merge failing required checks or promote unverified builds to production. Verify staging separately, including critical user journeys, and document anything that could not be tested.

## Definition of done

A change is ready when another developer can locate the relevant code, understand why it behaves as it does, reproduce the tests, diagnose expected failures and safely maintain it. Review documentation, accessibility, security, performance and error handling proportionately to the change.
