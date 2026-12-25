On a long flight the fuel in the wings spends hours a few millimetres from air at −60 °C. Jet A, the usual fuel in North America, must not be allowed to reach −40 °C. How close does it get? The answer is a partial differential equation from 1822.

## The equation

Take a thin layer of fuel of thickness $dz$. Heat flows through it from warm to cold at a rate proportional to the temperature gradient, which is Fourier's law:

$$q = -k\,\frac{\partial T}{\partial z}$$

If more heat enters the layer than leaves it, the layer warms. Setting the difference equal to the heat stored gives the **heat equation**:

$$\rho c\,\frac{\partial T}{\partial t} = \frac{\partial}{\partial z}\left(k\,\frac{\partial T}{\partial z}\right)$$

For kerosene, round values are $\rho = 800$ kg/m³, $c = 1{,}850$ J/(kg·K) and $k = 0.12$ W/(m·K). Together they form the **diffusivity** $\alpha = k/\rho c \approx 8\times10^{-8}$ m²/s.

## The skin is warmer than the air

Air brought to rest against the wing heats up. Most of its kinetic energy returns as temperature:

$$T_{skin} \approx T_\infty\left(1 + r\,\frac{\gamma-1}{2}M^2\right), \qquad r \approx 0.9$$

At Mach 0.84 and −68 °C the skin sits near −42 °C, which is 26 degrees warmer than the air outside. Speed keeps fuel warm. At each face the skin exchanges heat with the fuel, and that sets the boundary condition:

$$-k\,\frac{\partial T}{\partial z} = h\,(T - T_{skin})$$

{{tank}}

## Why stirring matters

Move the stirring slider to zero. After twelve hours the middle of a 40 cm layer has barely changed. The time for heat to diffuse across a depth $d$ is about

$$t \sim \frac{(d/2)^2}{\alpha} = \frac{0.04}{8\times10^{-8}} \approx 5\times10^5\ \text{s}$$

or almost six days. Perfectly still fuel would insulate itself.

Real fuel is not still. Fuel chilled by the upper skin is denser and sinks, so the top of the tank turns over by itself. Pumps draw fuel and return some of it, and the wing flexes. The slider imitates all this by multiplying $k$. It is a crude substitute for solving the motion, and it shows the main effect well. Stirring cools the bulk faster, and it also protects the thin cold layer at the skin for the first hours.

Depth matters too. The outer wing is thin, so its fuel follows the skin closely. That is why temperature limits are watched there or in a tank known to run coldest.

## Solving it

An explicit scheme would need a time step shorter than $\Delta z^2/2\alpha$, which shrinks sharply as stirring rises. The page uses **Crank–Nicolson**, which averages the old and new states:

$$\frac{T_i^{n+1}-T_i^n}{\Delta t} = \frac{\alpha}{2}\left[\frac{\delta^2T^{\,n}_i}{\Delta z^2} + \frac{\delta^2T^{\,n+1}_i}{\Delta z^2}\right]$$

where $\delta^2T_i = T_{i+1} - 2T_i + T_{i-1}$. Every step solves a set of linked equations with only three terms in each row, which takes one pass down and one pass back. It is stable for any step and second-order accurate. It can also ring like a struck bell after a sudden change, so the first few steps here are fully implicit, which damps the ringing.

## What freezing means

Kerosene is a mixture of hundreds of hydrocarbons, so it has no single freezing point. The long straight-chain molecules crystallise first, as wax. The **freezing point** in the specification is the temperature at which the last crystals disappear on warming: at most −40 °C for Jet A and −47 °C for Jet A-1. Crews commonly keep fuel at least 3 °C above the limit. If it falls too far they can fly faster, descend, or turn toward warmer air.

Water is a separate problem. A little is always dissolved in fuel, and it comes out as ice crystals when the fuel cools. In January 2008 a Boeing 777 from Beijing lost thrust in both engines on final approach to Heathrow. Its fuel had reached −34 °C, still above its freezing point. Investigators concluded that ice had collected inside the fuel system, broken loose and blocked the face of the fuel–oil heat exchangers. Those units were redesigned.

## References

1. J. Fourier, *Théorie analytique de la chaleur*. Paris: Firmin Didot, 1822.
2. F. P. Incropera *et al.*, *Fundamentals of Heat and Mass Transfer*, 7th ed. Hoboken, NJ: Wiley, 2011.
3. ASTM International, *Standard Specification for Aviation Turbine Fuels*, ASTM D1655.
4. Air Accidents Investigation Branch, *Report on the accident to Boeing 777-236ER, G-YMMM, at London Heathrow Airport on 17 January 2008*, AAR 1/2010. [gov.uk](https://www.gov.uk/aaib-reports/1-2010-boeing-777-236er-g-ymmm-17-january-2008)
5. J. Crank and P. Nicolson, "A practical method for numerical evaluation of solutions of partial differential equations of the heat-conduction type," *Math. Proc. Camb. Phil. Soc.*, vol. 43, pp. 50–67, 1947.
