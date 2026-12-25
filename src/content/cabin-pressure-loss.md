At 37,000 ft the air outside is at about a fifth of sea-level pressure. A person breathing it has well under a minute of clear thought. The masks above each seat, the oxygen behind the pilots and the emergency descent all exist to deal with one number: how fast the cabin climbs.

## Two altitudes

An airliner in cruise has two heights. The aircraft may be at 37,000 ft while the **cabin** is held at the pressure of 6,000 to 8,000 ft. Passengers live at the second one. A leak lets it rise toward the first.

## How fast air leaves

Air rushing through a hole speeds up as the pressure outside falls, but only until it reaches the speed of sound at the narrowest point. After that a lower outside pressure makes no difference. The flow is **choked**. That happens whenever

$$\frac{p_{out}}{p_{cabin}} \le \left(\frac{2}{\gamma+1}\right)^{\gamma/(\gamma-1)} = 0.528$$

In cruise the ratio is about 0.3, so every leak starts out choked. The mass flow then depends only on the cabin:

$$\dot m = C_d A\,p\,\sqrt{\frac{\gamma}{RT}}\left(\frac{2}{\gamma+1}\right)^{\frac{\gamma+1}{2(\gamma-1)}}$$

With the cabin air at steady temperature, $p = mRT/V$, and the pressure follows

$$\frac{dp}{dt} = -\frac{p}{\tau}, \qquad \tau \approx \frac{V}{C_dA \times 199\ \text{m/s}}$$

This is the same exponential decay as a discharging capacitor. The **time constant** $\tau$ is the volume divided by the hole. A big cabin buys time, which is why the same hole is far more dangerous in a business jet than in a 777.

{{decompression}}

Slide the hole from a few square centimetres to a large opening. A small one gives minutes, and the descent outruns it. A window-sized one, about 0.1 m², empties the cabin before most people have understood the noise.

## Useful consciousness

**Time of useful consciousness** is how long a person without oxygen can still act sensibly. The published averages fall steeply:

| Height | Slow loss | Sudden loss |
|---|---|---|
| 18,000 ft | 20 to 30 min | 10 to 15 min |
| 25,000 ft | 3 to 5 min | 1½ to 3½ min |
| 30,000 ft | 1 to 2 min | 30 to 60 s |
| 35,000 ft | 30 to 60 s | 15 to 30 s |
| 40,000 ft | 15 to 20 s | 7 to 10 s |

Sudden loss is worse because the lungs run backwards. When the outside pressure drops, oxygen leaves the blood through the same surface it entered.

The victim often feels fine. That is why the instruction is to fit your own mask before helping anyone else, and why pilots put theirs on before doing anything at all.

## The way down

The target is 10,000 ft, where everyone can breathe. The crew puts on masks, reduces thrust to idle, opens the speed brakes and lowers the nose. Rates near 6,000 ft/min are usual. From 37,000 ft that is four to five minutes.

Passenger masks usually make oxygen by a chemical reaction, started when you pull the mask toward you. A canister lasts around 12 to 20 minutes, sized for the descent and not for the rest of the flight. Over high ground such as the Himalayas 10,000 ft is not available, and those routes have their own escape paths planned in advance.

## What the rules assume

Design rules for large aircraft (14 CFR 25.841) work from the same curve you moved above. After a failure that cannot be shown to be extremely improbable, people may not be exposed to a cabin above 25,000 ft for more than two minutes, or above 40,000 ft at all. The rule limits hole size, cruise height and descent rate together, and leaves the designer to trade one against another. It is one reason most airliners stop near 41,000 to 43,000 ft.

The [emergency replay](/emergencies/replay) includes a Boeing 737 that sent 7700 while descending from 36,500 ft. Compare its rate with the one above. The recording cannot say why the crew went down, only that they did.

## References

1. Federal Aviation Administration, draft AC 25.841-1X, "Pressurized Cabins," on 14 CFR 25.841. [faa.gov](https://www.faa.gov/aircraft/draft_docs/draft_ac_25_841_x)
2. "Time of useful consciousness," Wikipedia. [wikipedia.org](https://en.wikipedia.org/wiki/Time_of_useful_consciousness)
3. J. D. Anderson, *Modern Compressible Flow*, 3rd ed. New York: McGraw-Hill, 2003.
