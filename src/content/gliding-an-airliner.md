On 24 August 2001 an Airbus A330 ran out of fuel over the Atlantic with 306 people on board. The second engine stopped about 65 nautical miles from the island of Terceira. Nineteen minutes later the aircraft was on the runway at Lajes. Nobody died. It was flown as a glider, and by the numbers it was a good one.

## Height is fuel

An aircraft without engines still has energy. At 34,000 ft each kilogram holds about 100 kJ of potential energy. In a steady glide, gravity spends that energy at exactly the rate drag consumes it.

Take the forces along the flight path. With the nose slightly down at an angle $\gamma$, the weight pulls forward by $W\sin\gamma$ and the wing carries $W\cos\gamma$. Balance gives

$$\tan\gamma = \frac{D}{L}$$

For every unit of height lost the aircraft moves forward by $L/D$ units, so the distance it can cover is

$$R = h\,\frac{L}{D}$$

Weight has vanished. A full airliner and an empty one glide **equally far**. The heavy one just flies faster and arrives sooner.

## The best speed

Drag has two parts. One grows with the square of speed, and one, the price of making lift, shrinks with it. With $C_D = C_{D0} + kC_L^2$, the ratio $L/D$ peaks where the two are equal:

$$C_L^* = \sqrt{\frac{C_{D0}}{k}}, \qquad \left(\frac{L}{D}\right)_{max} = \frac{1}{2\sqrt{k\,C_{D0}}}$$

Fly slower or faster than the matching speed and the glide steepens. This is where weight comes back: the best speed rises with $\sqrt{W}$.

A stopped engine is not free. Air still blows through it and turns the fan, which costs drag. The model here takes 14% off the clean ratio for that.

{{glide-reach}}

Set the A330 to 34,000 ft. The model gives close to 20 minutes in the air, near what the real crew had. They were 65 miles out with about 95 miles of reach, and used the rest in a full turn and a series of S-turns to lose height.

## Wind moves the whole circle

In still air the places you can reach form a circle. A steady wind carries the air mass, and the circle goes with it. For a glide lasting time $T$ the centre moves by

$$\vec d = \int_0^{T}\vec w\big(h(t)\big)\,dt$$

A 100-knot tailwind through a 20-minute glide is worth well over 15 nautical miles. The same wind ahead takes that away. Select any aircraft on the [live map](/) and open its **Safety** tab to see its own ring, with nearby runways marked by whether the ring reaches them.

## What still works

The engines also power everything else. When both stop, an airliner falls back in layers:

- **Batteries** keep a few instruments and one radio alive.
- **A ram air turbine**, a small propeller, drops into the airflow and drives a hydraulic pump or a generator. It needs airspeed, which is one more reason not to fly too slowly.
- **The auxiliary power unit** can supply electricity and air if there is fuel for it.

Flight controls work but fewer of them. Flaps may be slow or missing, so the landing is fast. Lajes was reached at around 200 knots, and the locked wheels burst their tyres.

## Three famous glides

| Flight | Year | Why the engines stopped | Ended |
|---|---|---|---|
| Air Canada 143, Boeing 767 | 1983 | Fuel loaded in pounds, counted as kilograms | A former air base at Gimli, Manitoba |
| Air Transat 236, Airbus A330 | 2001 | A fuel leak, then fuel sent toward the leak | Lajes, Azores |
| US Airways 1549, Airbus A320 | 2009 | Geese, at about 2,800 ft | The Hudson River, New York |

The third shows the limit of the formula. From 2,800 ft the reach is about seven miles before any turn, and turning costs height.

The captain of the 767 was a glider pilot. Over Gimli he was too high, and crossed the controls to fly the aircraft sideways. This is a **sideslip**, and it does on purpose what a good glide avoids: it spoils $L/D$.

## References

1. J. D. Anderson, *Aircraft Performance and Design*. Boston: McGraw-Hill, 1999.
2. "Air Transat Flight 236," Wikipedia, citing the Portuguese accident investigation report 22/ACCID/GPIAA/2001. [wikipedia.org](https://en.wikipedia.org/wiki/Air_Transat_Flight_236)
3. "Gimli Glider," Wikipedia, citing the Board of Inquiry report. [wikipedia.org](https://en.wikipedia.org/wiki/Gimli_Glider)
4. J. Sun, J. M. Hoekstra and J. Ellerbroek, "OpenAP: An open-source aircraft performance model," *Aerospace*, vol. 7, no. 8, 2020.
