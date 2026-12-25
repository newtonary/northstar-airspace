At 300 knots the air pushes on an elevator with a force no pilot could hold. Since the first large jets, the pilot's hands have sent a request, and oil under pressure has done the work.

## Why oil

Pressure acts equally in every direction and travels through a pipe around corners. A piston of area $A$ fed at pressure $p$ pushes with

$$F = p\,A$$

At 3,000 psi, or 20.7 MPa, a piston 53 mm across pushes with 45 kN, the weight of about four and a half tonnes. It can hold that force without using any power, since power depends on flow:

$$P = p\,Q = F\,v$$

An electric motor of the same strength is heavier and heats up while holding still. That advantage is why hydraulics have lasted.

{{hydraulics}}

## Three of everything that matters

A leak drains a system completely. The defence is separation. The A320 family has three systems, named green, blue and yellow, with their own reservoirs, pumps and pipes. No fluid passes between them.

Each control surface is wired into that scheme so that no single loss, and no likely pair of losses, removes control about any axis. Fail them one at a time in the figure:

- **Green** is driven by the left engine. It also raises the landing gear and feeds the normal brakes.
- **Yellow** is driven by the right engine, with an electric pump that can run on the ground.
- **Blue** has an electric pump, and a **ram air turbine** can drop into the airstream to drive it if everything else stops.

The spoilers show the thinking most clearly. Adjacent panels belong to different systems, and each pair is matched left and right, so losing one system never leaves the wing lopsided.

## The day all three went

In July 1989 the tail engine of a United Airlines DC-10 burst over Iowa. The aircraft had three independent systems, but their pipes ran close together through the tail, and fragments cut or drained all of them. The crew steered with the thrust of the two remaining engines and reached Sioux City. The aircraft broke up on landing, and more than 180 of the 296 people on board survived.

Three systems are only independent if one event cannot reach all of them. Later rules and designs separate the lines and add valves that trap fluid when a line downstream is cut.

## From the stick to the surface

On a **fly-by-wire** aircraft the sidestick sends an electrical signal to several computers. They compare it with what the aircraft is doing, apply limits, and command a **servo valve** on the actuator. A sensor reports the surface position, and the loop repeats many times each second.

In simple form it is a first-order control loop:

$$\dot\delta = K\,(\delta_{cmd} - \delta)$$

The gain $K$ sets how quickly the surface follows. The flow available sets a maximum rate. When a pilot or computer asks for more than that, the surface lags and the aircraft may begin to oscillate, which is why rate limits are studied so carefully.

## Higher pressure, and less plumbing

The piston area needed falls as pressure rises. The A380 moved from the usual 3,000 psi to 5,000 psi, which allowed smaller pipes and actuators and saved about a tonne. The 787 and A350 also use 5,000 psi.

The A380 went a step further. It replaced one of its hydraulic systems with **electro-hydrostatic actuators**, each a sealed unit with its own motor, pump and few litres of oil. Two systems are hydraulic and two are electric. A leak in a unit like that stays there.

## References

1. I. Moir and A. Seabridge, *Aircraft Systems: Mechanical, Electrical, and Avionics Subsystems Integration*, 3rd ed. Chichester: Wiley, 2008.
2. National Transportation Safety Board, *United Airlines Flight 232, McDonnell Douglas DC-10-10, Sioux Gateway Airport, Sioux City, Iowa, July 19, 1989*, NTSB/AAR-90/06, 1990.
3. SKYbrary, "Hydraulic Systems." [skybrary.aero](https://skybrary.aero/articles/hydraulic-systems)
4. *Power & Motion*, "A380 pushes 5000 psi into realm of the common man." [powermotiontech.com](https://www.powermotiontech.com/applications/aerospace/article/21884281/a380-pushes-5000-psi-into-realm-of-the-common-man)
5. J. Roskam, *Airplane Design, Part IV: Layout of Landing Gear and Systems*. Lawrence, KS: DARcorporation, 2000.
