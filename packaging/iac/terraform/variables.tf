variable "release_name" {
  type        = string
  default     = "ugondu"
  description = "Helm release name for the Ugondu control plane"
}

variable "namespace" {
  type        = string
  default     = "ugondu-system"
  description = "Isolated Kubernetes namespace for Ugondu microservices"
}

variable "chart_version" {
  type        = string
  default     = "1.0.0"
  description = "Immutable Ugondu OCI Helm chart version"
}

variable "image_registry" {
  type        = string
  default     = "ghcr.io/chicitadel/ugondu"
  description = "Canonical signed container registry"
}

variable "image_tag" {
  type        = string
  default     = "1.0.0"
  description = "Immutable Ugondu container image version tag"
}
