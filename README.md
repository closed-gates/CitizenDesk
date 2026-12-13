# CitizenDesk
Government services are scattered across different websites and offices, and each has its own confusing rules, fees, and forms. Because of this, people waste days dealing with paperwork, standing in long lines, or paying extra money to middlemen for help. CitizenDesk is a single, easy-to-use website that brings everything together

## Review government fee payments locally

1. Use the local `Jebin` checkout and confirm that `NEON_BRANCH=dev` in `.env.local`.
   Run `npm install` and `npm run db:deploy` to apply pending migrations to Neon dev.
2. Add a Stripe test secret key to `.env.local` as `STRIPE_SECRET_KEY` and set
   `STRIPE_APP_URL=http://localhost:3000` (use the actual port if different).
3. In a second terminal, sign in with the Stripe CLI and forward Checkout events:

   ```sh
   stripe login
   stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired --forward-to http://localhost:3000/api/payments/stripe/webhook
   ```

   Set `STRIPE_WEBHOOK_SECRET` to the signing secret printed by the listener, then
   run or restart `npm run dev`. Keep the Stripe listener running during the test.
4. Sign in as a citizen and open `/fees`. Calculate a positive BDT estimate using
   a published service with a fee schedule. Choose **Pay fees with Stripe (test)**.
   Use the Stripe test card `4242 4242 4242 4242` with a future expiry and any
   valid-format CVC. When the signed confirmation arrives, the payment should
   show **Confirmed** and offer a printable digital receipt. **Your test payments**
   in the calculator lists previous Checkout attempts and receipts.
5. To check cancellation, return from Checkout without paying and use
   **Resume Stripe Checkout**. The same estimate reopens its existing Checkout
   session while it is open.

Stripe test keys are required for this review build. It supports BDT pricing
and uses the payment methods eligible for the configured Stripe test account.
For all estimates, CitizenDesk computes the amount from database schedules.
Only verified Stripe events update the payment state or issue a receipt. Payment
records and Stripe event IDs persist independently of saved-estimate deletion.
