FROM --platform=linux/amd64 node:22-alpine

ENV PORT 3000
ENV NEXT_TELEMETRY_DISABLED 1

ARG NODE_ENV
ARG SHIPME_NEXTJS_ENV
ENV SHIPME_NEXTJS_ENV=$SHIPME_NEXTJS_ENV

# Create app directory
RUN mkdir -p /usr/src/app
WORKDIR /usr/src/app

# Copy package files first for better layer caching
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

# Copy source code after dependencies are installed
COPY . /usr/src/app
RUN yarn build

# Running the app
EXPOSE 3000
CMD "yarn" "start"
