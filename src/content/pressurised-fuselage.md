At 37,000 ft the cabin of an airliner is a balloon made of metal little more than a millimetre thick. Each square metre of wall is pushed outward with a force of more than five tonnes. Then the aircraft lands and the balloon goes slack. It may do this 60,000 times.

## Why a tube

Cabin air is held at the pressure of about 6,000 to 8,000 ft while the air outside falls to less than a quarter of its sea-level value. The difference, $\Delta p$, is about 8 psi, or 55 kPa.

Cut a cylinder of radius $r$ in half lengthwise. The pressure trying to separate the halves acts on a width $2r$. Two strips of skin of thickness $t$ hold them together:

$$2r\,\Delta p = 2\,\sigma_h\,t \quad\Rightarrow\quad \sigma_h = \frac{\Delta p\,r}{t}$$

This is the **hoop stress**. The stress along the length is exactly half as much, because the end caps push on an area $\pi r^2$ and the whole circumference $2\pi r$ resists:

$$\sigma_l = \frac{\Delta p\,r}{2t}$$

A circle carries pressure in pure tension. Any flat wall would have to bend, and bending needs far more material. That is why cabins are round or made of circular arcs, with the floor beams tying the arcs together where they meet.

It also explains a familiar sight: a balloon or a sausage splits along its length, across the larger stress.

## Counting flights

Hoop stress in a typical single-aisle skin is under a third of what the metal can stand once. The trouble is repetition. Each flight opens any small crack a little further. The growth per cycle follows the **Paris law**:

$$\frac{da}{dN} = C\,(\Delta K)^m, \qquad \Delta K = \Delta\sigma\sqrt{\pi a}$$

Here $a$ is half the crack length and $\Delta K$ is the stress intensity range at its tip. For aluminium $m$ is about 3. The rate depends on the crack's own length, so growth feeds itself.

{{pressure}}

The curve stays flat for most of the aircraft's life and then turns upward. The green band is what safety rests on. A crack must be large enough to find while there are still many flights left before it becomes critical, and inspections are timed so that several fall inside that band. This is **damage tolerance**: assume cracks exist, and arrange to catch them.

Stress is a powerful lever. With $m = 3$, a 10% rise in stress shortens life by about a quarter. A higher cabin pressure is kinder to passengers and harder on the skin.

## Two aircraft that taught it

**The Comet.** The first jet airliner entered service in 1952. Two broke up in flight in early 1954. Investigators put a complete fuselage in a water tank, cycled its pressure, and watched it fail from fatigue at the corner of a cut-out. Stress concentrates at corners and at rivet holes, so the local value was far above the average the designers had relied on. Modern windows have generous curves and thick surrounds.

**Aloha Airlines 243.** In April 1988 a Boeing 737 lost about 18 feet of its upper fuselage at cruise altitude and landed safely, though a flight attendant was killed. It had flown 89,680 flights averaging about 24 minutes. Many small cracks had grown along one bonded joint until they linked together. Since then rules have looked at **widespread fatigue damage**, and aircraft are limited by flights as well as by hours.

## Frames, stringers and straps

The skin does not work alone. **Frames** are hoops that hold the shape. **Stringers** run lengthwise and stop the skin from buckling as the fuselage bends. **Tear straps** are bands bonded to the inside that slow a running crack or turn it, so that a flap opens and the pressure escapes without the hull coming apart.

## Composite barrels

The 787 and A350 fuselages are largely carbon-fibre laminate. Fibres can be laid in the direction of the load, with more of them around the hoop than along the length. Carbon laminate is far less prone to fatigue in tension, which is a large part of why the 787 can hold its cabin at 6,000 ft. Its weakness is different. An impact can separate layers inside with little to see on the surface, so inspection relies on ultrasound.

## References

1. T. H. G. Megson, *Aircraft Structures for Engineering Students*, 6th ed. Oxford: Butterworth-Heinemann, 2017.
2. P. Paris and F. Erdogan, "A critical analysis of crack propagation laws," *J. Basic Eng.*, vol. 85, pp. 528–533, 1963.
3. Federal Aviation Administration, "Lessons Learned: Boeing 737-200, N73711." [faa.gov](https://www.faa.gov/lessons_learned/transport_airplane/accidents/N73711)
4. Federal Aviation Administration, "Lessons Learned: de Havilland DH-106 Comet 1, G-ALYV." [faa.gov](https://www.faa.gov/lessons_learned/transport_airplane/accidents/G-ALYV)
5. S. Suresh, *Fatigue of Materials*, 2nd ed. Cambridge: Cambridge University Press, 1998.
