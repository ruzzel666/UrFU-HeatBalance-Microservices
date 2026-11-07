pipeline {
    agent any

    triggers {
        githubPush()
    }

    environment {
        // Теги для Docker образов
        DOCKER_TAG = "${env.BUILD_NUMBER}"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build & Test Backend') {
            steps {
                dir('backend/HeatBalanceSystem2') {
                    echo 'Restoring backend dependencies...'
                    sh 'dotnet restore HeatBalanceSystem.sln'
                    
                    echo 'Building C# backend solution...'
                    sh 'dotnet build HeatBalanceSystem.sln --configuration Release --no-restore'
                    
                    echo 'Running backend unit tests...'
                    sh 'dotnet test HeatBalance.Math.Tests/HeatBalance.Math.Tests.csproj --configuration Release --no-build'
                }
            }
        }

        stage('Install & Build Frontend') {
            steps {
                dir('frontend') {
                    echo 'Installing frontend dependencies...'
                    sh 'npm ci --silent'
                    
                    echo 'Running linter...'
                    sh 'npm run lint || true'
                    
                    echo 'Building React production bundle...'
                    sh 'npm run build'
                }
            }
        }

        stage('Docker Build Services') {
            when {
                expression { env.GIT_BRANCH?.contains('main') || env.BRANCH_NAME == 'main' }
            }
            steps {
                echo 'Building container images for all services...'
                
                // Сборка фронтенда
                sh "docker build -t heatbalance-frontend:${DOCKER_TAG} -t heatbalance-frontend:latest ./frontend"
                
                // Сборка портала документации
                sh "docker build -t heatbalance-docs:${DOCKER_TAG} -t heatbalance-docs:latest ./docs"
                
                // Сборка бэкенд-микросервисов (контекст - корень бэкенда)
                dir('backend/HeatBalanceSystem2') {
                    sh "docker build -t heatbalance-auth:${DOCKER_TAG} -t heatbalance-auth:latest -f src/Auth/HeatBalance.Auth/Dockerfile ."
                    sh "docker build -t heatbalance-gateway:${DOCKER_TAG} -t heatbalance-gateway:latest -f src/Gateway/HeatBalance.Gateway/Dockerfile ."
                    sh "docker build -t heatbalance-dataset:${DOCKER_TAG} -t heatbalance-dataset:latest -f src/Services/HeatBalance.DatasetService/Dockerfile ."
                    sh "docker build -t heatbalance-conveyor:${DOCKER_TAG} -t heatbalance-conveyor:latest -f src/Services/HeatBalance.ConveyorKilnService/Dockerfile ."
                    sh "docker build -t heatbalance-chamber:${DOCKER_TAG} -t heatbalance-chamber:latest -f src/Services/HeatBalance.ChamberKilnService/Dockerfile ."
                    sh "docker build -t heatbalance-electric:${DOCKER_TAG} -t heatbalance-electric:latest -f src/Services/HeatBalance.ElectricKilnService/Dockerfile ."
                    sh "docker build -t heatbalance-drum:${DOCKER_TAG} -t heatbalance-drum:latest -f src/Services/HeatBalance.DrumDryerService/Dockerfile ."
                    sh "docker build -t heatbalance-run:${DOCKER_TAG} -t heatbalance-run:latest -f src/Services/HeatBalance.RunService/Dockerfile ."
                    sh "docker build -t heatbalance-report:${DOCKER_TAG} -t heatbalance-report:latest -f src/Services/HeatBalance.ReportService/Dockerfile ."
                    sh "docker build -t heatbalance-iot:${DOCKER_TAG} -t heatbalance-iot:latest -f src/Services/HeatBalance.IoTService/Dockerfile ."
                    sh "docker build -t heatbalance-analytics:${DOCKER_TAG} -t heatbalance-analytics:latest -f src/Services/HeatBalance.AnalyticsService/Dockerfile ."
                }
            }
        }

        stage('Deploy') {
            when {
                expression { env.GIT_BRANCH?.contains('main') || env.BRANCH_NAME == 'main' }
            }
            steps {
                echo 'Copying Nginx configuration to permanent location...'
                sh 'mkdir -p /var/lib/jenkins/app-config/nginx'
                sh 'cp -rf nginx/nginx.conf /var/lib/jenkins/app-config/nginx/nginx.conf'
                
                                echo 'Creating pre-deployment database backup...'
                sh '''
                    mkdir -p backups/postgres
                    if docker ps -q -f name=heatbalance-db | grep -q .; then
                        docker exec heatbalance-db pg_dumpall -U postgres | gzip > "backups/postgres/pre_deploy_$(date +%Y%m%d_%H%M%S).sql.gz" || true
                        ls -tp backups/postgres/pre_deploy_*.sql.gz | tail -n +15 | xargs -I {} rm -- {} 2>/dev/null || true
                    fi
                '''
                echo 'Deploying application stack via Docker Compose...'
                withEnv([
                    "NGINX_CONF_PATH=/var/lib/jenkins/app-config/nginx/nginx.conf",
                    "NGINX_SSL_PATH=/var/lib/jenkins/app-config/nginx/ssl"
                ]) {
                    sh "docker compose down --remove-orphans || true"
                    sh "docker compose up -d"
                    echo '=== POST-DEPLOY DEBUG ==='
                    sh "docker ps -a || true"
                }
            }
        }
    }

    post {
        success {
            echo '✅ HeatBalance pipeline completed successfully! All microservices built and deployed.'
        }
        failure {
            echo '❌ Pipeline failed.'
        }
        always {
            echo 'Cleaning up workspace and unused Docker images...'
            sh 'docker image prune -f || true'
            cleanWs()
        }
    }
}
