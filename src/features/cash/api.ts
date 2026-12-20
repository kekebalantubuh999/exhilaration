import { db } from "../../lib/auth";
import type { Day } from "../../lib/date";
import identity from "../../lib/identity.json";
export type Student = {
  id: string;
  full_name: string;
  slug: string;
  photo_url: string | null;
  nickname: string;
  bio: string;
  quote: string;
  hobby: string;
  social: string;
  is_public: boolean;
};
type Profile = {
  must_change_password: boolean;
  id: string;
  role: string | null;
  student_id: string;
  email: string;
};
type Period = {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
  due_date: string;
  period_type: string;
  effective_days: number;
  daily_rate_snapshot: string;
  amount_due: string;
  closed_at: string | null;
  closing_balance: string;
};
type Progress = {
  period_id: string;
  total: number;
  paid: number;
  billed: string;
  collected: string;
  arrears: string;
};
export type Due = {
  id: string;
  student_id: string;
  period_id: string;
  amount_due: string;
  amount_paid: string;
  status: string;
};
type Entry = {
  id: string | null;
  created_by?: string;
  date: string;
  period_id: string;
  kind: string;
  description: string;
  category: string;
  amount: string;
  balance: string;
};
type Payment = {
  id: string;
  due_id: string;
  amount: string;
  paid_at: string;
  recorded_by: string;
  method: string;
  note: string;
};
type Summary = {
  balance: string;
  income: string;
  expense: string;
  label: string;
  paid: number;
  total: number;
};
type Settings = {
  daily_rate: string;
  weekly_rate: string;
  period_unit: string;
  school_days: number[];
  due_day: number;
  require_proof: boolean;
  public_summary: boolean;
  dual_approval_threshold: string;
};
export type State = {
  profile: typeof identity.profile & {
    vision?: string;
    mission?: string;
    about?: string;
    jargon?: string;
  };
  staff: typeof identity.staff;
  me?: Profile;
  days: Day[];
  summary?: Summary;
  settings?: Settings;
  periods: Period[];
  progress: Progress[];
  students: Student[];
  dues: Due[];
  entries: Entry[];
  payments: Payment[];
  categories: { name: string; kind: string }[];
  profiles: Profile[];
  proofs: { id: string; proof_path: string }[];
  names: { id: string; name: string }[];
  pending: {
    id: string;
    description: string;
    amount: string;
    period_id: string;
    created_by: string;
  }[];
  logs: {
    id: number;
    actor_id: string;
    entity: string;
    old_value: unknown;
    new_value: unknown;
    created_at: string;
    action: string;
  }[];
  school: number[];
};
export const initial: State = {
  ...identity,
  days: [],
  periods: [],
  progress: [],
  students: [],
  dues: [],
  entries: [],
  payments: [],
  categories: [],
  profiles: [],
  proofs: [],
  names: [],
  logs: [],
  pending: [],
  school: [1, 2, 3, 4, 5],
};
export async function readState() {
  if (!db) return initial;
  const { data, error } = await db.rpc("class_state");
  if (error) throw Error(error.message);
  return { ...initial, ...data } as State;
}
export async function save(
  op: string,
  x: Record<string, unknown>,
  key: string,
) {
  if (!db) throw Error("Supabase belum terhubung");
  const payload = { ...x };
  if (payload.file instanceof File && payload.file.size) {
    const file = payload.file;
    if (
      file.size > 5242880 ||
      !["image/jpeg", "image/png", "application/pdf"].includes(file.type)
    )
      throw Error("Gunakan JPG, PNG atau PDF hingga 5 MB.");
    const path = key + "/" + crypto.randomUUID();
    const { error } = await db.storage.from("cash-proofs").upload(path, file);
    if (error) throw error;
    payload.proof_path = path;
  }
  delete payload.file;
  const { error } = await db.rpc("cash_action", {
    op,
    x: payload,
    request_id: key,
  });
  if (error)
    throw Error(
      error.code === "23P01"
        ? "Periode bertumpang tindih dengan periode lain."
        : error.message,
    );
}
export async function proof(path: string) {
  const result = await db!.storage
    .from("cash-proofs")
    .createSignedUrl(path, 60);
  if (result.error) throw result.error;
  window.open(result.data.signedUrl, "_blank", "noopener,noreferrer");
}
