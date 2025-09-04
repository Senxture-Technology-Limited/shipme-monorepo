FROM --platform=linux/amd64 node:22-alpine

ENV PORT 3000

ARG NODE_ENV
ARG SHIPME_NEXTJS_ENV
ENV SHIPME_NEXTJS_ENV=$SHIPME_NEXTJS_ENV

# Create app directory
RUN mkdir -p /usr/src/app
WORKDIR /usr/src/app

# Copying source files
COPY . /usr/src/app
RUN yarn install
RUN yarn build

# Running the app
EXPOSE 3000
CMD "yarn" "start"
