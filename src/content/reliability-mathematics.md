The rule for a failure that would destroy an airliner is that it should be **extremely improbable**: on the order of one in a billion for each hour of flight. Nobody can test a part for a billion hours. That is over 114,000 years. The number has to be reached by mathematics.

## A constant chance of failing

Suppose a part has the same small chance of failing in every hour, whatever its age. Call that rate $\lambda$. The share $R$ of a large group still working falls in proportion to itself:

$$\frac{dR}{dt} = -\lambda R \quad\Rightarrow\quad R(t) = e^{-\lambda t}$$

The average life is $1/\lambda$. This **exponential law** has an odd property. A part that has survived a thousand hours is exactly as good as a new one. It suits failures that come from outside, such as a bird or a stray voltage. It does not suit wear.

For short times, $e^{-\lambda t} \approx 1 - \lambda t$, so the chance of failure on one flight is simply rate multiplied by hours.

## Chains and backups

Parts that must **all** work form a series. Their reliabilities multiply, and rates add:

$$R_s = \prod_i R_i, \qquad \lambda_s = \sum_i \lambda_i$$

A hundred parts that are each 99.9% reliable give a system that is only 90% reliable.

Parts where **any one** is enough form a parallel set. There the failures multiply:

$$1 - R_p = \prod_i (1 - R_i)$$

Two parts that are each 99% reliable make a pair that is 99.99% reliable.

## Two engines over an ocean

A twin-engine aircraft may fly hours from the nearest runway. The question is the chance that one engine stops, and that the other stops before the aircraft lands. With rate $\lambda$ per engine hour, $T$ hours of cruise and $t_d$ hours to divert:

$$P \approx (2\lambda T)(\lambda t_d) = 2\lambda^2\,T\,t_d$$

The square is everything. Make engines ten times more reliable and the double failure becomes a hundred times rarer.

{{twin-engines}}

This is the arithmetic beneath **ETOPS**, the rules for extended flights by twins. Guidance for a 180-minute diversion asks for a fleet record of no more than about 0.02 shutdowns per thousand engine hours, which is 20 in a million. Modern engines do several times better than that, which is why twins now cross every ocean and new four-engine airliners are no longer made.

The result assumes that the engines fail for unrelated reasons. Fuel, ice and maintenance are shared. In practice those shared causes set the real risk, so ETOPS also has rules about them: the same mechanic, for example, should not service both engines on the same visit.

## Votes

A sensor that stops is easy to handle. A sensor that **lies** is not. With two that disagree, which is right? With three, the majority wins.

If each works with probability $R$, two or more out of three work with probability

$$R_{2/3} = 3R^2 - 2R^3$$

{{voting}}

Look at the left of the curve. Below 50% the vote is worse than one part alone, because the majority is probably wrong. Voting makes good parts better and bad parts worse.

## Rare is not never

One in a billion per hour is still a rate. The world's airliners fly on the order of 100 million hours a year between them. Exactly one kind of failure at that rate would be expected about once a decade. An aircraft has many systems that could, in principle, do it. That is why the target is so severe, and why every accident is still studied as if it might happen again tomorrow.

Rates that small also cannot be checked directly. If $n$ hours pass with no failure at all, the most that can be said with 95% confidence is

$$\lambda < \frac{3}{n}$$

This is the **rule of three**. Ten million clean hours prove only that the rate is below 3 in ten million. The rest is carried by the model, and by honesty about its assumptions.

## References

1. Federal Aviation Administration, AC 25.1309-1B, *System Design and Analysis*. [faa.gov](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_25.1309-1B.pdf)
2. Federal Aviation Administration, AC 120-42B, *Extended Operations (ETOPS and Polar Operations)*, 2008.
3. M. Rausand and A. Høyland, *System Reliability Theory*, 2nd ed. Hoboken: Wiley, 2004.
4. J. A. Hanley and A. Lippman-Hand, "If nothing goes wrong, is everything all right?," *JAMA*, vol. 249, no. 13, pp. 1743–1745, 1983.
