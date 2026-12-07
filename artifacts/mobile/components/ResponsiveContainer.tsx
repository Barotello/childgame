import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  children: React.ReactNode;
  /** Content never grows wider than this; extra tablet width becomes margin. */
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
};

/** Centers screen content and caps its width so tablets keep a readable layout. */
export default function ResponsiveContainer({ children, maxWidth = 760, style }: Props) {
  return <View style={[styles.container, { maxWidth }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
});
