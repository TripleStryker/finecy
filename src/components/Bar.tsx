import { View } from 'react-native';

type BarProps = {
  /** How full it is, from 0 to 1. Values outside that are cut off. */
  share: number;
  color: string;
  track: string;
};

export default function Bar({ share, color, track }: BarProps) {
  const filled = Math.min(1, Math.max(0, share));

  return (
    <View style={{ height: 4, borderRadius: 2, backgroundColor: track }}>
      <View
        style={{
          width: `${filled * 100}%`,
          height: 4,
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
