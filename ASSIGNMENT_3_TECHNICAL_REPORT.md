# Assignment #3: Technical Report on Student Management System DevOps Implementation

- **Student Name:** Muhammad Omer Siddiqui
- **Enrollment No.:** 02-131232-067
- **Roll No.:** 90544
- **Class:** BSE-7A
- **Course:** DevOps (SEN-429) [CLO-3]
- **Course Instructor:** Engr. Muhammad Faisal
- **Institution:** Bahria University (Karachi Campus)
- **GitHub Repository:** https://github.com/omer9618/student-management-devops

## 1. Project Introduction

This technical report documents the architecture, implementation, testing, deployment, and operational evaluation of the DevOps pipeline built for Assignment 2. The target application is a web-based Student Management System developed in Node.js (Express) with a browser-based user interface and PostgreSQL 16 as its persistent database.

### 1.1 Objectives and Scope

Software teams frequently run into environment mismatches, manual deployment mistakes, untested code reaching production, and configuration drift across servers. The goal of this project was to eliminate manual build and deployment steps by putting the entire software delivery process under version control and automation using free, open-source tools.

The scope of the implementation covers seven linked stages:

1. Source code management and branch-based collaboration using Git and GitHub.
2. Automated linting, building, testing, and container build verification in GitHub Actions.
3. Automated API test coverage and static code analysis with Node's test runner and ESLint.
4. Multi-stage containerization and multi-service local orchestration with Docker and Docker Compose.
5. Declarative local infrastructure provisioning with Terraform and the Docker provider.
6. Idempotent server configuration management using Ansible over SSH.
7. Live application deployment, CRUD verification, health monitoring, and an in-place application upgrade from `v1.0.0` to `v1.1.0`.

### 1.2 Application Functionalities

The Student Management System exposes a REST API (`/api/students` and `/api/health`) consumed by a single-page web interface served from `public/`:

1. **Add a student (`POST /api/students`):** Validates student ID format, full name length, email format, department, semester (1 to 8), and CGPA (0.00 to 4.00) on both client and server, rejecting invalid payloads with HTTP 400 and duplicate IDs or emails with HTTP 409.
2. **View all students (`GET /api/students`):** Displays all records from PostgreSQL alongside summary cards showing total student count, average CGPA, and active department count.
3. **Update student information (`PUT /api/students/:id`):** Opens a modal editor pre-filled with the selected student's data and saves validated updates back to the database.
4. **Delete a student (`DELETE /api/students/:id`):** Prompts the user through a confirmation dialog before permanently removing the record.
5. **Search and department filtering (added in `v1.1.0`):** Supports live filtering by name, student ID, email, and academic department via `?search=` and `?department=` query parameters.

## 2. DevOps Architecture Diagram

Figure 1 illustrates the complete DevOps workflow implemented for this project, showing how application code moves from the developer workstation through GitHub, GitHub Actions CI, Docker image construction, Terraform provisioning, Ansible configuration, Docker Compose deployment, and runtime health checks.

![Figure 1: DevOps Architecture Diagram showing the complete lifecycle from source control to containerized deployment and monitoring](docs/devops-architecture.svg)

### Architecture Data Flow Summary

1. **Code and Branching:** Developers commit changes locally and push to `feature/*`, `development`, or `main` on GitHub (`omer9618/student-management-devops`).
2. **Automated CI Verification:** Every push triggers `.github/workflows/ci.yml` on an `ubuntu-latest` runner, which installs dependencies (`npm ci`), runs ESLint, executes the build script (`scripts/build.js`), runs all 8 automated tests, verifies the Docker image build, and stores the `dist/` build artifact.
3. **Container Packaging:** The multi-stage `Dockerfile` compiles and checks assets in a builder stage and copies only runtime files and production dependencies into a non-root `node:20-alpine` image (`50.2 MB` content size).
4. **Provisioning and Configuration:** Terraform (`terraform/`) manages local Docker infrastructure resources declaratively (`sms-tf-network`, `sms-tf-pgdata`, PostgreSQL container, and app container on port 8081). Ansible (`ansible/`) connects over SSH to an Ubuntu 24.04 target node to install runtime packages, create the `smsapp` user, and template environment and healthcheck files idempotently.
5. **Runtime Deployment and Persistence:** Docker Compose runs `sms-web-app` (mapped to host port `8080:3000`) and `sms-postgres-db` (`postgres:16-alpine`) on an isolated bridge network (`sms-network`). Database files persist in the named volume `sms_pgdata`, allowing `sms-web-app` to be upgraded from `v1.0.0` to `v1.1.0` without losing student records.
6. **Health Monitoring and Security:** Container readiness is monitored via `pg_isready` on the database and `/api/health` on the web service, while SQL queries use parameterized statements and containers run under non-root accounts.

## 3. Tools and Technologies

Table 1 lists all tools, runtimes, frameworks, and platforms used across the project and their specific roles in the DevOps pipeline.

| Category | Tool / Technology | Version Used | Role in the Pipeline |
|---|---|---|---|
| Backend Runtime | Node.js & Express | Node.js 20 / 24, Express 4.21 | Serves the Student Management REST API and static frontend assets (`src/app.js`, `src/server.js`). |
| Database | PostgreSQL (`pg` driver) | PostgreSQL 16 Alpine, `pg` 8.13 | Stores student records persistently in Docker Compose and Terraform deployments, with automatic schema creation and seeding. |
| Frontend UI | HTML5, CSS3, Vanilla JS | Standard Web APIs | Implements the student roster, responsive table, validation feedback, and native `<dialog>` edit/delete modals (`public/`). |
| Source Control | Git & GitHub | Git 2.54, GitHub CLI (`gh`) | Tracks commits across `main`, `development`, and `feature/student-search-filter` branches and hosts the remote repository. |
| CI Automation | GitHub Actions | `checkout@v4`, `setup-node@v4` | Runs automated lint, build, test, Docker build verification, and artifact upload on every push and pull request. |
| Testing & Linting | `node:test`, Supertest, ESLint | Supertest 7.0, ESLint 9.19 | Executes 8 automated HTTP API test cases (`tests/students.test.js`) and enforces static code quality rules (`eslint.config.mjs`). |
| Containerization | Docker & Docker Compose | Docker 29.6.2, Compose v5.3.1 | Packages the app into a reproducible multi-stage Alpine image and orchestrates the app and database containers together. |
| Infrastructure as Code | Terraform | Terraform v1.17.3, `kreuzwerker/docker` v3.0.2 | Declaratively provisions and tears down local Docker networks, volumes, images, and containers using variables and outputs. |
| Config Management | Ansible | Ansible core 2.16.3 (Ubuntu 24.04) | Automates package installation, user creation, directory setup, and Jinja2 template deployment over SSH with idempotency. |

## 4. Implementation Steps

This section walks through each stage of the implementation in the order it was built and verified.

### 4.1 Application Design and Build Pipeline

The backend is split into four small modules so that business logic and HTTP routing can be tested without starting a network listener or requiring an external database:

- `src/validation.js` validates all incoming student payloads (`studentId`, `fullName`, `email`, `department`, `semester`, `gpa`) and normalizes whitespace and email casing.
- `src/storage.js` defines two storage classes with identical async methods (`init`, `list`, `getById`, `create`, `update`, `remove`, `close`): `PostgresStorage` (used whenever `DATABASE_URL` is set) and `MemoryFileStorage` (used during unit tests and standalone container execution). `PostgresStorage.init()` automatically creates the `students` table with `UNIQUE` and `CHECK` constraints and retries database connections up to 15 times during container startup.
- `src/app.js` wires Express routes, input validation, error handling (HTTP 400, 404, 409, 500), and `GET /api/health`.
- `scripts/build.js` validates JavaScript syntax across `src/` and `public/` using `node --check`, copies production assets into `dist/`, and writes build metadata (`version`, `nodeVersion`, `builtAt`) to `dist/build-info.json`.

### 4.2 Source Code Management and Branching Strategy

The local repository was initialized on `main` and pushed to `https://github.com/omer9618/student-management-devops`. Commits were grouped logically so each capability can be traced in history:

1. `feat: initialize Student Management System web app and REST API`
2. `test: add automated API test suite and ESLint code quality configuration`
3. `ci: add GitHub Actions CI pipeline for lint, build, test, and Docker check`
4. `chore(infra): add Docker, Docker Compose, Terraform, and Ansible IaC configs`

Next, I created the `development` branch from `main` and branched `feature/student-search-filter` from `development`. On the feature branch, I implemented search/department filtering in `src/app.js` and `public/`, added test case `TC-08`, and bumped the version to `1.1.0`. After verifying tests and lint locally, I merged `feature/student-search-filter` into `development` using `git merge --no-ff` and pushed all three branches to GitHub. Later, during Task 7, `development` was merged into `main` to release `v1.1.0`.

### 4.3 Continuous Integration and Automated Testing

`.github/workflows/ci.yml` defines a single `build-and-test` job on `ubuntu-latest` triggered by pushes and pull requests to `main`, `development`, and `feature/**`. Every run executes:

1. `actions/checkout@v4` and `actions/setup-node@v4` (Node.js 20 with npm cache).
2. `npm ci` for reproducible lockfile-based dependency installation.
3. `npm run lint` to verify zero ESLint errors across `src/`, `tests/`, `scripts/`, and `public/app.js`.
4. `npm run build` to verify JS syntax and produce `dist/`.
5. `npm test` to execute all 8 test cases (`TC-01` through `TC-08`) covering health checks, listing, creation, validation rejection, duplicate conflict detection, updates, deletion, and search/department filtering.
6. `docker build -t student-management-system:ci .` to ensure container builds do not break on code changes.
7. `actions/upload-artifact@v4` to archive `dist/` as `sms-build-dist`.

All 7 workflow runs across `main`, `development`, and `feature/student-search-filter` completed with green success statuses (averaging 23 to 32 seconds per run).

### 4.4 Containerization and Multi-Service Orchestration

The `Dockerfile` uses two stages on `node:20-alpine`:

- **Builder stage:** Installs all dependencies (`npm ci`), copies source files, and runs `npm run build`.
- **Runtime stage:** Installs production dependencies only (`npm ci --omit=dev`), copies `dist/` artifacts from the builder stage, creates a non-root system group and user (`appgroup`/`appuser`), switches to `USER appuser`, exposes port `3000`, and defines a `HEALTHCHECK` polling `http://127.0.0.1:3000/api/health` every 15 seconds.

A `.dockerignore` file excludes `node_modules`, `.git`, `terraform`, `ansible`, `screenshots`, and `logs` from the build context, keeping the final runtime image content size at `50.2 MB`.

First, I verified standalone container execution with `docker run -d --name sms-standalone -p 8080:3000 student-management-system:1.0` and confirmed `/api/health` returned `"storage": "memory"`. Then I deployed the multi-service stack via `docker-compose.yml`, which connects `sms-web-app` (`8080:3000`) and `sms-postgres-db` (`postgres:16-alpine`) on bridge network `sms-network`. The `app` service waits on `db` via `condition: service_healthy` (`pg_isready`), and database state persists in named volume `sms_pgdata`.

### 4.5 Infrastructure Provisioning as Code (Terraform)

To avoid paid cloud services while practicing real IaC lifecycle management, Terraform v1.17.3 was configured in `terraform/` with the `kreuzwerker/docker` provider (`v3.0.2`). The configuration is separated into standard files:

- `versions.tf`: Pins Terraform `>= 1.5.0` and provider `kreuzwerker/docker ~> 3.0.2`.
- `variables.tf` and `terraform.tfvars`: Parameterize resource naming prefix (`sms-tf`), app image tag, host port (`8081`), internal port (`3000`), database image, database name, username, and sensitive password (`sensitive = true`).
- `main.tf`: Declares five linked resources (`docker_network.sms_network`, `docker_volume.sms_db_volume`, `docker_image.postgres`, `docker_container.postgres`, and `docker_container.app`).
- `outputs.tf`: Exports `network_name`, `volume_name`, `db_container_name`, `app_container_id`, and `app_url`.

The full six-command workflow (`terraform init`, `terraform validate`, `terraform plan`, `terraform apply -auto-approve`, `terraform output`, and `terraform destroy -auto-approve`) was executed sequentially. Between `apply` and `destroy`, the provisioned stack was verified live at `http://localhost:8081/api/health`, confirming PostgreSQL connectivity before cleanly destroying all 5 resources.

### 4.6 Configuration Management and Idempotency (Ansible)

Ansible configuration management was implemented in `ansible/` using `ansible.cfg`, `inventory.ini`, `playbook.yml`, and two Jinja2 templates (`templates/app.env.j2` and `templates/healthcheck.sh.j2`). Because Ansible's control node requires a POSIX host, I built two lightweight Ubuntu 24.04 Docker images (`Dockerfile.controller` with Ansible 2.16.3 and `Dockerfile.target` with OpenSSH Server, Python 3, and sudo) connected on an isolated Docker bridge network (`sms-ansible-net`) using an ed25519 SSH keypair.

The playbook automates eight tasks on host `sms-app-node` (`[app_servers]`):

1. Updates the APT cache with `cache_valid_time: 3600` to avoid unnecessary changes on repeat runs.
2. Installs required runtime and diagnostic packages (`curl`, `git`, `ca-certificates`, `jq`, `nodejs`) with `install_recommends: false`.
3. Creates dedicated system group `smsapp` and non-login user `smsapp`.
4. Creates `/opt/student-management-system` and its `config`, `logs`, and `scripts` subdirectories with `0755` ownership for `smsapp`.
5. Renders `/opt/student-management-system/config/app.env` (`0640`) from `templates/app.env.j2`.
6. Renders `/opt/student-management-system/scripts/healthcheck.sh` (`0755`) from `templates/healthcheck.sh.j2`.
7. Writes `/etc/profile.d/sms-env.sh` (`0644`) to expose runtime environment paths.

Running `ansible-playbook -i inventory.ini playbook.yml` the first time reported `ok=9 changed=7 unreachable=0 failed=0`. Running the exact same command immediately afterward reported `ok=9 changed=0 unreachable=0 failed=0`, proving full idempotency.

### 4.7 Deployment, Monitoring, Logging, and Security Controls

Beyond initial deployment, the implementation incorporates baseline operational practices across monitoring, logging, and security:

- **Health Monitoring:** The application exposes `GET /api/health`, returning JSON with service status, version (`1.0.0` or `1.1.0`), active storage backend (`postgres` or `memory`), and UTC timestamp. Docker runs automated container health checks against `/api/health` on `sms-web-app` and `pg_isready` on `sms-postgres-db`. Ansible also deploys a reusable `healthcheck.sh` script on managed nodes that queries `/api/health` and formats the response with `jq`.
- **Logging:** The Node.js server logs startup configuration, active storage mode, unhandled errors, and graceful `SIGTERM`/`SIGINT` shutdown events to `stdout`/`stderr`, allowing Docker's JSON file logging driver (`docker compose logs`) to capture both application and PostgreSQL logs uniformly.
- **Security Controls:** The runtime Docker container runs as non-root `appuser`; the Ansible-managed host uses a dedicated `/usr/sbin/nologin` service account (`smsapp`) with `0640` permissions on `app.env`; PostgreSQL is reachable only inside the internal `sms-network` bridge (no host port exposure); all SQL queries use parameterized placeholders (`$1`..`$7`) to prevent SQL injection; frontend rendering uses `textContent` instead of raw `innerHTML` to prevent XSS; and `db_password` in Terraform is marked `sensitive = true`.
- **Safe Application Upgrades:** To validate release updates, `v1.0.0` was first deployed and exercised across all four CRUD operations. After merging `development` into `main` and updating the image tag to `student-management-system:1.1`, running `docker compose up -d --build` recreated only `sms-web-app` while leaving `sms-postgres-db` and volume `sms_pgdata` intact, preserving all student records across the upgrade.

## 5. Implementation Screenshots

This section presents evidence from the live GitHub repository, native Windows Terminal command executions, and browser verification sessions.

![Figure 2: GitHub repository overview showing source code, CI workflow, Docker, Terraform, and Ansible directories](screenshots/task1-01-github-repo.png)

**Explanation (Figure 2):** Shows the public GitHub repository (`omer9618/student-management-devops`) containing all editable source files, infrastructure definitions, and 3 active branches (`main`, `development`, and `feature/student-search-filter`).

![Figure 3: Local Windows Terminal output displaying Git branches and the commit/merge graph](screenshots/task1-04-git-graph-terminal.png)

**Explanation (Figure 3):** Confirms the local and remote branch structure and displays the non-fast-forward merge of `feature/student-search-filter` into `development` (`b7c5713`) and the subsequent release merge into `main` (`efb2099`).

![Figure 4: GitHub Actions workflow runs list showing 7 consecutive passing CI builds across branches](screenshots/task2-01-github-actions-list.png)

**Explanation (Figure 4):** Demonstrates that GitHub Actions automatically ran the `Student Management System CI` workflow on pushes to `main`, `development`, and `feature/student-search-filter`, with every run passing in 23 to 32 seconds.

![Figure 5: Detailed passing steps inside the Build, Lint, and Test CI job](screenshots/task2-03-github-actions-job-steps.png)

**Explanation (Figure 5):** Shows each individual CI step succeeding in sequence: source checkout, Node.js 20 setup, `npm ci`, ESLint code quality check, build script, automated test suite, Docker image build check, and artifact upload.

![Figure 6: Native Windows Terminal output of the build script and all 8 passing automated tests](screenshots/task3-01-tests-lint-build.png)

**Explanation (Figure 6):** Displays local execution of `npm run build` and `npm test`, confirming `tests 8`, `pass 8`, and `fail 0` across all CRUD, validation, duplicate-conflict, health, and search/filter test cases (`TC-01` through `TC-08`).

![Figure 7: Docker image list, standalone container run with port mapping 8080:3000, and health response](screenshots/task4-01-docker-build-and-run.png)

**Explanation (Figure 7):** Verifies both built Docker image tags (`1.0` and `1.1`, `50.2 MB` content size), standalone container execution mapped to `0.0.0.0:8080->3000/tcp`, and a healthy JSON response from `http://localhost:8080/api/health`.

![Figure 8: Docker Compose startup, running app and PostgreSQL services, and database-backed health check](screenshots/task4-02-docker-compose.png)

**Explanation (Figure 8):** Confirms `docker compose up -d` created `sms-network`, started `sms-postgres-db` in a `healthy` state before `sms-web-app`, and verified `/api/health` reporting `"storage": "postgres"` and `"version": "1.1.0"`.

![Figure 9: Terraform init, validate, and plan output showing 5 planned local Docker resources](screenshots/task5-01-terraform-init-validate-plan.png)

**Explanation (Figure 9):** Demonstrates successful initialization of the `kreuzwerker/docker` v3.0.2 provider, configuration validation (`Success! The configuration is valid.`), and execution plan (`Plan: 5 to add, 0 to change, 0 to destroy.`).

![Figure 10: Terraform apply, output values, and live verification of provisioned containers on port 8081](screenshots/task5-02-terraform-apply-output-verify.png)

**Explanation (Figure 10):** Shows all 5 Docker resources created (`Apply complete! Resources: 5 added`), prints all 5 configured outputs via `terraform output`, and verifies the Terraform-provisioned application responding on `http://localhost:8081/api/health` with PostgreSQL connected.

![Figure 11: Terraform destroy cleanly removing all 5 provisioned infrastructure resources](screenshots/task5-03-terraform-destroy.png)

**Explanation (Figure 11):** Confirms `terraform destroy -auto-approve` removed both containers, the Docker volume, the bridge network, and the managed image reference cleanly (`Destroy complete! Resources: 5 destroyed.`).

![Figure 12: Ansible playbook Run 1 applying initial dependencies and application environment configuration](screenshots/task6-01-ansible-run1.png)

**Explanation (Figure 12):** Shows the first execution of `ansible-playbook -i inventory.ini playbook.yml` over SSH against `sms-app-node`, applying all package, user, directory, and Jinja2 template configurations (`ok=9 changed=7 unreachable=0 failed=0`).

![Figure 13: Ansible playbook Run 2 demonstrating idempotency with zero changes](screenshots/task6-02-ansible-run2-idempotency.png)

**Explanation (Figure 13):** Shows the immediate second execution of the same playbook reporting every task as `ok` with `changed=0` (`ok=9 changed=0 unreachable=0 failed=0`), verifying idempotent configuration management.

![Figure 14: Live v1.0.0 web application verifying Add Student (Omar Farooq) backed by PostgreSQL](screenshots/task7-02-v1-add-student.png)

**Explanation (Figure 14):** Shows the running `v1.0.0` deployment at `http://localhost:8080` with the `PostgreSQL Connected` status badge after adding student `Omar Farooq` (`02-131232-099`), updating Total Students from 3 to 4.

![Figure 15: Live v1.0.0 web application verifying Update Student modal dialog](screenshots/task7-03a-v1-edit-modal.png)

**Explanation (Figure 15):** Demonstrates the native modal editor updating `Omar Farooq` to `Omar Farooq (Honors)`, Semester `8`, and CGPA `3.95` before persisting changes via `PUT /api/students/:id`.

![Figure 16: Live v1.0.0 web application after deleting Bilal Ahmed Khan via confirmation modal](screenshots/task7-04b-v1-deleted-student.png)

**Explanation (Figure 16):** Confirms deletion of `Bilal Ahmed Khan` via `DELETE /api/students/:id`, dropping the live PostgreSQL student count back to 3 while preserving the updated `Omar Farooq (Honors)` record.

![Figure 17: Terminal output of rebuilding and redeploying v1.1.0 with Docker Compose](screenshots/task7-07-v1.1-redeploy-terminal.png)

**Explanation (Figure 17):** Shows `docker compose up -d --build` building `student-management-system:1.1`, recreating only the web app container while keeping `sms-postgres-db` healthy, and confirming `"version": "1.1.0"` at `/api/health`.

![Figure 18: Running v1.1.0 application verifying persisted PostgreSQL records and the new live search/department filter](screenshots/task7-06-v1.1-search-filter-demo.png)

**Explanation (Figure 18):** Demonstrates the updated `v1.1.0` deployment in the browser, proving that `Omar Farooq (Honors)` persisted in PostgreSQL across the container rebuild and that the newly added search bar (`Honors`) and department filter (`Software Engineering`) return the exact matching record.

## 6. Problems Encountered and Solutions

Several real technical issues came up during implementation and testing. Table 2 summarizes each problem, its root cause, and the fix applied.

| # | Problem Encountered | Root Cause | Solution Implemented |
|---|---|---|---|
| 1 | `npm run lint` failed on Windows with `MODULE_NOT_FOUND` for ESLint. | The workspace folder path contained an ampersand (`Teaching & Academics`), which broke `cmd.exe` argument parsing inside npm's generated `eslint.cmd` wrapper. | Changed the `lint` script in `package.json` to invoke `node ./node_modules/eslint/bin/eslint.js` directly, avoiding `.cmd` shims and working identically on Windows and Linux CI runners. |
| 2 | `docker run` and `docker compose up` failed with port bind error on `0.0.0.0:3000`. | Another local service on the host machine was already listening on TCP port 3000. | Configured external port mapping `${APP_PORT:-8080}:3000` in `docker-compose.yml` and `app_external_port = 8081` in `terraform/terraform.tfvars`, keeping container port `3000` unchanged and preventing conflicts between Compose and Terraform. |
| 3 | Ansible control node cannot run natively on Windows, and initial `apt` installation of `npm` stalled for several minutes. | Ansible requires POSIX control-node features unavailable on native Windows; Ubuntu's `npm` apt package pulls hundreds of recommended C/C++ build dependencies. | Built a containerized Ubuntu 24.04 Ansible controller connecting via SSH to a separate Ubuntu 24.04 target container, set `install_recommends: false` in `playbook.yml` (installing `nodejs`, `curl`, `git`, `jq`, `ca-certificates`), and passed `ANSIBLE_CONFIG=/ansible/ansible.cfg` to eliminate world-writable mount warnings. |
| 4 | ESLint 9 flagged unused `catch (_err)` variables in `public/app.js`. | ESLint 9 checks `caughtErrors` separately from function parameter `argsIgnorePattern`. | Replaced `catch (_err)` blocks with ES2022 optional catch binding (`catch {`), bringing lint errors down to zero. |
| 5 | Potential startup race condition between the Express app and PostgreSQL container. | The Node.js container starts faster than PostgreSQL initializes its data directory on first boot. | Combined a `pg_isready` healthcheck with `depends_on: condition: service_healthy` in `docker-compose.yml` and added a 15-attempt connection retry loop inside `PostgresStorage.init()`. |
| 6 | Right-side `Delete` action button clipped slightly inside the student table at desktop width in `v1.0.0`. | The left-hand Add Student form column (`370px`) and table cell padding left slightly too little horizontal space for all seven columns at 1440px viewport width. | Reduced the left column width to `320px` and adjusted cell padding to `0.62rem 0.6rem` in `public/styles.css`, committed the change, and redeployed it in `v1.1.0`. |

## 7. Conclusion

### 7.1 Implementation Summary and DevOps Benefits

This project delivered a working Student Management System supported by version control, automated CI checks, multi-stage Docker images, Docker Compose orchestration, Terraform infrastructure provisioning, and idempotent Ansible server configuration. Every configuration file is stored in Git (`https://github.com/omer9618/student-management-devops`), and every pipeline stage was executed and verified locally and on GitHub Actions.

Practicing these stages together demonstrated concrete engineering benefits:

- **Repeatability:** Both `docker compose up -d` and `terraform apply` recreate the application and database stack identically without manual setup steps.
- **Early Defect Detection:** ESLint, syntax build verification, and the 8 automated tests caught lint and regression issues in under 30 seconds on every push.
- **Safe Releases:** Separating persistent database storage (`sms_pgdata`) from the stateless web container enabled upgrading from `v1.0.0` to `v1.1.0` without losing live records.
- **Predictable Server State:** Re-running the Ansible playbook yielded `changed=0`, confirming that configuration automation can be applied repeatedly without introducing drift.

### 7.2 Evaluation of Monitoring, Security/Compliance, and Organizational Scaling Challenges (CLO-3)

While the current implementation works well for a single-developer local environment, scaling this system to an enterprise DevOps ecosystem introduces monitoring, security/compliance, and organizational challenges that require stronger architectural controls:

- **Monitoring and Observability Challenges:** Relying solely on `/api/health` and local `docker compose logs` does not capture request latency percentiles, database query bottlenecks, memory leaks, or multi-service error correlation. *Proposed Solution:* Instrument the Express service with Prometheus metrics (`/metrics` via `prom-client`) and OpenTelemetry tracing, visualize golden signals (latency, traffic, errors, saturation) in Grafana with Alertmanager rules, and ship structured JSON logs to a centralized log stack (Grafana Loki or OpenSearch/ELK).
- **Security and Compliance Challenges:** In the current setup, default database passwords appear in `docker-compose.yml` and `terraform/variables.tf`, images are not scanned for CVEs in CI, and HTTP traffic runs unencrypted on localhost. *Proposed Solution:* Move all secrets out of Git into a secrets manager (HashiCorp Vault, AWS Secrets Manager, or GitHub Environments with OIDC), add Trivy/Grype container vulnerability scanning, Dependabot/npm audit checks, and SBOM generation as mandatory CI gates, sign images with Cosign, and terminate TLS 1.3 at an ingress reverse proxy (Nginx/Traefik) with strict security headers and audit logging for compliance.
- **Organizational Scaling Challenges:** Single-host Docker Compose cannot scale horizontally across nodes, lacks automated failover for PostgreSQL, and uses local Terraform state files that break when multiple engineers collaborate concurrently. *Proposed Solution:* Migrate container orchestration to Kubernetes (managed EKS/GKE/AKS) with Horizontal Pod Autoscaling (HPA), rolling or canary deployments, and GitOps delivery via Argo CD; move Terraform state to a remote encrypted backend with state locking (such as S3 with lockfile/DynamoDB) and separate `dev`, `staging`, and `prod` workspaces; replace the single database container with a managed high-availability PostgreSQL cluster with automated point-in-time backups; and enforce GitHub branch protection rules, required pull request reviews, and role-based access control (RBAC) across teams.

## 8. References

1. Docker Documentation. *Multi-stage builds and Docker Compose specification*. https://docs.docker.com/
2. HashiCorp Terraform Documentation. *Terraform CLI workflow and Docker Provider (`kreuzwerker/docker`)*. https://developer.hashicorp.com/terraform/docs and https://registry.terraform.io/providers/kreuzwerker/docker/latest/docs
3. Ansible Documentation. *Working with Playbooks, Inventories, and Idempotency*. https://docs.ansible.com/
4. GitHub Actions Documentation. *Workflow syntax for GitHub Actions*. https://docs.github.com/en/actions
5. Node.js Documentation. *Built-in Test Runner (`node:test`)*. https://nodejs.org/api/test.html
6. PostgreSQL 16 Documentation. *Client utilities (`pg_isready`) and SQL constraints*. https://www.postgresql.org/docs/16/
7. ESLint Documentation. *Configuration Files (Flat Config)*. https://eslint.org/docs/latest/
