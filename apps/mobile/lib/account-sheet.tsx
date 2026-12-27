import { createContext, useContext } from 'react';

/** Opens the account sheet (Appearance, Settings, Sign out) from any tab's avatar. */
export const AccountSheetContext = createContext<{ open: () => void }>({ open: () => {} });

export function useAccountSheet() {
  return useContext(AccountSheetContext);
}
