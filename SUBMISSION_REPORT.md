# DEVOPS (SEN-429) — Assignment #2 (Fall 2026)
## End-to-End Automated DevOps Pipeline: Student Management System

| Field | Details |
|---|---|
| **University** | Bahria University (Karachi Campus) |
| **Course** | DevOps (SEN-429) — CLO-2 (Complex Engineering Problem) |
| **Course Instructor** | Engr. Muhammad Faisal |
| **GitHub Repository** | https://github.com/omer9618/student-management-devops |
| **Tech Stack** | Node.js 20 / Express, PostgreSQL 16, Git & GitHub, GitHub Actions, Docker & Docker Compose, Terraform (`kreuzwerker/docker`), Ansible 2.16 |

---

## 1. Application Overview (Student Management System)

A full-stack web-based **Student Management System** implementing all four required operations backed by PostgreSQL (with automatic in-memory/file storage fallback for unit tests and standalone container execution):

1. **Add a student** — `POST /api/students` with client-side HTML5/ARIA validation and server-side schema & duplicate-ID checks (`src/validation.js`).
2. **View all students** — `GET /api/students` displaying the live student roster, summary statistics (Total Students, Average GPA, Departments), and live search/department filtering in `v1.1.0`.
3. **Update student information** — `PUT /api/students/:id` through an accessible native `<dialog>` modal editor.
4. **Delete a student** — `DELETE /api/students/:id` protected by a native confirmation modal.

### Key Editable Source Files
- **Application Backend:** `src/server.js`, `src/app.js`, `src/storage.js`, `src/validation.js`, `scripts/build.js`, `package.json`
- **Application Frontend:** `public/index.html`, `public/styles.css`, `public/app.js`
- **Automated Tests & Linting:** `tests/students.test.js`, `eslint.config.mjs`
- **CI Pipeline:** `.github/workflows/ci.yml`
- **Containerization:** `Dockerfile`, `.dockerignore`, `docker-compose.yml`
- **Infrastructure as Code (Terraform):** `terraform/versions.tf`, `terraform/variables.tf`, `terraform/main.tf`, `terraform/outputs.tf`, `terraform/terraform.tfvars`
- **Configuration Management (Ansible):** `ansible/inventory.ini`, `ansible/playbook.yml`, `ansible/ansible.cfg`, `ansible/templates/app.env.j2`, `ansible/templates/healthcheck.sh.j2`

---

## 2. Task 1 — Source Code Management (Git & GitHub)

- **Repository URL:** https://github.com/omer9618/student-management-devops
- **Branches Created & Pushed:** `main`, `development`, and `feature/student-search-filter`
- **Commits & Branching Workflow:**
  1. Initialized the repository on `main` with incremental, meaningful commits covering core application code, automated testing/ESLint, GitHub Actions CI, and Docker/Terraform/Ansible infrastructure.
  2. Created the `development` branch from `main` and branched `feature/student-search-filter` from `development`.
  3. Implemented live search, department filtering, and test case `TC-08` on `feature/student-search-filter`, then merged the feature branch into `development` (`git merge --no-ff`).
  4. Merged `development` into `main` for the `v1.1.0` deployment update in Task 7.

### Repository Overview
![GitHub Repository Overview](screenshots/task1-01-github-repo.png)

### GitHub Branches (`main`, `development`, `feature/student-search-filter`)
![GitHub Branches](screenshots/task1-02-github-branches.png)

### Commit History & Feature Merge into `development`
![GitHub Commits on development](screenshots/task1-03-github-commits-development.png)

### Local Git Branch & Commit Graph
![Git Branch and Graph Terminal Output](screenshots/task1-04-git-graph-terminal.png)

---

## 3. Task 2 — Build and Continuous Integration (GitHub Actions)

- **Editable Workflow File:** `.github/workflows/ci.yml`
- **Triggers:** Push and Pull Requests on `main`, `development`, and `feature/**`
- **Automated Pipeline Stages:**
  1. Source-code checkout (`actions/checkout@v4`)
  2. Node.js 20 environment setup with npm caching (`actions/setup-node@v4`)
  3. Deterministic dependency installation (`npm ci`)
  4. Static code quality check (`npm run lint` via ESLint)
  5. Application build verification & artifact generation (`npm run build` -> `dist/`)
  6. Automated test execution (`npm test`)
  7. Docker image build verification (`docker build -t student-management-system:ci .`)
  8. Build artifact upload (`actions/upload-artifact@v4`)

### GitHub Actions Workflow Runs
![GitHub Actions Workflow Runs](screenshots/task2-01-github-actions-list.png)

### Successful CI Pipeline Run Summary
![GitHub Actions Run Summary](screenshots/task2-02-github-actions-run-summary.png)

### Detailed Passing CI Job Steps
![GitHub Actions Job Steps](screenshots/task2-03-github-actions-job-steps.png)

---

## 4. Task 3 — Automated Testing and Code Quality

- **Editable Test Suite:** `tests/students.test.js` (Node.js native `node:test` + `supertest`)
- **Code Quality Configuration:** `eslint.config.mjs` (ESLint 9 flat config enforcing strict equality, unused variable checks, `const`/`let` discipline)
- **8 Automated Test Cases Executed Automatically (Locally & in CI):**
  - `TC-01`: `GET /api/health` returns healthy service status and version
  - `TC-02`: `GET /api/students` returns all seeded students
  - `TC-03`: `POST /api/students` adds a new student and persists it
  - `TC-04`: `POST /api/students` rejects malformed/out-of-range inputs with HTTP `400`
  - `TC-05`: `POST /api/students` rejects duplicate Student ID or email with HTTP `409`
  - `TC-06`: `PUT /api/students/:id` updates an existing student record
  - `TC-07`: `DELETE /api/students/:id` deletes a student and verifies `404` afterwards
  - `TC-08`: `GET /api/students?search=&department=` filters students accurately

### Automated Test, Lint & Build Execution Output
![Automated Testing, Lint, and Build Output](screenshots/task3-01-tests-lint-build.png)

---

## 5. Task 4 — Containerization Using Docker

- **Editable Files:** `Dockerfile` (multi-stage `node:20-alpine` build running as non-root `appuser` with `HEALTHCHECK`), `.dockerignore`, and `docker-compose.yml`
- **Container & Port Mapping Verification:**
  - Built image `student-management-system:1.0` (`50.2 MB` content size).
  - Ran standalone container `sms-standalone` with port mapping `-p 8080:3000` and verified `GET http://localhost:8080/api/health` and `/api/students`.
  - Deployed multi-service stack via `docker compose up -d --build`:
    - `sms-postgres-db` (`postgres:16-alpine`) with persistent named volume `sms_pgdata` and `pg_isready` healthcheck.
    - `sms-web-app` (`student-management-system:1.0`) waiting on `db: service_healthy`, connected over bridge network `sms-network`, mapped to `0.0.0.0:8080->3000/tcp`.

### Docker Image Build & Standalone Container (`8080:3000`)
![Docker Build and Standalone Run](screenshots/task4-01-docker-build-and-run.png)

### Docker Compose Stack (Application + PostgreSQL 16)
![Docker Compose Up and Verification](screenshots/task4-02-docker-compose.png)

---

## 6. Task 5 — Infrastructure as Code Using Terraform

- **Editable Files:** `terraform/versions.tf`, `terraform/variables.tf`, `terraform/main.tf`, `terraform/outputs.tf`, `terraform/terraform.tfvars`
- **Provider:** Local Docker provider (`kreuzwerker/docker v3.0.2`), avoiding paid cloud services.
- **5 Provisioned Infrastructure Resources:**
  1. `docker_network.sms_network` (`sms-tf-network`)
  2. `docker_volume.sms_db_volume` (`sms-tf-pgdata`)
  3. `docker_image.postgres` (`postgres:16-alpine`)
  4. `docker_container.postgres` (`sms-tf-postgres` with healthcheck & mounted volume)
  5. `docker_container.app` (`sms-tf-web-app` mapped on port `8081:3000` connected to PostgreSQL)
- **Variables & Outputs:** Parameterized via `variables.tf` / `terraform.tfvars` and exported via 5 outputs (`network_name`, `volume_name`, `db_container_name`, `app_container_id`, `app_url`).
- **All 6 Required Commands Executed:** `terraform init`, `terraform validate`, `terraform plan`, `terraform apply`, `terraform output`, and `terraform destroy`.

### Terraform Init, Validate & Plan
![Terraform Init, Validate, and Plan](screenshots/task5-01-terraform-init-validate-plan.png)

### Terraform Apply, Live Container Verification & Outputs
![Terraform Apply and Output](screenshots/task5-02-terraform-apply-output-verify.png)

### Terraform Destroy (Clean Teardown)
![Terraform Destroy](screenshots/task5-03-terraform-destroy.png)

---

## 7. Task 6 — Configuration Management Using Ansible

- **Editable Files:** `ansible/inventory.ini`, `ansible/playbook.yml`, `ansible/ansible.cfg`, `ansible/templates/app.env.j2`, `ansible/templates/healthcheck.sh.j2` (plus reproducible Dockerfiles `ansible/Dockerfile.controller` and `ansible/Dockerfile.target` for local SSH execution on Windows).
- **Automated Configuration Tasks (8 tasks total):**
  1. Update APT cache (`cache_valid_time: 3600` for idempotency)
  2. Install runtime & DevOps dependencies (`curl`, `git`, `ca-certificates`, `jq`, `nodejs`)
  3. Create dedicated system group `smsapp`
  4. Create dedicated non-login system user `smsapp`
  5. Create application directory hierarchy (`/opt/student-management-system/{config,logs,scripts}`)
  6. Render and deploy templated environment configuration (`app.env`)
  7. Render and deploy executable healthcheck monitoring script (`healthcheck.sh`, mode `0755`)
  8. Configure system-wide shell profile (`/etc/profile.d/sms-env.sh`)
- **Idempotency Verification:**
  - **Run 1:** `ok=9  changed=7  unreachable=0  failed=0`
  - **Run 2:** `ok=9  changed=0  unreachable=0  failed=0` (zero changes on re-execution)

### Ansible Connectivity Check & Playbook Run 1 (Initial Configuration)
![Ansible Ping and Run 1](screenshots/task6-01-ansible-run1.png)

### Ansible Playbook Run 2 (Idempotency Verified: `changed=0`) & Target Verification
![Ansible Run 2 Idempotency](screenshots/task6-02-ansible-run2-idempotency.png)

---

## 8. Task 7 — Application Deployment, Live CRUD Verification & Version Update

### 8.1 Initial Deployment (`v1.0.0`) & Verification of All Four CRUD Functions
Deployed via `docker compose up -d --build` and accessed live in the browser at `http://localhost:8080` with PostgreSQL connected.

#### Function 1 — View All Students (`v1.0.0`, PostgreSQL Connected)
![View All Students](screenshots/task7-01-v1-view-students.png)

#### Function 2 — Add a Student (`Omar Farooq`, `02-131232-099`)
![Add Student](screenshots/task7-02-v1-add-student.png)

#### Function 3 — Update Student Information (Modal & Saved Update to `Omar Farooq (Honors)`, Sem 8, CGPA `3.95`)
![Edit Student Modal](screenshots/task7-03a-v1-edit-modal.png)
![Updated Student Roster](screenshots/task7-03b-v1-updated-student.png)

#### Function 4 — Delete a Student (Confirmation Modal & Removal of `Bilal Ahmed Khan`)
![Delete Confirmation Modal](screenshots/task7-04a-v1-delete-modal.png)
![After Deleting Student](screenshots/task7-04b-v1-deleted-student.png)

### 8.2 Application Update & Redeployment (`v1.0.0` -> `v1.1.0`)
1. Merged `development` (containing live search & department filter from `feature/student-search-filter`) into `main`, bumped the Docker Compose image tag to `student-management-system:1.1`, and pushed to GitHub (passing CI).
2. Rebuilt and redeployed via `docker compose up -d --build`. Only the `app` container was recreated while `sms-postgres-db` and volume `sms_pgdata` preserved all previously added/updated student records (`Omar Farooq (Honors)` remained intact).
3. Verified `v1.1.0` badge and tested the new live search and department dropdown filter in the browser.

#### Redeployment Terminal Output (`v1.0.0` -> `v1.1.0`)
![Redeployment Terminal Output](screenshots/task7-07-v1.1-redeploy-terminal.png)

#### Live Running `v1.1.0` Application (Persisted PostgreSQL Data + New Filter Bar)
![Updated v1.1.0 Deployment](screenshots/task7-05-v1.1-updated-deployment.png)

#### Verifying New `v1.1.0` Live Search & Department Filter Feature
![v1.1.0 Search and Department Filter](screenshots/task7-06-v1.1-search-filter-demo.png)
