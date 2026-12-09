/**
 * Geographic distance, transport ETA, and cold-chain compatibility utilities.
 * @module domain/geoUtils
 */

import {
  AVERAGE_TRUCK_SPEED_KMPH,
  BASE_DISPATCH_HOURS,
  EARTH_RADIUS_KM,
} from "../shared/constants.js";
import type { Facility, Medicine } from "../shared/schemas.js";

/** Convert degrees to radians for Haversine trigonometry. */
function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Calculate great-circle distance in kilometers between two facilities. */
export function haversineKm(source: Facility, dest: Facility): number {
  const deltaLat = toRadians(dest.latitude - source.latitude);
  const deltaLon = toRadians(dest.longitude - source.longitude);

  const haversineArc =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(source.latitude)) *
      Math.cos(toRadians(dest.latitude)) *
      Math.sin(deltaLon / 2) ** 2;

  const distanceKm = 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(haversineArc));
  return Math.round(distanceKm * 10) / 10;
}

/** Estimate road transport ETA in hours from dispatch overhead and distance. */
export function estimateEtaHours(distanceKm: number): number {
  const totalHours = BASE_DISPATCH_HOURS + distanceKm / AVERAGE_TRUCK_SPEED_KMPH;
  return Math.round(totalHours * 10) / 10;
}

/** Verify cold-chain compatibility when required by the medicine. */
export function isColdChainCompatible(
  source: Facility,
  dest: Facility,
  medicine: Medicine
): boolean {
  if (!medicine.requires_cold_chain) {
    return true;
  }

  return source.cold_chain_capable && dest.cold_chain_capable;
}
