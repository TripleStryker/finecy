import { Platform } from 'react-native';

export const Inter400 = Platform.select({
  android: 'Inter_400Regular',
  ios: 'Inter-Regular',
  default: 'Inter-Regular',
});

export const Inter600 = Platform.select({
  android: 'Inter_600SemiBold',
  ios: 'Inter-SemiBold',
  default: 'Inter-SemiBold',
});

export const Inter700 = Platform.select({
  android: 'Inter_700Bold',
  ios: 'Inter-Bold',
  default: 'Inter-Bold',
});

/** For the finecy wordmark and page titles. */
export const Serif = Platform.select({
  android: 'SourceSerif4_400Regular',
  ios: 'SourceSerif4-Regular',
  default: 'SourceSerif4-Regular',
});

export default {
  Inter400,
  Inter600,
  Inter700,
  Serif,
};
