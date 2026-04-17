import React, { createContext, useContext } from 'react';

type TabVisibilityContextType = {
  hideTabBar: boolean;
  setHideTabBar: (hide: boolean) => void;
};

export const TabVisibilityContext = createContext<TabVisibilityContextType>({
  hideTabBar: false,
  setHideTabBar: () => {},
});

export function TabVisibilityProvider({ children }: { children: React.ReactNode }) {
  const [hideTabBar, setHideTabBar] = React.useState(false);
  const value = React.useMemo(() => ({ hideTabBar, setHideTabBar }), [hideTabBar]);
  return <TabVisibilityContext.Provider value={value}>{children}</TabVisibilityContext.Provider>;
}

export function useTabVisibility() {
  return useContext(TabVisibilityContext);
}
