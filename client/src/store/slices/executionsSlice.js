import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient, extractApiError } from '@/lib/apiClient'

export const fetchExecutions = createAsyncThunk(
  'executions/fetchAll',
  async (statusFilter = '', { rejectWithValue }) => {
    try {
      const params = statusFilter ? { status: statusFilter } : {}
      const res = await apiClient.get('/executions', { params })
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to load executions.'))
    }
  },
)

export const fetchExecutionDetail = createAsyncThunk(
  'executions/fetchDetail',
  async (executionId, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`/executions/${executionId}`)
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to load execution detail.'))
    }
  },
)

export const replayExecution = createAsyncThunk(
  'executions/replay',
  async ({ executionId, wait = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.post(`/executions/${executionId}/replay?wait=${wait}`)
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to replay execution.'))
    }
  },
)

const executionsSlice = createSlice({
  name: 'executions',
  initialState: {
    items: [],
    active: null,
    loading: false,
    replaying: false,
    error: null,
  },
  reducers: {
    appendLiveStep(state, action) {
      if (!state.active) return
      const exists = state.active.steps.some((s) => s.id === action.payload.id)
      if (!exists) {
        state.active.steps.push(action.payload)
      }
    },
    updateLiveStatus(state, action) {
      if (state.active) {
        state.active.status = action.payload.status
        state.active.error_message = action.payload.errorMessage ?? state.active.error_message
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchExecutions.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchExecutions.fulfilled, (state, action) => {
        state.loading = false
        state.items = action.payload
      })
      .addCase(fetchExecutions.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(fetchExecutionDetail.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchExecutionDetail.fulfilled, (state, action) => {
        state.loading = false
        state.active = action.payload
      })
      .addCase(fetchExecutionDetail.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(replayExecution.pending, (state) => {
        state.replaying = true
        state.error = null
      })
      .addCase(replayExecution.fulfilled, (state) => {
        state.replaying = false
      })
      .addCase(replayExecution.rejected, (state, action) => {
        state.replaying = false
        state.error = action.payload
      })
  },
})

export const { appendLiveStep, updateLiveStatus } = executionsSlice.actions
export default executionsSlice.reducer
