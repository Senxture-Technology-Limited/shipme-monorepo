PROJECT_NAME = shipme-strapi
DOCKER_IMAGE_TAG ?= $(shell bash -c 'read -p "Docker Image Tag (e.g. 0.1): " tag; echo $$tag')


dockerbuild:
	docker build -t ${PROJECT_NAME}:$(DOCKER_IMAGE_TAG) -f Dockerfile .