export const colors = {
  maroon: "#262626",
  maroonDark: "#171719",
  gold: "#F2C14E",
  goldBorder: "#D9A929",
  blush: "#F8E9E9",
  charcoal: "#262626",
  surface: "#F5F2F1",
  border: "#D9D1CE",
  muted: "#817B78",
  text: "#292524",
  white: "#FFFFFF",
  pinOrange: "#E88935",
  pinPink: "#D65E7A",
  red: "#B3261E",
  green: "#2F8F57",

};



export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Work Sans_600SemiBold",
  bold: "Work Sans_800Bold",
  workSansBold: "WorkSans_700Bold",
  nunitoRegular: "NunitoSans_400Regular",
  nunitoSemibold: "NunitoSans_600SemiBold",
};

export const gradients = {
  callButtons: {
    colors: ["#FF8C00", "#CC4100", "#995400"] as const,
    locations: [0, 0.5, 1] as const,
    start: { x: 0.3, y: 0 },
    end: { x: 0.7, y: 1 },
  },

  callButton911: {
    colors: ["#171719", "#621119", "#870e18", "#ac0b18"] as const,
    locations: [0, 0.5, 1] as const,
    start: { x: 0.3, y: 0 },
    end: { x: 0.7, y: 1 },
  }
} as const;