In 1883 Osborne Reynolds let a thread of dye into water flowing through a glass pipe. At low speed the thread stayed straight. At a higher speed it broke up and filled the pipe. He showed that the change depended on no single quantity but on one combination of them:

$$Re = \frac{\rho V L}{\mu} = \frac{VL}{\nu}$$

## What it measures

Compare the two sides of the momentum equation. Inertia is of order $\rho V^2/L$. Viscous force is of order $\mu V/L^2$. Their ratio is $Re$. At small $Re$, viscosity controls everything and motion is syrupy. At large $Re$, viscosity is negligible almost everywhere, except in thin layers where velocity changes so abruptly that it matters again.

{{reynolds}}

For an A320 on approach, the numbers are $\rho = 1.20$ kg/m³, $V = 72$ m/s, mean chord $L = 4.2$ m and $\mu = 1.8\times10^{-5}$ Pa·s, giving

$$Re \approx 20\ \text{million}$$

## Dynamic similarity

Written in dimensionless form, the incompressible Navier–Stokes equations contain only one parameter:

$$\frac{\partial\mathbf{V}^*}{\partial t^*} + \mathbf{V}^*\cdot\nabla^*\mathbf{V}^* = -\nabla^*p^* + \frac{1}{Re}\nabla^{*2}\mathbf{V}^*$$

Two flows with the same shape and the same $Re$ are therefore the *same flow*, scaled. That licenses wind-tunnel testing, and it also exposes its problem. A 1:20 model at the same speed in the same air has one-twentieth of the Reynolds number. Raising the speed to compensate would break Mach similarity.

Cryogenic tunnels escape the trap. Cooling nitrogen to around −160 °C raises its density, lowers its viscosity and lowers its speed of sound, all in the helpful direction. The National Transonic Facility at NASA Langley was built on that idea.

## What it decides

**Friction.** On a flat plate,

$$\delta_{lam} \approx \frac{5x}{\sqrt{Re_x}}, \qquad \delta_{turb} \approx \frac{0.37x}{Re_x^{1/5}}$$

{{boundary}}

**Maximum lift.** Higher $Re$ means thinner, more energetic boundary layers that separate later. A section that reaches $C_{L_{max}} = 1.2$ on a model glider may reach 1.7 on an airliner. Predicting full-scale stall from model tests is one of the least certain parts of aircraft design.

**Drag of blunt bodies.** Around $Re = 3\times10^5$ the boundary layer on a smooth sphere turns turbulent before it separates. The wake narrows and drag falls by more than half. Dimples on a golf ball bring that forward to the speed of a drive.

{{photo:separation|Flow past an airfoil at high angle of attack, photographed around 1915. The streamlines leave the upper surface near the nose.}}

## See it change

{{tunnel}}

Set the cylinder and move the Reynolds number from 60 upward. The wake narrows and begins to sway in a regular **Kármán vortex street**. The shedding frequency follows $f = St\,V/D$ with a Strouhal number near 0.2. The same mechanism makes wires hum and chimneys sway.

## References

1. O. Reynolds, "An experimental investigation of the circumstances which determine whether the motion of water shall be direct or sinuous," *Phil. Trans. R. Soc.*, vol. 174, pp. 935–982, 1883. [doi.org](https://doi.org/10.1098/rstl.1883.0029)
2. H. Schlichting and K. Gersten, *Boundary-Layer Theory*, 9th ed. Berlin: Springer, 2017.
3. NASA Glenn Research Center, "Reynolds Number." [grc.nasa.gov](https://www.grc.nasa.gov/www/BGH/reynolds.html)
4. J. D. Anderson, *Fundamentals of Aerodynamics*, 6th ed. New York: McGraw-Hill, 2017, chs. 15–19.
