// What a form controller hands back to its view.
// verifyEmail: the branch requires email verification and this address still has to enter its code.
export type FormState = { error?: string; verifyEmail?: string } | null;

// What the checklist form gets back: the documents that apply, or why it could not build them.
export type ChecklistItem = { id: string; name: string; detail: string; required: boolean };
export type ChecklistState = {
  error?: string;
  items?: ChecklistItem[];
  checkedKeys?: string[];
  saved?: boolean;
  deleted?: boolean;
} | null;

// What the application form gets back after saving a draft.
export type DraftState = { error?: string; missing?: string[]; savedAt?: string } | null;
