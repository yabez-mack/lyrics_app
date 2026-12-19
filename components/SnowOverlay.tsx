import { usePathname } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Animated, Dimensions, Easing, StyleSheet, View } from "react-native";

const FLAKES = 18;

function Flake({ x, size, delay, duration, sway, color }: {
  x: number; size: number; delay: number; duration: number; sway: number; color: string;
}) {
  const height = Dimensions.get("window").height;
  const [fall] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(fall, { toValue: 1, duration, delay, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [fall, duration, delay]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        top: -20,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: fall.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 0.85, 0.85, 0] }),
        transform: [
          { translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
          { translateX: fall.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, sway, 0] }) },
        ],
      }}
    />
  );
}

/** Soft snow drifting over the whole app (Christmas theme). Never blocks touches. */
export function SnowOverlay({ dark }: { dark: boolean }) {
  const pathname = usePathname();
  const flakes = useMemo(() => {
    const width = Dimensions.get("window").width;
    // A fixed spread (no randomness) so every flake differs in position, size, speed and sway.
    const spread = (i: number, salt: number) => {
      const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    return Array.from({ length: FLAKES }, (_, i) => ({
      id: i,
      x: Math.round(((i + spread(i, 1) * 0.8) / FLAKES) * width),
      size: 4 + Math.round(spread(i, 2) * 5),
      delay: Math.round(spread(i, 3) * 7000),
      duration: 7000 + Math.round(spread(i, 4) * 6000),
      sway: (spread(i, 5) - 0.5) * 40,
    }));
  }, []);
  // White snow on the dark pine background; pale blue-grey on the light one so it stays visible.
  const color = dark ? "#FFFFFF" : "#C9DCEB";
  // Keep reading and editing screens clear: snow only falls on the list screens.
  if (pathname === "/single_song" || pathname === "/edit_song") return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flakes.map((f) => (
        <Flake key={f.id} x={f.x} size={f.size} delay={f.delay} duration={f.duration} sway={f.sway} color={color} />
      ))}
    </View>
  );
}
