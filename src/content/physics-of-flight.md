An Airbus A320 on final approach to Pearson weighs about 62 tonnes, more than a fully loaded highway truck, and nothing holds it up except the air it pushes downward. This article builds that statement from Newton's laws to the partial differential equations that govern the air itself, and shows where each simplification enters.

## The four forces

In steady, unaccelerated flight four forces act on the aircraft, and they sum to zero [1].

{{forces}}

**Lift** $L$ acts perpendicular to the oncoming air. **Weight** $W = mg$ acts toward the centre of the Earth. **Thrust** $T$ acts roughly along the engine axis. **Drag** $D$ acts parallel to the oncoming air and opposes motion. In straight and level cruise,

$$L = W, \qquad T = D$$

These are balance conditions, not definitions. In a climb at flight-path angle $\gamma$ the weight has a component along the path, so

$$L = W\cos\gamma, \qquad T = D + W\sin\gamma$$

A steady climb therefore needs slightly *less* lift than level flight. What it needs is more thrust. On a 3° approach the same equation runs the other way: gravity supplies $W\sin 3^\circ \approx 0.052\,W$ of the force along the path, which is why engines sit near idle for much of a descent.

## Lift

{{photo:vortex|A crop-duster's wake rolled into a vortex, made visible with coloured smoke at NASA Wallops. The downward motion of air between two such vortices is the momentum that corresponds to lift.}}

A wing turns the airflow downward. By Newton's third law the air pushes the wing up. The same force can be computed by adding up pressure over the surface, because faster flow over the upper surface has lower pressure. The two accounts are the same physics written as a momentum balance and as a surface integral. Neither needs the myth that air above the wing must "catch up" with the air below. It does not; it arrives first [2].

For engineering use, everything complicated is folded into one dimensionless number, the lift coefficient $C_L$:

$$L = \tfrac{1}{2}\rho V^2 S\, C_L$$

Here $\rho$ is air density, $V$ is **true airspeed**, $S$ is the wing reference area and $C_L$ depends on angle of attack, wing shape, Mach number and Reynolds number. The group

$$q = \tfrac{1}{2}\rho V^2$$

is the **dynamic pressure**, the kinetic energy of the air per unit volume. Every aerodynamic force scales with it. Halve the speed and a wing makes a quarter of the lift at the same angle, which is why flaps come out on approach: they raise the $C_L$ available when $V$ is low.

{{lift-lab}}

### What limits the lift coefficient

For small angles, thin-airfoil theory gives a two-dimensional lift slope of $2\pi$ per radian, about 0.11 per degree. A finite wing does less well because air leaks around the tips. With aspect ratio $AR = b^2/S$ a useful approximation is

$$C_{L_\alpha} \approx \frac{2\pi\,AR}{AR + 2}$$

The line does not go on forever. Past a critical angle, typically 12° to 18° for a clean wing, the boundary layer can no longer follow the upper surface. It separates, and $C_L$ falls while drag climbs. That is a **stall**. It is set by angle, not by speed, though for a given weight each angle in level flight corresponds to one speed:

$$V_s = \sqrt{\frac{2W}{\rho S\,C_{L_{max}}}}$$

## Drag

$$D = \tfrac{1}{2}\rho V^2 S\, C_D$$

The drag coefficient has two parts that move in opposite directions as speed changes:

$$C_D = C_{D_0} + \frac{C_L^2}{\pi e\,AR}$$

$C_{D_0}$ is the **parasite** drag of skin friction and pressure losses. The second term is **induced** drag, the price of making lift with a finite wing; $e$ is a span-efficiency factor near 0.8 for airliners. At low speed the wing works at high $C_L$ and induced drag dominates. At high speed parasite drag does. The minimum of the sum is the speed of best lift-to-drag ratio, about 18 to 20 for modern jets, which means one tonne of thrust can hold up 18 to 20 tonnes of aircraft.

## Air density and the standard atmosphere

Density falls with altitude, by about three quarters at airliner cruise levels. The International Standard Atmosphere gives an agreed reference: 15 °C and 1.225 kg/m³ at sea level, cooling at 6.5 °C per kilometre up to 11 km.

{{isa}}

Because lift depends on $\rho V^2$, an aircraft at 36,000 ft must fly almost twice as fast through the air as at sea level to feel the same dynamic pressure. The airspeed indicator responds to dynamic pressure, so it shows a much lower number than true airspeed. Cold winter air is denser too: at −15 °C it is about 12% denser than at 15 °C, and wings, propellers and engines all work better in it.

## Two dimensionless numbers

**Reynolds number** compares inertia with viscosity:

$$Re = \frac{\rho V L}{\mu}$$

For an airliner wing it is of order $10^7$. That says viscosity matters only in a thin layer next to the skin, though that layer decides both friction and stall.

**Mach number** compares speed with the speed of sound:

$$M = \frac{V}{a}, \qquad a = \sqrt{\gamma R T}$$

The speed of sound depends on temperature alone, for air as an ideal gas. It is 340 m/s at 15 °C but only 295 m/s in the stratosphere. Below about Mach 0.3 the density of the air barely changes as it flows around the aircraft, and the flow may be treated as **incompressible**. Airliners cruise near Mach 0.8, where air speeding over the upper surface becomes locally supersonic and ends in a shock wave. Swept wings exist to delay that.

## The equations underneath

The coefficients above are bookkeeping. The physics lives in **partial differential equations**, because pressure, density and velocity vary continuously in space and time. The independent variables are position $\mathbf{x} = (x,y,z)$ and time $t$. The dependent variables, the unknowns, are density $\rho$, the velocity vector $\mathbf{V}=(u,v,w)$, pressure $p$ and temperature $T$.

### Conservation of mass

$$\frac{\partial \rho}{\partial t} + \nabla\cdot(\rho\mathbf{V}) = 0$$

Take a small fixed box in the air. If more mass flows out than in, the density inside must fall. This is exact for a continuous medium. When density is constant it reduces to $\nabla\cdot\mathbf{V} = 0$: streamlines that squeeze together must speed up.

### Conservation of momentum: Navier–Stokes

$$\rho\left(\frac{\partial \mathbf{V}}{\partial t} + \mathbf{V}\cdot\nabla\mathbf{V}\right) = -\nabla p + \nabla\cdot\boldsymbol{\tau} + \rho\mathbf{g}$$

This is $\mathbf{F}=m\mathbf{a}$ for a parcel of air. On the left is mass per volume times acceleration, both the local change and the change felt by moving to somewhere different. On the right are the forces per volume: pressure gradient, viscous stress and gravity. For a Newtonian fluid the viscous stress is

$$\boldsymbol{\tau} = \mu\left(\nabla\mathbf{V} + \nabla\mathbf{V}^{T}\right) - \tfrac{2}{3}\mu(\nabla\cdot\mathbf{V})\mathbf{I}$$

The assumptions are that air is a continuum, that stress is linear in the rate of strain, and that bulk viscosity is negligible. All three are excellent for airliners.

### Conservation of energy

With total energy $E = c_vT + \tfrac{1}{2}|\mathbf{V}|^2$ per unit mass,

$$\frac{\partial(\rho E)}{\partial t} + \nabla\cdot\big[(\rho E + p)\mathbf{V}\big] = \nabla\cdot(\boldsymbol{\tau}\cdot\mathbf{V}) + \nabla\cdot(k\nabla T)$$

Adding the ideal gas law $p=\rho RT$ closes the system: six unknowns, six equations.

### Dropping viscosity: the Euler equations

Away from surfaces $Re$ is huge and the viscous terms are tiny. Setting $\mu = k = 0$ gives the compressible Euler equations:

$$\frac{\partial}{\partial t}\begin{bmatrix}\rho\\ \rho\mathbf{V}\\ \rho E\end{bmatrix} + \nabla\cdot\begin{bmatrix}\rho\mathbf{V}\\ \rho\mathbf{V}\otimes\mathbf{V} + p\mathbf{I}\\ (\rho E+p)\mathbf{V}\end{bmatrix} = 0$$

They capture shock waves and give useful lift predictions. They cannot give skin friction or predict when flow separates.

### Dropping rotation: Laplace's equation

If the flow is also irrotational and incompressible, velocity is the gradient of a potential, $\mathbf{V}=\nabla\phi$, and mass conservation becomes

$$\nabla^2\phi = 0$$

This is linear. Solutions can be added together, so a wing can be assembled from sources, vortices and a uniform stream. The figure below does exactly that. It maps the flow around a spinning cylinder to the flow around an airfoil and fixes the spin with the **Kutta condition**: the flow must leave the sharp trailing edge smoothly. The lift then follows from the Kutta–Joukowski theorem, $L' = \rho V\Gamma$ per unit span.

{{airfoil}}

Notice what is missing. The computed drag is exactly zero, a result known as d'Alembert's paradox, and the airfoil never stalls. Both failures trace to the viscosity that was thrown away.

### The boundary layer

In 1904 Ludwig Prandtl resolved the paradox. At high $Re$, viscosity matters only in a thin layer where the speed rises from zero at the wall to its outside value. There the full equations simplify to

$$u\frac{\partial u}{\partial x} + v\frac{\partial u}{\partial y} = -\frac{1}{\rho}\frac{dp}{dx} + \nu\frac{\partial^2 u}{\partial y^2}$$

{{boundary}}

The equation is parabolic. Information travels downstream only, so it can be solved by marching from the nose. When pressure rises along the surface, $dp/dx > 0$, the slow air near the wall can be brought to rest and reversed. That is **separation**, and on a wing it is stall.

### Vorticity

Taking the curl of the momentum equation removes the pressure. With $\boldsymbol{\omega}=\nabla\times\mathbf{V}$, for incompressible flow,

$$\frac{\partial\boldsymbol{\omega}}{\partial t} + \mathbf{V}\cdot\nabla\boldsymbol{\omega} = \boldsymbol{\omega}\cdot\nabla\mathbf{V} + \nu\nabla^2\boldsymbol{\omega}$$

Vorticity is carried along, stretched, and slowly spread by viscosity. It is created at solid surfaces. The wingtip vortices behind a landing 777 are this equation at work over several kilometres, and they are the reason controllers leave extra distance behind heavy aircraft.

## Why the equations are hard

The term $\mathbf{V}\cdot\nabla\mathbf{V}$ multiplies the unknown by its own gradient. The system is **nonlinear**, so solutions cannot be added, and large eddies feed smaller ones in a cascade that ends only where viscosity takes over. At $Re\sim10^7$ the smallest eddies near a wing are micrometres across while the wing is metres. Whether smooth solutions always exist in three dimensions is still an open problem in mathematics, one of the Clay Millennium Prize problems [3].

Only a handful of exact solutions exist, for simple geometries. A real wing needs numbers.

## From PDEs to a wing design

**Computational fluid dynamics** replaces the continuous field with millions of small control volumes. The finite-volume method starts from the integral form of a conservation law,

$$\frac{d}{dt}\int_{\Omega}\mathbf{U}\,dV + \oint_{\partial\Omega}\mathbf{F}\cdot\mathbf{n}\,dA = 0$$

and tracks the average of $\mathbf{U}$ in each cell. What leaves one cell through a face enters its neighbour, so mass, momentum and energy are conserved exactly, even across a shock. That is why most aerospace codes use it.

{{fvm}}

Resolving every eddy around an airliner remains out of reach. Industry normally solves the **Reynolds-averaged** equations, where turbulence is represented by a model, and saves partly resolved methods for difficult regions such as the wing near stall. A design team moves from thousands of quick panel-method and Euler runs, to RANS on the best candidates, then to wind tunnels, then to flight test. Each step exists to check the assumptions of the one before.

> Northstar's own estimates sit at the simplest end of this chain. They use the parabolic drag polar and a standard atmosphere, not a flow solution.

The [aerodynamics page](/hub/aerodynamics) continues with a small flow solver that runs in your browser.

## References

1. NASA Glenn Research Center, "Beginner's Guide to Aerodynamics." [nasa.gov](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/guide-to-aerodynamics/)
2. J. D. Anderson, *Fundamentals of Aerodynamics*, 6th ed. New York: McGraw-Hill, 2017, chs. 1–4 and 15–19.
3. Clay Mathematics Institute, "Navier–Stokes Equation." [claymath.org](https://www.claymath.org/millennium/navier-stokes-equation/)
4. Federal Aviation Administration, *Pilot's Handbook of Aeronautical Knowledge*, FAA-H-8083-25C, 2023, chs. 4–5. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak)
5. F. M. White and J. Majdalani, *Viscous Fluid Flow*, 4th ed. New York: McGraw-Hill, 2022.
6. H. K. Versteeg and W. Malalasekera, *An Introduction to Computational Fluid Dynamics: The Finite Volume Method*, 2nd ed. Harlow: Pearson, 2007.
