On 5 December 2026 a Porter Dash 8 reached the airspace east of Toronto on a day of strong winds and long delays. For more than half an hour it flew the same shape: eight laps of a narrow racetrack, stepping down from 8,475 to 6,075 ft. You can replay it on the [holding page](/hub/holding).

## Why wait at all

A runway is a queue with one server. If arrivals reach it at a rate $\lambda$ and it can take $\mu$ per hour, the average wait in the simplest queueing model grows as

$$W_q = \frac{\lambda}{\mu(\mu-\lambda)}$$

At 80% of capacity the wait is modest. At 95% it is nearly five times longer. Snow clearing, low visibility or a strong crosswind can cut $\mu$ by a third within minutes, while aircraft already in the air keep coming.

Controllers first absorb the delay with speed control and longer vectors, which are kinder to fuel. In the recorded days here, single 360° turns at 11,000 to 20,000 ft were far more common than true holds. Holding is what remains when the delay is larger than vectors can swallow, or when nobody yet knows how long it will be.

## The shape

A standard hold has right turns, an inbound leg toward a **fix**, and an outbound leg flown by time or distance. The inbound leg lasts one minute at or below 14,000 ft and a minute and a half above.

{{hold}}

Turns are flown at 3° per second or 25° of bank, whichever is gentler. At 220 kt true, 25° of bank gives

$$\omega = \frac{g\tan\phi}{V} = \frac{9.81\times0.466}{113} = 0.0404\ \text{rad/s} = 2.3^\circ/\text{s}$$

so each half-turn takes 78 s and a lap takes a little over four and a half minutes.

## What the wind does

The aircraft flies its racetrack in the air, and the air moves. In a four-minute lap, 40 kt of wind carries the pattern 2.7 nm. Uncorrected, it would drift off its fix. Two corrections bring it back:

- **Drift.** On the outbound leg, apply about *three times* the inbound correction. The turns cannot be corrected, so the outbound leg has to pay for them as well as for itself.
- **Time.** Fly outbound longer into a headwind, or shorter with a tailwind, until the inbound leg comes out right.

Turn off *Wind correction* in the figure to see what happens otherwise.

## Entries

Aircraft reach the fix from any direction. Three entries, chosen by heading, keep all of them inside the protected airspace:

| Entry | When | What |
|---|---|---|
| Direct | Arriving broadly along the inbound course (180° sector) | Turn at the fix and follow the pattern |
| Parallel | Arriving from the pattern side (110° sector) | Fly outbound beside the inbound course, then turn back through the pattern |
| Teardrop | The remaining 70° sector | Fly 30° off the outbound course into the pattern, then turn to intercept |

## The cost

An airliner holds close to its minimum-drag speed, where fuel flow is lowest. Even so, an A320 burns around 40 kg each minute. Before departure crews must load enough for 30 minutes of holding at 1,500 ft above the alternate, on top of trip, contingency and diversion fuel. When the plan says the reserve will be touched, they stop waiting and divert. For Pearson that often means Hamilton, Ottawa or Montréal.

## References

1. Transport Canada, *Aeronautical Information Manual* (TP 14371), RAC 10, "Holding Procedures." [tc.canada.ca](https://tc.canada.ca/en/aviation/publications/transport-canada-aeronautical-information-manual-tc-aim-tp-14371)
2. Federal Aviation Administration, *Instrument Flying Handbook*, FAA-H-8083-15B, ch. 10. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation)
3. R. de Neufville and A. Odoni, *Airport Systems: Planning, Design, and Management*, 2nd ed. New York: McGraw-Hill, 2013.
4. adsb.lol, historical ADS-B data, 5 December 2026, ODbL 1.0. [adsb.lol](https://www.adsb.lol/docs/open-data/historical/)
