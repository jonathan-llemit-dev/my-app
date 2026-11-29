export type AuthFormValues = {
  name?: string;
  email?: string;
};

/**
 * The value `useActionState` keeps between submissions. It deliberately never
 * contains the password. `values` is for a non-JS/no-hydration submission; the
 * hydrated forms keep their own controlled state.
 */
export type AuthFormState = {
  errors?: Record<string, string[] | undefined>;
  values?: AuthFormValues;
  message?: string;
};

export const INITIAL_AUTH_FORM_STATE: AuthFormState = {};
