import { lazy, type ComponentType } from 'react'

const from = <M extends Record<string, any>>(load: () => Promise<M>, name: keyof M) => lazy(async () => ({ default: (await load())[name] as ComponentType }))
const forces = () => import('./forces'), flow = () => import('./flow'), motion = () => import('./motion'), power = () => import('./power')

/** Interactive figures that articles can embed with {{name}}. */
export const WIDGETS: Record<string, ComponentType> = {
  forces: from(forces, 'Forces'), 'lift-lab': from(forces, 'LiftLab'), isa: from(forces, 'Isa'), polar: from(forces, 'Polar'),
  airfoil: from(flow, 'Airfoil'), tunnel: from(flow, 'WindTunnel'), boundary: from(flow, 'Boundary'), fvm: from(flow, 'Fvm'), reynolds: from(flow, 'ReynoldsLab'),
  axes: from(motion, 'Axes'), turn: from(motion, 'Turn'), glide: from(motion, 'Glide'), stability: from(motion, 'Stability'), wind: from(motion, 'Wind'),
  engine: from(power, 'Engine'), bypass: from(power, 'Bypass'), brayton: from(power, 'Brayton'), climb: from(power, 'Climb'), braking: from(power, 'Braking'), range: from(power, 'Range'),
  hold: from(() => import('./HoldLab'), 'HoldLab'),
}
