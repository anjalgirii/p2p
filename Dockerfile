FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && mkdir /edition && \
    if [ -f envato-edition ]; then cp envato-edition /edition/; fi

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4220 \
    RELAY_BIND_HOST=0.0.0.0 \
    RELAY_DB=/var/lib/relay/relay.sqlite
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/src/market.ts ./src/market.ts
COPY --from=build /edition/ ./
RUN install -d -o node -g node /var/lib/relay && \
    install -o node -g node /dev/null /var/lib/relay/.volume
USER node
EXPOSE 4220
CMD ["npm", "start"]
