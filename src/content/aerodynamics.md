This page is about the air rather than the aircraft: how it is modelled, what a computer actually solves, and which effects shape a transport wing. It assumes the governing equations from [Physics of Flight](/hub/physics-of-flight).

## A flow solver in your browser

The panel below solves for viscous flow around an airfoil in real time. It uses the **lattice Boltzmann method**. Instead of discretising the Navier–Stokes equations directly, it tracks populations of particles that stream between grid points and relax toward equilibrium:

$$f_i(\mathbf{x}+\mathbf{c}_i\Delta t,\,t+\Delta t) = f_i - \frac{1}{\tau}\left(f_i - f_i^{eq}\right)$$

Averaged over many cells, this recovers the incompressible Navier–Stokes equations with kinematic viscosity $\nu = \tfrac{1}{3}(\tau - \tfrac12)$ in lattice units [1]. Density and velocity are sums over the populations: $\rho=\sum f_i$ and $\rho\mathbf{u}=\sum f_i\mathbf{c}_i$.

{{tunnel}}

Try this: raise the angle of attack slowly. At small angles the wake is a thin steady streak. Somewhere past ten degrees the flow leaves the upper surface and vortices begin to shed in a regular rhythm.

> Read this as a teaching model. Its Reynolds number is a few hundred, similar to a small insect. An airliner wing works near 20 million, where the boundary layer is turbulent and far thinner relative to the chord. The mechanism of separation is the same. The numbers are not.

## Bernoulli, used with care

For steady, incompressible, inviscid flow along a streamline,

$$p + \tfrac12\rho V^2 = \text{constant}$$

It follows from integrating the momentum equation along the streamline. The surface pressure is usually written as a coefficient:

$$C_p = \frac{p - p_\infty}{\tfrac12\rho V_\infty^2} = 1 - \left(\frac{V}{V_\infty}\right)^2$$

$C_p = 1$ at a stagnation point, and negative values mean suction. On a lifting wing most of the lift comes from suction over the front third of the upper surface. The second equality fails above about Mach 0.3, and the first fails wherever friction or shocks remove energy.

## Reynolds number, laminar and turbulent

{{reynolds}}

A laminar boundary layer has low friction and separates easily. A turbulent one has several times the friction but resists separation because eddies keep feeding fast air toward the wall. For a flat plate at zero pressure gradient [2],

$$C_f^{lam} = \frac{1.328}{\sqrt{Re_L}}, \qquad C_f^{turb} \approx \frac{0.074}{Re_L^{1/5}}$$

Transport wings are mostly turbulent. The search for longer runs of laminar flow is a search for a few percent of fuel.

## The finite wing

A wing of infinite span would have no induced drag. A real wing sheds a vortex sheet that rolls up at the tips, and the downwash it creates tilts the local lift backward by the induced angle:

$$\alpha_i = \frac{C_L}{\pi\,AR}, \qquad C_{D_i} = \frac{C_L^2}{\pi e\,AR}$$

Lifting-line theory shows the minimum comes from an elliptical lift distribution, with $e = 1$. Span is the most powerful variable: at fixed lift and speed, induced drag varies as $1/b^2$. The limits are structural weight and gate width, which is why the 777X folds its wingtips.

{{photo:vortex-747|NASA used smoke generators to make a Boeing 747's trailing vortices visible while studying the hazard they pose to following aircraft.}}

## Compressibility and sweep

As flight Mach number rises, local flow over the wing reaches Mach 1 at the **critical Mach number**. Beyond it a pocket of supersonic flow forms, ending in a shock. The shock costs energy, thickens the boundary layer and can cause buffet. Drag rises sharply at the **drag-divergence** Mach number.

For thin sections below that point, the Prandtl–Glauert rule gives the first-order effect:

$$C_p \approx \frac{C_{p,0}}{\sqrt{1-M_\infty^2}}$$

Sweep helps because only the velocity component normal to the leading edge drives the section. A wing swept by $\Lambda$ sees roughly $M_\infty\cos\Lambda$. The price is lower lift slope, outward drift of the boundary layer and a tendency to stall at the tips first. **Supercritical** sections attack the same problem with a flatter upper surface that keeps the shock weak.

## High-lift devices

A clean transport wing reaches $C_{L_{max}}$ of about 1.5. With slats and slotted flaps it can exceed 2.5. The slat lowers the suction peak near the nose so the flow survives to a higher angle. The slots let fresh air start a new boundary layer on each element. The approach speed, and so the runway length, depends directly on the result.

{{photo:separation|Early flow visualisation of separated flow behind an airfoil at high angle of attack, about 1915.}}

## Discretisation, stability and trust

{{fvm}}

A time-marching scheme is only stable if information does not cross more than about one cell per step. For a simple advection problem that is the **CFL condition**:

$$\mathrm{CFL} = \frac{a\,\Delta t}{\Delta x} \le 1$$

First-order upwind schemes are robust but smear sharp features, as though extra viscosity had been added. Second-order schemes are sharper but can overshoot near jumps. Practical codes blend the two with limiters. A result deserves trust only after three questions. Does it change when the mesh is refined? Did the solver converge? Does it match an experiment for a similar case?

## References

1. T. Krüger *et al.*, *The Lattice Boltzmann Method: Principles and Practice*. Cham: Springer, 2017.
2. H. Schlichting and K. Gersten, *Boundary-Layer Theory*, 9th ed. Berlin: Springer, 2017.
3. J. D. Anderson, *Fundamentals of Aerodynamics*, 6th ed. New York: McGraw-Hill, 2017.
4. R. J. LeVeque, *Finite Volume Methods for Hyperbolic Problems*. Cambridge: Cambridge University Press, 2002.
5. I. H. Abbott and A. E. von Doenhoff, *Theory of Wing Sections*. New York: Dover, 1959.
6. NASA Glenn Research Center, "Lift Coefficient." [nasa.gov](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/lift-coefficient/)
