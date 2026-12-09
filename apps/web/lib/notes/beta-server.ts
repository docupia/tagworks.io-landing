// TagWorks Notes beta testers: server-only reads.

import { getDatabase } from "@/lib/database";
import type { BetaDevice, BetaStatus } from "./beta";

export interface BetaApplication {
  devices: BetaDevice[];
  useCase: string;
  status: BetaStatus;
  createdAt: string;
  decidedAt: string | null;
}

export async function getBetaApplication(ownerId: string): Promise<BetaApplication | null> {
  const [row] = await getDatabase()<{ devices: BetaDevice[]; use_case: string; status: BetaStatus; created_at: Date; decided_at: Date | null }[]>`
    select devices, use_case, status, created_at, decided_at from public.notes_beta_get(${ownerId}::uuid)`;
  if (!row) return null;
  return {
    devices: row.devices,
    useCase: row.use_case,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    decidedAt: row.decided_at ? new Date(row.decided_at).toISOString() : null,
  };
}
