import { StyleSheet, View } from "react-native";

/**
 * A Santa hat worn by the whole logo, perched on its top-left corner (Christmas theme).
 * Place it inside a square box of `size` that holds the logo; it is positioned from fractions of that box.
 */
export function SantaHat({ size }: { size: number }) {
  const w = size * 0.4; // cone width
  const h = size * 0.36; // cone height
  const brimH = size * 0.1;
  const pom = size * 0.115;
  const W = w * 1.22;
  const H = pom * 0.5 + h + brimH * 0.5;
  const centerX = size * 0.2; // top-left corner of the logo
  const headTop = size * 0.24; // just above the left wing tip

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: centerX - W / 2,
        top: headTop - H + brimH * 0.45,
        width: W,
        height: H,
        transform: [{ rotate: "-22deg" }],
        transformOrigin: "50% 100%",
      }}
    >
      <View
        style={{
          position: "absolute",
          top: pom * 0.5,
          left: (W - w) / 2,
          width: 0,
          height: 0,
          borderLeftWidth: w / 2,
          borderRightWidth: w / 2,
          borderBottomWidth: h,
          borderLeftColor: "transparent",
          borderRightColor: "transparent",
          borderBottomColor: "#C62F3B",
        }}
      />
      <View style={[styles.white, { bottom: 0, left: 0, width: W, height: brimH, borderRadius: brimH / 2 }]} />
      <View
        style={[styles.white, { top: 0, left: W / 2 - pom / 2, width: pom, height: pom, borderRadius: pom / 2 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  white: { position: "absolute", backgroundColor: "#FFFFFF", borderWidth: 0.75, borderColor: "#D9C3C3" },
});
