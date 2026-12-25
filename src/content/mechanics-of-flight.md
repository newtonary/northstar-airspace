Aerodynamics says what forces the air applies. Mechanics says what the aircraft does about them. This page treats the aircraft as a rigid body with six degrees of freedom, three of translation and three of rotation, and works from Newton's laws to stability and control.

## Translation

Newton's second law for the centre of mass is

$$\sum\mathbf{F} = m\mathbf{a}$$

Resolve it along and across the flight path. With thrust $T$ along the path, flight-path angle $\gamma$ and bank angle $\phi$:

$$m\dot V = T - D - W\sin\gamma$$
$$mV\dot\gamma = L\cos\phi - W\cos\gamma$$
$$mV\cos\gamma\,\dot\chi = L\sin\phi$$

The first controls speed, the second bends the path up or down, and the third turns it. $\chi$ is the course angle. These three equations are the **point-mass model**, and the [simulator](/hub/simulator) on this site integrates them directly.

## Rotation

About the centre of gravity,

$$\sum\mathbf{M} = \frac{d}{dt}(\mathbf{I}\boldsymbol{\omega}) = \mathbf{I}\dot{\boldsymbol{\omega}} + \boldsymbol{\omega}\times\mathbf{I}\boldsymbol{\omega}$$

About a single fixed axis this reduces to the familiar $\sum M = I\alpha$, with $I$ the moment of inertia and $\alpha$ the angular acceleration. The extra cross-product term couples the axes: a fast roll can produce pitch and yaw. Because fuel sits in the wings, an airliner's roll inertia changes a great deal between take-off and landing, and so does its response to the same aileron input.

### Axes and control surfaces

{{axes}}

A deflected surface changes the local lift. The force is modest, but it acts far from the centre of gravity, so the **moment** is large. An elevator 30 m behind the centre of gravity making 20 kN of download produces 600 kN·m of nose-up moment.

| Surface | Axis | How it works |
|---|---|---|
| Ailerons | Roll, longitudinal axis | One wing gains lift while the other loses it |
| Elevators | Pitch, lateral axis | Change tail lift, and so the angle of attack |
| Rudder | Yaw, vertical axis | Side force at the fin; used in crosswind landings and after engine failure |
| Flaps | Mainly lift | Add camber and area, raising $C_{L_{max}}$ and drag |
| Spoilers | Lift and drag | Dump lift to descend, help roll, and put weight on the wheels after touchdown |

{{photo:flaps|Flaps and spoilers extended just after touchdown on a Boeing 737.}}

## Coordinated turns

To turn, the aircraft tilts its lift. The vertical part still carries the weight and the horizontal part supplies the centripetal force:

$$L\cos\phi = mg, \qquad L\sin\phi = \frac{mV^2}{R}$$

Dividing one by the other removes both $L$ and $m$:

$$R = \frac{V^2}{g\tan\phi}, \qquad \omega = \frac{V}{R} = \frac{g\tan\phi}{V}$$

Radius grows with the square of speed and does not depend on weight or aircraft type. A Dash 8 and a 777 at the same true airspeed and bank fly the same circle.

{{turn}}

The lift needed is greater than the weight by the load factor $n = 1/\cos\phi$. At 25° of bank it is 1.10. At 60° it is 2. Stall speed rises with $\sqrt n$, so steep turns at low speed are dangerous for reasons that have nothing to do with strength.

"Coordinated" means there is no sideslip. The occupants feel their weight straight down through the seat, and a cup of coffee stays level with the tray.

## Vertical motion and energy

Ground speed and vertical speed set the flight-path angle:

$$\gamma = \tan^{-1}\!\left(\frac{\dot h}{V_{ground}}\right)$$

The total mechanical energy of the aircraft is

$$E = mgh + \tfrac{1}{2}mV^2$$

Dividing by weight gives the **energy height** $h_e = h + V^2/2g$, and its rate of change is the **specific excess power**:

$$P_s = \frac{dh_e}{dt} = \frac{(T-D)V}{W}$$

This one equation explains how pilots manage a climb or descent. Pitch trades height for speed at constant energy. Thrust and drag change the total. An arriving airliner at 10,000 ft and 250 kt has about 3,048 m of height energy plus 850 m of speed energy or more, all of which must be gone by the end of the landing roll. With engines at idle, drag is the only thing that removes it, which is why a late descent clearance leads to speedbrakes.

{{glide}}

## Stability

A stable aircraft tends back toward its trimmed condition without help. **Static** stability asks about the first tendency after a disturbance. **Dynamic** stability asks whether the motion that follows dies away.

### Longitudinal

The **centre of pressure** is where the resultant lift acts. It moves as angle of attack changes, which makes it awkward, so engineers use the **neutral point** instead: the point about which pitching moment does not change with angle of attack, for the whole aircraft. If the centre of gravity is ahead of it, a gust that raises the nose creates a nose-down moment. The condition is

$$\frac{\partial C_m}{\partial\alpha} = -C_{L_\alpha}\frac{x_{np}-x_{cg}}{\bar c} < 0$$

The normalised distance $(x_{np}-x_{cg})/\bar c$ is the **static margin**.

{{stability}}

Load the aircraft too far aft and the margin shrinks to nothing. Load it too far forward and it becomes so stable that the elevator runs out of authority in the flare. That is what weight-and-balance limits are for.

Disturbed in pitch, a conventional aircraft shows two motions. The **short period** is a quick, well-damped nodding over a few seconds. The **phugoid** is a slow exchange of height and speed at nearly constant angle of attack. Lanchester's classic estimate of its period needs only the speed:

$$T_{ph} \approx \pi\sqrt2\,\frac{V}{g}$$

At 250 kt true that is about 58 s. You can watch one develop in the [simulator](/hub/simulator).

### Lateral and directional

The fin gives **directional** stability: sideslip makes a side force behind the centre of gravity that yaws the nose back into the wind. **Lateral** stability comes from dihedral and wing sweep: in a sideslip the lower wing meets the air at a higher angle and rises. The two are coupled. Strong dihedral effect with weak fin effect gives **Dutch roll**, an oscillation in roll and yaw together that swept-wing jets suppress with a yaw damper. The reverse gives a slow **spiral** divergence that a pilot corrects without noticing in clear air, and may not notice at all in cloud.

> The bank angles shown on Northstar come from $\phi = \tan^{-1}(V\omega/g)$, using ground speed and the rate of change of track. That assumes a coordinated turn and no wind. Some aircraft also report their real roll angle, and the [approach page](/hub/approach) compares the two.

## References

1. B. Etkin and L. D. Reid, *Dynamics of Flight: Stability and Control*, 3rd ed. New York: Wiley, 1996.
2. R. C. Nelson, *Flight Stability and Automatic Control*, 2nd ed. Boston: McGraw-Hill, 1998.
3. Federal Aviation Administration, *Pilot's Handbook of Aeronautical Knowledge*, FAA-H-8083-25C, 2023, chs. 5–6. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak)
4. J. D. Anderson, *Introduction to Flight*, 8th ed. New York: McGraw-Hill, 2016, chs. 6–7.
5. NASA Glenn Research Center, "Beginner's Guide to Aerodynamics." [nasa.gov](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/guide-to-aerodynamics/)
