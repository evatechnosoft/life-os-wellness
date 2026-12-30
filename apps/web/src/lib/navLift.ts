/** Kosedeki dugme (`top`..`bottom`, ekran px) yazi kutusunun ustune denk gelirse kac px yukari kayar. */
export function navLift(button: { top: number; bottom: number }, box: { top: number; bottom: number } | undefined, gap = 10): number {
  if (box === undefined || box.top >= button.bottom + gap || box.bottom <= button.top - gap) return 0
  return Math.max(0, button.bottom - box.top + gap)
}
