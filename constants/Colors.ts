/**
 * Christian Lyrics palette, taken from the app logo:
 * deep navy (the dove), chat-style green mixed with olive (the branch) and warm cream (the background).
 */
export const Palette = {
  navy: "#122437",
  navyDeep: "#0B1522",
  green: "#40764C",
  greenLight: "#72B782",
  cream: "#FCFCF7",
  white: "#FFFFFF",
  slate: "#4B5B6B",
  mist: "#9FB0BF",
  sage: "#D6EBDD",
};

export type ThemeColors = {
  text: string;
  background: string;
  tint: string;
  icon: string;
  tabIconDefault: string;
  tabIconSelected: string;
  safe_area: string;
  search_contanier: string;
  search_contanier_text: string;
  secondary_text: string;
  card: string;
  search_box: string;
  border: string;
  button: string;
};

export type ThemeId = "default" | "christmas";

export const THEME_META: Record<
  ThemeId,
  { name: string; tagline: string; emoji: string; swatches: [string, string, string] }
> = {
  default: {
    name: "Default",
    tagline: "Songs of faith, anywhere",
    emoji: "🕊️",
    swatches: ["#122437", "#40764C", "#FCFCF7"],
  },
  christmas: {
    name: "Christmas",
    tagline: "Joy to the world",
    emoji: "🎄",
    swatches: ["#B3202A", "#12623D", "#F4C95D"],
  },
};

const defaultTheme: Record<"light" | "dark", ThemeColors> = {
  light: {
    text: Palette.navy,
    background: Palette.cream,
    tint: Palette.green,
    icon: Palette.slate,
    tabIconDefault: Palette.slate,
    tabIconSelected: Palette.green,
    safe_area: Palette.cream,
    search_contanier: Palette.white,
    search_contanier_text: Palette.navy,
    secondary_text: Palette.slate,
    card: Palette.white,
    search_box: Palette.white,
    border: Palette.sage,
    button: Palette.green,
  },
  dark: {
    text: "#F2F5F0",
    background: Palette.navyDeep,
    tint: Palette.greenLight,
    icon: Palette.mist,
    tabIconDefault: Palette.mist,
    tabIconSelected: Palette.greenLight,
    safe_area: Palette.navyDeep,
    search_contanier: Palette.navy,
    search_contanier_text: "#F2F5F0",
    secondary_text: Palette.mist,
    card: Palette.navy,
    search_box: Palette.navy,
    border: "#1E3550",
    button: Palette.green,
  },
};

// Christmas: rich emerald and holly red with gold, on snowy white / a deep emerald night.
const christmasTheme: Record<"light" | "dark", ThemeColors> = {
  light: {
    text: "#0D2016",
    background: "#FAFDF8",
    tint: "#12623D",
    icon: "#40604D",
    tabIconDefault: "#40604D",
    tabIconSelected: "#12623D",
    safe_area: "#FAFDF8",
    search_contanier: "#FFFFFF",
    search_contanier_text: "#0D2016",
    secondary_text: "#40604D",
    card: "#FFFFFF",
    search_box: "#FFFFFF",
    border: "#D5EADB",
    button: "#B3202A",
  },
  dark: {
    text: "#FBF6EA",
    background: "#041A12",
    tint: "#F4C95D",
    icon: "#9CCBAF",
    tabIconDefault: "#9CCBAF",
    tabIconSelected: "#F4C95D",
    safe_area: "#041A12",
    search_contanier: "#0A2E20",
    search_contanier_text: "#FBF6EA",
    secondary_text: "#9CCBAF",
    card: "#0A2E20",
    search_box: "#0A2E20",
    border: "#164A34",
    button: "#C62F3B",
  },
};

export const Themes: Record<ThemeId, Record<"light" | "dark", ThemeColors>> = {
  default: defaultTheme,
  christmas: christmasTheme,
};

/** The default theme (kept for places that don't follow the chosen theme). */
export const Colors = {
  ...defaultTheme,
  unique: {
    text: Palette.navy,
    background: Palette.white,
    floating: Palette.green,
    secondary_text: Palette.mist,
    slider: Palette.sage,
  },
};
