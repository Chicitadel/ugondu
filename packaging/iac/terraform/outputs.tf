output "release_name" {
  value       = helm_release.ugondu_control_plane.name
  description = "Deployed Ugondu Helm release name"
}

output "namespace" {
  value       = helm_release.ugondu_control_plane.namespace
  description = "Target Kubernetes namespace"
}
