A runway at Pearson is 61 m wide. Ten nautical miles out, that looks as narrow as a pencil held at two metres. Aircraft find it hundreds of times a day, in cloud and at night, using geometry and radio.

## The pattern

Arrivals are guided through a familiar sequence, usually by radar vectors.

1. **Downwind.** Parallel to the runway, in the opposite direction to landing, 5 to 8 nm to one side.
2. **Base.** A turn toward the extended centreline.
3. **Intercept.** A heading that meets the centreline at 30° or less.
4. **Final.** Established on the centreline and descending.

The [approach page](/hub/approach) colours recorded flights by these phases, using only where they were and which way they were going. Aircraft from the right direction skip steps and join a long straight final.

{{photo:yyz-aerial|Pearson from the air. The nearly parallel southwest–northeast runways are used most.}}

## The turn to final

Turning onto a line needs lead. An aircraft turning through an angle $\theta$ at radius $R$ must begin a distance

$$d = R\tan\frac{\theta}{2}$$

before the centreline intersection. At 180 kt true and 25° of bank, $R = 1.01$ nm. A 90° turn from base needs a full mile of lead. A 30° intercept needs only 0.27 nm, which is why controllers prefer it: small errors in timing produce small overshoots.

{{turn}}

## Following a beam

An **instrument landing system** has two transmitters. The **localizer**, beyond the far end of the runway, defines the centreline. The **glide path**, beside the touchdown zone, defines a slope, normally 3°. The receiver measures the difference in depth of two modulations, at 90 and 150 Hz, and converts it to degrees off course.

Because the guidance is angular it grows more sensitive with proximity. At the threshold the localizer is set so that full-scale deflection is 107 m to each side, or 350 ft. Newer **RNP** approaches define the path from satellite position instead, need no ground transmitter at the airport, and can include curved legs.

## Choosing the runway

Aircraft land into the wind where they can. A headwind lowers ground speed, and stopping distance falls with its square. The wind splits into two components about the runway heading $\psi$:

$$V_{head} = V_w\cos(\theta_w - \psi) \qquad V_{cross} = V_w\sin(\theta_w - \psi)$$

The 22 December recording catches the decision being made. Arrivals begin on runway 05 and switch to the 24s as the wind swings to the west.

{{wind}}

## Straightening out

In a crosswind the aircraft must point into the wind to track straight. The **crab angle** is

$$\beta = \sin^{-1}\frac{V_{cross}}{V_{TAS}}$$

With 20 kt across and 140 kt of airspeed it is 8°. The main wheels point that way too, so just before touchdown the pilot uses rudder to swing the nose onto the runway and a little opposite aileron to stop the upwind wing from rising. Most airliners can also land with part of the crab still on, and let the landing gear pull them straight.

## References

1. Federal Aviation Administration, *Instrument Flying Handbook*, FAA-H-8083-15B, chs. 9–10. [faa.gov](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation)
2. International Civil Aviation Organization, *Annex 10, Aeronautical Telecommunications, vol. I: Radio Navigation Aids*.
3. NAV CANADA, "Aeronautical Information." [navcanada.ca](https://www.navcanada.ca/en/aeronautical-information.aspx)
4. adsb.lol, historical ADS-B data, 22 December 2026, ODbL 1.0. [adsb.lol](https://www.adsb.lol/docs/open-data/historical/)
