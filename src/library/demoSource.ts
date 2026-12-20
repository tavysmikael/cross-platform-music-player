import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
export const originalDemoUri: string = Platform.OS === 'web' ? '/audio/entre-luzes.wav' : Asset.fromModule(require('../../public/audio/entre-luzes.wav')).uri;
