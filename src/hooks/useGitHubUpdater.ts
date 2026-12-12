import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import semver from 'semver';
import { getAppVersionInfo } from '@/services/appInfo';
import { alarmStorage } from '@/services/storage';

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GitHubReleaseResponse {
  tag_name: string;
  name?: string;
  body?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export interface AvailableUpdate {
  version: string;
  tagName: string;
  title: string;
  releaseNotes: string;
  apkUrl: string;
  apkSizeBytes: number;
  isForced: boolean;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'up-to-date'
  | 'error';

export function useGitHubUpdater() {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const downloadResumableRef = useRef<FileSystem.DownloadResumable | null>(null);
  const lastCheckAtRef = useRef<number>(0);

  const checkForUpdates = useCallback(async (manual = false) => {
    // Architectural Constraint #3: Never block an active alarm
    if (alarmStorage.isCurrentlyRinging()) {
      setModalVisible(false);
      return;
    }

    const now = Date.now();
    if (!manual && now - lastCheckAtRef.current < 60_000) {
      return;
    }
    lastCheckAtRef.current = now;

    const { version: currentVersion, githubOwner, githubRepo } = getAppVersionInfo();
    setStatus('checking');
    setErrorMessage(null);

    try {
      const response = await fetch(
        `https://api.github.com/repos/${githubOwner}/${githubRepo}/releases/latest`,
        {
          headers: {
            Accept: 'application/vnd.github+json',
            'Cache-Control': 'no-cache',
          },
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          setStatus('up-to-date');
          return;
        }
        throw new Error(`GitHub API responded with ${response.status}`);
      }

      const release = (await response.json()) as GitHubReleaseResponse;
      const remoteSemver = semver.coerce(release.tag_name);
      const localSemver = semver.coerce(currentVersion);

      if (!remoteSemver || !localSemver || !semver.gt(remoteSemver, localSemver)) {
        setStatus('up-to-date');
        setUpdate(null);
        return;
      }

      const apkAsset = release.assets?.find((asset) =>
        asset.name.toLowerCase().endsWith('.apk')
      );

      if (!apkAsset) {
        setStatus('up-to-date');
        return;
      }

      // Re-check ringing guard right before displaying modal
      if (alarmStorage.isCurrentlyRinging()) {
        setModalVisible(false);
        return;
      }

      const releaseNotes = release.body?.trim() || 'Bug fixes and performance improvements.';
      const isForced = releaseNotes.includes('[FORCE]');

      setUpdate({
        version: remoteSemver.version,
        tagName: release.tag_name,
        title: release.name || `Version ${remoteSemver.version}`,
        releaseNotes: releaseNotes.replaceAll('[FORCE]', '').trim(),
        apkUrl: apkAsset.browser_download_url,
        apkSizeBytes: apkAsset.size ?? 0,
        isForced,
      });
      setStatus('available');
      setModalVisible(true);
    } catch (err) {
      setStatus('error');
      if (manual) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to check for updates.'
        );
      }
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    if (update?.isForced) return;
    setModalVisible(false);
  }, [update]);

  const startDownloadAndInstall = useCallback(async () => {
    if (!update) return;
    if (Platform.OS !== 'android') {
      setErrorMessage('In-app APK installation is only supported on Android devices.');
      return;
    }

    setStatus('downloading');
    setDownloadProgress(0);
    setErrorMessage(null);

    try {
      const targetDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (!targetDir) {
        throw new Error('No writable cache directory available.');
      }

      const localApkPath = `${targetDir}atech-alarm-${update.version}.apk`;

      const downloadResumable = FileSystem.createDownloadResumable(
        update.apkUrl,
        localApkPath,
        {},
        (progress) => {
          if (progress.totalBytesExpectedToWrite > 0) {
            const ratio =
              progress.totalBytesWritten / progress.totalBytesExpectedToWrite;
            setDownloadProgress(Math.min(1, Math.max(0, ratio)));
          }
        }
      );

      downloadResumableRef.current = downloadResumable;
      const result = await downloadResumable.downloadAsync();
      downloadResumableRef.current = null;

      if (!result?.uri) {
        throw new Error('APK download failed.');
      }

      setDownloadProgress(1);
      setStatus('installing');

      const contentUri = await FileSystem.getContentUriAsync(result.uri);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: contentUri,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
        type: 'application/vnd.android.package-archive',
      });

      setStatus('available');
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to download or launch the installer.'
      );
    }
  }, [update]);

  useEffect(() => {
    void checkForUpdates(false);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkForUpdates(false);
      }
    });
    return () => sub.remove();
  }, [checkForUpdates]);

  return {
    status,
    update,
    downloadProgress,
    errorMessage,
    modalVisible,
    checkForUpdates,
    dismissUpdate,
    startDownloadAndInstall,
  };
}
