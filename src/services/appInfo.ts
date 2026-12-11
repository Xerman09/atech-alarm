import * as Application from 'expo-application';
import Constants from 'expo-constants';

export interface AppVersionInfo {
  version: string;
  buildVersion: string;
  applicationId: string;
  githubOwner: string;
  githubRepo: string;
}

export function getAppVersionInfo(): AppVersionInfo {
  const extra = Constants.expoConfig?.extra as
    | { github?: { owner?: string; repo?: string } }
    | undefined;

  return {
    version:
      Application.nativeApplicationVersion ??
      Constants.expoConfig?.version ??
      '1.0.0',
    buildVersion: Application.nativeBuildVersion ?? '1',
    applicationId: Application.applicationId ?? 'com.atech.alarm',
    githubOwner: extra?.github?.owner ?? 'Xerman09',
    githubRepo: extra?.github?.repo ?? 'atech-alarm',
  };
}
