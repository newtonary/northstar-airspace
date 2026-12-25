A bridge may be built five times stronger than it needs to be. An aircraft wing is built one and a half times stronger, and aircraft are safer. The explanation is that there are two ways to be safe, and flight can only afford a little of the first.

## The first way: be stronger

The **factor of safety** compares what something can take with what it will be asked to take:

$$n = \frac{\text{strength}}{\text{largest expected load}}$$

It covers what the designer does not know: a weaker batch of metal, a rougher gust, a simplification in the sums. The less you know, the larger it must be.

| Where | Typical factor |
|---|---|
| Lift cables carrying people | 8 to 12 |
| Pressure vessels, on tensile strength | 3.5 to 4 |
| Building steelwork | 1.5 to 2 |
| Aircraft structure | 1.5 |

Aircraft use 1.5 because weight compounds. A heavier wing needs more lift, more thrust, more fuel and then a still heavier wing. So aviation buys certainty in other ways: every batch of metal is tested, loads are measured in flight, and one complete airframe is bent on the ground until it breaks.

## The second way: have another

Some things cannot be made strong enough. An engine, a computer or a radio either works or does not. The answer is **redundancy**: carry more than one.

If each of $n$ layers is out of action a share $p$ of the time, and they fail **independently**, all are out together with probability

$$P = p^n$$

With $p$ of 2%, two layers give 1 in 2,500. Five give about 1 in 300 million. It looks like magic, and it rests entirely on one word.

{{redundancy}}

## The word is "independently"

Drag the shared-cause slider up from zero. The curve stops falling. If a share $\beta$ of failures comes from something all layers have in common, then roughly

$$P \approx \beta p + \big((1-\beta)p\big)^n$$

The second term shrinks with each layer. The first never does. With 10% shared, five layers are hardly better than two.

Aviation learned this in 1989. United 232, a DC-10, had three separate hydraulic systems. All three passed close to one another in the tail. When the centre engine's fan disc burst, fragments cut every one. The crew steered with engine thrust alone, and 184 of the 296 people on board survived what should not have been survivable. After that, pipes were kept apart and valves added to seal off a broken system.

The defences against shared causes have names:

- **Separation.** Put the layers in different places.
- **Dissimilarity.** Build them differently. The Airbus A320 has two kinds of flight-control computer, with different processors and software written by different teams.
- **Independence of supply.** Do not feed three pumps from one shaft.

## This website as an example

This site was built to the same rule. Each feed has a list of layers behind it: a live source, other sources, saved copies and recordings. The [Data Health](/status) page counts those standing, and that count is its factor of safety, because one working layer is all the page needs.

It also counts something less flattering: how many **separate networks** the layers pass through. Three copies on the same service are three layers and one shared cause. Press "Lose GitHub" there and watch several fall at once. Then open the map and see what is left.

No aircraft system would pass with such weak separation. A map that goes quiet harms nobody, and the cost of a safety margin should match the cost of the failure. That is the last lesson of the factor of safety. It is a judgement about consequences, written as a number.

## References

1. 14 CFR 25.303, "Factor of safety," and 25.1309, *Airworthiness Standards: Transport Category Airplanes*. [ecfr.gov](https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-25)
2. Federal Aviation Administration, AC 25.1309-1B, *System Design and Analysis*. [faa.gov](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_25.1309-1B.pdf)
3. National Transportation Safety Board, *United Airlines Flight 232*, report AAR-90/06, 1990.
4. R. G. Budynas and J. K. Nisbett, *Shigley's Mechanical Engineering Design*, 11th ed. New York: McGraw-Hill, 2020.
