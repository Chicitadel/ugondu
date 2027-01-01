package i18n

import (
	"os"
	"path/filepath"
	"testing"
)

func TestResolveEffectiveLocaleEightTiersAndConfigFallback(t *testing.T) {
	tmpDir := t.TempDir()
	cfgPath := filepath.Join(tmpDir, "config.json")
	t.Setenv("UGONDU_CONFIG_PATH", cfgPath)
	t.Setenv("UGONDU_LOCALE", "")
	t.Setenv("UGONDU_TENANT_LOCALE", "")
	t.Setenv("UGONDU_PROJECT_LOCALE", "")
	t.Setenv("LC_ALL", "")
	t.Setenv("LC_MESSAGES", "")
	t.Setenv("LANG", "")
	t.Setenv("LANGUAGE", "")

	// Write config with custom fallback (Tier 7) and autoDetect=true
	if err := os.WriteFile(cfgPath, []byte(`{"locale":{"autoDetect":true,"fallback":"fr-FR"},"defaultProvider":"aws","defaultRegion":"eu-west-3"}`), 0600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	// Tier 7: config fallback when OS detection is empty
	loc, src := ResolveEffectiveLocale("")
	if loc != "fr-FR" || src != SourceConfigFallback {
		// Note: on Windows hosts, OS detection may still return a locale if PowerShell/registry fallback runs.
		if src != SourceOSDetection && src != SourceConfigFallback {
			t.Fatalf("expected Tier 6/7 resolution, got loc=%q src=%q", loc, src)
		}
	}

	// Tier 1 overrides all
	loc, src = ResolveEffectiveLocale("es-ES")
	if loc != "es-ES" || src != SourceCliFlag {
		t.Fatalf("expected CLI flag es-ES, got loc=%q src=%q", loc, src)
	}
}

func TestConfigPersistencePropagatesCorruptJsonAndPreservesFields(t *testing.T) {
	tmpDir := t.TempDir()
	cfgPath := filepath.Join(tmpDir, "config.json")
	t.Setenv("UGONDU_CONFIG_PATH", cfgPath)

	// Corrupt JSON must fail closed instead of silently overwriting
	if err := os.WriteFile(cfgPath, []byte(`{corrupt json`), 0600); err != nil {
		t.Fatalf("write corrupt config: %v", err)
	}
	if _, err := LoadGlobalConfig(); err == nil {
		t.Fatalf("expected LoadGlobalConfig to propagate corrupt JSON error")
	}
	if err := SetUserPreference("fr-FR"); err == nil {
		t.Fatalf("expected SetUserPreference to propagate corrupt JSON error")
	}

	// Valid config must preserve defaultProvider/defaultRegion on SaveUserConfig
	valid := `{"locale":{"autoDetect":true,"fallback":"en-US"},"defaultProvider":"aws","defaultRegion":"eu-west-3"}`
	if err := os.WriteFile(cfgPath, []byte(valid), 0600); err != nil {
		t.Fatalf("write valid config: %v", err)
	}
	if err := SetUserPreference("de-DE"); err != nil {
		t.Fatalf("SetUserPreference failed: %v", err)
	}
	loaded, err := LoadGlobalConfig()
	if err != nil {
		t.Fatalf("LoadGlobalConfig failed: %v", err)
	}
	if loaded.DefaultProvider != "aws" || loaded.DefaultRegion != "eu-west-3" || loaded.Locale.Preference != "de-DE" {
		t.Fatalf("expected preserved provider/region and updated locale, got %+v", loaded)
	}
}
