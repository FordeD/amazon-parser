FROM node:20-alpine AS builder

WORKDIR /app

COPY parser-service/package*.json ./

RUN npm ci

COPY prisma ./prisma/
RUN npx prisma generate

COPY parser-service/src ./src
COPY parser-service/nest-cli.json ./
COPY parser-service/tsconfig.json ./

RUN npm run build

FROM node:20-alpine

# Install Playwright runtime dependencies
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    libstdc++

WORKDIR /app

COPY .env ./.env

COPY parser-service/package*.json ./

RUN npm ci --only=production

COPY prisma ./prisma/

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

RUN /usr/bin/chromium --version

CMD ["npm", "run", "start:prod"]
