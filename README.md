# Piko

Piko is a lightweight chat application built with vanilla JavaScript, Vercel serverless functions, and Neon PostgreSQL.

## Features

- Join using a display name.
- See recently active participants grouped by public IP hash.
- Send messages in a shared network room.
- Start one-to-one conversations with another active participant.
- Update presence and messages through HTTP polling every three seconds.
- No WebSocket or Socket.IO dependency.

## Stack

- Frontend: HTML, CSS, vanilla JavaScript
- API: Node.js serverless functions on Vercel
- Database: Neon PostgreSQL
- Database client: @neondatabase/serverless

## Deploy

1. Create a Neon PostgreSQL project and copy its connection string.
2. Open the Neon SQL Editor and run the contents of `scripts/schema.sql`.
3. Import this GitHub repository into Vercel.
4. Add the following environment variables to the Vercel project:
   - `DATABASE_URL`: Neon connection string.
   - `IP_HASH_SECRET`: a random secret containing at least 32 characters.
5. Deploy the project.

Generate a secret locally with:

```bash
openssl rand -hex 32
```

For local development, install dependencies and run:

```bash
npm install
npx vercel dev
```

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/register` | Register or update a participant |
| POST | `/api/heartbeat` | Refresh participant presence |
| GET | `/api/users` | List active participants on the same IP group |
| GET | `/api/messages` | Load group or direct messages |
| POST | `/api/send-message` | Send a group or direct message |

## Privacy and limitations

Piko stores an HMAC-SHA256 hash of the request IP, not the raw IP address. The hash secret must remain private and must not be committed to Git.

A public IP is not a unique device identity. People behind the same router, VPN, office gateway, or mobile carrier NAT can share an IP address. Every participant must open Piko and join from their own browser. A website cannot automatically discover all devices connected to a local Wi-Fi network.

This starter project is not an end-to-end encrypted messenger. Do not use it for sensitive or confidential communication. Add authentication, abuse prevention, rate limiting, message retention controls, and stronger session verification before production use.

## Project status

Initial MVP implementation. Database setup and Vercel environment variables are required before the application can run.
