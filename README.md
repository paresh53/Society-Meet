# SocietyMeet

SocietyMeet is a society meeting MVP with an admin-managed Excel member master, MyGate ID and flat verification, attendance, questions, and simple polls.

## Repository

- `backend/`: Java 21, Spring Boot REST API, PostgreSQL, Apache POI Excel import.
- `web/`: React, TypeScript, Vite web application.
- `infra/`: PostgreSQL Docker Compose for local development.
- `.github/workflows/build.yml`: GitHub Actions build for backend and frontend.

## Implemented in this MVP

1. Admin uploads the society member Excel workbook.
2. Sheet name and header names are configurable in `backend/src/main/resources/societymeet-member-mapping.properties`.
3. The uploaded workbook is treated as the master: rows omitted from a valid new import are marked inactive.
4. MyGate ID, flat number, active status, and primary-owner or HOST role are checked during join.
5. Database uniqueness constraints enforce one participant per flat per meeting.
6. Only members who joined a meeting can submit questions or vote.
7. Admin-key protected endpoints create meetings, import members, and create polls.
8. Poll creation returns option IDs; members can vote once and view results.
9. Browser camera/microphone permission and local preview are available. This is not remote video conferencing.

## Excel format

Default sheet: `Members`; default header row: 1.

| Header | Meaning |
|---|---|
| MyGateID | Unique MyGate identifier |
| FlatNumber | Society flat, e.g. R1-101 |
| MemberName | Member display name |
| IsPrimaryOwner | TRUE/FALSE, YES/NO, or 1/0 |
| IsActive | TRUE/FALSE, YES/NO, or 1/0 |
| Role | MEMBER or HOST |

Change the sheet name and column names in `societymeet-member-mapping.properties` without changing Java code. The properties file is loaded by Spring Boot.

## Local development

Requirements: Java 21, Maven 3.9+, Node 20+, Docker.

1. Start PostgreSQL: `docker compose -f infra/docker-compose.yml up -d`
2. Start API: `cd backend && mvn spring-boot:run`
3. Start web: `cd web && npm install && npm run dev`
4. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

API defaults to port 8080. Set `SOCIETYMEET_ADMIN_KEY` to a strong secret before use. Set `VITE_API_BASE_URL` in the frontend deployment to the backend URL.

## API endpoints

- `GET /actuator/health`
- `POST /api/admin/members/import` — multipart Excel upload; requires `X-Admin-Key`.
- `GET /api/admin/members/count` — requires `X-Admin-Key`.
- `POST /api/meetings` — create meeting; requires `X-Admin-Key`.
- `POST /api/meetings/{id}/join` — join using MyGate ID and flat.
- `POST /api/meetings/{id}/questions` — submit a question after joining.
- `GET /api/meetings/{id}/questions` — list submitted questions.
- `POST /api/meetings/{id}/polls` — create poll; requires `X-Admin-Key`.
- `POST /api/meetings/{id}/polls/{pollId}/vote` — cast one vote after joining.
- `GET /api/meetings/{id}/polls/{pollId}/results` — poll results.

## Not yet implemented

Remote audio/video rooms, LiveKit token issuance, screen sharing, remote mute/camera moderation, WebSocket chat, secure individual member login/OTP, audit log and formal resolution voting are not implemented. Camera preview in the browser is local only.

The simple polls are not certified statutory society voting. Official resolutions may require society bylaw/legal review, eligibility rules, quorum, secrecy, independent audit and retention controls. Do not use this MVP for binding resolutions or production resident data until a security review, identity verification, backups, rate limiting, audit logging and deployment hardening are completed.

Never commit real resident data or production secrets.
