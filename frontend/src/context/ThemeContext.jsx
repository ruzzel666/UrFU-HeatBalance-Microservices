import { createContext, useContext } from 'react';

export const ThemeContext = createContext({
  themeName: 'light',
  setThemeName: () => {},
});

export const useTheme = () => useContext(ThemeContext);
