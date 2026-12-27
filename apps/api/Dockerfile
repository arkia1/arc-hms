# Build from the repository root: docker build -f apps/api/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install --global pnpm@12
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @cms/api...
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @cms/shared build && pnpm --filter @cms/api build
RUN pnpm --filter @cms/api deploy --legacy --prod /out

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=build /out/node_modules node_modules
COPY --from=build /out/package.json ./
COPY --from=build /repo/apps/api/dist dist
COPY supabase/migrations /app/supabase/migrations
COPY supabase/seeds/01_demo_content.sql /app/supabase/seeds/
USER node
CMD ["node", "--enable-source-maps", "dist/main.js"]
