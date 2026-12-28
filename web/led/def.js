// Derivado de destinoteca (https://github.com/oierlauzi/destinoteca),
// src/lib/replicas/mp-electronics-adif/def.ts, sin los esquemas de parámetros.
// Copyright (c) 2026 Oier Lauzirika Zarrabeitia and contributors.
// Licencia MIT; ver web/led/LICENSE.

/**
 * The LED departure and arrival board that MP Electronics made for ADIF's
 * long-distance stations: a printed header, seven rows of five LED panels
 * (time, destination or origin, train, platform, remarks) and a wide row
 * underneath. Rows have been photographed in amber, green and red.
 */

export const AMBER = '#ffa62b';
export const GREEN = '#5df08f';
export const RED = '#ff3b30';

export const DEFAULT_ADIF_OPTIONS              = {
  mode: 'departures',
  regional: '',
  header: 'green',
  logo: false,
  service: '',
  serviceEn: '',
  remarksEn: 'REMARKS',
  color: AMBER,
  wideColor: RED,
  wideScroll: true,
  wideSpeed: 24,
  wideIdle: '',
  deadOn: 0,
  deadOff: 0,
  deadRows: 0,
  deadSeed: 1,
};
