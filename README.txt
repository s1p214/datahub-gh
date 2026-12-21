DATAHUB GH — FIRST SETUP

IMPORTANT: This is a starter website build for your directory model:
- Sellers submit their independent data-selling website links.
- You approve listings before they appear publicly.
- Customers browse providers and visit the seller's website directly.
- DataHub GH does not sell data and does not collect payments for data bundles.
- Seller plan/VIP payments are requested by email and manually verified by the owner.

1. FIREBASE CONFIG
Open firebase-config.js. Copy the actual firebaseConfig values from your existing Firebase project into the placeholders. Keep the OWNER_UID line as supplied.
Do not publish your Firebase service-account key or private credentials. The Firebase web config is intended for client apps; database security rules protect data.

2. FIREBASE AUTHENTICATION
Firebase Console > Authentication > Sign-in method > enable Email/Password.

3. REALTIME DATABASE RULES
Firebase Console > Realtime Database > Rules.
Replace the rules with database.rules.json and click Publish.
The rules are specific to the owner UID in this project. Do not change that UID unless you intentionally change the owner account.

4. UPLOAD
Upload index.html, styles.css, app.js, firebase-config.js and database.rules.json to the root of your GitHub repository. Ensure filenames are exact.
If GitHub Pages is already configured, wait for the deployment to finish and refresh the site.

5. TEST
- Create a customer account.
- Create a seller account using a different email.
- Submit a provider listing as seller.
- Log in with the owner account and approve the listing.
- Log out and verify the approved listing is visible in the public directory.
- Confirm a normal customer cannot see owner dashboard controls.

6. IMPORTANT LIMITATIONS / NEXT BUILD PASS
This starter includes directory listing submission and owner approval, role-specific workspaces, and email-based manual plan/VIP contact. It does not automatically verify MoMo payments. The owner must independently confirm payment before changing a request to approved.
The initial manual payment request flow is email-based; the paymentRequests area is prepared for owner review but customer self-service request creation and richer inbox messaging need a subsequent implementation pass.
For production, test database rules in Firebase Rules Playground and add email verification, password reset, rate limiting/abuse controls, and stronger server-side enforcement for sensitive owner operations. Client-side JavaScript is not a secure place for secrets.
