import { useWindowDimensions } from 'react-native';

/** Shortest side above this is treated as a tablet (iPad mini is 744pt). */
const TABLET_MIN_SHORT_SIDE = 600;

/**
 * Screen-size helpers so layouts grow on tablets instead of stretching a
 * phone layout. `scale` enlarges touch targets and type on big screens.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const shortSide = Math.min(width, height);
  const isTablet = shortSide >= TABLET_MIN_SHORT_SIDE;
  const scale = isTablet ? Math.min(1.45, shortSide / 520) : 1;

  return { width, height, isTablet, scale };
}
