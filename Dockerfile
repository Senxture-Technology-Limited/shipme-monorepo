FROM --platform=linux/amd64 golang:1.19

ENV PORT 1357

# Create app directory
RUN mkdir -p /usr/src/app
WORKDIR /usr/src/app

# Copying source files
COPY . /usr/src/app

# Building app
RUN go mod tidy && go mod vendor && go build -o /usr/local/bin/shipme-go ./cmd
EXPOSE 1357

# Running the app
CMD ["/usr/local/bin/shipme-go"]
