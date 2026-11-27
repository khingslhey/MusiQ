/**
 * MUSIQ Native Android & React Native / Expo Architecture Bridge
 * ---------------------------------------------------------------------------
 * Defines platform-agnostic contracts so the web application's local audio
 * player, media-session controls, background playback, and EQ preferences map
 * cleanly to future React Native + Expo native modules:
 *   - expo-media-library / Android MediaStore ContentResolver
 *   - react-native-track-player (ExoPlayer Foreground Service + Lock-Screen)
 *   - android.media.audiofx.Equalizer
 */

export interface NativeMediaStoreTrack {
  mediaStoreId: string;
  contentUri: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  mimeType: string;
  artworkUri?: string;
  dateAddedSec: number;
}

export interface AndroidBridgeCapabilities {
  platform: 'web' | 'android-expo';
  supportsAutoFolderScan: boolean;
  supportsLockScreenWidget: boolean;
  supportsHardwareBluetoothKeyEvents: boolean;
  supportsBackgroundBatteryExemptionPrompt: boolean;
  supportsSystemEqualizerSession: boolean;
}

export function getRuntimeCapabilities(): AndroidBridgeCapabilities {
  const isReactNativeWebView =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).ReactNativeWebView);

  return {
    platform: isReactNativeWebView ? 'android-expo' : 'web',
    supportsAutoFolderScan: isReactNativeWebView,
    supportsLockScreenWidget: isReactNativeWebView,
    supportsHardwareBluetoothKeyEvents: isReactNativeWebView || (typeof navigator !== 'undefined' && 'mediaSession' in navigator),
    supportsBackgroundBatteryExemptionPrompt: isReactNativeWebView,
    supportsSystemEqualizerSession: isReactNativeWebView,
  };
}

export const ANDROID_NATIVE_ROADMAP = [
  {
    feature: 'Automatic Device Folder & MediaStore Scan',
    webBehavior: 'User selects files or folders via browser File / webkitdirectory API (browser security prevents silent full-phone scanning).',
    androidTarget: 'expo-media-library + READ_MEDIA_AUDIO permission with MediaStore query.',
  },
  {
    feature: 'Background Service & Lock-Screen Controls',
    webBehavior: 'Media Session API active while browser tab remains open and audio focus is permitted.',
    androidTarget: 'ExoPlayer Foreground MediaBrowserService + Android MediaStyle Notification + Home-Screen Widget.',
  },
  {
    feature: 'Battery Optimization Guidance',
    webBehavior: 'Informational status; browser tabs may sleep under OS power saving.',
    androidTarget: 'ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS intent prompt on Android.',
  },
  {
    feature: 'Audio Equalizer',
    webBehavior: 'Live 5-band Web Audio API BiquadFilterNode DSP chain on web.',
    androidTarget: 'Native android.media.audiofx.Equalizer bound to ExoPlayer audioSessionId.',
  },
];
