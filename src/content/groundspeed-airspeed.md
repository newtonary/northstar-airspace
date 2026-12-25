Ask how fast an airliner is going and there are four honest answers. The [live map](/) shows ground speed, because that is what aircraft broadcast. The wings know nothing about it.

## Four speeds

| Speed | What it is | Who needs it |
|---|---|---|
| **Indicated / calibrated** (IAS, CAS) | Dynamic pressure, shown as a speed | The wing: stall, flap and structural limits |
| **True** (TAS) | Speed through the air | Navigation, turn geometry |
| **Ground** (GS) | Speed over the ground | Arrival time, stopping distance |
| **Mach** | TAS over the local speed of sound | High-speed limits, cruise |

## Indicated to true

A pitot tube measures the difference between total and static pressure. At low speed that is $q=\tfrac12\rho V^2$. The instrument is calibrated for sea-level density, so

$$V_{TAS} \approx V_{CAS}\sqrt{\frac{\rho_0}{\rho}}$$

This version ignores compressibility, which matters above roughly 200 kt or 10,000 ft. The app uses the full compressible relation.

{{isa}}

At 35,000 ft, 270 kt on the airspeed indicator is about 456 kt through the air. The indicator is not wrong. It reports what the wing feels.

## True to ground

The air itself moves. Velocities add as vectors:

$$\mathbf{V}_{ground} = \mathbf{V}_{air} + \mathbf{V}_{wind}$$

{{wind}}

Over southern Ontario the winter jet stream often blows at 100 kt or more from the west. A flight at 460 kt true makes 560 kt eastbound and 360 kt westbound. That is the reason Vancouver to Toronto is scheduled about 45 minutes shorter than the return.

## Working backward

The equation can be turned around. Where aircraft report both ground speed and airspeed with heading, the difference is the wind. Airliners become a network of wind sensors, and the wind profiles in the recorded days on this site were made in this way, by averaging thousands of such triangles in 3,000 ft layers.

The reverse step is less certain. When only ground speed is known, the app subtracts a *modelled* wind to estimate airspeed and labels the result as an estimate.

## Two common errors

**"The aircraft slowed down in the turn."** Often only the ground speed changed, as a headwind became a crosswind.

**"A tailwind reduces lift."** A steady wind does not. The aircraft is carried along with the air mass and feels only its own airspeed. A *change* in wind is another matter. Over a second or two an aircraft's inertia keeps its speed over the ground nearly constant, so a sudden loss of 20 kt of headwind is a loss of 20 kt of airspeed. That is **wind shear**, and it is dangerous near the ground.

## References

1. Federal Aviation Administration, *Pilot's Handbook of Aeronautical Knowledge*, FAA-H-8083-25C, 2023, chs. 8 and 16. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak)
2. W. Gracey, *Measurement of Aircraft Speed and Altitude*, NASA RP-1046, 1980. [ntrs.nasa.gov](https://ntrs.nasa.gov/citations/19800015804)
3. S. de Haan, "High-resolution wind and temperature observations from aircraft tracked by Mode-S air traffic control radar," *J. Geophys. Res.*, vol. 116, D10111, 2011. [doi.org](https://doi.org/10.1029/2010JD015264)
