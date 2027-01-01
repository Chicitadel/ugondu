/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Hosting Control Panels & Extensible Drivers
 * File           : adapters-control-panels.ts
 * Version        : 2.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 Type II / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { BaseUniversalProviderAdapter } from './base-universal-adapter';
import {
  NegotiatedOperationCapability,
  TransportProtocol,
  TransportStepCommand,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalOperationRequest,
} from './universal-execution-contract';

export interface ControlPanelDriverProfile {
  panelId: string;
  displayName: string;
  apiProtocol: string;
  cliTool?: string;
  endpoints: Record<UniversalLifecycleOperation, string>;
}

const CPANEL_UAPI_ENDPOINTS: Record<UniversalLifecycleOperation, string> = {
  discover: '/execute/Variables/get_user_information',
  preflight: '/execute/Quota/get_quota_info',
  provision: '/execute/SubDomain/addsubdomain',
  deploy: '/execute/Fileman/save_file_content',
  verify: '/execute/DomainInfo/single_domain_data',
  repair: '/execute/PassengerApps/restart_application',
  rollback: '/execute/Backup/restore_files',
  cleanup: '/execute/Fileman/empty_trash',
};

const DIRECTADMIN_CMD_ENDPOINTS: Record<UniversalLifecycleOperation, string> = {
  discover: '/CMD_API_SHOW_USER_CONFIG?json=yes',
  preflight: '/CMD_API_SHOW_USER_USAGE?json=yes',
  provision: '/CMD_API_DOMAIN?json=yes',
  deploy: '/CMD_API_FILE_MANAGER?json=yes',
  verify: '/CMD_API_SHOW_DOMAINS?json=yes',
  repair: '/CMD_API_FILE_MANAGER?json=yes',
  rollback: '/CMD_API_SITE_BACKUP?json=yes',
  cleanup: '/CMD_API_FILE_MANAGER?json=yes',
};

const BUILTIN_CONTROL_PANEL_PROFILES: Record<string, ControlPanelDriverProfile> = {
  plesk: {
    panelId: 'plesk',
    displayName: 'Plesk Obsidian / Web Host Edition',
    apiProtocol: 'PLESK_REST_V2',
    cliTool: 'plesk bin',
    endpoints: {
      discover: '/api/v2/server',
      preflight: '/api/v2/domains',
      provision: '/api/v2/domains',
      deploy: '/api/v2/cli/extension/call',
      verify: '/api/v2/domains',
      repair: '/api/v2/cli/repair/call',
      rollback: '/api/v2/cli/pleskrestore/call',
      cleanup: '/api/v2/cli/extension/call',
    },
  },
  cyberpanel: {
    panelId: 'cyberpanel',
    displayName: 'CyberPanel (OpenLiteSpeed / LiteSpeed Enterprise)',
    apiProtocol: 'CYBERPANEL_REST_API_V1',
    cliTool: 'cyberpanel',
    endpoints: {
      discover: '/api/verifyConn',
      preflight: '/api/fetchWebsites',
      provision: '/api/createWebsite',
      deploy: '/api/submitWebsiteStatus',
      verify: '/api/fetchWebsites',
      repair: '/api/submitWebsiteStatus',
      rollback: '/api/submitRestore',
      cleanup: '/api/deleteBackup',
    },
  },
  ispconfig: {
    panelId: 'ispconfig',
    displayName: 'ISPConfig 3 Hosting Control Panel',
    apiProtocol: 'ISPCONFIG_REMOTE_JSON_API',
    endpoints: {
      discover: '/remote/json.php?server_get',
      preflight: '/remote/json.php?sites_web_domain_get',
      provision: '/remote/json.php?sites_web_domain_add',
      deploy: '/remote/json.php?sites_web_domain_update',
      verify: '/remote/json.php?sites_web_domain_get',
      repair: '/remote/json.php?sites_web_domain_update',
      rollback: '/remote/json.php?sites_web_domain_backup_restore',
      cleanup: '/remote/json.php?sites_web_domain_backup_delete',
    },
  },
  hestiacp: {
    panelId: 'hestiacp',
    displayName: 'HestiaCP Hosting Control Panel',
    apiProtocol: 'HESTIACP_REST_AND_V_CLI',
    cliTool: 'v-list-sys-info',
    endpoints: {
      discover: '/api/?cmd=v-list-sys-info',
      preflight: '/api/?cmd=v-list-web-domains',
      provision: '/api/?cmd=v-add-web-domain',
      deploy: '/api/?cmd=v-rebuild-web-domain',
      verify: '/api/?cmd=v-list-web-domain',
      repair: '/api/?cmd=v-rebuild-web-domains',
      rollback: '/api/?cmd=v-restore-user',
      cleanup: '/api/?cmd=v-delete-user-backup',
    },
  },
  cloudpanel: {
    panelId: 'cloudpanel',
    displayName: 'CloudPanel (Nginx / PHP-FPM / Node / Python / MySQL)',
    apiProtocol: 'CLOUDPANEL_HTTPS_AND_CLPCTL',
    cliTool: 'clpctl',
    endpoints: {
      discover: '/api/v1/system/info',
      preflight: '/api/v1/sites',
      provision: '/api/v1/sites/create',
      deploy: '/api/v1/sites/deploy',
      verify: '/api/v1/sites/status',
      repair: '/api/v1/system/permissions/reset',
      rollback: '/api/v1/backups/restore',
      cleanup: '/api/v1/sites/prune-staging',
    },
  },
};

function buildPanelSteps(
  panelName: string,
  endpointPath: string,
  operation: UniversalLifecycleOperation,
  req: UniversalOperationRequest,
  negotiated: NegotiatedOperationCapability
): ReadonlyArray<TransportStepCommand> {
  const transport = negotiated.selectedTransport as TransportProtocol;
  const isFallback = negotiated.mode === 'SECURE_FALLBACK' || transport === 'ssh' || transport === 'package-archive';
  const params: Record<string, unknown> = {
    targetId: req.connection.targetId,
    host: req.connection.host,
    panel: panelName,
    releaseVersion: req.releaseVersion,
    artifactDigestSha256: req.artifactDigestSha256,
    fallbackActive: isFallback,
    ...(operation === 'rollback'
      ? {
          backupId: req.existingBackup?.backupId,
          backupLocation: req.existingBackup?.backupLocation,
          backupDigestSha256: req.existingBackup?.artifactDigestSha256,
        }
      : {}),
  };

  if (isFallback) {
    return [
      {
        stepId: `${panelName}-${operation}-ssh-fallback`,
        transport,
        commandOrEndpoint: `POSIX_SSH_ARCHIVE:${operation}`,
        parameters: {
          ...params,
          workflow: negotiated.fallbackWorkflowId ?? 'ssh-signed-package-atomic-swap',
          disclosure: negotiated.disclosureCode,
        },
        executableSpec: {
          kind: 'posix-release-lifecycle',
          lifecycleAction: operation,
          releaseVersion: req.releaseVersion,
          expectedDigestSha256:
            operation === 'rollback'
              ? req.existingBackup?.artifactDigestSha256 || req.artifactDigestSha256
              : req.artifactDigestSha256,
          backupId: req.existingBackup?.backupId,
          backupLocation: req.existingBackup?.backupLocation,
        },
      },
    ];
  }

  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const method = operation === 'discover' || operation === 'verify' ? 'GET' : 'POST';
  return [
    {
      stepId: `${panelName}-${operation}-api`,
      transport,
      commandOrEndpoint: `${method} ${normalizedPath}`,
      parameters: params,
      executableSpec: {
        kind: 'http-api',
        method,
        path: normalizedPath,
        ...(method === 'GET' ? {} : { body: params }),
        expectedStatuses: [200, 201, 202, 204],
      },
    },
  ];
}

export function createCpanelUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'cpanel',
    displayName: 'cPanel & WHM (Account / Domain / File / Database / SSL / App Operations)',
    defaultOs: 'linux',
    primaryTransport: 'native-api',
    fallbackTransports: ['ssh', 'package-archive'],
    supportedSubProviders: ['cpanel', 'whm', 'cpanel-uapi'],
    supportedWorkloads: ['php-web-app', 'nodejs-passenger', 'python-wsgi', 'static-domain', 'mysql-backed-cms'],
    transactionalRestoreStrategy: 'cpanel-uapi-backup-snapshot-and-docroot-atomic-symlink-restore',
    fallbackWorkflowId: 'cpanel-ssh-signed-archive-docroot-swap',
    fallbackPermission: 'cpanel:ssh:docrootArchiveSwap',
    permissionMap: {
      discover: ['cpanel:uapi:Variables:get_user_information', 'cpanel:uapi:DomainInfo:list_domains'],
      preflight: ['cpanel:uapi:Quota:get_quota_info', 'cpanel:uapi:SSL:installed_hosts'],
      provision: ['cpanel:uapi:SubDomain:addsubdomain', 'cpanel:uapi:Mysql:create_database_and_user', 'cpanel:uapi:SSL:start_autossl_check'],
      deploy: ['cpanel:uapi:Fileman:upload_and_extract_release', 'cpanel:uapi:LangPHP:php_ini_set_user_basic_directives'],
      verify: ['cpanel:uapi:DomainInfo:single_domain_data', 'cpanel:http:verifyTlsAndAppHealth'],
      repair: ['cpanel:uapi:Fileman:restore_permissions', 'cpanel:uapi:PassengerApps:restart_application'],
      rollback: ['cpanel:uapi:Backup:restore_files_and_mysql_snapshot'],
      cleanup: ['cpanel:uapi:Fileman:prune_staging_archives'],
    },
    stepBuilder: (op, req, neg, sub) => buildPanelSteps(sub, CPANEL_UAPI_ENDPOINTS[op], op, req, neg),
  });
}

export function createDirectAdminUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'directadmin',
    displayName: 'DirectAdmin (Account / Domain / File / Database / SSL / App Operations)',
    defaultOs: 'linux',
    primaryTransport: 'native-api',
    fallbackTransports: ['ssh', 'package-archive'],
    supportedSubProviders: ['directadmin', 'directadmin-reseller', 'directadmin-user'],
    supportedWorkloads: ['php-fpm-domain', 'nodejs-openlitespeed', 'static-site', 'mariadb-webapp'],
    transactionalRestoreStrategy: 'directadmin-cmd-api-domain-backup-and-atomic-public-html-restore',
    fallbackWorkflowId: 'directadmin-ssh-signed-archive-docroot-swap',
    fallbackPermission: 'directadmin:ssh:docrootArchiveSwap',
    permissionMap: {
      discover: ['directadmin:CMD_API_SHOW_USER_CONFIG', 'directadmin:CMD_API_SHOW_DOMAINS'],
      preflight: ['directadmin:CMD_API_SHOW_USER_USAGE', 'directadmin:CMD_API_SSL_STATUS'],
      provision: ['directadmin:CMD_API_DOMAIN', 'directadmin:CMD_API_DATABASES', 'directadmin:CMD_API_SSL_LETSENCRYPT'],
      deploy: ['directadmin:CMD_API_FILE_MANAGER_EXTRACT_AND_SWAP'],
      verify: ['directadmin:CMD_API_DOMAIN_POINTER_AND_HTTP_VERIFY'],
      repair: ['directadmin:CMD_API_FILE_MANAGER_RESET_PERMS'],
      rollback: ['directadmin:CMD_API_SITE_BACKUP_RESTORE'],
      cleanup: ['directadmin:CMD_API_FILE_MANAGER_CLEAN_STAGING'],
    },
    stepBuilder: (op, req, neg, sub) => buildPanelSteps(sub, DIRECTADMIN_CMD_ENDPOINTS[op], op, req, neg),
  });
}

export class ExtensibleControlPanelsUniversalAdapter extends BaseUniversalProviderAdapter {
  private readonly customProfiles = new Map<string, ControlPanelDriverProfile>();

  constructor() {
    super({
      familyId: 'control-panels',
      displayName: 'Extensible Hosting Control Panels (Plesk, CyberPanel, ISPConfig, HestiaCP, CloudPanel)',
      defaultOs: 'linux',
      primaryTransport: 'native-api',
      fallbackTransports: ['ssh', 'package-archive'],
      supportedSubProviders: Object.keys(BUILTIN_CONTROL_PANEL_PROFILES),
      supportedWorkloads: ['web-domain', 'php-fpm-site', 'reverse-proxy-app', 'managed-database', 'letsencrypt-tls'],
      transactionalRestoreStrategy: 'panel-domain-backup-and-atomic-release-directory-rollback',
      fallbackWorkflowId: 'panel-restricted-ssh-signed-package-swap',
      fallbackPermission: 'control-panels:ssh:packageFallback',
      permissionMap: {
        discover: ['control-panels:api:discoverServerAndDomains'],
        preflight: ['control-panels:api:checkQuotaAndSslReadiness'],
        provision: ['control-panels:api:provisionDomainDatabaseAndSsl'],
        deploy: ['control-panels:api:deployApplicationRelease'],
        verify: ['control-panels:api:verifyDomainTlsAndAppHealth'],
        repair: ['control-panels:api:repairVhostAndPermissions'],
        rollback: ['control-panels:api:restoreDomainBackupSnapshot'],
        cleanup: ['control-panels:api:pruneStagingArtifacts'],
      },
      stepBuilder: (op, req, neg, sub) => {
        const profile = this.getPanelProfile(sub);
        return buildPanelSteps(profile.panelId, profile.endpoints[op], op, req, neg);
      },
    });
    for (const [id, profile] of Object.entries(BUILTIN_CONTROL_PANEL_PROFILES)) {
      this.customProfiles.set(id, profile);
    }
  }

  public registerControlPanelProfile(profile: ControlPanelDriverProfile): void {
    const id = String(profile.panelId || '').trim().toLowerCase();
    if (!id) {
      throw new UniversalExecutionError('UGONDU_CONTROL_PANEL_ID_REQUIRED');
    }
    for (const op of ['discover', 'preflight', 'provision', 'deploy', 'verify', 'repair', 'rollback', 'cleanup'] as const) {
      if (!profile.endpoints?.[op]) {
        throw new UniversalExecutionError('UGONDU_CONTROL_PANEL_ENDPOINT_MISSING', { panelId: id, operation: op });
      }
    }
    this.customProfiles.set(id, { ...profile, panelId: id });
  }

  public listControlPanelProfiles(): ControlPanelDriverProfile[] {
    return Array.from(this.customProfiles.values());
  }

  public getPanelProfile(panelId: string): ControlPanelDriverProfile {
    const norm = String(panelId || '').trim().toLowerCase();
    const found = this.customProfiles.get(norm);
    if (!found) {
      throw new UniversalExecutionError('UGONDU_SUBPROVIDER_UNSUPPORTED', {
        familyId: this.familyId,
        requestedSubProvider: norm,
        supportedSubProviders: this.listRegisteredPanelIds(),
      });
    }
    return found;
  }

  public listRegisteredPanelIds(): string[] {
    return Array.from(this.customProfiles.keys());
  }

  protected override resolveSubProvider(conn: UniversalConnectionContext): string {
    const raw = (conn.subProvider || 'plesk').trim().toLowerCase();
    if (!this.customProfiles.has(raw)) {
      throw new UniversalExecutionError('UGONDU_SUBPROVIDER_UNSUPPORTED', {
        familyId: this.familyId,
        requestedSubProvider: raw,
        supportedSubProviders: this.listRegisteredPanelIds(),
      });
    }
    return raw;
  }
}
