import { createSlice } from '@reduxjs/toolkit';

// mode: 'light' | 'dark' | 'system'
const slice = createSlice({
  name: 'theme',
  initialState: { mode: 'system' },
  reducers: {
    setTheme: (s, a) => { s.mode = a.payload; },
    toggleTheme: (s) => { s.mode = document.documentElement.classList.contains('dark') ? 'light' : 'dark'; },
  },
});
export const { setTheme, toggleTheme } = slice.actions;
export default slice.reducer;
