MAIN_CODE_FOLDER := ./cmd

EXE_OUTPUT_FOLDER := ./bin
EXE_NAME := shipme-invoice

## help: Show this help info.
.PHONY: help
help: Makefile
	@echo "\nUsage: make <TARGETS> ...\n\nTargets:"
	@sed -n 's/^##//p' $< | column -t -s ':' | sed -e 's/^/ /'

## build.all: Build all executable.
.PHONY: build.all
build.all: build.window build.mac build.linux

## build.window64: Build Window exe.
.PHONY: build.window64
build.window64:
	GOOS=windows GOARCH=amd64 go build -o $(EXE_OUTPUT_FOLDER)/`date +"%Y%m%d%H%M%S"`/$(EXE_NAME)_window64.exe $(MAIN_CODE_FOLDER)

## build.mac64: Build macbook executable.
.PHONY: build.mac64
build.mac64:
	GOOS=darwin GOARCH=amd64 go build -o $(EXE_OUTPUT_FOLDER)/`date +"%Y%m%d%H%M%S"`/$(EXE_NAME)_mac $(MAIN_CODE_FOLDER)

## build.linux64: Build Linux executable.
.PHONY: build.linux64
build.linux64:
	GOOS=linux GOARCH=amd64 go build -o $(EXE_OUTPUT_FOLDER)/`date +"%Y%m%d%H%M%S"`/$(EXE_NAME)_linux $(MAIN_CODE_FOLDER)

