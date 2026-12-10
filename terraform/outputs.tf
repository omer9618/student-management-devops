output "network_name" {
  description = "Name of the Docker bridge network created by Terraform"
  value       = docker_network.sms_network.name
}

output "volume_name" {
  description = "Name of the persistent PostgreSQL volume"
  value       = docker_volume.sms_db_volume.name
}

output "db_container_name" {
  description = "Provisioned PostgreSQL container name"
  value       = docker_container.postgres.name
}

output "app_container_id" {
  description = "ID of the provisioned Student Management System container"
  value       = docker_container.app.id
}

output "app_url" {
  description = "Local URL to access the Terraform-provisioned application"
  value       = "http://localhost:${var.app_external_port}"
}
