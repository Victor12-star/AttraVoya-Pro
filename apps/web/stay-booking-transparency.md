# Stay booking and external website transparency

The public accommodation directory is a discovery service. A website returned by that directory is not an approved referral or checkout integration. Show the website hostname and the external-site disclosure, and do not claim that the website is official, that rooms are available or that AttraVoya guarantees its terms. Accept only HTTP(S) addresses without embedded credentials; warn users about HTTP.

The current directory has no confirmed merchant, price, mandatory fees, cancellation policy or booking status. Do not collect customer payment details or enable booking in this view. The approved supplier-collected payment decision is recorded in [ADR 0004](../../docs/decisions/0004-supplier-collected-booking-payments.md).

Before enabling a real partner handoff, require commercial approval and documented checkout origin allowlists, merchant and support responsibilities, supplier quote provenance, current room and guest eligibility, explicit taxes and mandatory charges, payment timing, cancellation and refund conditions, and appropriate customer consent. Do not treat a directory website as a trusted checkout origin. Keep the existing isolated Duffel TEST flow non-bookable and the optional planner supplier quote gateway disabled unless appropriately configured and approved.

This change covers the discovery interface, not production activation. Legal, supplier, operational and security acceptance gates remain outstanding.
