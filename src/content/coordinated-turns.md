An aircraft turns by leaning. Everything else about a turn follows from one free-body diagram, and because aircraft broadcast their speed and track, the result can be tested against real flights.

## Derivation

Bank the aircraft by $\phi$ and keep it level. Lift now has two jobs:

$$L\cos\phi = mg \qquad\qquad L\sin\phi = \frac{mV^2}{R}$$

Divide the second by the first. Mass and lift cancel:

$$\tan\phi = \frac{V^2}{gR}$$

Three working forms follow.

$$R = \frac{V^2}{g\tan\phi} \qquad \omega = \frac{g\tan\phi}{V} \qquad n = \frac{L}{W} = \frac{1}{\cos\phi}$$

{{turn}}

## Reading the results

**Speed is expensive.** Radius goes with $V^2$. At 25° of bank an aircraft doing 140 kt true turns with a radius of 0.6 nm, and one doing 280 kt needs 2.45 nm. This is why approach controllers slow aircraft before turning them onto final.

**Type does not matter.** There is no wing area or weight in $R$. What differs between aircraft is the speed they must fly.

**Load factor is felt.** At 25° passengers weigh 10% more. At 45° it would be 41%, which is why airliners rarely go beyond 30°.

**Stall speed rises.** Lift must grow by $n$, so $V_s$ grows by $\sqrt n$: 5% at 25° and 41% at 60°.

## Rate one

Instrument flying likes a **standard rate** turn of 3° per second, a full circle in two minutes. The bank needed is

$$\phi = \tan^{-1}\frac{V\omega}{g}$$

At 120 kt that is 18°. At 250 kt it would be 34°, so airliners use 25° and accept a slower turn. The pilot's shortcut, a tenth of the speed in knots plus seven, gives 19° at 120 kt.

## Checking it on real aircraft

Northstar receives ground speed and track, not bank. It fits a line through the track over about 18 seconds, takes the slope as $\omega$, and applies the formula. Some aircraft also send their true roll angle over Mode S. That gives a rare chance to test a textbook equation on airliners in service.

Across thousands of points from recorded Pearson approaches where both were available, the estimate had a root-mean-square error of about 3.7° and almost no bias. Within turns it read about 2° low. The [research page](/research) repeats the comparison in your browser.

Three assumptions explain the difference:

- **Smoothing.** An 18-second window blurs the roll-in and roll-out, so peaks are flattened.
- **Wind.** The formula wants speed and turn rate relative to the air. In a wind the ground track curves differently from the heading.
- **Coordination.** The formula assumes no sideslip. Airliners are close to that nearly all the time.

You can plot estimated and reported bank for individual flights on the [approach page](/hub/approach).

## References

1. Federal Aviation Administration, *Pilot's Handbook of Aeronautical Knowledge*, FAA-H-8083-25C, 2023, ch. 5. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak)
2. J. D. Anderson, *Introduction to Flight*, 8th ed. New York: McGraw-Hill, 2016, §6.17.
3. J. Sun, *The 1090 Megahertz Riddle: A Guide to Decoding Mode S and ADS-B Signals*, 2nd ed. Delft: TU Delft OPEN, 2021. [mode-s.org](https://mode-s.org/1090mhz/)
4. adsb.lol, historical ADS-B data, December 2026, ODbL 1.0. [adsb.lol](https://www.adsb.lol/docs/open-data/historical/)
