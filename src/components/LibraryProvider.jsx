import { LibraryContext, useLibraryData } from '@/hooks/useLibrary';

// Holds the app's single library fetch so every page below it reads the same numbers.
export default function LibraryProvider({ children }) {
  const value = useLibraryData();
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}