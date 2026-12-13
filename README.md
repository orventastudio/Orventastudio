# Orventa Studio

## Run locally

1. Install Node.js 20 or newer.
2. In this folder, run `npm install`.
3. Copy `.env.example` to `.env` and add your SMTP provider's host, username, password, and verified sender address.
4. Run `npm start` and open `http://localhost:3000`.

The contact form sends inquiries to `Orventastudio@gmail.com`. SMTP credentials belong only in the server's environment; never put them in the HTML or publish the `.env` file. Your hosting provider must allow outbound SMTP, and the sender address must be authorized by your email provider.

For Gmail SMTP, use `smtp.gmail.com` on port `465` with `SMTP_SECURE=true` (or port `587` with `SMTP_SECURE=false`) and an App Password for `SMTP_PASS`.
