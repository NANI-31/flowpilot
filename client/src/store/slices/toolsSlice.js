import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient, extractApiError } from '@/lib/apiClient'

export const fetchToolPolicies = createAsyncThunk(
  'tools/fetchPolicies',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiClient.get('/tools')
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to load tool policies.'))
    }
  },
)

export const updateToolPolicy = createAsyncThunk(
  'tools/updatePolicy',
  async ({ toolName, payload }, { rejectWithValue }) => {
    try {
      const res = await apiClient.patch(`/tools/${toolName}`, payload)
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to update tool policy.'))
    }
  },
)

export const fetchSandboxState = createAsyncThunk(
  'tools/fetchSandboxState',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiClient.get('/tools/sandbox-state')
      return res.data
    } catch (err) {
      return rejectWithValue(extractApiError(err, 'Failed to load sandbox state.'))
    }
  },
)

const toolsSlice = createSlice({
  name: 'tools',
  initialState: {
    policies: [],
    sandbox: {
      customers: [],
      tasks: [],
      emails: [],
      reports: [],
    },
    loading: false,
    updatingTool: null,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchToolPolicies.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchToolPolicies.fulfilled, (state, action) => {
        state.loading = false
        state.policies = action.payload
      })
      .addCase(fetchToolPolicies.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(updateToolPolicy.pending, (state, action) => {
        state.updatingTool = action.meta.arg.toolName
        state.error = null
      })
      .addCase(updateToolPolicy.fulfilled, (state, action) => {
        state.updatingTool = null
        const idx = state.policies.findIndex((p) => p.tool_name === action.payload.tool_name)
        if (idx !== -1) {
          state.policies[idx] = action.payload
        }
      })
      .addCase(updateToolPolicy.rejected, (state, action) => {
        state.updatingTool = null
        state.error = action.payload
      })
      .addCase(fetchSandboxState.fulfilled, (state, action) => {
        state.sandbox = action.payload
      })
  },
})

export default toolsSlice.reducer
