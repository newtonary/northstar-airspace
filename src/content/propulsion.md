Every aircraft engine does the same job. It takes in air, throws it backward faster, and is pushed forward in return. The differences lie in how much air, how much faster, and what it costs in fuel.

## Thrust is a change in momentum

Draw a control volume around the engine. Air enters at the flight speed $V_0$ and leaves at the jet speed $V_e$. Neglecting the small mass of fuel,

$$F = \dot m\,(V_e - V_0) + (p_e - p_0)A_e$$

The second term is a pressure correction that matters when the nozzle is choked. For understanding engines, the first term is enough: the same thrust can come from a little air accelerated a lot, or a lot of air accelerated a little.

## Efficiency in two parts

Fuel releases heat at a rate $\dot m_f h$, where $h\approx 43$ MJ/kg for jet fuel. The engine turns part of that into kinetic energy in the jet. The aircraft receives only part of *that* as useful thrust power.

$$\eta_{overall} = \eta_{thermal}\times\eta_{propulsive} = \frac{F V_0}{\dot m_f h}$$

**Propulsive efficiency** follows from comparing thrust power with the kinetic energy added to the air:

$$\eta_p = \frac{F V_0}{\tfrac12\dot m(V_e^2 - V_0^2)} = \frac{2}{1 + V_e/V_0}$$

It is highest when the jet barely moves faster than the aircraft. This is the whole argument for big fans.

{{bypass}}

**Thermal efficiency** belongs to the Brayton cycle: compress, burn at nearly constant pressure, expand. For an ideal cycle it depends only on the pressure ratio $r$:

$$\eta_{th} = 1 - r^{-(\gamma-1)/\gamma}$$

Real compressors and turbines lose something at every stage, so the temperature at the turbine inlet starts to matter as well.

{{brayton}}

## Three families

{{engine}}

| | Turbojet | Turbofan | Turboprop |
|---|---|---|---|
| Air accelerated | All through the core | Mostly around it | By a propeller |
| Bypass ratio | 0 | 5 to 12 on current airliners | Effectively 50 or more |
| Best speed | Above Mach 1 | Mach 0.75 to 0.85 | Below about Mach 0.6 |
| Seen here | Rare | Almost every jet at Pearson | Dash 8-400 at Billy Bishop |

A **turbojet** sends all its air through the core. It is compact and suits supersonic flight. At airline speeds its fast jet wastes energy and makes a great deal of noise.

A **turbofan** adds a fan driven by its own turbine. The **bypass ratio** is the mass of air going around the core divided by the mass going through it. The CFM56 on a 737-800 has about 5. The LEAP on the MAX has more than 8, and the PW1500G on an A220 has about 12, thanks to a gearbox that lets the fan turn slower than its turbine.

A **turboprop** uses the turbine to turn a propeller. Nothing beats it for efficiency at 300 knots, which is why the Dash 8-400 suits short sectors from the island airport. As blade tips approach the speed of sound the advantage disappears.

{{photo:engine-core|The core of a CFM56 with its casing exposed. The accessories hang underneath.}}

## Specific fuel consumption

Jets are compared by **thrust-specific fuel consumption**, the fuel flow per unit of thrust:

$$TSFC = \frac{\dot m_f}{F}$$

Propeller engines are compared by fuel flow per unit of shaft power instead. TSFC is not a constant of the engine. It rises with flight speed because $V_0$ sits in the numerator of the efficiency, so the two are linked by

$$TSFC = \frac{V_0}{\eta_{overall}\,h}$$

At Mach 0.8 and 36,000 ft, an overall efficiency of 37% gives about 15 g/(kN·s). That is close to what a modern turbofan achieves.

> The [fuel page](/hub/fuel) applies this chain to local traffic: weight gives lift, lift gives drag, drag gives thrust, and thrust gives fuel flow. Every link adds uncertainty, which is why results there carry a band.

## Limits

Thrust falls with altitude because mass flow follows density. It falls with temperature too, because a hot day reaches the turbine temperature limit sooner. Engines are **flat-rated**: they deliver full thrust up to a stated temperature, commonly 30 °C at sea level, and less beyond it. A January departure from Hamilton has margin to spare. A July afternoon does not.

## References

1. J. D. Mattingly, *Elements of Propulsion: Gas Turbines and Rockets*. Reston, VA: AIAA, 2006.
2. N. Cumpsty and A. Heyes, *Jet Propulsion*, 3rd ed. Cambridge: Cambridge University Press, 2015.
3. NASA Glenn Research Center, "Beginner's Guide to Aeronautics." [grc.nasa.gov](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/)
4. European Union Aviation Safety Agency, "ICAO Aircraft Engine Emissions Databank." [easa.europa.eu](https://www.easa.europa.eu/en/domains/environment/icao-aircraft-engine-emissions-databank)
5. J. Sun, J. M. Hoekstra and J. Ellerbroek, "OpenAP: An open-source aircraft performance model for air transportation studies and simulations," *Aerospace*, vol. 7, no. 8, 104, 2020. [doi.org](https://doi.org/10.3390/aerospace7080104)
