import type { FieldDef } from '../../shared/app';

export interface UserRow { id: number; username: string; full_name: string; mobile: string | null; email: string | null; is_active: boolean; role_ids: number[]; must_change_password: boolean }
export interface Role { id: number; role_key: string; name: string }

export const field = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef =>
  ({ name, label, type: 'text', required: false, options: [], ref: '', default: null, hint: '', form: true, list: true, step: 1, when_kind: '', ...extra });
