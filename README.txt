DATAHUB GH — starter website

FILES
- index.html: responsive marketplace preview with Firebase email/password auth and Realtime Database.
- database.rules.json: starter security rules. Review and test before production.

SETUP
1. In Firebase Authentication, enable Email/Password.
2. In Realtime Database, open Rules and paste database.rules.json, then Publish.
3. Upload index.html to the root of your GitHub repository as index.html.
4. Enable GitHub Pages (Settings > Pages > Deploy from a branch > main > /root).
5. Open the published site and test registration/sign-in.

IMPORTANT LIMITATIONS
- Offers submitted by sellers are pending. This starter does not include an admin approval interface.
- Demo offers are sample display data only; they cannot be purchased.
- Order requests are not payments and do not trigger data delivery.
- There is no live supplier API, payment gateway, wallet, or seller payout integration yet.
- USD is shown using a clearly labelled illustrative GH₵12/USD conversion. Replace this with a live, trusted FX source before displaying real conversion rates.
- Do not store card details, mobile-money PINs, passwords, or payment secrets in the database.
- Never make balances or commissions editable by browser clients. Add verified server-side payment webhooks and supplier fulfilment before accepting real orders.
- Admin permissions must be assigned through a trusted server/Admin SDK process after the responsible adult/business owner controls the project. Do not make a user admin by changing a public profile field.

Firebase config is included in index.html using the web app config supplied by the project owner. Firebase web API keys are identifiers, not server secrets; protect data with rules and Firebase App Check when ready.
