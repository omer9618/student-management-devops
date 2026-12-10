# Resource 1: Isolated Docker bridge network
resource "docker_network" "sms_network" {
  name   = "${var.project_name}-network"
  driver = "bridge"

  labels {
    label = "managed_by"
    value = "terraform"
  }
}

# Resource 2: Persistent Docker volume for PostgreSQL data
resource "docker_volume" "sms_db_volume" {
  name = "${var.project_name}-pgdata"

  labels {
    label = "managed_by"
    value = "terraform"
  }
}

# Resource 3: Pull PostgreSQL Docker image
resource "docker_image" "postgres" {
  name         = var.db_image
  keep_locally = true
}

# Resource 4: PostgreSQL database container
resource "docker_container" "postgres" {
  name  = "${var.project_name}-postgres"
  image = docker_image.postgres.image_id

  restart = "unless-stopped"

  env = [
    "POSTGRES_USER=${var.db_user}",
    "POSTGRES_PASSWORD=${var.db_password}",
    "POSTGRES_DB=${var.db_name}",
  ]

  volumes {
    volume_name    = docker_volume.sms_db_volume.name
    container_path = "/var/lib/postgresql/data"
  }

  networks_advanced {
    name = docker_network.sms_network.name
  }

  healthcheck {
    test     = ["CMD-SHELL", "pg_isready -U ${var.db_user} -d ${var.db_name}"]
    interval = "10s"
    timeout  = "5s"
    retries  = 5
  }
}

# Resource 5: Student Management System web application container
resource "docker_container" "app" {
  name  = "${var.project_name}-web-app"
  image = var.app_image

  restart = "unless-stopped"

  depends_on = [docker_container.postgres]

  env = [
    "NODE_ENV=production",
    "PORT=${var.app_internal_port}",
    "DATABASE_URL=postgres://${var.db_user}:${var.db_password}@${docker_container.postgres.name}:5432/${var.db_name}",
    "SEED_DATA=true",
  ]

  ports {
    internal = var.app_internal_port
    external = var.app_external_port
  }

  networks_advanced {
    name = docker_network.sms_network.name
  }
}
