This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.


## Candidate email verification rollout

1. Apply the additive Prisma migration and deploy the new app with
   `ENFORCE_CANDIDATE_EMAIL_VERIFICATION=false`. The app records
   `emailVerifiedAt` for new activations and continues to accept eligible
   legacy accounts. Production activation requires an HTTPS `APP_URL`.
2. After draining all old app instances, run
   `scripts/backfill-candidate-verification.sql` against the intended database.
   Review the inconsistent token count and resolve any such rows before
   enforcement. Verify that the remaining legacy count is zero. The
   backfill timestamp represents migration recognition of eligibility, since
   the original confirmation time is unavailable.
3. Set `ENFORCE_CANDIDATE_EMAIL_VERIFICATION=true` and restart application
   instances. If you roll back to code that does not write the new field,
   disable enforcement and repeat the backfill before re-enabling it.

Production candidate endpoints share rate limits through the database.
Set `CANDIDATE_CLIENT_IP_HEADER` only to a header the trusted proxy overwrites
with a single IP. Without it, requests share a fallback client bucket.
Redact the activation `token` query parameter in proxy logs and analytics.
