'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { defaultPageCopy, type PageCopy } from './page-dictionaries';

const PageCopyContext = createContext<PageCopy>(defaultPageCopy);
export function PageCopyProvider({ copy, children }: { copy: PageCopy; children: ReactNode }) {
  return <PageCopyContext.Provider value={copy}>{children}</PageCopyContext.Provider>;
}
export function usePageCopy() { return useContext(PageCopyContext); }
