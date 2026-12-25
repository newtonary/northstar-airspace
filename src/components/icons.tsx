/** Top-view aircraft silhouettes on a 64-unit box, nose up. */
export const SHAPES: Record<string, string> = {
  narrow: 'M32 3c2 0 3.200 3.500 3.200 8.500V23L61 39.500v4.300L35.200 36.500v13.300l7.300 5.600v3.400L32 56l-10.500 2.800v-3.400l7.300-5.600V36.500L3 43.800v-4.300L28.800 23V11.500C28.800 6.500 30 3 32 3zM19.500 24.500h3.800V32h-3.800zM40.700 24.500h3.800V32h-3.800z',
  wide: 'M32 1c2.700 0 4.200 4 4.200 10v10.500L63 41v4.500l-26.800-9.300v13L45 56v3.600L32 56.500l-13 3.100V56l8.800-6.800v-13L1 45.500V41l26.800-19.500V11C27.800 5 29.300 1 32 1zM16.500 24.500h5V34h-5zM42.500 24.500h5V34h-5z',
  regional: 'M32 5c1.700 0 2.700 3 2.700 8v12L56 38v4l-21.300-5v10l2.300-1.500h4v7h-3l-3.300-1.500v3.500l6.300 3v3L32 58l-9-.5v0-3l6.300-3V48L26 49.500h-3v-7h4l2.300 1.500V37L8 42v-4l21.300-13V13c0-5 1-8 2.700-8z',
  prop: 'M32 5c1.800 0 2.900 3 2.900 7.500V24H62v5.500l-27.100 3V50l8.100 4v3.500L32 56l-11 1.500V54l8.100-4V32.500L2 29.500V24h27.100V12.500C29.100 8 30.200 5 32 5zM15.500 17.500h1.600V24h3v12h-7.500V24h2.900zM11 16.500h11v1.600H11zM46.900 17.500h1.600V24h2.900v12h-7.500V24h3zM42 16.500h11v1.600H42z',
  light: 'M32 9c1.700 0 2.800 1.700 3 5h1.500v2H35.300l.4 6H60v7l-24.300 2L34 49h9v5l-11 1.500L21 54v-5h9l-1.700-18L4 29v-7h24.300l.4-6H27.500v-2H29c.2-3.300 1.300-5 3-5z',
  heli: 'M32 12c4.500 0 6.500 4 6.500 10 0 5-1.500 9.500-4 11.500V50H38v3h-3.500v4h-5v-4H26v-3h3.500V33.500c-2.500-2-4-6.500-4-11.500 0-6 2-10 6.500-10zM9 4.500 32 20 55 4.500 57 7 36 22.500 57 38l-2 2.500L32 25 9 40.500 7 38l21-15.500L7 7z',
}
export type Shape = keyof typeof SHAPES
export function shapeFor(type: string, category?: string): Shape {
  if (category === 'A7' || /^(EC|AS[36]|B06|B407|B429|B412|R22|R44|R66|A139|S76|H1[2-7]|B105)/.test(type)) return 'heli'
  if (/^(B7[4678]|A3[3458]|A30|A31|MD11|IL|C17)/.test(type)) return 'wide'
  if (/^(DH8|AT[47]|SF34|B190|D228|C130|BE[29]|PC12|SW4|JS|E120|Q4)/.test(type)) return 'prop'
  if (/^(CRJ|E1[34]|E45|GL|C[256]|CL|LJ|F9|FA|H25|GALX|ASTR|E5|E35|BE40|PC24|HDJT|G[1-6L]|MD[89]|B71)/.test(type) && !/^C(1|2[0-1])/.test(type)) return 'regional'
  if (/^(B3|B73|A2|A31|A32|BCS|E1[79]|E75|E29|A19)/.test(type)) return 'narrow'
  if (category === 'A1' || /^(C1|C2|P|SR|DA|BE3|BE5|BE6|M20|RV|AA|DV|GLID|A2[0-9]$)/.test(type)) return 'light'
  if (category === 'A5') return 'wide'
  return category === 'A2' ? 'regional' : type ? 'light' : 'narrow'
}
