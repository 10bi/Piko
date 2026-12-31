# Piko

Piko is an IP-grouped chat application built with vanilla JavaScript, Node.js serverless functions, and Neon PostgreSQL.

## Planned features

- Group participants by a privacy-preserving hash of their public IP address.
- Show recently active participants.
- Support group and one-to-one messaging.
- Use HTTP polling for message updates; no WebSocket or Socket.IO.

## Important privacy note

A public IP address is not a reliable device identity. Multiple people can share one public IP through a router, VPN, or mobile carrier network. Each participant must open Piko and join from their own browser. Piko does not discover devices on a local network.

## Status

Project initialization is in progress.
