import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient, extractApiError } from '@/lib/apiClient'

export const fetchWorkflows = createAsyncThunk(
  'workflows/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiClient.get('/workflows')
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to load workflows.'))
    }
  },
)

export const createWorkflow = createAsyncThunk(
  'workflows/create',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await apiClient.post('/workflows', payload)
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to create workflow.'))
    }
  },
)

export const publishWorkflowVersion = createAsyncThunk(
  'workflows/publishVersion',
  async ({ workflowId, payload }, { rejectWithValue }) => {
    try {
      const res = await apiClient.post(`/workflows/${workflowId}/versions`, payload)
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to publish workflow version.'))
    }
  },
)

export const runWorkflow = createAsyncThunk(
  'workflows/run',
  async ({ workflowId, payload, wait = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.post(`/workflows/${workflowId}/run?wait=${wait}`, payload)
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to launch workflow execution.'))
    }
  },
)

const workflowsSlice = createSlice({
  name: 'workflows',
  initialState: {
    items: [],
    loading: false,
    submitting: false,
    error: null,
  },
  reducers: {
    clearWorkflowError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkflows.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchWorkflows.fulfilled, (state, action) => {
        state.loading = false
        state.items = action.payload
      })
      .addCase(fetchWorkflows.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(createWorkflow.pending, (state) => {
        state.submitting = true
        state.error = null
      })
      .addCase(createWorkflow.fulfilled, (state, action) => {
        state.submitting = false
        state.items.unshift(action.payload)
      })
      .addCase(createWorkflow.rejected, (state, action) => {
        state.submitting = false
        state.error = action.payload
      })
      .addCase(publishWorkflowVersion.fulfilled, (state, action) => {
        const idx = state.items.findIndex((item) => item.id === action.payload.id)
        if (idx !== -1) {
          state.items[idx] = action.payload
        }
      })
      .addCase(runWorkflow.pending, (state) => {
        state.submitting = true
        state.error = null
      })
      .addCase(runWorkflow.fulfilled, (state) => {
        state.submitting = false
      })
      .addCase(runWorkflow.rejected, (state, action) => {
        state.submitting = false
        state.error = action.payload
      })
  },
})

export const { clearWorkflowError } = workflowsSlice.actions
export default workflowsSlice.reducer
