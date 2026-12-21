DATAHUB GH — BUILD PACKAGE
==========================

This is the first integrated Firebase website build for DataHub GH. It includes:
- Public worldwide provider directory (approved listings only)
- Email/password account registration and login
- Customer and seller workspaces
- Seller website submissions (pending until owner review)
- Owner approval/rejection and publication of seller listings
- Advertisement requests (pending until owner approval)
- VIP requests with generated reference and email handoff
- Manual VIP approval and one-year VIP status
- Owner-controlled seller plan assignment
- Basic private text messaging between registered accounts
- Responsive mobile layout

IMPORTANT: This is a working development build, NOT a production security audit.
The database rules must be installed and tested before opening the site publicly.
Messaging is basic text-only. No image uploads, automated email, automated MoMo detection,
payment gateway, verified reviews, ad billing, seller analytics or automatic external
sales tracking are included yet.

SETUP
-----
1. Unzip this package.
2. In Firebase Console, open project datahub-gh-b279f.
3. Enable Authentication > Sign-in method > Email/Password.
4. Create your first account through the website. Choose a normal customer account.
5. In Firebase Authentication > Users, copy your account UID.
6. Replace PASTE_OWNER_UID_HERE in BOTH firebase-config.js (OWNER_UID) and
   database.rules.json with that UID.
7. In Realtime Database > Rules, paste the full contents of database.rules.json,
   save, and test with two ordinary test accounts before publishing.
8. Upload index.html, styles.css, app.js and firebase-config.js to the root of your
   GitHub Pages repository. The database.rules.json file is for Firebase Console;
   it does not need to be public on the website.
9. Check the website on mobile and desktop before sharing it.

OWNER SECURITY
--------------
The owner UID check in the browser controls navigation only. Firebase database rules
must enforce access. For a commercial production launch, move privileged owner actions
to a trusted backend (Cloud Functions or another server) and use Firebase custom claims.
Do not put passwords, service-account JSON, private keys or payment credentials in this
repository. Never share Firebase Authentication passwords, OTPs or MoMo PINs.

PAYMENT MODEL
-------------
Provider product purchases are completed on the external provider's own website.
DataHub GH is a directory/referral platform in this version; it does not collect those
product payments and cannot verify whether an external purchase completed unless a
provider integration or verified referral system is added.

VIP and future seller-plan payments are manual requests in this build. The request is
marked pending. The owner must independently confirm cleared funds in an authorized
account before approving. This website does not automatically detect MoMo or bank
payments. Because the project owner is under 18, any real payment receiving arrangement
must be established and supervised by a parent/guardian and comply with the payment
provider's rules. Do not publish a personal MoMo number or ask customers to send PINs/OTPs.

SUPPORT
-------
bentilchris54@gmail.com
