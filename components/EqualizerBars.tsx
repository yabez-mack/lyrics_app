import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

// Each bar bounces between its own heights at its own speed, so together they look like a live equalizer.
const BARS = [
  { lo: 0.25, hi: 1.0, a: 420, b: 300 },
  { lo: 0.35, hi: 0.7, a: 310, b: 460 },
  { lo: 0.2, hi: 0.95, a: 520, b: 340 },
  { lo: 0.4, hi: 0.8, a: 360, b: 500 },
];

function Bar({ playing, color, size, lo, hi, a, b }: { playing: boolean; color: string; size: number } & (typeof BARS)[number]) {
  const h = useSharedValue(lo);
  useEffect(() => {
    cancelAnimation(h);
    if (playing) {
      h.value = withRepeat(
        withSequence(
          withTiming(hi, { duration: a, easing: Easing.inOut(Easing.quad) }),
          withTiming(lo, { duration: b, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
    } else {
      h.value = withTiming(0.3, { duration: 200 }); // rests as short bars when paused
    }
  }, [playing, h, lo, hi, a, b]);
  const style = useAnimatedStyle(() => ({ height: Math.max(3, h.value * size) }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, style]} />;
}

export function EqualizerBars({ playing, color = "#fff", size = 18 }: { playing: boolean; color?: string; size?: number }) {
  return (
    <View style={[styles.wrap, { height: size }]}>
      {BARS.map((bar, i) => (
        <Bar key={i} playing={playing} color={color} size={size} {...bar} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "flex-end", gap: 2.5 },
  bar: { width: 3.5, borderRadius: 2 },
});
