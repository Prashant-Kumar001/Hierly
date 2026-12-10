import { createSlice } from '@reduxjs/toolkit';

// Last few jobs the visitor opened (shown on Home)
const slice = createSlice({
  name: 'recent',
  initialState: { jobs: [] },
  reducers: {
    viewedJob: (s, a) => { s.jobs = [a.payload, ...s.jobs.filter((j) => j._id !== a.payload._id)].slice(0, 6); },
    clearRecent: (s) => { s.jobs = []; },
  },
});
export const { viewedJob, clearRecent } = slice.actions;
export default slice.reducer;
