Performance is the part of flight engineering that answers practical questions. How fast? How high? How far? Will it fit on the runway? Each answer comes from the same three ingredients: a drag curve, a thrust or power curve, and a weight.

## The drag curve

Substituting $C_L = W/(qS)$ into the drag polar gives drag as a function of dynamic pressure:

$$D = qS\,C_{D_0} + \frac{K W^2}{qS}, \qquad K = \frac{1}{\pi e\,AR}$$

{{polar}}

Differentiating and setting the result to zero shows that minimum drag occurs where the two parts are equal, at $C_L = \sqrt{C_{D_0}/K}$. The best ratio is

$$\left(\frac{L}{D}\right)_{max} = \frac{1}{2\sqrt{K\,C_{D_0}}}$$

To the left of the minimum lies the "back side" of the curve. There, flying slower takes more thrust, so speed no longer returns to its old value after a disturbance. Final approach is flown not far from that point, which is one reason airliners fly it with autothrust or steady attention.

## Climb

Excess thrust gives angle and excess power gives rate:

$$\sin\gamma = \frac{T-D}{W}, \qquad \dot h = \frac{(T-D)V}{W}$$

{{climb}}

As the aircraft climbs, thrust falls with air density until the excess is gone. The **service ceiling** is the altitude where the rate of climb drops to 100 ft/min. For large jets at high weight that can be thousands of feet below the certified ceiling, so long flights climb in steps as fuel burns off.

## Cruise and range

A jet's fuel flow is proportional to thrust, and in cruise thrust equals drag. Integrating the weight lost over distance gives the **Breguet** equation:

$$R = \frac{V}{g\,c_T}\,\frac{L}{D}\,\ln\frac{W_1}{W_2}$$

{{range}}

The three factors belong to three groups of engineers. $V/c_T$ is propulsion. $L/D$ is aerodynamics. The logarithm is structures: a lighter empty aircraft can start with a larger share of its weight as fuel. The logarithm also explains why doubling the fuel does not double the range. Much of the early fuel is burned carrying the later fuel.

## Field performance

Landing and take-off distances grow with the square of the speed, and the speed is tied to the stall:

$$V_{ref} \approx 1.23\,V_{s}, \qquad V_s = \sqrt{\frac{2W}{\rho S C_{L_{max}}}}$$

Combining them, the ground roll at constant deceleration is

$$s = \frac{V^2}{2a} \propto \frac{W}{\rho S\,C_{L_{max}}\,a}$$

{{braking}}

For take-off the crew also needs a decision speed. Below $V_1$ there is enough runway left to stop after an engine failure. Above it, the safer choice is to continue and climb on the remaining engine. A **balanced field length** is the runway for which the two distances are the same.

## What changes locally

Pearson sits at 569 ft and Hamilton at 780 ft, so altitude costs little. Temperature matters more. Between −15 °C and +30 °C the density of air at Pearson changes by about 17%, and take-off distance changes by rather more than that. Winter offsets its own gift with contaminated runways, where braking friction can fall to a third of the dry value or less.

## References

1. J. D. Anderson, *Aircraft Performance and Design*. New York: McGraw-Hill, 1999.
2. A. Filippone, *Advanced Aircraft Flight Performance*. Cambridge: Cambridge University Press, 2012.
3. Transport Canada, *Aeronautical Information Manual* (TP 14371). [tc.canada.ca](https://tc.canada.ca/en/aviation/publications/transport-canada-aeronautical-information-manual-tc-aim-tp-14371)
4. J. Sun, J. M. Hoekstra and J. Ellerbroek, "OpenAP: An open-source aircraft performance model for air transportation studies and simulations," *Aerospace*, vol. 7, no. 8, 104, 2020. [doi.org](https://doi.org/10.3390/aerospace7080104)
5. J. D. Mattingly, *Elements of Propulsion: Gas Turbines and Rockets*. Reston, VA: AIAA, 2006 (thrust lapse).
