An aircraft is one of the few machines that gets steadily lighter as it works. A Boeing 787 that starts its cruise at 230 tonnes will have burned about 54 tonnes of that 9,000 km later. Burning fuel makes it lighter, being lighter makes it burn less, and that loop is a differential equation.

Most textbooks stop at one flight and one curve. This article goes further. Ask about every weight at once, or about uncertainty, or about the best altitude, and the ordinary equation becomes a partial one. Each version below is solved in your browser with the aircraft data from the rest of this site.

## One flight, one ordinary equation

Let $m$ be the mass of the aircraft and $x$ the distance flown over the ground. In steady cruise, lift equals weight and thrust equals drag. Fuel flow follows thrust through the engine's specific consumption $c_T$, so the mass lost per metre is

$$\frac{dm}{dx} = -b(m), \qquad b(m) = \frac{c_T\,D(m)}{V_g}, \qquad D = \frac{m g}{L/D}$$

Here $V_g$ is ground speed. The function $b$ is the **burn rate**, in kilograms per metre. It holds all the aerodynamics and all the engine. For the 787-9 at 36,000 ft the model gives 5.0 kg per kilometre at 150 t and 7.2 at 250 t.

If the lift-to-drag ratio never changed, $b$ would be proportional to mass. Write $b = m/\Lambda$ and the equation integrates at once:

$$m(x) = m_0\,e^{-x/\Lambda}, \qquad \Lambda = \frac{V_g}{g\,c_T}\frac{L}{D}$$

That is the **Breguet range equation** turned inside out. $\Lambda$ is a length, about 34,000 km for this aircraft. No aircraft can fly that far, but it sets the scale. A trip of $0.1\,\Lambda$ costs a little under 10% of the starting weight.

## Every flight at once

One solution answers one question. A dispatcher has a harder one: for any distance and any starting weight, how much will be left? That answer is a surface. Call it $\varphi(x,\mu)$, the mass remaining after distance $x$ for a flight that began at mass $\mu$.

To find its equation, fly a tiny distance $\delta$ first. A flight that starts at $\mu$ becomes, after $\delta$, a flight that starts at $\mu - b(\mu)\,\delta$ with $\delta$ less to go. Both descriptions must land at the same mass:

$$\varphi(x,\mu) = \varphi\big(x-\delta,\ \mu - b(\mu)\,\delta\big)$$

Expand the right side to first order in $\delta$, cancel, and let $\delta$ shrink:

$$\boxed{\ \frac{\partial\varphi}{\partial x} + b(\mu)\,\frac{\partial\varphi}{\partial\mu} = 0, \qquad \varphi(0,\mu) = \mu\ }$$

This is a **linear transport equation**, the same family that carries smoke on the wind. Here $x$ plays the part of time, and $b(\mu)$ is the speed at which information moves up the weight axis.

{{fuel-field}}

The pale curves are the **characteristics**. Along each one $\varphi$ is constant, because

$$\frac{d\mu}{dx} = b(\mu) \quad\Rightarrow\quad \frac{d\varphi}{dx} = \frac{\partial\varphi}{\partial x} + b\,\frac{\partial\varphi}{\partial\mu} = 0$$

They have a plain meaning. Choose the mass you need on arrival and follow its curve to your distance. The height of the curve there is the mass you must start with. The difference is the fuel to load. Flight planning works in the same direction, from the destination backward.

The curves also spread apart as they rise. That spread is the cost of carrying weight. For the 787 above, one extra tonne at the start of 9,000 km burns about 180 kg of itself on the way. Over 12,000 km it burns about 220 kg.

## Solving it on a grid

The figure divides the weight axis into cells and marches forward in distance. The simplest stable scheme looks only toward where the information comes from, which here is the lighter side:

$$\varphi_i^{\,n+1} = \varphi_i^{\,n} - \frac{b_i\,\Delta x}{\Delta\mu}\left(\varphi_i^{\,n} - \varphi_{i-1}^{\,n}\right)$$

This is the **upwind** scheme. It is stable while the Courant number $b\,\Delta x/\Delta\mu$ is at most 1, so information never crosses more than one cell per step. The page uses 0.8. The **Lax–Wendroff** scheme adds a term from the second derivative and gains an order of accuracy. Its speed varies with $\mu$, so the term is

$$\frac{\Delta x^2}{2}\,\frac{\partial^2\varphi}{\partial x^2} = \frac{\Delta x^2}{2}\; b\,\frac{\partial}{\partial\mu}\!\left(b\,\frac{\partial\varphi}{\partial\mu}\right)$$

Any numerical answer should be made to prove itself. Double the cells and the error should halve for upwind and fall to a quarter for Lax–Wendroff.

{{fuel-converge}}

With 80 cells the upwind scheme misses by about 150 kg on this flight and Lax–Wendroff by less than 1 kg. [Navier–Stokes and CFD](/articles/navier-stokes-and-cfd) shows the same two ideas in a flow problem.

## Fuel as a cloud of probability

So far $b$ has been exact. It never is. Winds differ from the forecast, engines age, and controllers assign other levels. Suppose the burn rate is $b(m)$ on average, with random scatter of relative size $\varepsilon$ that stays similar over a distance $\ell$ and then changes. Over many such distances the errors partly cancel, and the mass performs a random walk around its mean.

Track the probability density $p(x,m)$ in place of a single mass. Probability is conserved, so it obeys a balance of fluxes:

$$\boxed{\ \frac{\partial p}{\partial x} = \frac{\partial}{\partial m}\Big[\,b(m)\,p\,\Big] + \frac{\partial}{\partial m}\!\left[D(m)\,\frac{\partial p}{\partial m}\right], \qquad D = \varepsilon^2\,\ell\,b^2\ }$$

The first term on the right carries the cloud toward lower mass. The second spreads it out. This is an **advection–diffusion equation**, also known as a Fokker–Planck equation, and it has the same form as heat drifting along a river.

{{fuel-plume}}

Try the last two sliders. Doubling $\varepsilon$ doubles the added spread. Making surprises last four times as long also doubles it, because fewer of them cancel. A steady error such as a wrong forecast over a whole ocean is more dangerous than a large but brief one.

With the starting settings the 787 expects to arrive with 4.7 t, more than twice its final reserve. The spread is about 1.2 t, and roughly 2% of the cloud still falls below the reserve. That is why flight plans carry contingency fuel on top of the best estimate.

The diffusion form assumes $\ell$ is short compared with the trip. When it is not, treat the result as a guide only.

## The cheapest altitude

The last version asks for a decision. Thinner air cuts drag for a light aircraft and raises it for a heavy one, so the best altitude climbs as fuel burns off. Wind varies with height as well. Which sequence of levels uses the least fuel?

Let $J(s,h,m)$ be the least fuel needed to cover a remaining distance $s$ from height $h$ at mass $m$. Fly a short step in the best possible way, then continue in the best possible way. Bellman's **principle of optimality** turns that sentence into an equation:

$$\boxed{\ \frac{\partial J}{\partial s} = b\left(1 - \frac{\partial J}{\partial m}\right) + \min_{u}\left[\,u\,\frac{\partial J}{\partial h} + \kappa(m,u)\left(1-\frac{\partial J}{\partial m}\right)\right]\ }$$

Here $b$ now depends on mass, height and place, $u = dh/ds$ is the climb gradient, and $\kappa$ is the extra fuel used per metre to climb at that gradient. This is a **Hamilton–Jacobi–Bellman equation**. The minimum inside makes it nonlinear, and it is solved backward from the destination, where the answer is known.

{{fuel-plan}}

In still air the plan is a staircase, the **step climb** that long flights really make. Put a jet stream in the way and the plan changes. With the starting settings, a 777-300ER flying 8,800 km drops below a 100 kt headwind, then climbs quickly once it is past. Compared with holding the best single level, it saves about 1.5 t.

The derivative $\partial J/\partial m$ has a name of its own in airline offices: the **cost of weight**. It is the extra fuel burned for each extra kilogram on board. The same number appeared earlier as the spreading of the characteristics.

Real aircraft choose among a few allowed levels, so the solver does too. It stores $J$ for each stage, level and mass, tries staying, climbing or descending one level, and keeps the cheapest. That is **dynamic programming**, the discrete form of the equation above.

## Three equations, three characters

| Question | Equation | Type | Behaviour |
|---|---|---|---|
| What is left for any start? | Transport | First order, hyperbolic | Carries values along curves unchanged |
| How sure are we? | Advection–diffusion | Second order, parabolic | Smooths and spreads |
| What should we do? | Hamilton–Jacobi–Bellman | First order, nonlinear | Forms kinks where the decision switches |

The type decides the method. Hyperbolic problems need upwinding, parabolic ones need care with step size, and nonlinear ones need a scheme that respects the minimum.

## What the model leaves out

- **Climb and descent.** All three figures describe cruise only.
- **Wave drag.** Close to its Mach limit drag rises steeply. The drag curve used here does not include that, so optimum levels are somewhat too high.
- **Engine detail.** Fuel flow follows thrust alone. Real specific consumption also changes with altitude and Mach number.
- **Actual weight.** Aircraft do not broadcast it. On the [fuel page](/hub/fuel) that is the largest single source of uncertainty.

Use the figures to see how the pieces fit. They are not a flight-planning tool.

## Derivation check

Set $b = \mu/\Lambda$ and try $\varphi = \mu\,e^{-x/\Lambda}$ in the transport equation:

$$\frac{\partial\varphi}{\partial x} + \frac{\mu}{\Lambda}\frac{\partial\varphi}{\partial\mu} = -\frac{\mu}{\Lambda}e^{-x/\Lambda} + \frac{\mu}{\Lambda}e^{-x/\Lambda} = 0$$

Breguet's formula is an exact solution. The site's automated tests solve this case and compare the two. They also check that the probability cloud always adds up to 1 and that its mean and spread match the exact values.

## References

1. J. D. Anderson, *Aircraft Performance and Design*. New York: McGraw-Hill, 1999, ch. 5.
2. R. J. LeVeque, *Finite Volume Methods for Hyperbolic Problems*. Cambridge: Cambridge University Press, 2002.
3. L. C. Evans, *Partial Differential Equations*, 2nd ed. Providence, RI: American Mathematical Society, 2010, ch. 3 and 10.
4. H. Risken, *The Fokker–Planck Equation: Methods of Solution and Applications*, 2nd ed. Berlin: Springer, 1989.
5. R. E. Bellman, *Dynamic Programming*. Princeton, NJ: Princeton University Press, 1957.
6. J. Sun, J. M. Hoekstra and J. Ellerbroek, "OpenAP: An open-source aircraft performance model for air transportation studies and simulations," *Aerospace*, vol. 7, no. 8, 104, 2020. [doi.org](https://doi.org/10.3390/aerospace7080104)
