The equations that govern the air around an aircraft fit on one line. They were complete by 1845. Solving them for a real aircraft is still a research problem, and an industry.

## The equations

For incompressible flow of a Newtonian fluid,

$$\nabla\cdot\mathbf{V} = 0$$

$$\underbrace{\frac{\partial\mathbf{V}}{\partial t}}_{\text{unsteady}} + \underbrace{\mathbf{V}\cdot\nabla\mathbf{V}}_{\text{convection}} = \underbrace{-\frac{1}{\rho}\nabla p}_{\text{pressure}} + \underbrace{\nu\nabla^2\mathbf{V}}_{\text{viscosity}} + \mathbf{g}$$

**Independent variables:** position and time. **Dependent variables:** three velocity components and pressure. The first equation is a constraint rather than an evolution. Pressure has no equation of its own; it takes whatever value keeps the velocity field free of divergence at every instant.

[Physics of Flight](/hub/physics-of-flight) derives the compressible form, with energy.

## Why they are hard

The convection term multiplies the unknown by itself. Small features steepen, stretch and break into smaller ones. Kolmogorov's scaling gives the size of the smallest relative to the largest:

$$\frac{\eta}{L} \sim Re^{-3/4}$$

Resolving every eddy in three dimensions needs of order $Re^{9/4}$ grid points. For an airliner wing at $Re = 2\times10^7$ that is about $3\times10^{16}$. The largest direct simulations to date use a few times $10^{13}$.

## Approximating honestly

| Method | Turbulence | Used for | Relative cost |
|---|---|---|---|
| Panel / potential | None | First sizing, loads | 1 |
| Euler | None | Shocks, supersonic wave drag | 10² |
| RANS | All modelled | Cruise design, daily industry work | 10⁴ |
| LES, hybrid | Large eddies resolved | Stall, noise, landing gear | 10⁷ |
| DNS | All resolved | Research, small $Re$ | beyond reach |

Costs are orders of magnitude, for orientation only.

**Reynolds averaging** splits each quantity into a mean and a fluctuation, $u = \bar u + u'$. Averaging the equations leaves an extra term, the Reynolds stress $-\rho\overline{u_i'u_j'}$. There are now more unknowns than equations. That is the **closure problem**. A turbulence model, such as Spalart–Allmaras or $k$–$\omega$ SST, supplies the missing relations from theory and calibration. It is the largest source of error in most aircraft CFD.

## Finite volumes, step by step

1. **Mesh.** Divide the space into cells, very thin near walls. The first cell on an airliner wing may be a few micrometres high.
2. **Integrate.** For each cell, the rate of change of its contents equals the net flux through its faces.
3. **Reconstruct.** Estimate values at the faces from cell averages. This choice sets the order of accuracy.
4. **Advance.** March in time, or iterate to a steady state, respecting stability.

{{fvm}}

The figure solves $\partial u/\partial t + a\,\partial u/\partial x = 0$, the simplest conservation law with an exact answer. Expand the upwind scheme in a Taylor series and it turns out to solve a slightly different equation:

$$\frac{\partial u}{\partial t} + a\frac{\partial u}{\partial x} = \frac{a\Delta x}{2}(1-\text{CFL})\frac{\partial^2u}{\partial x^2} + \dots$$

The term on the right is **numerical diffusion**. It looks like viscosity and it shrinks as the mesh is refined.

## Believing the answer

**Verification** asks whether the equations were solved correctly: refine the mesh and check that the answer converges at the expected rate. **Validation** asks whether they were the correct equations: compare with experiment. The AIAA Drag Prediction Workshops have run the same aircraft shape through dozens of codes since 2001. For attached cruise flow, results now cluster within a few percent. Near stall they still scatter.

## Another route to the same equations

{{tunnel}}

This solver never forms the Navier–Stokes equations. It moves particle distributions on a lattice, and the equations emerge from the average. It is simple, local and parallel enough to run in a web page at low Reynolds number. A small Smagorinsky eddy viscosity keeps it stable where the grid is too coarse.

## References

1. J. D. Anderson, *Computational Fluid Dynamics: The Basics with Applications*. New York: McGraw-Hill, 1995.
2. H. K. Versteeg and W. Malalasekera, *An Introduction to Computational Fluid Dynamics: The Finite Volume Method*, 2nd ed. Harlow: Pearson, 2007.
3. S. B. Pope, *Turbulent Flows*. Cambridge: Cambridge University Press, 2000.
4. J. Slotnick *et al.*, *CFD Vision 2030 Study: A Path to Revolutionary Computational Aerosciences*, NASA/CR-2014-218178, 2014. [ntrs.nasa.gov](https://ntrs.nasa.gov/citations/20140003093)
5. AIAA CFD Drag Prediction Workshop. [aiaa-dpw.larc.nasa.gov](https://aiaa-dpw.larc.nasa.gov/)
6. T. Krüger *et al.*, *The Lattice Boltzmann Method: Principles and Practice*. Cham: Springer, 2017.
