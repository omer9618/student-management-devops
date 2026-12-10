# Student Management System — End-to-End DevOps Pipeline

**Course:** DevOps (SEN-429) — Assignment #2 (Fall 2026)  
**Institution:** Bahria University (Karachi Campus)  
**Stack:** Node.js (Express), PostgreSQL, Git/GitHub, GitHub Actions, Docker & Docker Compose, Terraform (`kreuzwerker/docker`), Ansible

## Features
- **Add a student** (`POST /api/students`) with client-side & server-side validation
- **View all students** (`GET /api/students`) with live summary metrics
- **Update student information** (`PUT /api/students/:id`) via accessible modal dialog
- **Delete a student** (`DELETE /api/students/:id`) with confirmation dialog
- **Health endpoint** (`GET /api/health`) reporting service version and storage backend

## Quick Start

### Local Development & Tests
```bash
npm install
npm run lint
npm run build
npm test
npm start
```

### Containerized Deployment (Docker Compose)
```bash
docker compose up -d --build
# Open http://localhost:3000
```

### Infrastructure as Code (Terraform)
```bash
cd terraform
terraform init
terraform validate
terraform plan
terraform apply -auto-approve
terraform output
terraform destroy -auto-approve
```

### Configuration Management (Ansible)
See `ansible/inventory.ini` and `ansible/playbook.yml` for automated dependency installation, environment configuration, and idempotency verification.
