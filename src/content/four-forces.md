The four-force diagram is the first picture in every flying manual. It is simple enough to memorise and easy to misread. This article keeps the picture and corrects the misreadings.

## The picture

{{forces}}

Lift is perpendicular to the oncoming air, and drag is parallel to it. Weight points at the ground. Thrust points where the engines point. Lift and drag are really one aerodynamic force split into two components, and the split is defined by the direction of the *airflow*, not by the aircraft or the horizon.

In steady flight along a path inclined at $\gamma$:

$$L = W\cos\gamma \qquad T = D + W\sin\gamma$$

## Misreading one: "climbing needs more lift"

It needs slightly less. In a steady 5° climb $\cos\gamma = 0.996$, so lift is 0.4% below weight. What rises is thrust, by $W\sin\gamma$. For a 65-tonne aircraft that is 56 kN on top of a drag of roughly 40 kN. Extra lift is needed only for the second or two in which the path bends upward.

## Misreading two: "thrust must beat drag to keep moving"

If thrust equals drag the aircraft does not stop. It carries on at constant speed. A surplus appears as acceleration or as climb:

$$\frac{T - D}{W} = \sin\gamma + \frac{1}{g}\frac{dV}{dt}$$

The left side is what the engines can offer. The right side is how the crew spends it. Levelling off to accelerate, then climbing again, is just moving the budget between the two terms.

## Misreading three: "the forces are the same size"

Lift equals weight in level flight, and thrust equals drag, but the two pairs differ by the lift-to-drag ratio. An airliner in cruise needs thrust of only about one-eighteenth of its weight. That ratio is the reason flight is affordable. A car tyre does better on a smooth road, and a ship does better still, but neither does 900 km/h.

## How the forces couple

Change one and the others follow. Reduce thrust without touching anything else and speed starts to fall. Lift drops with $V^2$, the nose tends to lower in a stable aircraft, and it settles into a descent at nearly the original speed. That is why pilots say that trim sets the speed and thrust sets the path. You can reproduce it in the [simulator](/hub/simulator).

{{polar}}

## Weight is not constant

A 777-300ER can burn over 100 tonnes of fuel on a long flight. Lift, drag, thrust and the best altitude all drift as it does. At constant speed and lift coefficient, density must fall in step with weight, so the ideal cruise is a very slow continuous climb. Air traffic control approximates it with steps of 2,000 ft.

## References

1. Federal Aviation Administration, *Pilot's Handbook of Aeronautical Knowledge*, FAA-H-8083-25C, 2023, ch. 5. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak)
2. J. D. Anderson, *Introduction to Flight*, 8th ed. New York: McGraw-Hill, 2016, ch. 6.
3. NASA Glenn Research Center, "Beginner's Guide to Aerodynamics." [nasa.gov](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/guide-to-aerodynamics/)
