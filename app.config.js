// Merges prior app.json settings and adds iOS Screen Time (Family Controls) setup for Focus.
// Set APPLE_TEAM_ID to your 10-character Apple Developer Team ID before `expo prebuild` / EAS Build.

const base = require('./app.json');

const appleTeamId = process.env.APPLE_TEAM_ID || 'XXXXXXXXXX';
const easProjectId = '70d0fae4-a94a-4c61-9107-ed10d8e428ef';

module.exports = {
  expo: {
    ...base.expo,
    owner: 'saintnico777',
    extra: {
      ...base.expo.extra,
      eas: {
        projectId: easProjectId,
      },
    },
    ios: {
      ...base.expo.ios,
      ...(process.env.APPLE_TEAM_ID?.trim()
        ? { appleTeamId: process.env.APPLE_TEAM_ID.trim() }
        : {}),
      deploymentTarget: '16.0',
      infoPlist: {
        ...base.expo.ios?.infoPlist,
        // Standard HTTPS / OS crypto only — avoids ASC “manual encryption” warning when unset.
        ITSAppUsesNonExemptEncryption: false,
        NSFamilyControlsUsageDescription:
          'Soul Pace uses Apple Screen Time so you can pause distracting apps in the morning until you finish your faith and movement unlock.',
        UIBackgroundModes: [...(base.expo.ios?.infoPlist?.UIBackgroundModes || []), 'audio'].filter(
          (v, i, a) => a.indexOf(v) === i
        ),
      },
      /** Declares required-reason APIs for App Store privacy manifest (ITMS-91053). Merged with SDK manifests. */
      privacyManifests: {
        NSPrivacyTracking: false,
        NSPrivacyAccessedAPITypes: [
          {
            NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
            NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
          },
        ],
      },
    },
    plugins: [
      ...(base.expo.plugins || []),
      [
        'expo-image-picker',
        {
          photosPermission:
            'Soul Pace needs access to your photo library so you can attach images to community posts.',
          cameraPermission:
            'Soul Pace needs camera access if you take a new photo for a community post.',
        },
      ],
      'expo-web-browser',
      ['expo-build-properties', { ios: { deploymentTarget: '16.0' } }],
      [
        'react-native-device-activity',
        {
          appleTeamId,
          appGroup: 'group.com.soulpace.app.deviceactivity',
        },
      ],
    ],
  },
};
