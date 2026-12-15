# Deploy the PrintGuard AI portfolio demo

Use a dedicated Linux server with Docker Engine and Docker Compose v2.24.4 or newer. Point your demo hostname's DNS A record at the server and allow inbound TCP ports 80 and 443. If you publish an AAAA record, point it at the server's reachable IPv6 address. Caddy uses the hostname to obtain and renew the certificate and redirects HTTP to HTTPS. [Caddy HTTPS quick-start](https://caddyserver.com/docs/quick-starts/https)

## Start the stack

Clone the repository into a fresh directory on the server. From that directory, create the demo environment file with private permissions.

```sh
umask 077
cp docker/demo.env.example .env.demo
openssl rand -hex 32
openssl rand -hex 48
openssl rand -hex 32
```

Edit `.env.demo`. Set `PRINTGUARD_DOMAIN` to your bare hostname, such as `printguard.example.com`, and assign the three generated values to the database password, JWT secret, and AI service key respectively. Compose reads the ignored `.env.demo` file when you pass `--env-file`.

```sh
docker compose --env-file .env.demo -f docker-compose.yml -f docker-compose.demo.yml config --quiet
docker compose --env-file .env.demo -f docker-compose.yml -f docker-compose.demo.yml up -d --build
docker compose --env-file .env.demo -f docker-compose.yml -f docker-compose.demo.yml ps
```

The frontend container builds the React app and serves it with Caddy. The browser uses same-origin `/api` and `/ws` routes. PostgreSQL, Redis, FastAPI, and Spring Boot stay on the Compose network. Java and FastAPI share a media volume. Caddy blocks direct `/media` access on the demo, so generated model and G-code downloads go through the authenticated API. Raw detection snapshots are unavailable on the public dashboard. The server uses a disconnected OctoPrint address and the demo disallows browser serial access.

## Verify and share the URL

```sh
curl -I http://printguard.example.com/login
curl --fail --show-error https://printguard.example.com/api/health
```

Open the HTTPS URL in a private browser window. Register a disposable demo account, generate a procedural model such as **Chess Knight**, and slice it to preview and download G-code. Reload a deep link such as `/ai-monitoring` to check routing. Use demo data for visitor accounts and uploads. After verification, add the HTTPS URL to your portfolio, the GitHub README, and the repository's **About → Website** field.

## Maintain the demo

To update, run `git pull --ff-only` and repeat `up -d --build`. Use the same Compose arguments with `logs --tail=100 frontend backend ai-service` to check startup or certificate errors. Keep the PostgreSQL, media, and Caddy data volumes across updates. Back up PostgreSQL and media if you want to preserve visitor accounts and generated files.
