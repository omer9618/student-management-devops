variable "project_name" {
  description = "Prefix used for naming provisioned infrastructure resources"
  type        = string
  default     = "sms-tf"
}

variable "app_image" {
  description = "Docker image name and tag for the Student Management System application"
  type        = string
  default     = "student-management-system:1.0"
}

variable "app_external_port" {
  description = "Host port mapped to the web application container"
  type        = number
  default     = 8081
}

variable "app_internal_port" {
  description = "Internal container port exposed by the web application"
  type        = number
  default     = 3000
}

variable "db_image" {
  description = "Docker image for the PostgreSQL database service"
  type        = string
  default     = "postgres:16-alpine"
}

variable "db_name" {
  description = "PostgreSQL database name"
  type        = string
  default     = "student_management_tf"
}

variable "db_user" {
  description = "PostgreSQL database username"
  type        = string
  default     = "sms_tf_user"
}

variable "db_password" {
  description = "PostgreSQL database password"
  type        = string
  sensitive   = true
  default     = "sms_tf_secure_pass"
}
