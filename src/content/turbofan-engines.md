Stand under the approach to Pearson and nearly everything overhead is held up by the output of two turbofans. The name describes the machine: a gas **turbine** that spends most of its power turning a **fan**.

## A walk through the engine

{{engine}}

Follow a kilogram of air into the core of a modern engine at take-off.

1. The **fan** and low-pressure compressor raise its pressure by two to three times.
2. The **high-pressure compressor** continues until the total is 40 or more. Nothing has burned yet, but the air is already above 550 °C from compression alone.
3. In the **combustor** about 25 g of fuel burns in that kilogram of air. The gas leaves near 1,700 K.
4. The **high-pressure turbine** extracts just enough work to drive its compressor.
5. The **low-pressure turbine** takes most of what remains and sends it forward along a shaft inside the first one, to the fan.
6. The **nozzle** lets the remainder expand into a jet.

The balance on each shaft is an energy equation. For the high-pressure pair,

$$\dot m\,c_{p,g}(T_4 - T_5)\,\eta_m = \dot m\,c_{p,a}(T_3 - T_2)$$

Meanwhile, for every kilogram through the core, five to twelve more go straight through the fan and out.

## Why bother with the fan?

Thrust grows with the speed added to the air, $\dot m\,\Delta V$. The energy left behind grows with its square. Moving more air more slowly gives the same push for less fuel.

{{bypass}}

It is also quieter. Classical theory by Lighthill gives jet mixing noise that scales with about the eighth power of jet velocity. Cut the jet speed by 30% and that source falls by more than 12 dB.

## Why not a bigger one still?

- **Diameter.** The fan must clear the ground. The 737 sits low, so its engines are mounted forward and high.
- **Drag and weight.** The nacelle grows with the fan and eventually costs more than the fan saves.
- **Tip speed.** A big fan wants to turn slowly while its turbine wants to turn fast. Pratt & Whitney's answer is a reduction gearbox of about 3:1 in the engines of the A220, the A320neo and the E2 jets that Porter flies.

{{photo:engine-cut|A CFM56-5C cut open for display. The fan is on the left and the small, dense core sits behind it.}}

## Pressure and temperature

{{brayton}}

Turbine blades run in gas hotter than their own melting point. They survive because they are grown as single crystals without grain boundaries, coated in ceramic, and cooled by air bled from the compressor and passed out through rows of tiny holes. That air is not free. It was compressed and then skipped the turbine stage it was meant to drive.

## Reverse thrust

Thrust reversers on most airliners do not turn the core around. Doors block the **bypass duct** and vent the fan air forward through cascades. Because the air is turned only partly forward, the useful reverse force is well under half of take-off thrust.

## References

1. N. Cumpsty and A. Heyes, *Jet Propulsion*, 3rd ed. Cambridge: Cambridge University Press, 2015.
2. Rolls-Royce plc, *The Jet Engine*, 5th ed. Chichester: Wiley, 2015.
3. M. J. Lighthill, "On sound generated aerodynamically I. General theory," *Proc. R. Soc. Lond. A*, vol. 211, pp. 564–587, 1952. [doi.org](https://doi.org/10.1098/rspa.1952.0060)
4. NASA Glenn Research Center, "Turbofan Engine." [grc.nasa.gov](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/)
