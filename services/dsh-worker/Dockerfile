FROM node:24-slim

WORKDIR /app
COPY package.json roleloop.cordis.yml ./
COPY src ./src

# Install DeepSeek Harness CLI globally inside the worker image
RUN npm install -g @deepseek-ai/dsh tsx

ENV HOST=0.0.0.0
ENV PORT=4120
ENV DSH_PROFILE=sdk
ENV DSH_PATCH_FILE=/app/roleloop.cordis.yml

EXPOSE 4120
CMD ["node", "src/server.mjs"]
