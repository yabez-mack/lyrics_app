import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { SantaHat } from "@/components/SantaHat";
import { Palette } from "@/constants/Colors";
import { useThemeId } from "@/lib/prefs";

const LOGO_SIZE = 200; // keep equal to `imageWidth` of the expo-splash-screen plugin in app.json

/**
 * Continues the native splash screen with a short animation:
 * the dove lifts slightly, the app name fades in, then everything fades away.
 */
export function AnimatedSplash({ onFinish }: { onFinish: () => void }) {
  const [lift] = useState(() => new Animated.Value(0)); // 0 -> 1 : dove rises, title appears
  const [exit] = useState(() => new Animated.Value(0)); // 0 -> 1 : overlay leaves
  const christmas = useThemeId() === "christmas";

  const start = () => {
    // The overlay is now on screen exactly where the native splash was, so hide the native one.
    SplashScreen.hideAsync().catch(() => {});
    Animated.sequence([
      Animated.timing(lift, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(700),
      Animated.timing(exit, {
        toValue: 1,
        duration: 500,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) onFinish();
    });
  };

  useEffect(() => {
    // Safety net: never leave the native splash up if layout does not fire.
    const t = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, []);

  const logoTranslate = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -28] });
  const titleOpacity = lift.interpolate({ inputRange: [0.3, 1], outputRange: [0, 1], extrapolate: "clamp" });
  const titleTranslate = lift.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });
  const overlayOpacity = exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const exitScale = exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.container, { opacity: overlayOpacity }]}
      onLayout={start}
    >
      <Animated.View style={{ transform: [{ scale: exitScale }] }}>
        <Animated.View style={[styles.logo, { transform: [{ translateY: logoTranslate }] }]}>
          <Animated.Image
            source={require("../assets/images/splash-icon.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          {christmas && (
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: titleOpacity }]}>
              <SantaHat size={LOGO_SIZE} />
            </Animated.View>
          )}
        </Animated.View>
        <Animated.View
          style={[styles.titleWrap, { opacity: titleOpacity, transform: [{ translateY: titleTranslate }] }]}
        >
          <Text style={styles.title}>Christian Lyrics</Text>
          <View style={styles.rule} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.cream,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  titleWrap: {
    position: "absolute",
    top: LOGO_SIZE - 10,
    left: -60,
    right: -60,
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "600",
    letterSpacing: 1.5,
    color: Palette.navy,
  },
  rule: {
    marginTop: 10,
    width: 48,
    height: 3,
    borderRadius: 2,
    backgroundColor: Palette.green,
  },
});
