An Airbus A320 crosses the threshold of runway 24L with about 160 megajoules of kinetic energy and fifty feet left to fall. In the next forty seconds nearly all of it has to become heat.

## The stabilised approach

On a 3° path the aircraft loses 318 ft for every nautical mile. The vertical speed needed depends only on ground speed:

$$\dot h = V_g\tan 3^\circ \quad\Rightarrow\quad \dot h\,[\text{ft/min}] \approx 5.3\,V_g\,[\text{kt}]$$

At 140 kt that is about 740 ft/min. Airlines require the aircraft to be **stabilised** by 1,000 ft above the runway in cloud: on speed, on path, configured, with only small corrections. If it is not, the crew goes around.

In the three days of recorded traffic on this site, the median path angle to runway 24L was 3.04° and to runway 05 it was 3.01°. At Billy Bishop the median for runway 26 was 3.62°. You can check any of them on the [approach page](/hub/approach).

{{glide}}

Why bring so much drag along? Flaps, slats and landing gear raise $C_D$ several times over. That keeps the engines above idle, where they respond quickly, and it lets the aircraft fly slowly at a sensible attitude. Approach speed is set at no less than 1.23 times the stall speed in the landing configuration.

## The flare

From about 30 ft the pilot raises the nose by 2° or 3°. The extra angle of attack raises lift above weight for a moment, and the path curves. A vertical speed of 700 ft/min has to become about 150. With a constant extra load $\Delta n$, the time needed is

$$t = \frac{\Delta\dot h}{\Delta n\,g}$$

For $\Delta\dot h = 2.8$ m/s and $\Delta n = 0.08$ it is 3.6 s. The ground helps. Within about half a span of the surface the downwash is restricted, induced drag falls, and the aircraft tends to float.

Certification requires the landing gear to absorb a sink rate of 10 ft/s, or 600 ft/min, at maximum landing weight. A normal touchdown uses a tiny part of that, since energy goes with the square.

{{photo:flaps|Spoilers standing up after touchdown on a 737. They end the lift so the tyres can work.}}

## Stopping

At touchdown the wing is still making lift, so the wheels carry little weight and can provide little friction. Spoilers fix that in under a second. Then three forces share the work:

$$m\frac{dV}{dt} = -\mu\,(W - L) - D - T_{rev}$$

Aerodynamic drag and reverse thrust matter most at high speed, and brakes do most of the work below about 100 kt. Reverse thrust adds the most value on a slippery runway, where $\mu$ is small and the other terms are all that is left.

{{braking}}

The energy is worth working out. For 62 t at 72 m/s,

$$E = \tfrac12 mV^2 = 161\ \text{MJ}$$

If the brakes take 60% of it, each of the four main-wheel brakes absorbs about 24 MJ. That would heat 40 kg of carbon by roughly 400 °C. Brake temperature, not runway length, can decide how soon a short-haul aircraft may leave again.

## Winter

Compacted snow roughly halves the available friction, and wet ice can take away nine-tenths of it. Pearson's response is mechanical: long lines of ploughs, sweepers and blowers that clear one runway while traffic uses another. While the wind holds aircraft to one direction and ploughs hold a runway, arrivals wait. The recorded day of 5 December shows what that looks like from above.

## References

1. Federal Aviation Administration, *Airplane Flying Handbook*, FAA-H-8083-3C, 2021, ch. 9. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook)
2. Flight Safety Foundation, *ALAR Tool Kit*, Briefing Note 7.1, "Stabilized Approach." [flightsafety.org](https://flightsafety.org/toolkits-resources/past-safety-initiatives/approach-and-landing-accident-reduction-alar/)
3. Transport Canada, *Airworthiness Manual*, ch. 525, §525.473 (ground load conditions).
4. J. D. Anderson, *Aircraft Performance and Design*. New York: McGraw-Hill, 1999, ch. 6.
5. adsb.lol, historical ADS-B data, 5, 20 and 22 December 2026, ODbL 1.0. [adsb.lol](https://www.adsb.lol/docs/open-data/historical/)
