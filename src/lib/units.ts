import type { Data, Settings } from '../types'

export const KG_PER_LB = 0.45359237
export const KM_PER_MI = 1.609344
export const CM_PER_IN = 2.54

export type Units = Pick<Settings, 'weightUnit' | 'distanceUnit'>

/** Waist and other body measurements go with the weight unit: centimeters with kg, inches with lb */
export const lengthUnit = (s: Pick<Settings, 'weightUnit'>) => (s.weightUnit === 'lb' ? 'in' : 'cm')

const conv = (n: number | undefined, factor: number) => (n === undefined || factor === 1 ? n : Math.round(n * factor * 10) / 10)

/**
 * Re-express stored fitness numbers in other units (weights, distances, waist). Values are kept in
 * whatever unit Settings says, so they have to be converted when that setting changes or when a
 * backup made in other units is merged in.
 */
export function convertFitness<T extends Pick<Data, 'metrics' | 'workouts'>>(d: T, from: Units, to: Units): T {
  const sameWeight = from.weightUnit === to.weightUnit
  const toLb = to.weightUnit === 'lb'
  const w = sameWeight ? 1 : toLb ? 1 / KG_PER_LB : KG_PER_LB
  const len = sameWeight ? 1 : toLb ? 1 / CM_PER_IN : CM_PER_IN
  const dist = from.distanceUnit === to.distanceUnit ? 1 : to.distanceUnit === 'mi' ? 1 / KM_PER_MI : KM_PER_MI
  if (w === 1 && dist === 1) return d
  return {
    ...d,
    metrics: d.metrics.map((x) => ({ ...x, weight: conv(x.weight, w), waist: conv(x.waist, len) })),
    workouts: d.workouts.map((x) => ({
      ...x,
      distance: conv(x.distance, dist),
      exercises: x.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, weight: conv(s.weight, w) ?? s.weight })) })),
    })),
  }
}
