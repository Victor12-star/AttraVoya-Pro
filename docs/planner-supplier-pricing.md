# Planner supplier quotes

Leave PLANNER_QUOTE_URL and PLANNER_QUOTE_TOKEN unset to disable both collectors. No gateway or credentials are provisioned by this change. Configure only an approved internal HTTPS gateway that maps AttraVoya city and airport IDs to supplier locations. Use a server-only bearer token of 32 to 512 characters. Never configure a sandbox as a live source.

For a fixed-date saved brief, the planner sends one JSON POST per category. Both include a fresh nonce, category (FLIGHTS or ACCOMMODATION), destination cityId, start and end calendar dates, adults, childrenAges and currencyCode. Flights include originAirportId or originCityId. The gateway must verify the dates, group, route, occupancy, currency and mandatory charges against actual supplier results before echoing the query. Do not retain child ages in logs.

Return HTTP 204 for no match. Otherwise return application/json within four seconds and 16 KiB. Include the exact request object as query, environment LIVE, scope ROUND_TRIP_ALL_TRAVELLERS or ENTIRE_STAY_ALL_ROOMS, includesTaxesAndFees true, currencyCode, positive decimal amountMin and amountMax for the entire party, confidence LOW, MEDIUM or HIGH, a public sourceProvider label, sourceFetchedAt and expiresAt as ISO timestamps. The planner uses the nonce as its reference. Do not return private booking identifiers.

Quotes older than 15 minutes or expired at collection are discarded. Recheck before booking. These two categories alone cannot establish total trip affordability. The remaining required categories still need independent evidence. Ranking stays disabled.
