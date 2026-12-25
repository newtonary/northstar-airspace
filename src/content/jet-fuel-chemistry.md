Burn one tonne of jet fuel and 3.16 tonnes of carbon dioxide leave the exhaust. That is not a mistake. Most of the weight was already in the air.

## What is in the tank

Jet fuel is kerosene: a blend of hundreds of hydrocarbons with roughly 8 to 16 carbon atoms each. Some are straight chains, some branched, some rings. For arithmetic, chemists replace the blend with one average molecule, often C₁₂H₂₃.

The blend is a compromise. Shorter molecules ignite easily and evaporate at altitude. Longer ones pack in more energy per litre and turn to wax in the cold. Kerosene holds about 43 MJ per kilogram, roughly fifty times as much as a lithium-ion battery, and it does not have to carry its own oxygen.

## Balancing the equation

Every carbon atom leaves as CO₂ and every pair of hydrogen atoms as H₂O:

$$\mathrm{C_{12}H_{23}} + 17.75\,\mathrm{O_2} \;\rightarrow\; 12\,\mathrm{CO_2} + 11.5\,\mathrm{H_2O}$$

Now count mass. The fuel molecule weighs 167.3 units and twelve CO₂ molecules weigh 528.1:

$$\frac{528.1}{167.3} = 3.16 \qquad\qquad \frac{207.2}{167.3} = 1.24$$

So each kilogram of fuel makes 3.16 kg of carbon dioxide and 1.24 kg of water. The first number is the factor used in aviation carbon accounting. It depends only on the hydrogen-to-carbon ratio, so no improvement to the engine can change it. Burning less fuel, or fuel whose carbon came recently from the air, are the ways to lower the total.

Air is only 23% oxygen by mass, so burning a kilogram of fuel exactly takes about 14.6 kg of air.

## Rich, lean and hot

The **equivalence ratio** $\phi$ compares the fuel supplied with the fuel that the air could burn. At $\phi = 1$ there is exactly enough of each. Below 1 the flame is lean and oxygen is left over.

{{combustion}}

The flame temperature comes from an energy balance. The heat released warms everything that leaves:

$$\underbrace{m_f\,h_{LHV}}_{\text{heat released}} + H_{air}(T_3) = H_{products}(T_{flame})$$

Extra air is extra mass to heat, so lean flames are cooler. The turbine behind the combustor could not survive a flame at $\phi = 1$, so an engine burns fuel in a small hot zone and mixes in more air before the turbine. Averaged over the whole core flow, $\phi$ is only about 0.3 to 0.4.

## Where nitrogen oxides come from

Nitrogen makes up most of the air and normally does nothing. In a hot enough flame, oxygen atoms can split it. Zeldovich described the steps in the 1940s:

$$\mathrm{O + N_2 \rightleftharpoons NO + N}, \qquad \mathrm{N + O_2 \rightleftharpoons NO + O}$$

The first step has to break one of the strongest bonds in chemistry, so its rate depends ferociously on temperature:

$$\frac{d[\mathrm{NO}]}{dt} \propto T^{-1/2}\,e^{-69{,}090/T}\,[\mathrm{O_2}]^{1/2}\,[\mathrm{N_2}]$$

Going from 2,000 K to 2,200 K makes this about twenty times faster. That puts engine designers in a bind. Higher pressure ratios save fuel, but they also send hotter air into the combustor and raise NOₓ.

Two answers are in service. **Rich-quench-lean** combustors burn very rich, then add air so quickly that the mixture passes through $\phi = 1$ before much NO can form. **Lean-burn** combustors premix fuel with plenty of air and never let the flame get that hot. They need care to stay alight at low power.

## Soot and sulphur

In fuel-rich pockets some carbon has no oxygen to meet and grows into soot. Most burns away further along, and what remains matters because each particle can seed an ice crystal. [Why Some Aircraft Leave Contrails](/articles/contrails) picks up there. The traces of sulphur in fuel become sulphur dioxide.

## References

1. S. R. Turns, *An Introduction to Combustion: Concepts and Applications*, 3rd ed. New York: McGraw-Hill, 2012.
2. A. H. Lefebvre and D. R. Ballal, *Gas Turbine Combustion*, 3rd ed. Boca Raton, FL: CRC Press, 2010.
3. National Institute of Standards and Technology, *NIST Chemistry WebBook*, SRD 69. [webbook.nist.gov](https://webbook.nist.gov/chemistry/)
4. ASTM International, *Standard Specification for Aviation Turbine Fuels*, ASTM D1655.
5. European Union Aviation Safety Agency, "ICAO Aircraft Engine Emissions Databank." [easa.europa.eu](https://www.easa.europa.eu/en/domains/environment/icao-aircraft-engine-emissions-databank)
