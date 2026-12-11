# Assignment #2: Student Management System DevOps Implementation

- **Student Name:** Muhammad Omer Siddiqui
- **Enrollment No.:** 02-131232-067
- **Roll No.:** 90544
- **Class:** BSE-7A
- **Course:** DevOps (SEN-429) [CLO-2]
- **Course Instructor:** Engr. Muhammad Faisal
- **Institution:** Bahria University (Karachi Campus)
- **GitHub Repository:** https://github.com/omer9618/student-management-devops

## 1. Application Overview

For this assignment, I built a web-based Student Management System using Node.js (Express) for the backend API, plain HTML/CSS/JavaScript for the frontend, and PostgreSQL 16 for persistent storage when deployed through Docker Compose. For unit testing and standalone single-container runs, the storage layer (`src/storage.js`) falls back to an in-memory store when `DATABASE_URL` is not set.

The application supports all four required operations:

1. Add a student (`POST /api/students`) with input validation in `src/validation.js`.
2. View all students (`GET /api/students`) in the student table along with summary counts.
3. Update student information (`PUT /api/students/:id`) using an edit modal.
4. Delete a student (`DELETE /api/students/:id`) with a confirmation prompt.

### Project Files Included in Submission

| Component | Source Files |
|---|---|
| Backend API | `src/server.js`, `src/app.js`, `src/storage.js`, `src/validation.js`, `scripts/build.js`, `package.json` |
| Frontend UI | `public/index.html`, `public/styles.css`, `public/app.js` |
| Tests & Linting | `tests/students.test.js`, `eslint.config.mjs` |
| CI Pipeline | `.github/workflows/ci.yml` |
| Docker | `Dockerfile`, `.dockerignore`, `docker-compose.yml` |
| Terraform | `terraform/versions.tf`, `terraform/variables.tf`, `terraform/main.tf`, `terraform/outputs.tf`, `terraform/terraform.tfvars` |
| Ansible | `ansible/inventory.ini`, `ansible/playbook.yml`, `ansible/ansible.cfg`, `ansible/templates/app.env.j2`, `ansible/templates/healthcheck.sh.j2` |

## 2. Task 1: Source Code Management (Git and GitHub)

I created a public GitHub repository at https://github.com/omer9618/student-management-devops and pushed the project source code and configuration files.

The repository uses three branches: `main`, `development`, and `feature/student-search-filter`. Initial commits on `main` added the core application, automated tests, GitHub Actions workflow, and infrastructure files separately. From `main`, I created the `development` branch and branched `feature/student-search-filter` from it to add live student search, department filtering, and an additional test case (`TC-08`). After testing the feature, I merged `feature/student-search-filter` into `development` using `git merge --no-ff` so the merge history remains visible.

![Figure 1: GitHub repository overview showing source code and configuration files](screenshots/task1-01-github-repo.png)

![Figure 2: GitHub branches page showing main, development, and feature/student-search-filter](screenshots/task1-02-github-branches.png)

![Figure 3: Commit history on the development branch including the feature branch merge](screenshots/task1-03-github-commits-development.png)

![Figure 4: Local terminal output of git branch and commit graph](screenshots/task1-04-git-graph-terminal.png)

## 3. Task 2: Build and Continuous Integration (GitHub Actions)

Continuous integration is configured in `.github/workflows/ci.yml`. The workflow runs on pushes and pull requests to `main`, `development`, and `feature/**`.

Each pipeline run performs the following steps on `ubuntu-latest`:

1. Checks out the repository with `actions/checkout@v4`.
2. Sets up Node.js 20 with `actions/setup-node@v4`.
3. Installs dependencies with `npm ci`.
4. Runs ESLint (`npm run lint`) to check code quality.
5. Builds the application (`npm run build`), which checks JS syntax and outputs build files to `dist/`.
6. Runs the automated test suite (`npm test`).
7. Verifies the Docker image build (`docker build -t student-management-system:ci .`).
8. Uploads `dist/` as a build artifact.

![Figure 5: GitHub Actions workflow runs showing successful builds across branches](screenshots/task2-01-github-actions-list.png)

![Figure 6: Summary view of a passing GitHub Actions CI run](screenshots/task2-02-github-actions-run-summary.png)

![Figure 7: Individual job steps passing inside the Build, Lint, and Test job](screenshots/task2-03-github-actions-job-steps.png)

## 4. Task 3: Automated Testing and Code Quality

Automated tests are written in `tests/students.test.js` using Node's built-in `node:test` runner and `supertest`. Code style and static checks are configured in `eslint.config.mjs`.

The test suite includes 8 test cases:

- `TC-01`: `GET /api/health` returns status 200 and service metadata.
- `TC-02`: `GET /api/students` returns the seeded list of students.
- `TC-03`: `POST /api/students` creates a new student and increases the student count.
- `TC-04`: `POST /api/students` returns HTTP 400 when given invalid fields.
- `TC-05`: `POST /api/students` returns HTTP 409 on duplicate student ID or email.
- `TC-06`: `PUT /api/students/:id` updates an existing student record.
- `TC-07`: `DELETE /api/students/:id` removes a student and returns 404 on subsequent lookup.
- `TC-08`: `GET /api/students?search=&department=` filters students by search text and department.

All 8 tests run locally via `npm test` and automatically in GitHub Actions on every push.

![Figure 8: Terminal execution output of ESLint, build script, and automated tests](screenshots/task3-01-tests-lint-build.png)

## 5. Task 4: Containerization Using Docker

The `Dockerfile` uses a two-stage build based on `node:20-alpine`. The builder stage installs dependencies and runs `npm run build`; the runtime stage installs only production dependencies, copies the built files, creates a non-root user (`appuser`), exposes port 3000, and defines a `HEALTHCHECK` against `/api/health`.

Because port 3000 was already occupied on the local machine, host port 8080 is mapped to container port 3000 (`8080:3000`). I first built `student-management-system:1.0` and tested it as a standalone container (`docker run -d --name sms-standalone -p 8080:3000 student-management-system:1.0`). Next, I configured `docker-compose.yml` to run two services on a shared bridge network (`sms-network`): `db` (`postgres:16-alpine` with a named volume `sms_pgdata` and healthcheck) and `app` (which waits until `db` is healthy).

![Figure 9: Docker image list, standalone container run with port mapping 8080:3000, and health check](screenshots/task4-01-docker-build-and-run.png)

![Figure 10: Docker Compose startup, running services, and PostgreSQL-backed health check](screenshots/task4-02-docker-compose.png)

## 6. Task 5: Infrastructure as Code Using Terraform

Terraform (v1.17.3) was installed locally and configured in the `terraform/` directory using the local Docker provider (`kreuzwerker/docker` v3.0.2) instead of a paid cloud service.

The configuration files (`versions.tf`, `variables.tf`, `main.tf`, `outputs.tf`, and `terraform.tfvars`) define five resources:

1. `docker_network.sms_network` (`sms-tf-network`)
2. `docker_volume.sms_db_volume` (`sms-tf-pgdata`)
3. `docker_image.postgres` (`postgres:16-alpine`)
4. `docker_container.postgres` (`sms-tf-postgres`)
5. `docker_container.app` (`sms-tf-web-app`, mapped on port `8081:3000`)

Input parameters such as project prefix, image tags, ports, and database credentials are declared in `variables.tf` and set in `terraform.tfvars`. Five outputs (`network_name`, `volume_name`, `db_container_name`, `app_container_id`, and `app_url`) are defined in `outputs.tf`. All six required commands (`init`, `validate`, `plan`, `apply`, `output`, and `destroy`) were executed in order.

![Figure 11: Terminal output of terraform init, terraform validate, and terraform plan](screenshots/task5-01-terraform-init-validate-plan.png)

![Figure 12: Terminal output of terraform apply, terraform output, and live container check](screenshots/task5-02-terraform-apply-output-verify.png)

![Figure 13: Terminal output of terraform destroy removing all 5 provisioned resources](screenshots/task5-03-terraform-destroy.png)

## 7. Task 6: Configuration Management Using Ansible

The Ansible files are stored in `ansible/` (`inventory.ini`, `playbook.yml`, `ansible.cfg`, and Jinja2 templates in `ansible/templates/`). Since the Ansible control node requires Linux, I ran Ansible 2.16.3 inside an Ubuntu 24.04 controller container connecting over SSH to a separate Ubuntu 24.04 managed node container (`sms-managed-node`), defined in `ansible/Dockerfile.controller` and `ansible/Dockerfile.target`.

The playbook automates the following tasks on `[app_servers]`:

1. Updates the APT cache (`cache_valid_time: 3600`).
2. Installs required packages (`curl`, `git`, `ca-certificates`, `jq`, `nodejs`).
3. Creates the system group and user (`smsapp`).
4. Creates `/opt/student-management-system` along with `config`, `logs`, and `scripts` subdirectories.
5. Renders and deploys `app.env` from `templates/app.env.j2`.
6. Renders and deploys an executable `healthcheck.sh` script from `templates/healthcheck.sh.j2`.
7. Writes `/etc/profile.d/sms-env.sh` with application environment variables.

On the first run, Ansible applied all changes (`ok=9`, `changed=7`, `failed=0`). Running the exact same playbook a second time produced `ok=9`, `changed=0`, `failed=0`, demonstrating idempotency.

![Figure 14: First Ansible playbook run applying initial server configuration (changed=7)](screenshots/task6-01-ansible-run1.png)

![Figure 15: Second Ansible playbook run demonstrating idempotency (changed=0)](screenshots/task6-02-ansible-run2-idempotency.png)

## 8. Task 7: Application Deployment

### 8.1 Initial Deployment (v1.0.0) and Functional Verification

I deployed version `1.0.0` using `docker compose up -d --build` and opened `http://localhost:8080` in a browser. The status badge confirmed the app was connected to PostgreSQL. I then verified all four functions directly in the UI:

1. **View all students:** Confirmed the initial 3 seeded records loaded from PostgreSQL.
2. **Add a student:** Added `Omar Farooq` (`02-131232-099`) via the form and verified the count updated to 4.
3. **Update student information:** Opened the Edit dialog for `Omar Farooq`, updated the name to `Omar Farooq (Honors)`, semester to `8`, and CGPA to `3.95`, and saved.
4. **Delete a student:** Clicked Delete on `Bilal Ahmed Khan`, confirmed in the dialog, and verified the record was removed.

![Figure 16: Running v1.0.0 application displaying seeded students from PostgreSQL](screenshots/task7-01-v1-view-students.png)

![Figure 17: Adding a new student record (Omar Farooq) through the web form](screenshots/task7-02-v1-add-student.png)

![Figure 18: Edit Student modal used to update semester and CGPA](screenshots/task7-03a-v1-edit-modal.png)

![Figure 19: Student list after saving the updated information](screenshots/task7-03b-v1-updated-student.png)

![Figure 20: Delete confirmation dialog before removing a student record](screenshots/task7-04a-v1-delete-modal.png)

![Figure 21: Student list after deleting Bilal Ahmed Khan](screenshots/task7-04b-v1-deleted-student.png)

### 8.2 Updating and Redeploying the Application (v1.1.0)

To demonstrate updating and redeploying the application, I merged `development` (which contained the search bar and department filter from `feature/student-search-filter`) into `main`, updated the image tag in `docker-compose.yml` to `student-management-system:1.1`, and ran `docker compose up -d --build`.

Docker Compose rebuilt and recreated only the `app` container while keeping `sms-postgres-db` and the `sms_pgdata` volume intact. Reloading `http://localhost:8080` showed the updated `v1.1.0` badge, all previously saved records (`Omar Farooq (Honors)` included), and the working search and department filter controls.

![Figure 22: Terminal output of rebuilding and redeploying v1.1.0 with Docker Compose](screenshots/task7-07-v1.1-redeploy-terminal.png)

![Figure 23: Running v1.1.0 application after redeployment with persisted PostgreSQL data](screenshots/task7-05-v1.1-updated-deployment.png)

![Figure 24: Verifying the new live search and department filter feature in v1.1.0](screenshots/task7-06-v1.1-search-filter-demo.png)
