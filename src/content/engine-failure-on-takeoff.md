Every airliner take-off is planned for an engine to fail at the worst possible moment. There is one speed at which that is least bad to handle, and the crew says it aloud on every departure: "V₁."

## One decision, made in advance

Below $V_1$ the crew stops. At or above $V_1$ it goes, even with an engine out. There is no time to think about it on the runway. At 145 knots the aircraft covers a football field every one and a half seconds. So the thinking is done on the ground, and the result is a number.

Two distances decide it.

**Accelerate-stop.** Speed up to $V_1$, react, then brake to a standstill:

$$d_{stop} = \int_0^{V_1}\frac{v\,dv}{a_n(v)} + V_1 t_r + \frac{V_1^2}{2\mu_b g}$$

**Accelerate-go.** Speed up to $V_1$ on all engines, continue on what is left, and cross the end of the runway 35 ft up:

$$d_{go} = \int_0^{V_1}\frac{v\,dv}{a_n(v)} + \int_{V_1}^{V_2}\frac{v\,dv}{a_{n-1}(v)} + \frac{35\ \text{ft}}{\sin\gamma}$$

Here $a_n$ is the acceleration with all engines and $a_{n-1}$ with one gone. A later decision makes stopping longer, because kinetic energy grows with the square of speed. It makes going shorter, because less of the run is flown on reduced thrust. One curve rises and the other falls.

{{takeoff}}

Where they cross, both need the same length. That is the **balanced field**. A longer runway opens a range of speeds where either choice works. A shorter one leaves none, and the answer is to take less fuel, fewer bags or a different runway.

## Try these

- **Raise the load.** Both curves climb and the band closes. This is why heavy long-haul flights leave late at night at hot airports.
- **Raise the temperature.** Thin air weakens the engine and the wing at once.
- **Wet the runway.** Only the stopping curve moves, so the balance slides to a lower $V_1$. Crews really do use a lower speed in the wet.

## Why twins have so much thrust

Losing one engine costs a twin half of its thrust and far more than half of its climb. With thrust $T$, drag $D$ and weight $W$ the climb angle is

$$\sin\gamma \approx \frac{T-D}{W}$$

Say thrust is 30% of weight and drag is 10%. Both engines give 20%. One engine gives 5%, a quarter of it. The rules set a floor: a twin must still climb at 2.4% with the gear up at $V_2$, while a four-engine aircraft must reach 3.0%. A twin has to be strongly overpowered to pass, and that is why it leaps off the runway when everything works.

## The name is older than the meaning

$V_1$ is often called decision speed. That is slightly wrong. The decision must already have been **made** by then, and the first action to stop must happen by $V_1$. A failure a second earlier uses that second to be recognised.

Stopping from high speed is itself risky. Brakes on a heavy jet absorb hundreds of megajoules and can glow. Beyond about 100 knots, crews stop only for a few serious reasons, and treat a flat tyre or a minor warning as something to take into the air.

## What the crew does next

Very little, at first. The rudder keeps the nose straight, the wheels come up, and the aircraft climbs at $V_2$. Most procedures ask for no switches to be touched until at least 400 ft. The engine is not needed. The wings and the runway heading are.

## References

1. 14 CFR 25.107, 25.109, 25.113 and 25.121, *Airworthiness Standards: Transport Category Airplanes*. [ecfr.gov](https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-25)
2. Airbus, *Getting to Grips with Aircraft Performance*, 2002. [skybrary.aero](https://skybrary.aero/sites/default/files/bookshelf/2263.pdf)
3. J. D. Anderson, *Aircraft Performance and Design*. Boston: McGraw-Hill, 1999.
