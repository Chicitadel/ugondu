/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : client/cmd
 * File           : cli_test.go
 * Version        : 3.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers Ltd
 * Created Date   : 2026-10-18
 * Last Modified  : 2026-10-18
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001
 * - SOC 2
 * - OWASP ASVS
 * - NIST SP 800-53
 *
 * Signatures:
 * - Architecture Authority
 * - Security Authority
 * - Governance Authority
 * - Deployment Authority
 *
 * Copyright (c) 2026 Air Roofers Ltd. All Rights Reserved.
 ******************************************************************************/

package cmd

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"ugondu/client/i18n"
)

func TestGlobalFlagParsingAndJSONEnvelope(t *testing.T) {
	tmpOut, err := os.MkdirTemp("", "ugondu_cli_out_*")
	if err != nil {
		t.Fatalf("MkdirTemp failed: %v", err)
	}
	defer os.RemoveAll(tmpOut)
	outFile := filepath.Join(tmpOut, "envelope.json")

	args := []string{
		"ugondu",
		"policy", "inspect",
		"--target", "aws-prod-eu",
		"--provider", "aws",
		"--region", "eu-central-1",
		"--pack", "least-privilege-pack-v1",
		"--profile", "enterprise-sec",
		"--operation", "op-custom-101",
		"--plan", "plan-custom-202",
		"--timeout", "30s",
		"--json",
		"--output", outFile,
	}

	code, env := ExecuteCommand(args)
	if code != ExitSuccess {
		t.Fatalf("expected ExitSuccess (0), got %d", code)
	}
	if env == nil {
		t.Fatalf("expected non-nil CLIOutputEnvelope")
	}
	if env.Status != "VERIFIED" || env.OperationID != "op-custom-101" || env.PlanID != "plan-custom-202" || env.Target != "aws-prod-eu" {
		t.Errorf("unexpected envelope fields: %+v", env)
	}

	// Verify output file has all required JSON envelope keys
	rawBytes, err := os.ReadFile(outFile)
	if err != nil {
		t.Fatalf("expected output file at %s: %v", outFile, err)
	}
	var parsed map[string]interface{}
	if err := json.Unmarshal(rawBytes, &parsed); err != nil {
		t.Fatalf("failed to unmarshal JSON output envelope: %v", err)
	}
	requiredKeys := []string{
		"status", "operationId", "target", "planId",
		"blockedReasons", "requiredApprovals", "actions",
		"verification", "evidenceRef", "retryable", "exitCode",
	}
	for _, k := range requiredKeys {
		if _, ok := parsed[k]; !ok {
			t.Errorf("missing required JSON envelope key %q in output", k)
		}
	}
}

func TestNonInteractiveApprovalRequiredExitCode5(t *testing.T) {
	// Mutating policy attach in --non-interactive mode without --yes or --force must return ExitApprovalRequired (5)
	code, env := ExecuteCommand([]string{"ugondu", "policy", "attach", "--target", "prod", "--non-interactive", "--json"})
	if code != ExitApprovalRequired {
		t.Fatalf("expected ExitApprovalRequired (5), got %d", code)
	}
	if env == nil || env.Status != "APPROVAL_REQUIRED" || env.ExitCode != ExitApprovalRequired {
		t.Errorf("expected APPROVAL_REQUIRED envelope with exitCode 5, got %+v", env)
	}

	// Passing --yes allows mutating policy attach to succeed with ExitSuccess (0)
	codeYes, envYes := ExecuteCommand([]string{"ugondu", "policy", "attach", "--target", "prod", "--non-interactive", "--yes", "--json"})
	if codeYes != ExitSuccess || envYes.Status != "VERIFIED" {
		t.Errorf("expected ExitSuccess (0) when --yes is passed, got code=%d, status=%s", codeYes, envYes.Status)
	}
}

func TestUPLMCommandSurfaceCompleteness(t *testing.T) {
	policySubcommands := []string{
		"inspect", "list", "show", "attachments", "trust", "boundaries",
		"ownership", "drift", "bootstrap", "apply", "install", "repair",
		"attach", "detach", "replace", "rollback", "verify", "retire", "uninstall",
	}
	for _, sub := range policySubcommands {
		code, env := ExecuteCommand([]string{"ugondu", "policy", sub, "--yes", "--json"})
		if code != ExitSuccess || env == nil {
			t.Errorf("policy %s failed: code=%d", sub, code)
		}
	}

	accessSubcommands := []string{
		"diagnose", "gaps", "bootstrap-options", "bootstrap-plan",
		"approval-status", "resume", "verify",
	}
	for _, sub := range accessSubcommands {
		code, env := ExecuteCommand([]string{"ugondu", "access", sub, "--yes", "--json"})
		if code != ExitSuccess || env == nil {
			t.Errorf("access %s failed: code=%d", sub, code)
		}
	}

	operationSubcommands := []string{"list", "status", "events", "resume", "cancel"}
	for _, sub := range operationSubcommands {
		code, env := ExecuteCommand([]string{"ugondu", "operation", sub, "--yes", "--json"})
		if code != ExitSuccess || env == nil {
			t.Errorf("operation %s failed: code=%d", sub, code)
		}
	}

	otherCommands := [][]string{
		{"ugondu", "capability", "list", "--json"},
		{"ugondu", "capability", "describe", "FETCH_REPOSITORY", "--json"},
		{"ugondu", "capability", "matrix", "--json"},
		{"ugondu", "environment", "list", "--json"},
		{"ugondu", "environment", "inspect", "production", "--json"},
		{"ugondu", "identity", "inspect", "--json"},
		{"ugondu", "provider", "capabilities", "--json"},
		{"ugondu", "providers", "--json"},
		{"ugondu", "models", "--json"},
		{"ugondu", "config", "validate", "--json"},
		{"ugondu", "doctor", "--json"},
		{"ugondu", "plan", "--json"},
		{"ugondu", "plugins", "list", "--json"},
		{"ugondu", "plugins", "verify", "--json"},
		{"ugondu", "evidence", "show", "--json"},
		{"ugondu", "evidence", "export", "--json"},
		{"ugondu", "rollback", "--dry-run", "--json"},
	}

	for _, cmdArgs := range otherCommands {
		code, env := ExecuteCommand(cmdArgs)
		if code != ExitSuccess || env == nil {
			t.Errorf("command %v failed: code=%d", cmdArgs, code)
		}
	}

	// Unsupported capability returns ExitUnsupportedCap (6)
	codeUnsup, _ := ExecuteCommand([]string{"ugondu", "capability", "describe", "NONEXISTENT_CAPABILITY", "--json"})
	if codeUnsup != ExitUnsupportedCap {
		t.Errorf("expected ExitUnsupportedCap (6), got %d", codeUnsup)
	}

	// Unknown command returns ExitInvalidInput (2)
	codeInvalid, _ := ExecuteCommand([]string{"ugondu", "unknown-command-xyz", "--json"})
	if codeInvalid != ExitInvalidInput {
		t.Errorf("expected ExitInvalidInput (2), got %d", codeInvalid)
	}
}

func TestHelpCoversAllCommandsGroupsExamplesAnd12Locales(t *testing.T) {
	defer i18n.SetLocale("en-US")

	supportedLocales := []string{
		"en-US", "fr-FR", "de-DE", "es-ES", "it-IT", "ar-SA",
		"hi-IN", "ja-JP", "ko-KR", "pt-BR", "ru-RU", "zh-CN",
	}
	allCommands := append(SortedValidCommands(), "providers")
	rawHelpTokens := []string{
		"help_section_delivery", "help_section_governance", "help_section_platform",
		"help_section_diagnostics", "help_section_flags", "help_section_examples",
		"cmd_plan_help", "cmd_operation_help", "cmd_cancel_help", "cmd_repair_help",
		"cmd_policy_help", "cmd_access_help", "cmd_identity_help", "cmd_capability_help",
		"cmd_evidence_help", "cmd_environment_help", "cmd_provider_help", "cmd_models_help",
		"cmd_config_help", "cmd_auth_help", "cmd_doctor_help",
	}

	i18n.SetLocale("en-US")
	enHelp := RenderHelp()

	for _, loc := range supportedLocales {
		i18n.SetLocale(loc)
		rendered := RenderHelp()

		if !strings.Contains(rendered, "["+loc+"]") {
			t.Fatalf("expected RenderHelp() for %s to include locale tag [%s]", loc, loc)
		}
		for _, cmdName := range allCommands {
			if !strings.Contains(rendered, cmdName) {
				t.Errorf("RenderHelp() in locale %s omitted valid top-level command %q", loc, cmdName)
			}
		}
		for _, tok := range rawHelpTokens {
			if strings.Contains(rendered, "] "+tok) {
				t.Errorf("RenderHelp() in locale %s left raw untranslated token %q", loc, tok)
			}
		}
		for _, requiredFlagOrExample := range []string{
			"--target", "--provider", "--region", "--format", "--output", "--locale", "--dry-run", "--non-interactive",
			"ugondu plan --target staging", "ugondu policy inspect", "ugondu evidence export",
			"UGONDU_TOKEN", "UGONDU_API_URL", "UGONDU_TARGET_ENV", "UGONDU_LOCALE",
		} {
			if !strings.Contains(rendered, requiredFlagOrExample) {
				t.Errorf("RenderHelp() in locale %s omitted expected flag/example/env %q", loc, requiredFlagOrExample)
			}
		}
		if loc != "en-US" {
			enStripped := strings.ReplaceAll(enHelp, "[en-US] ", "")
			locStripped := strings.ReplaceAll(rendered, "["+loc+"] ", "")
			if locStripped == enStripped {
				t.Errorf("RenderHelp() in locale %s fell back to identical English output", loc)
			}
		}
	}

	codeHelp, envHelp := ExecuteCommand([]string{"ugondu", "--locale", "fr-FR", "--help"})
	if codeHelp != ExitSuccess || envHelp == nil || envHelp.Status != "VERIFIED" {
		t.Fatalf("expected ugondu --locale fr-FR --help to succeed, got code=%d env=%+v", codeHelp, envHelp)
	}
}

func TestParseGlobalFlagsConfigAndEnvPrecedence(t *testing.T) {
	tmpDir := t.TempDir()
	cfgPath := filepath.Join(tmpDir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{"locale":{"autoDetect":true,"fallback":"en-US"},"defaultProvider":"aws","defaultRegion":"eu-west-3","targetEnv":"production"}`), 0600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	t.Setenv("UGONDU_CONFIG_PATH", cfgPath)
	t.Setenv("UGONDU_PROVIDER", "")
	t.Setenv("UGONDU_REGION", "")
	t.Setenv("UGONDU_TARGET_ENV", "")

	// Config defaults apply when env and CLI flags are absent
	opts := ParseGlobalFlags([]string{"ugondu", "status"})
	if opts.Provider != "aws" || opts.Region != "eu-west-3" || opts.Target != "production" {
		t.Fatalf("expected config defaults (aws/eu-west-3/production), got %+v", opts)
	}

	// Environment variables override config defaults
	t.Setenv("UGONDU_PROVIDER", "gcp")
	t.Setenv("UGONDU_REGION", "europe-west1")
	optsEnv := ParseGlobalFlags([]string{"ugondu", "status"})
	if optsEnv.Provider != "gcp" || optsEnv.Region != "europe-west1" {
		t.Fatalf("expected env override (gcp/europe-west1), got %+v", optsEnv)
	}

	// Explicit CLI flags override both env and config
	optsCli := ParseGlobalFlags([]string{"ugondu", "--provider", "azure", "--region", "westeurope", "status"})
	if optsCli.Provider != "azure" || optsCli.Region != "westeurope" {
		t.Fatalf("expected CLI override (azure/westeurope), got %+v", optsCli)
	}
}
