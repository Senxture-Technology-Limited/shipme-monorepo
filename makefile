PROJECT_NAME = shipme-nextjs
DOCKER_IMAGE_TAG ?= $(shell bash -c 'read -p "Docker Image Tag (e.g. 0.1): " tag; echo $$tag')
AWS_ECR_PATH = 786492285265.dkr.ecr.ap-southeast-1.amazonaws.com
URL_SCHEME ?= $(shell bash -c 'read -p "URL_SCHEME (e.g. http, https): " scheme; echo $$scheme')

docker.image.test:
	docker build --build-arg NODE_ENV=test --build-arg URL_SCHEME=${URL_SCHEME} -t ${PROJECT_NAME}:test-$(DOCKER_IMAGE_TAG) -f Dockerfile .

docker.image.prod:
	docker build --build-arg NODE_ENV=production --build-arg URL_SCHEME=${URL_SCHEME} -t ${PROJECT_NAME}:$(DOCKER_IMAGE_TAG) -f Dockerfile .

pushecr:
	docker build -t ${PROJECT_NAME} .
	docker tag ${PROJECT_NAME}:latest ${AWS_ECR_PATH}/${PROJECT_NAME}:latest
	docker push ${AWS_ECR_PATH}/${PROJECT_NAME}:latest
