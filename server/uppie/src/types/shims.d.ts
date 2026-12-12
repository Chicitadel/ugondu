declare module '@aws-sdk/client-iam' {
  export class IAMClient {
    constructor(config?: any);
    send(command: any): Promise<any>;
  }
  export const AttachRolePolicyCommand: any;
  export const AttachUserPolicyCommand: any;
  export const DetachRolePolicyCommand: any;
  export const DetachUserPolicyCommand: any;
  export const ListPolicyVersionsCommand: any;
  export const CreatePolicyVersionCommand: any;
  export const DeletePolicyVersionCommand: any;
  export const GetPolicyVersionCommand: any;
  export const DeletePolicyCommand: any;
  export const CreatePolicyCommand: any;
  export const GetPolicyCommand: any;
}

declare module '@azure/arm-authorization' {
  export class AuthorizationManagementClient {
    constructor(credentials?: any, subscriptionId?: any);
    roleAssignments: any;
    roleDefinitions: any;
  }
}

declare module '@azure/identity' {
  export class DefaultAzureCredential {
    constructor();
  }
}

declare module '@google-cloud/resource-manager';
declare module '@google-cloud/iam';
declare module '@google-cloud/policy-troubleshooter';

declare module '@kubernetes/client-node' {
  export class KubeConfig {
    loadFromDefault(): void;
    makeApiClient<T>(apiClientClass: new () => T): T;
  }
  export class RbacAuthorizationV1Api {
    createClusterRole(param: any): Promise<any>;
    deleteClusterRole(param: any): Promise<any>;
    listClusterRole(param?: any): Promise<any>;
    readClusterRole(param: any): Promise<any>;
    replaceClusterRole(param: any, body?: any): Promise<any>;
    listClusterRoleBinding(param?: any): Promise<any>;
    createClusterRoleBinding(param: any): Promise<any>;
    deleteClusterRoleBinding(param: any): Promise<any>;
  }
  export class AuthorizationV1Api {
    createSubjectAccessReview(param: any): Promise<any>;
  }
  export interface V1ClusterRole {
    apiVersion?: string;
    kind?: string;
    metadata?: any;
    rules?: any[];
  }
  export interface V1ClusterRoleBinding {
    apiVersion?: string;
    kind?: string;
    metadata?: any;
    roleRef?: any;
    subjects?: any[];
  }
  export interface V1PolicyRule {
    apiGroups?: string[];
    resources?: string[];
    verbs?: string[];
  }
}
