A 62-tonne aircraft arrives at the runway still falling. The landing gear has about half a metre in which to stop the fall without breaking the aircraft or bouncing it back into the air. It does this with gas, oil and a small hole.

## The energy to absorb

Only the vertical speed matters to the strut:

$$E = \tfrac12\,m\,v_s^2$$

A normal landing at 3 ft/s gives each main leg of an A320-sized jet about 13 kJ. Certification asks for 10 ft/s at maximum landing weight. That is 144 kJ, eleven times as much, because energy grows with the square of speed.

The average force needed is energy divided by distance. A perfect absorber would push back with the same force through its whole stroke. Real ones are judged by how close they come, a ratio called **shock-absorber efficiency**:

$$\eta = \frac{\int F\,ds}{F_{max}\,s_{max}}$$

A steel spring reaches 0.5. A good oleo strut passes 0.8.

## Inside an oleo

{{oleo}}

The strut is a piston in a cylinder holding hydraulic oil below and dry nitrogen above. It has two springs of very different character.

**The gas** is squeezed as the strut shortens:

$$F_{gas} = F_0\left(1 - \frac{s}{s_0}\right)^{-n}$$

It pushes harder the further it goes. It also carries the parked aircraft, and it extends the strut again after take-off. On its own it would be a poor absorber, because a compressed gas gives nearly all its energy back. The aircraft would bounce.

**The oil** has to pass through an orifice. Pushing fluid through a hole takes a pressure that rises with the square of the flow:

$$F_{oil} = c\,\dot s\,|\dot s|$$

This force depends on speed. It is large at first contact, when the gas is still soft, and disappears when the strut stops. The energy ends up as warm oil and does not come back.

Together they fill in each other's gaps. In the lower graph, the area between the dashed gas curve and the solid loop is energy turned into heat.

## Choosing the hole

Slide the oil resistance to its lowest value at 10 ft/s. The oil does little, the strut runs deep, and the load peaks at the end. Slide it to the top. The strut is stiff on contact, and the load peaks at the start. The best value sits between.

Real struts go one better with a **metering pin**, a tapered rod that passes through the orifice and changes its size along the stroke. A separate valve closes most of the flow path on the way out, so the strut extends slowly.

## The rest of the leg

- **Side stay and drag brace.** The strut resists loads along its length. Braces hold it against sideways and backward ones, then fold when the gear retracts.
- **Torque links.** The scissor-shaped arms stop the piston from turning inside the cylinder, so the wheels point forward.
- **Tyres.** Filled with nitrogen to around 200 psi. They deflect as well and take the first share of the blow.
- **Brakes.** Stacks of carbon discs, half turning with the wheel and half fixed to the axle. [The Physics of Landing](/articles/physics-of-landing) works out how hot they get.
- **Fuse pins.** On many types the gear is meant to break away cleanly in a severe overload, without tearing open the fuel tank above it.

Landing gear is made of very strong steel or titanium forgings and accounts for roughly 3 to 5% of take-off weight. It is among the heaviest systems on board, and it does its work in under a second.

## References

1. N. S. Currey, *Aircraft Landing Gear Design: Principles and Practices*. Washington, DC: AIAA, 1988.
2. B. Milwitzky and F. E. Cook, *Analysis of Landing-Gear Behavior*, NACA TR 1154, 1953. [ntrs.nasa.gov](https://ntrs.nasa.gov/citations/19930092181)
3. Transport Canada, *Airworthiness Manual*, ch. 525, §§525.473 and 525.723 (landing loads and shock absorption tests).
4. D. P. Raymer, *Aircraft Design: A Conceptual Approach*, 6th ed. Reston, VA: AIAA, 2018, ch. 11.
