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
                    sh 'dotnet test HeatBalance.Services.Tests/HeatBalance.Services.Tests.csproj --configuration Release --no-build'
                }
            }
        }

        stage('Install & Build Frontend') {
            steps {
                dir('frontend') {
                    echo 'Installing frontend dependencies...'
                    sh 'npm ci --silent'
                    
                    echo 'Running linter...'
                    sh 'npm run lint'
                    
                    echo 'Running frontend unit tests...'
                    sh 'npm test'
                    
                    echo 'Building React production bundle...'
                    sh 'npm run build'
                }
            }
        }

        stage('Docker Build Services') {
            options {
                retry(3)
            }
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
                    sh "docker build -t heatbalance-expert:${DOCKER_TAG} -t heatbalance-expert:latest -f src/Services/HeatBalance.ExpertService/Dockerfile ."
                }
            }
        }

        stage('Deploy') {
            when {
                expression { env.GIT_BRANCH?.contains('main') || env.BRANCH_NAME == 'main' }
            }
            steps {
                echo 'Copying configuration files to permanent location...'
                sh 'mkdir -p /var/lib/jenkins/app-config/nginx'
                sh 'cp -rf nginx/nginx.conf /var/lib/jenkins/app-config/nginx/nginx.conf'
                sh 'cp -f docker-compose.yml /var/lib/jenkins/app-config/docker-compose.yml'
                
                echo 'Ensuring environment configuration (.env)...'
                sh '''
                    mkdir -p /var/lib/jenkins/app-config
                    if [ -f /var/lib/jenkins/app-config/.env ]; then
                        echo "Applying persistent environment from /var/lib/jenkins/app-config/.env..."
                        cp /var/lib/jenkins/app-config/.env .env
                    elif [ -f .env ]; then
                        echo "Using existing workspace .env..."
                    else
                        echo "WARNING: /var/lib/jenkins/app-config/.env not found! Generating cryptographically random secrets..."
                        cp .env.example /var/lib/jenkins/app-config/.env
                        GEN_DB_PASS="$(openssl rand -hex 24)"
                        GEN_ADMIN_PASS="HbAdm!$(openssl rand -hex 12)"
                        GEN_M2M_SECRET="$(openssl rand -hex 32)"
                        sed -i "s/generate_a_secure_db_password_here/${GEN_DB_PASS}/g" /var/lib/jenkins/app-config/.env
                        sed -i "s/Generate_A_Strong_Admin_Password_123!/${GEN_ADMIN_PASS}/g" /var/lib/jenkins/app-config/.env
                        sed -i "s/generate_random_m2m_secret_token_here/${GEN_M2M_SECRET}/g" /var/lib/jenkins/app-config/.env
                        sed -i 's/put_your_secure_smtp_app_password_here//g' /var/lib/jenkins/app-config/.env
                        chmod 600 /var/lib/jenkins/app-config/.env
                        cp /var/lib/jenkins/app-config/.env .env
                    fi
                '''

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

        stage('Smoke & Performance Check (k6)') {
            when {
                expression { env.GIT_BRANCH?.contains('main') || env.BRANCH_NAME == 'main' }
            }
            steps {
                echo 'Waiting for deployed microservices to stabilize...'
                sh 'sleep 12'
                
                echo 'Running automated k6 smoke test suite against microservices stack...'
                sh '''
                    set -a
                    [ -f .env ] && . ./.env
                    set +a
                    chmod -R a+rX load-tests
                    docker run --rm \
                        --network urfu-heatbalance-microservices_default \
                        -e BASE_URL=http://gateway:8080 \
                        -e RUN_SERVICE_SECRET="${RUN_SERVICE_SECRET:?RUN_SERVICE_SECRET must be set in .env}" \
                        -v "$(pwd)/load-tests:/scripts:ro" \
                        grafana/k6:latest run /scripts/scenarios/smoke.js
                '''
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
            sh 'docker image prune -a -f --filter "until=72h" || true'
            sh 'docker builder prune -f --filter "until=72h" || true'
            cleanWs()
        }
    }
}
