A wing must carry several times the aircraft's weight, hold most of its fuel, house its flaps, fit an airport gate and slip through the air at Mach 0.85. Almost every one of those demands argues with the others.

## Span against weight

Induced drag at fixed lift and speed falls with the square of span:

$$D_i = \frac{W^2}{\tfrac12\rho V^2\,\pi e\,b^2}$$

It accounts for around 40% of cruise drag, so the aerodynamicist wants a long wing. The structures engineer objects. Bending moment at the root grows with span, and so does the material needed to resist it. For a simplified elliptical load,

$$M_{root} = \frac{L}{2}\cdot\frac{4}{3\pi}\cdot\frac{b}{2} = \frac{L\,b}{3\pi}$$

and the spar caps must supply $M = \sigma A h$, where $h$ is the depth of the wing box. A thin wing is good for high speed, has a small $h$, and needs more metal.

The compromise settles at an aspect ratio of 9 to 11. The 787 reaches 9.6 with a wing that is mostly carbon-fibre composite, stiff and strong for its weight and free of the metal fatigue that would otherwise limit how far it may flex.

{{photo:wing-787|A 787 wing in flight. The upward bend is the load being carried.}}

## The wingtip

Gates are standard. The 737 and A320 families use 36 m stands, so span is capped. A **winglet** gets part of the benefit of span by standing up instead of out. It spreads the shed vorticity over a longer edge, and its own lift, made in the swirling flow, points slightly forward. Typical savings are 3 to 5% on longer flights.

Raked tips on the 787 and folding ones on the 777X make the other choice: real span, and a way to live with it on the ground.

{{photo:wingtip-787|Raked wingtip on a 787.}}

## Sweep

Air accelerates over the upper surface, so it reaches Mach 1 before the aircraft does. The shock wave that follows is expensive. Sweeping the wing by $\Lambda$ reduces the component of flow that the section feels:

$$M_n \approx M_\infty\cos\Lambda$$

At $\Lambda = 32°$ and Mach 0.85 the section works at an effective Mach 0.72. The cost is a lower lift slope and boundary-layer air that drifts toward the tips, which then tend to stall first. A tip stall takes away roll control and pitches the nose up, so wings are **twisted** to unload the tips and given fences, notches or vortex generators.

The Dash 8-400 cruises at about Mach 0.55. It has no need of sweep and has none.

## The section

**Supercritical** sections, developed by Richard Whitcomb at NASA in the 1960s, flatten the upper surface so that supersonic flow stays gentle and ends in a weak shock. The lost lift is recovered with curvature near the trailing edge. For a given cruise speed the wing can then be thicker, which means deeper spars, less weight and more room for fuel.

{{airfoil}}

## High lift

The wing that is ideal at 36,000 ft is hopeless at 140 kt. Slats and flaps rebuild it. They move back to add area and down to add camber, and they open slots that feed fresh air to the surface behind. $C_{L_{max}}$ goes from about 1.5 to 2.5 or more. Without flaps, approach speed would rise by roughly 30% and stopping distance by 70%.

## Load relief

Certification requires a wing to carry its **limit load** without permanent deformation and 1.5 times that load, the **ultimate load**, for three seconds without failure. The limit manoeuvring load factor is at least 2.5. Modern flight controls lower the gust and manoeuvre loads the structure ever sees by deflecting ailerons and spoilers within a fraction of a second. The structure can be lighter because the software is quick.

## References

1. D. P. Raymer, *Aircraft Design: A Conceptual Approach*, 6th ed. Reston, VA: AIAA, 2018.
2. R. T. Whitcomb, "A design approach and selected wind-tunnel results at high subsonic speeds for wing-tip mounted winglets," NASA TN D-8260, 1976. [ntrs.nasa.gov](https://ntrs.nasa.gov/citations/19760019075)
3. J. D. Anderson, *Fundamentals of Aerodynamics*, 6th ed. New York: McGraw-Hill, 2017, ch. 11.
4. Transport Canada, *Airworthiness Manual*, ch. 525, §§525.301–525.337 (loads).
5. NASA, "Winglets," *Spinoff*. [spinoff.nasa.gov](https://spinoff.nasa.gov/)
