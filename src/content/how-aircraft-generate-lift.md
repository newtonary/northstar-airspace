Few topics in engineering collect as many wrong explanations as lift. The physics is not in dispute. The confusion comes from three correct descriptions that sound like rivals.

## Description one: momentum

A wing deflects air downward. If mass flows past at a rate $\dot m$ and leaves with a downward velocity $w$, Newton's second law says the wing pushes down on the air with a force $\dot m w$. The third law returns the same force upward on the wing.

{{photo:vortex|The air behind an aircraft keeps moving downward between two trailing vortices, here marked with smoke.}}

For an elliptically loaded wing of span $b$ this can be made exact. The wing behaves as if it captured a cylinder of air with diameter equal to its span:

$$L = \rho V\,\frac{\pi b^2}{4}\,w_\infty$$

Take an A320 at 64 t on final approach at 70 m/s with a span of 35.8 m. The captured flow is about 86 tonnes of air *every second*, and it leaves with a downwash of about 7 m/s. A long wing moves more air more gently, and that costs less energy. This is induced drag in one sentence.

## Description two: pressure

The force on a surface is the integral of pressure over it. Air speeds up over the front of the upper surface, and in the absence of friction higher speed goes with lower pressure:

$$p + \tfrac12\rho V^2 = \text{constant along a streamline}$$

Most of the lift comes from this suction, not from high pressure underneath.

{{airfoil}}

Use the figure to test the best-known wrong explanation. "Equal transit time" claims that the air above must hurry to rejoin its partner from below. Follow one column of dots. The upper ones reach the trailing edge well ahead, and the two never meet again. NASA keeps a page on this error [1].

Why does the air speed up? Because the pressure is low. Why is the pressure low? Because the streamlines curve. A curved path needs a net force toward its centre, so across streamlines

$$\frac{\partial p}{\partial n} = \rho\,\frac{V^2}{R}$$

Air far above the wing is at atmospheric pressure. Moving in toward the convex upper surface, the pressure must keep falling. Speed and pressure adjust together; neither comes first.

## Description three: circulation

Add up the velocity around any loop enclosing the wing and call it $\Gamma$. For ideal two-dimensional flow the lift per metre of span is exactly

$$L' = \rho V\Gamma$$

The mathematics allows any value of $\Gamma$. Nature chooses the one for which air leaves the sharp trailing edge smoothly, and viscosity is what enforces that choice. For a thin airfoil it gives $C_L = 2\pi\sin(\alpha - \alpha_0)$, where $\alpha_0$ is the angle of zero lift.

## Where each one stops

Every one of these fails to predict stall, because stall is a viscous event. It happens when the boundary layer can no longer climb the pressure rise toward the trailing edge.

{{lift-lab}}

Aircraft can fly upside down. The angle of attack does the work, and camber only shifts the curve so that a wing in cruise can lift at an angle close to zero.

## References

1. NASA Glenn Research Center, "Incorrect Theory #1: Equal Transit." [grc.nasa.gov](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/foilw1/)
2. D. McLean, *Understanding Aerodynamics: Arguing from the Real Physics*. Chichester: Wiley, 2012.
3. J. D. Anderson, *Fundamentals of Aerodynamics*, 6th ed. New York: McGraw-Hill, 2017, chs. 3–5.
4. H. Babinsky, "How do wings work?" *Physics Education*, vol. 38, no. 6, pp. 497–503, 2003. [doi.org](https://doi.org/10.1088/0031-9120/38/6/001)
