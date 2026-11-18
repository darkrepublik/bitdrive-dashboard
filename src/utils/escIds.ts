// escIds.ts
// Helpers for the ESC identifiers shown and polled by the app.
//
// ESC id 0 is NOT a CAN ID: it is the app's alias for "the controller the phone is
// connected to over BLE". Its real CAN ID is the controller_id stored in its APPCONF,
// which is what VESC Tool shows. Other ids are real CAN IDs found by COMM_PING_CAN.

const MIN_SLAVE_ID = 1;
const MAX_SLAVE_ID = 254;

/**
 * Decides which ESC ids to poll after connecting.
 * - `scanned` is the CAN scan result, or `null` when the bus did not answer
 *   (timeout/error/not connected).
 * - An answered scan is authoritative, so stale ids saved from earlier sessions
 *   (or from mock mode) are dropped.
 * - With no answer we keep the saved ids, since an unanswered scan says nothing.
 * The local controller (0) is always included.
 */
export function resolvePolledEscIds(scanned: number[] | null, saved: number[]): number[] {
  const source = scanned === null ? saved : scanned;
  const slaves = source.filter((id) => id >= MIN_SLAVE_ID && id <= MAX_SLAVE_ID);
  return Array.from(new Set([0, ...slaves])).sort((a, b) => a - b);
}

/** Human label for an ESC id; `localCanId` is the connected controller's real CAN ID. */
export function getEscLabel(escId: number, localCanId: number | null): string {
  if (escId === 0) {
    return localCanId === null ? 'MASTER' : `ESC ${localCanId} (MASTER)`;
  }
  return `ESC ${escId} (SLAVE)`;
}
