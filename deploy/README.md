# Deploy PrintGuard AI on a Linux VPS

Use a Linux host with Docker Engine and Docker Compose 2.24.4 or newer. The production overlay shares one host between Java and Python so both containers can access generated files. Caddy serves the built React app and proxies API and WebSocket traffic on the same HTTPS origin. The database, Redis, Spring Boot, and FastAPI use the Docker network.

## Start the public demo

1. Point your demo subdomain's DNS A record at the VPS. If you publish an AAAA record, point it at a working IPv6 address. Allow inbound TCP 80 and 443 so Caddy can issue and renew the certificate.
2. Clone the repository on the VPS and check out a branch or commit containing this deployment configuration. From the repository root, create the production environment file.

   ```bash
   install -m 600 deploy/production.env.example .env.production
   ```

   Edit `.env.production`. Set `PRINTGUARD_DOMAIN` to the bare hostname and generate three different secrets with `openssl rand -hex 32`. Assign one secret to each of `SPRING_DATASOURCE_PASSWORD`, `PRINTGUARD_JWT_SECRET`, and `AI_SERVICE_API_KEY`. Keep this file on the server. Use a fresh demo database.
3. Validate the final config and start the stack.

   ```bash
   docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml config --quiet
   docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml ps
   ```

4. Open the HTTPS URL from a private browser window. Confirm login, procedural CAD generation, G-code download, WebSocket updates, and browser camera permission. Use a regular account. The public demo uses procedural model generation and keeps hardware controls disconnected. Raw media URLs are blocked at Caddy, so the public dashboard does not show defect snapshot images. Model and G-code downloads use the authenticated API.
5. Share the verified HTTPS URL in your GitHub README, GitHub About website field, and portfolio.

Back up the PostgreSQL volume and `media/` directory. Keep Caddy's data volume to preserve certificates across restarts. To deploy an update, pull the desired revision and run the same `up -d --build` command again.

[Docker Compose file merging](https://docs.docker.com/reference/compose-file/merge/) · [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)
