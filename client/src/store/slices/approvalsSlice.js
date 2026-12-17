import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient, extractApiError } from '@/lib/apiClient'

export const fetchApprovals = createAsyncThunk(
  'approvals/fetchAll',
  async (statusFilter = '', { rejectWithValue }) => {
    try {
      const params = statusFilter ? { status: statusFilter } : {}
      const res = await apiClient.get('/approvals', { params })
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to load approval requests.'))
    }
  },
)

export const decideApproval = createAsyncThunk(
  'approvals/decide',
  async ({ approvalId, decision, note = '', wait = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.post(`/approvals/${approvalId}/decide?wait=${wait}`, {
        decision,
        note,
      })
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to submit approval decision.'))
    }
  },
)

const approvalsSlice = createSlice({
  name: 'approvals',
  initialState: {
    items: [],
    loading: false,
    decidingId: null,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchApprovals.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchApprovals.fulfilled, (state, action) => {
        state.loading = false
        state.items = action.payload
      })
      .addCase(fetchApprovals.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(decideApproval.pending, (state, action) => {
        state.decidingId = action.meta.arg.approvalId
        state.error = null
      })
      .addCase(decideApproval.fulfilled, (state, action) => {
        state.decidingId = null
        const idx = state.items.findIndex((item) => item.id === action.payload.id)
        if (idx !== -1) {
          state.items[idx] = action.payload
        }
      })
      .addCase(decideApproval.rejected, (state, action) => {
        state.decidingId = null
        state.error = action.payload
      })
  },
})

export default approvalsSlice.reducer
