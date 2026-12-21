// Keep vertical scrolling and text selection outside the back gesture.
export const CHAT_BACK_EDGE = 32;
export const CHAT_BACK_SLOP = 12;

export function completesChatBack(dx: number, dy: number, velocityX: number, width: number) {
  'worklet';
  if (dx < 36 || dx < 1.6 * Math.abs(dy) || velocityX < -150) return false;
  return dx >= Math.min(100, width * 0.24) || velocityX >= 650;
}
