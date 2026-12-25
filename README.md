# SocietyMeet

A society meeting platform starter: member verification from an admin-uploaded Excel master, meeting access, moderated participation, questions, and polls.

## Project layout

- `backend/` — Java 21, Spring Boot REST API, PostgreSQL, Excel import.
- `web/` — React + TypeScript + Vite admin/member UI.
- `infra/` — local development Docker Compose and deployment notes.

## Current MVP scope

1. Admin uploads an Excel member master.
2. Members enter MyGate ID and flat number.
3. Backend permits only active primary owners.
4. One participant per flat per meeting is enforced server-side.
5. Meeting creation, join records, questions and simple polls/results.

Video/audio rooms and screen sharing are planned as the next integration using LiveKit. The current starter does not claim to provide a production video-conferencing service yet. The synthetic test fixture uses MyGate ID 000 for a primary-owner member and 111 for a host.

## Excel format

Sheet: `Members`; header row: 1.

| Header | Meaning |
|---|---|
| MyGateID | Unique MyGate identifier |
| FlatNumber | Society flat, e.g. R1-101 |
| MemberName | Member display name |
| IsPrimaryOwner | TRUE/FALSE |
| IsActive | TRUE/FALSE |\n| Role | MEMBER or HOST |

Column names and sheet name are configurable in `backend/src/main/resources/societymeet-member-mapping.properties`.

## Local development

Requirements: Java 21, Maven 3.9+, Node 20+, Docker.

1. Start PostgreSQL: `docker compose -f infra/docker-compose.yml up -d`
2. Start API: `cd backend && mvn spring-boot:run`
3. Start web: `cd web && npm install && npm run dev`

API defaults to port 8080; web defaults to port 5173.

Set `SOCIETYMEET_ADMIN_KEY` before using the admin Excel upload endpoint. This is a bootstrap MVP key, not a substitute for a full admin identity and access-management system.

## Important security notes

- Never commit real resident data or production secrets.
- HTTPS is required outside local development.
- The MyGate ID is treated as an identifier, not proof of identity by itself. Before production use, add an additional verification step and obtain society approval for the data-processing approach.
- Official society resolutions may require legal/bylaw-specific eligibility, quorum, secrecy, audit and retention rules. The sample polls are not certified statutory voting.
- Configure backups, rate limits, audit logging and admin authentication before production.

## API endpoints

- `GET /actuator/health`
- `POST /api/admin/members/import` — multipart Excel upload; requires `X-Admin-Key`
- `POST /api/meetings` — create meeting
- `POST /api/meetings/{id}/join` — join using MyGate ID + flat
- `POST /api/meetings/{id}/questions` — submit a text question
- `POST /api/meetings/{id}/polls` — create a poll
- `POST /api/meetings/{id}/polls/{pollId}/vote` — cast a vote
- `GET /api/meetings/{id}/polls/{pollId}/results` — poll results
