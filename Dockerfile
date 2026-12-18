FROM node:24-alpine AS build
WORKDIR /web

COPY ScienceBees.Web/package.json ScienceBees.Web/package-lock.json ./
RUN npm ci

COPY ScienceBees.Web/ ./
ARG VITE_TURNSTILE_SITE_KEY
ENV VITE_TURNSTILE_SITE_KEY=${VITE_TURNSTILE_SITE_KEY}
RUN npm run build

FROM nginx:alpine AS runtime
COPY ScienceBees.Web/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 8080
