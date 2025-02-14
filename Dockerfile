FROM node:18.20.6-alpine as build

# Install system dependencies
RUN apk add --no-cache \
    build-base \
    libtool \
    autoconf \
    automake \
    vips-dev \
    glib-dev \
    cairo-dev \
    pango-dev \
    giflib-dev \
    libjpeg-turbo-dev \
    libpng-dev \
    libwebp-dev

# Set working directory
WORKDIR /opt

# Copy package files
COPY package.json yarn.lock ./

# Install Node.js dependencies
RUN yarn config set network-timeout 600000 -g && yarn install --frozen-lockfile

# Copy application files
COPY . .

# Build the application
RUN yarn build


# Final Stage
FROM node:18.20.6-alpine

# Install runtime dependencies for sharp
RUN apk add --no-cache vips-dev libpng-dev libjpeg-turbo-dev

# Set working directory
WORKDIR /opt/app

# Copy built files and dependencies from the build stage
COPY --from=build /opt/node_modules ./node_modules
COPY --from=build /opt/app ./

# Expose the port
EXPOSE 1337

# Start the application
CMD ["yarn", "start"]