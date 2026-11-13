FROM --platform=linux/amd64 node:18-alpine3.18

# Installing libvips-dev for sharp Compatibility
RUN apk update && apk add build-base gcc autoconf automake zlib-dev libpng-dev vips-dev && rm -rf /var/cache/apk/* > /dev/null 2>&1
RUN apk add --no-cache fontconfig ttf-dejavu
RUN rm -rf /var/cache/apk/*
ARG NODE_ENV=production
ENV NODE_ENV=${NODE_ENV}
WORKDIR /opt/app
COPY ./package.json ./yarn.lock ./
ENV PATH /opt/node_modules/.bin:$PATH
RUN yarn config set network-timeout 600000 -g && yarn install
COPY ./ .

# Install sharp with the correct platform and architecture
RUN yarn add --platform=linuxmusl --arch=x64 sharp@0.33.5

# yarn install runs before COPY ./, and yarn add sharp may refresh deps —
# re-apply after both so production images skip non-additive schema rewrites.
RUN node scripts/patch-strapi-schema-sync.js

RUN yarn build

EXPOSE 1337

CMD ["yarn", "start"]