FROM node:24-alpine

WORKDIR /app/backend

ENV NODE_ENV=production

COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY backend/ ./
COPY database /app/database

EXPOSE 8080

USER node

CMD ["node", "server.js"]
