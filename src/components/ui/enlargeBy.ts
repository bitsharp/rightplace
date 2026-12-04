// Avatar props for "the photo can be enlarged": on a long press where the tap already does something (`action`),
// on a tap where it does nothing. Spread it onto an Avatar next to its `photo`.
export function enlargeBy(
  action: (() => void) | undefined,
): { enlarge: 'tap' } | { enlarge: 'longPress'; onPress: () => void } {
  return action ? { enlarge: 'longPress', onPress: action } : { enlarge: 'tap' };
}
