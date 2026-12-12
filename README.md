# Doorline

Doorline is an event ticketing application for the Incubyte Software Craftsperson Apprentice assessment. The current milestone includes registration validation, ticket quantity validation, structured API errors, and a responsive registration interface.

## Development

Use Node.js 24 and npm. Install the locked dependencies and build both projects.

```sh
npm ci
npm run build
npm ci --prefix client
npm run build --prefix client
```

The development UI runs with `npm run dev --prefix client`. Its Vite proxy forwards API traffic to localhost:3001. To run the API, copy .env.example to .env, provide a replica-set MONGODB_URI, and generate a JWT_SECRET with at least 32 bytes. Keep CLIENT_ORIGIN as a plain HTTP(S) origin such as http://localhost:5173. Run npm run build followed by npm start.

## Architecture

The React/Vite client owns form state and navigation. Express mounts the authentication router behind shared JSON parsing, safe API error handling and Helmet headers. The test runner compiles TypeScript first and exercises the resulting Express app over HTTP through Supertest.

The planned MongoDB replica set provides the transactions required to change seats and create or cancel bookings together. Prices will use integer minor units. Booking totals will use the price recorded at purchase.

## Verified results

The five database-independent Jest suites passed 17 tests. The frontend production build and TypeScript checks passed. The MongoDB-backed suite is a separate verification milestone.

See [assessment traceability](docs/assessment.md) and [interview notes](docs/interview.md).

## My AI Usage

Codex inspected the official assessment, generated initial tests and application code, ran the tests before and after implementation, and recorded the results in separate commits. It also scaffolded the Doorline registration interface and verified its production build.

The initial frontend build ran before Vite finished installing and failed on the missing type definitions. The repeated build after installation passed. Database verification required a separate MongoDB server download.

Candidate reflection pending. Review the tests, identify the decisions you agree with or would change, and describe your own review and understanding in your words. Add complete Codex and ChatGPT conversation exports or public share links under prompts/ before submitting.

