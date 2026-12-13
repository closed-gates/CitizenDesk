# CitizenDesk
Government services are scattered across different websites and offices, and each has its own confusing rules, fees, and forms. Because of this, people waste days dealing with paperwork, standing in long lines, or paying extra money to middlemen for help. CitizenDesk is a single, easy-to-use website that brings everything together

## SSLCOMMERZ fee payments

New fee checkouts use the SSLCOMMERZ sandbox. Add your sandbox store credentials to
`.env.local` as `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD`. Set
`SSLCOMMERZ_APP_URL` to the app origin. For a full sandbox test, use a publicly
reachable HTTPS origin so the gateway can POST to
`/api/payments/sslcommerz?ipn=1`. Configure that URL for IPN in the sandbox portal.
Apply migrations to Neon dev, restart the app, and calculate a fresh fee estimate.

For cancellation, the citizen can cancel on the SSLCOMMERZ gateway and request
department approval on Fees. CitizenDesk removes the unpaid record after all
approvals and gateway confirmation. Previous Stripe payment records use their
original provider and their Stripe configuration still controls legacy callbacks.
