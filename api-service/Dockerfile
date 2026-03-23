FROM node:20-alpine AS builder

RUN apk add --no-cache wget

WORKDIR /app

COPY api-service/package*.json ./

RUN npm ci

COPY prisma ./prisma/
RUN npx prisma generate

COPY api-service/src ./src
COPY api-service/nest-cli.json ./
COPY api-service/tsconfig.json ./

RUN npm run build

FROM node:20-alpine

RUN apk add --no-cache wget

WORKDIR /app

COPY .env ./.env

COPY api-service/package*.json ./

RUN npm ci --only=production

COPY prisma ./prisma/

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

CMD ["sh", "-c", "npx prisma migrate deploy && npm run start:prod"]
