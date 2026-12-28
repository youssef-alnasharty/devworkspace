FROM node:24.14.0-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && npm install -g pnpm@10.18.1
WORKDIR /app
COPY backend ./backend
RUN cd backend && pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter '@devworkspace/api...' --sort run build
COPY frontend ./frontend
RUN cd frontend && npm ci && npm run build

FROM postgres:17-bookworm
COPY --from=build /usr/local/bin/node /usr/local/bin/node
RUN apt-get update && apt-get install -y --no-install-recommends openssl libstdc++6 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build --chown=postgres:postgres /app /app
COPY dashboard-preview.jpg ./
WORKDIR /app/backend
USER postgres
ENV PORT=10000
EXPOSE 10000
ENTRYPOINT ["node","scripts/demo-run.mjs","--reviewer"]
