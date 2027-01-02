import {
  buildUanNotificationBundle,
  CANONICAL_QUALIFICATION_STAGES,
  deriveAuthoritativeSupportMatrix,
  evaluateClientUpdatePolicy,
  getCentralizedEditionPricingMatrix,
  getPlainLanguageChangelogHighlights,
  getRelatedAirRoofersProducts,
} from '../release-governance';

describe('Centralized Release Governance, Updater, UAN, Pricing & 5-Stage Universal Discovery', () => {
  it('enforces mandatory update below minimumSupportedVersion and critical enforcement flag', () => {
    const outdated = evaluateClientUpdatePolicy({
      installedVersion: '0.9.5',
      minimumSupportedVersion: '1.0.0',
      latestVersion: '1.0.1',
    });
    expect(outdated.action).toBe('MANDATORY_ENFORCED_UPDATE');
    expect(outdated.allowExecution).toBe(false);

    const critical = evaluateClientUpdatePolicy({
      installedVersion: '1.0.0',
      minimumSupportedVersion: '1.0.0',
      latestVersion: '1.0.1',
      securityCriticalEnforcement: true,
    });
    expect(critical.action).toBe('MANDATORY_ENFORCED_UPDATE');
    expect(critical.allowExecution).toBe(false);

    const optionalBg = evaluateClientUpdatePolicy({
      installedVersion: '1.0.0',
      minimumSupportedVersion: '1.0.0',
      latestVersion: '1.0.1',
    });
    expect(optionalBg.action).toBe('PROMPT_BACKGROUND_UPDATE');
    expect(optionalBg.allowExecution).toBe(true);
    expect(optionalBg.requiresUserConsentForBackgroundInstall).toBe(true);

    const current = evaluateClientUpdatePolicy({
      installedVersion: '1.0.1',
      minimumSupportedVersion: '1.0.0',
      latestVersion: '1.0.1',
    });
    expect(current.action).toBe('UP_TO_DATE');
    expect(current.allowExecution).toBe(true);
  });

  it('builds locale-adapted UAN notifications with plain-language changelog hyperlinks', () => {
    const frBundle = buildUanNotificationBundle({
      installedVersion: '1.0.0',
      latestVersion: '1.0.1',
      locale: 'fr-FR',
    });
    expect(frBundle.locale).toBe('fr');
    expect(frBundle.channels.email.highlights.length).toBeGreaterThanOrEqual(4);
    for (const h of frBundle.channels.email.highlights) {
      expect(h.changelogUrl).toMatch(/^https:\/\/ugondu\.airroofers\.eu\/#changelog-/);
    }

    const enHighlights = getPlainLanguageChangelogHighlights('en-US');
    expect(enHighlights.map((h) => h.slug)).toContain('honest-host-support');
  });

  it('derives authoritative 5-stage 13-family matrix from config/qualification/target-matrix.json', () => {
    const matrix = deriveAuthoritativeSupportMatrix();
    expect(matrix.qualificationStages).toEqual(CANONICAL_QUALIFICATION_STAGES);

    const allHostRecords = [
      ...matrix.stages.productionQualified,
      ...matrix.stages.physicallyQualified,
      ...matrix.stages.integrationTested,
      ...matrix.stages.adapterImplemented,
      ...matrix.stages.requiredScope,
    ].filter((r) => r.category === 'host_provider');

    expect(allHostRecords.map((r) => r.id).sort()).toEqual([
      'aws',
      'azure',
      'control-panels',
      'cpanel',
      'directadmin',
      'docker',
      'gcp',
      'kubernetes',
      'linux',
      'macos',
      'on-prem',
      'ssh-vps',
      'windows',
    ]);

    for (const rec of allHostRecords) {
      expect(rec.productScope).toBe('REQUIRED');
    }

    const prodHosts = matrix.stages.productionQualified
      .filter((r) => r.category === 'host_provider')
      .map((r) => r.id);
    expect(prodHosts).toEqual(['aws']);

    const integrationHosts = matrix.stages.integrationTested
      .filter((r) => r.category === 'host_provider')
      .map((r) => r.id)
      .sort();
    expect(integrationHosts).toEqual(['directadmin', 'docker', 'linux', 'ssh-vps', 'windows']);

    const adapterImplementedHosts = matrix.stages.adapterImplemented
      .filter((r) => r.category === 'host_provider')
      .map((r) => r.id)
      .sort();
    expect(adapterImplementedHosts).toEqual([
      'azure',
      'control-panels',
      'cpanel',
      'gcp',
      'kubernetes',
      'macos',
      'on-prem',
    ]);

    const controlPanels = allHostRecords.find((r) => r.id === 'control-panels');
    expect(controlPanels?.subProviders).toEqual(
      expect.arrayContaining(['plesk', 'cyberpanel', 'ispconfig', 'hestiacp', 'cloudpanel'])
    );
    expect(controlPanels?.secureFallbackWorkflow).toBe('panel-restricted-ssh-signed-package-swap');
  });

  it('adapts plain-language UAN notifications and changelog across all 12 supported locales', () => {
    const locales = ['en', 'fr', 'de', 'es', 'it', 'ar', 'pt', 'nl', 'ja', 'ko', 'zh', 'hi'];
    const enTitle = getPlainLanguageChangelogHighlights('en')[0].title;
    for (const loc of locales) {
      const bundle = buildUanNotificationBundle({
        installedVersion: '1.0.0',
        latestVersion: '1.0.1',
        locale: loc,
      });
      expect(bundle.locale).toBe(loc);
      expect(bundle.channels.email.highlights.length).toBeGreaterThanOrEqual(4);
      if (loc !== 'en') {
        expect(bundle.channels.email.highlights[0].title).not.toBe(enTitle);
      }
    }
  });

  it('provides zero-hardcoded-price canonical 5-edition metadata and public related Air Roofers discovery without internal billing/licensing leaks', () => {
    const editions = getCentralizedEditionPricingMatrix();
    expect(editions.map((e) => e.editionId)).toEqual(['community', 'professional', 'business', 'enterprise', 'sovereign']);
    const editionsRaw = JSON.stringify(editions);
    expect(editionsRaw).not.toMatch(/billing\.airroofers\.eu|license\.airroofers\.eu|admin\.airroofers\.eu|aerobill|mandatag|referencePriceEur/i);
    for (const ed of editions) {
      expect(ed.priceSource).toBe('server-authoritative');
      expect(ed.pricingEndpoint).toBe('https://ugondu.airroofers.eu/api/pricing.php');
      expect(ed.checkoutEndpoint).toContain('https://ugondu.airroofers.eu/api/checkout.php?edition=');
      expect(ed.preventDuplicateActiveSubscription).toBe(true);
      expect(ed.activeSubscriberPolicy).toBe('EXTEND_OR_UPGRADE_ONLY');
    }

    const related = getRelatedAirRoofersProducts();
    expect(related.length).toBeGreaterThanOrEqual(6);
    expect(related.map((p) => p.slug)).toEqual(
      expect.arrayContaining(['akpati', 'nein', 'dumcholu', 'wazobiakey', 'azerty-plus', 'ukwuanikey'])
    );
    expect(related.map((p) => p.slug)).not.toContain('ugondu');
    expect(related.map((p) => p.slug)).not.toContain('mandatag');
    expect(related.map((p) => p.slug)).not.toContain('aerobill');
    expect(JSON.stringify(related)).not.toMatch(/billing\.airroofers\.eu|license\.airroofers\.eu|aerobill|mandatag/i);
  });
});
