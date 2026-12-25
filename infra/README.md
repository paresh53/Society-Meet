# Infrastructure

Local PostgreSQL is provided by docker-compose.yml.

Start: docker compose -f infra/docker-compose.yml up -d
Stop: docker compose -f infra/docker-compose.yml down

For a hosted deployment, create a PostgreSQL database and a backend web service using backend/Dockerfile. Set SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD and a strong SOCIETYMEET_ADMIN_KEY. Deploy web as a static site with VITE_API_BASE_URL set to the public backend URL.