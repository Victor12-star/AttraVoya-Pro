# 0004 — Supplier-collected travel booking payments

Status: product-owner decision accepted on 2026-12-12; implementation and
commercial activation pending.

## Decision

AttraVoya Pro will initially prefer supplier-collected travel booking payments
for flights and accommodation, where the approved provider and merchant
arrangement supports them. Customers should complete the journey inside the app
where an authorized embedded checkout is available.

The default travel checkout must not collect the full booking amount into an
AttraVoya business account. AttraVoya must not silently switch to merchant
collection if supplier collection is unavailable. Use an approved partner
handoff, or leave booking unavailable, until the product owner approves a
different arrangement.

Duffel remains a candidate for flight and accommodation inventory. Its
commercial approval, supported payment methods, supplier coverage and settlement
terms must be confirmed separately for flights and stays. Sandbox integrations
do not establish those capabilities.

## Revenue

- Negotiate eligible accommodation commission or revenue-sharing terms.
- Verify flight order costs and permitted revenue sources before enabling flight
  sales. Do not assume airline commission or permission to add a markup.
- Use separately disclosed service fees only after provider, legal and payment
  approval.
- Keep existing subscription billing separate from travel booking payments.

## Architecture and security

- Keep payment and booking provider contracts independent of the customer UI.
- Display the actual merchant, currency, total price, mandatory fees, applicable
  cancellation terms and payment timing before the customer commits.
- Use approved hosted or embedded payment interfaces. Never collect raw card
  numbers or security codes in AttraVoya servers, logs or storage.
- Treat client payment callbacks as untrusted until confirmed by authenticated
  provider evidence. Validate ownership, amount, currency and booking linkage.
- Use durable booking state, idempotency, reconciliation and recovery for
  ambiguous outcomes. Payment success alone does not establish a reservation.
- Support cancellation, refund status, customer support and dispute procedures
  according to the agreed merchant arrangement.
- Keep live booking disabled until all commercial, security and operational
  acceptance gates are met.

## Before commercial activation

Document the merchant of record, settlement, payment timing, refunds, fraud
and chargeback responsibilities for each supported provider and product.
Confirm permissions for embedded checkout, customer data transfer and imagery,
and test the actual provider contracts in an approved environment.

Review applicable Swedish and EU travel rules, including package travel and
linked travel arrangements, travel guarantee obligations, consumer disclosures,
privacy and payment security. Supplier collection alone does not establish an
exemption. Do not enable combined flight-and-hotel sales before the required
review and compliance measures are complete.

Record evidence in the launch readiness tracker and prelaunch security
acceptance register. Require explicit product-owner approval before live
activation.

## Future changes

Direct merchant collection, markups and combined travel packages remain
possible future options, not initial launch requirements. A change to this
decision requires product-owner approval and a fresh assessment of commercial,
financial, regulatory, security and operational responsibilities.
