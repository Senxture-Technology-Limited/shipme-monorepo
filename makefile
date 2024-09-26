PROJECT_NAME = shipme-strapi
DOCKER_IMAGE_TAG ?= $(shell bash -c 'read -p "Docker Image Tag (e.g. 0.1): " tag; echo $$tag')
AWS_ECR_PATH = 786492285265.dkr.ecr.ap-southeast-1.amazonaws.com

MYSQL_ROOT_PASSWORD ?= root
MYSQL_DATABASE ?= cjpovrmy_shipme
MYSQL_USER ?= cjpovrmy_shipme
MYSQL_PASSWORD ?= 3k66r?h=cRiDU^R3=QjE
MYSQL_DATA_DIR ?= ~/volume/mysql

dockerbuild:
	docker build -t ${PROJECT_NAME}:$(DOCKER_IMAGE_TAG) -f Dockerfile .

pushecr:
	docker build -t ${PROJECT_NAME} .
	docker tag ${PROJECT_NAME}:latest ${AWS_ECR_PATH}/${PROJECT_NAME}:latest
	docker push ${AWS_ECR_PATH}/${PROJECT_NAME}:latest

db.start:
	docker run --rm -d \
	--name mysql \
	-e MYSQL_ROOT_PASSWORD=$(MYSQL_ROOT_PASSWORD) \
	-e MYSQL_DATABASE=$(MYSQL_DATABASE) \
	-e MYSQL_USER=$(MYSQL_USER) \
	-e MYSQL_PASSWORD=$(MYSQL_PASSWORD) \
	-v $(MYSQL_DATA_DIR):/var/lib/mysql \
	-p 3306:3306 -d mysql:8.0 \
  --default-authentication-plugin=mysql_native_password

db.stop:
	docker stop mysql