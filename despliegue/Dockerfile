FROM node:22-slim
ENV NODE_ENV=production RAILBOARD_IMPORT_HOURS=24 TZ=Europe/Madrid
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY web ./web
RUN mkdir data && chown node:node data
USER node
HEALTHCHECK --interval=1m --timeout=5s CMD node -e "fetch('http://127.0.0.1:5180/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "src/server.ts"]
