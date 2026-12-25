import { expect, it } from 'vitest'
import { offsetLabel, offsetMin, timeIn, torontoAbbr } from '@/lib/zones'
const winter = new Date('2026-12-25T00:05:00Z'), summer = new Date('2027-07-01T04:00:00Z')
it('shows Toronto as EST in winter and EDT in summer', () => {
  expect([timeIn(winter, 'America/Toronto'), torontoAbbr(winter)]).toEqual(['19:05', 'EST'])
  expect([timeIn(summer, 'America/Toronto'), torontoAbbr(summer)]).toEqual(['00:00', 'EDT'])
})
it('handles midnight, half-hour zones and dates that differ', () => {
  expect(timeIn(winter, 'UTC', true)).toBe('00:05:00')
  expect(offsetLabel(offsetMin(winter, 'Asia/Kolkata'))).toBe('UTC+5:30')
  expect(offsetMin(winter, 'Australia/Sydney')).toBe(660)
  expect(offsetLabel(offsetMin(winter, 'America/Halifax'))).toBe('UTC−4')
})
