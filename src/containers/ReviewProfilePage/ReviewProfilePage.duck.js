import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { fetchReviewProfile, postReviewAction, postReviewCloseCase } from '../../util/api';
import { REVIEW_ACTION_CLOSE_CASE, toReviewError } from '../../util/reviewTool';

// ================ Async Thunks ================ //

////////////////////////////////////
// Fetch one person for the review //
////////////////////////////////////
// Review tool stage 1 (R02 model / R04 client). The server returns an allow-listed copy of the
// profile ({ kind: 'model' | 'client' | 'not-waiting' }) for reviewers and admins, and the
// identical "not-found" error to everyone else, for real and made-up ids alike.
export const fetchProfileThunk = createAsyncThunk(
  'ReviewProfilePage/fetchProfile',
  (userId, { rejectWithValue }) => {
    return fetchReviewProfile(userId).catch(e => rejectWithValue(toReviewError(e)));
  }
);
// Backward compatible wrapper for the thunk
export const fetchProfile = userId => dispatch => {
  return dispatch(fetchProfileThunk(userId));
};

//////////////////////////////////////////////
// Approve / decline / flag / reopen (stage 2) //
//////////////////////////////////////////////
// Sends only what the server trusts from the browser: the person's id, the action, the
// checklist ticks, the reason, the note, and (approve) the fingerprint of the profile the
// reviewer was shown, so the server can refuse an approve of content that changed since
// (409 profile-changed). Whatever the outcome, the person is then re-read so the page shows what
// the server now holds (including someone else's decision, or the changed profile, on a 409).
// Stage 2b: 'close-case' (a safety lead deciding a flagged case) goes to its own endpoint with the
// case id and outcome, and shares the same in-progress / error / result state.
export const submitReviewActionThunk = createAsyncThunk(
  'ReviewProfilePage/submitReviewAction',
  (
    {
      userId,
      action,
      checklist,
      reason,
      note,
      fingerprint,
      caseId,
      outcome,
      declineReason,
      declineNote,
    },
    { dispatch, rejectWithValue }
  ) => {
    const isClose = action === REVIEW_ACTION_CLOSE_CASE;
    const body = isClose
      ? {
          userId,
          action,
          caseId,
          outcome,
          ...(note ? { note } : {}),
          ...(declineReason ? { declineReason } : {}),
          ...(declineNote ? { declineNote } : {}),
        }
      : {
          userId,
          action,
          ...(checklist ? { checklist } : {}),
          ...(reason ? { reason } : {}),
          ...(note ? { note } : {}),
          ...(fingerprint ? { fingerprint } : {}),
        };
    return (isClose ? postReviewCloseCase(body) : postReviewAction(body))
      .then(result => {
        dispatch(fetchProfile(userId));
        return result;
      })
      .catch(e => {
        const error = toReviewError(e);
        if (error.status === 409) {
          dispatch(fetchProfile(userId));
        }
        return rejectWithValue(error);
      });
  }
);
// Backward compatible wrapper for the thunk
export const submitReviewAction = params => dispatch => {
  return dispatch(submitReviewActionThunk(params));
};

// ================ Slice ================ //

const reviewProfilePageSlice = createSlice({
  name: 'ReviewProfilePage',
  initialState: {
    userId: null,
    profile: null,
    fetchInProgress: false,
    fetchError: null,
    actionInProgress: false,
    actionError: null,
    // The last successful action's response ({ action, complete, pending, ... }), for the banner.
    actionResult: null,
  },
  reducers: {
    clearReviewAction: state => {
      state.actionError = null;
      state.actionResult = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchProfileThunk.pending, (state, action) => {
        const userId = action.meta.arg;
        if (state.userId !== userId) {
          // A different person: forget everything about the last one.
          state.profile = null;
          state.actionResult = null;
          state.actionError = null;
        }
        state.userId = userId;
        state.fetchInProgress = true;
        state.fetchError = null;
      })
      .addCase(fetchProfileThunk.fulfilled, (state, action) => {
        state.fetchInProgress = false;
        state.profile = action.payload;
      })
      .addCase(fetchProfileThunk.rejected, (state, action) => {
        state.fetchInProgress = false;
        state.profile = null;
        state.fetchError = action.payload || { error: null, status: null };
      })
      .addCase(submitReviewActionThunk.pending, state => {
        state.actionInProgress = true;
        state.actionError = null;
        state.actionResult = null;
      })
      .addCase(submitReviewActionThunk.fulfilled, (state, action) => {
        state.actionInProgress = false;
        state.actionResult = action.payload;
      })
      .addCase(submitReviewActionThunk.rejected, (state, action) => {
        state.actionInProgress = false;
        state.actionError = action.payload || { error: null, status: null };
      });
  },
});

export const { clearReviewAction } = reviewProfilePageSlice.actions;

export default reviewProfilePageSlice.reducer;

// ================ loadData ================ //

// The route is auth-only, so SSR skips this and it runs in the browser (like AccountStatusPage).
export const loadData = params => dispatch => {
  return dispatch(fetchProfile(params?.userId));
};
