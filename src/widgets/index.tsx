import { lazy, type ComponentType } from 'react'

const from = <M extends Record<string, any>>(load: () => Promise<M>, name: keyof M) => lazy(async () => ({ default: (await load())[name] as ComponentType }))
const safe = () => import('./safety')
const forces = () => import('./forces'), flow = () => import('./flow'), motion = () => import('./motion'), power = () => import('./power'), burn = () => import('./burn'), systems = () => import('./systems'), chem = () => import('./chemistry')

/** Interactive figures that articles can embed with {{name}}. */
export const WIDGETS: Record<string, ComponentType> = {
  forces: from(forces, 'Forces'), 'lift-lab': from(forces, 'LiftLab'), isa: from(forces, 'Isa'), polar: from(forces, 'Polar'),
  airfoil: from(flow, 'Airfoil'), tunnel: from(flow, 'WindTunnel'), boundary: from(flow, 'Boundary'), fvm: from(flow, 'Fvm'), reynolds: from(flow, 'ReynoldsLab'),
  axes: from(motion, 'Axes'), turn: from(motion, 'Turn'), glide: from(motion, 'Glide'), stability: from(motion, 'Stability'), wind: from(motion, 'Wind'),
  engine: from(power, 'Engine'), bypass: from(power, 'Bypass'), brayton: from(power, 'Brayton'), climb: from(power, 'Climb'), braking: from(power, 'Braking'), range: from(power, 'Range'),
  'fuel-field': from(burn, 'FuelField'), 'fuel-plume': from(burn, 'FuelPlume'), 'fuel-plan': from(burn, 'FuelPlan'), 'fuel-converge': from(burn, 'Converge'), tank: from(burn, 'Tank'),
  'glide-reach': from(safe, 'GlideReach'), decompression: from(safe, 'Decompression'), takeoff: from(safe, 'Takeoff'), redundancy: from(safe, 'Redundancy'), 'twin-engines': from(safe, 'TwinEngines'), voting: from(safe, 'Voting'),
  oleo: from(systems, 'Oleo'), hydraulics: from(systems, 'Hydraulics'), pressure: from(systems, 'Pressure'),
  combustion: from(chem, 'Combustion'), contrail: from(chem, 'Contrail'),
  hold: from(() => import('./HoldLab'), 'HoldLab'),
}
