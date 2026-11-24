import { useWindowDimensions } from "react-native";

/**
 * Window metrics for layout decisions. Use it instead of `Dimensions.get`
 * captured at module load, so rotation and window resizes are reflected.
 *
 * - `isSmallScreen`: compact phones (iPhone SE class, small Androids).
 * - `isLargeScreen`: tall/wide phones where fixed design paddings can drift.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return {
    width,
    height,
    isSmallScreen: height < 700 || width < 360,
    isLargeScreen: height >= 860 || width >= 430,
  };
}
