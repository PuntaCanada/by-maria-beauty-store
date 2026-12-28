# Shop promotions

The committed default is disabled. Normal catalog prices are never overwritten.
The public JSON has only a schedule, approved IDs, discount and customer-facing offer prices;
it must be generated and reviewed using the private business repository's PROMOTIONS.md.
Never copy the ledger, private reports, cost floors, margins, supplier or purchase details here.
Do not hand-edit percentages, offers, fingerprint or approved IDs. Incomplete/invalid approval,
overlapping dates, unavailable crypto, or a changed catalog result in normal prices.
The schedule uses exclusive end instants and Dominican time (America/Santo_Domingo).
The banner says "selected items" because not all items may pass the safeguards.
Offer links include the offer price, article and expiry; before opening WhatsApp they recheck the
latest catalog and approval. The customer and María must confirm availability and price.
Disable by setting enabled=false; never leave an expired approved schedule enabled when
performing new cost updates. Public changes automatically invalidate any old catalog approval.
Test: node --test tests/promotions.test.cjs.
