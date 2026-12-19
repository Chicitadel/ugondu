# ==============================================================================
# Project        : Ugondu — Universal Deployment Intelligence Platform
# Module         : Terraform Control-Plane Helm Release Module (CH-17)
# Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
# Organization   : Air Roofers SASU
# Brand Icon     : assets/brand/desktop/app-icon.png (#02438d / #f5ae04)
# ==============================================================================
terraform {
  required_version = ">= 1.5.0"
  required_providers {
    helm = {
      source  = "hashicorp/helm"
      version = ">= 2.12.0"
    }
  }
}

resource "helm_release" "ugondu_control_plane" {
  name             = var.release_name
  repository       = "oci://ghcr.io/chicitadel/ugondu/charts"
  chart            = "ugondu"
  version          = var.chart_version
  namespace        = var.namespace
  create_namespace = true
  atomic           = true
  cleanup_on_fail  = true

  set {
    name  = "global.imageRegistry"
    value = var.image_registry
  }

  set {
    name  = "global.imageTag"
    value = var.image_tag
  }
}
