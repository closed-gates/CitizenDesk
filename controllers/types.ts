// What a form controller hands back to its view.
// verifyEmail: the branch requires email verification and this address still has to enter its code.
export type FormState = { error?: string; verifyEmail?: string } | null;
