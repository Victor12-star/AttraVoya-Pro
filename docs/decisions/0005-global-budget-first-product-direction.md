# ADR 0005 — Global budget-first travel product direction

Status: product direction accepted 2026-12-12; feature delivery and market
validation pending.

## Context

Build on ADR 0002 and ADR 0003. AttraVoya is a budget-first travel platform,
not merely a list of hotels, fares or generated itineraries. The product owner
has agreed to continue with differentiation and an extensible global structure.
Supplier-collected payments remain the preferred initial commercial model.

## Initial release priorities

- Destination discovery without a required destination: origin, budget, party,
  dates, interests, flexibility and protected reserve.
- Explain total trip costs, source provenance, confidence, missing costs and
  affordability. Never substitute test prices for live prices.
- Compare versioned alternatives when the original plan exceeds budget.
- Family-age-aware planning and accommodation location/transport trade-offs.
- Approved booking provider connections, customer-owned trip records and honest
  reservation status. Do not equate payment success with booking confirmation.
- Validate the existing end-to-end planner, accessibility, mobile experience,
  localization, privacy and security before adding marketplace scope.

## Differentiation after core validation

Budget Guard compares actual and planned spending and shows actionable remaining
budget adjustments. Explain the calculations and preserve the user's choices.
Support user-entered expenses without requiring bank account access.

Build trip continuity across discovery, planning, booking and in-trip assistance.
Maintain source timestamps and uncertainty for prices, travel conditions,
availability and safety information. Do not promise safety or affordability
where evidence is incomplete.

## Global extension boundaries

Keep one application and shared domain model. Separate market configuration
from user language, departure country and destination country. Support multiple
provider adapters, currency-aware money, local time zones, regional feature
availability, legal disclosures and country-specific commercial eligibility.
Do not infer that a translated interface permits sales in a market.

Treat Sweden/Nordic validation and a Nigeria/diaspora pilot as proposed market
sequencing, not confirmed launches. Validate demand, provider coverage, costs,
local registration, privacy, customer support and payment rules before
activation. Ghana and other African markets are later candidates.

## Partnership marketplace

Do not delay the initial release to implement a full supplier portal. Prepare
provider-neutral contracts and explicit ownership boundaries. Later introduce
verified business identities, scoped roles, property/offer management,
referral attribution, commission reconciliation and dispute handling. Keep
partner permissions separate from platform administrator privileges.

Partner-supplied inventory must not be presented as confirmed availability
without a reliable inventory and reservation workflow. Verify imagery rights,
business eligibility and cancellation terms. No partner self-approval.

## Evidence and success criteria

Use real user journeys to evaluate time to first useful plan, plan completion,
price/source completeness, budget fit and alternative selection. After an
approved commercial pilot, measure completed bookings, cancellations, refunds,
contribution margin and acquisition cost. Do not present projected revenue or
hypothetical conversion as measured performance.

Use privacy-preserving measurement with appropriate legal basis and retention.
Require all five canonical CI checks, relevant end-to-end acceptance and
explicit commercial/security signoff before activating new booking markets.

## Non-goals for the first release

No simultaneous continent-wide rollout, direct merchant collection fallback,
unverified combined travel packages, full partner self-service portal, or
unapproved supplier integrations. Future scope is conditional on evidence and
product-owner approval.
