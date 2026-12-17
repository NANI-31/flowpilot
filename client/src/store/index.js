import { configureStore } from '@reduxjs/toolkit'
import { registerUnauthorizedHandler } from '@/lib/apiClient'
import approvalsReducer from '@/store/slices/approvalsSlice'
import authReducer, { forceLogout } from '@/store/slices/authSlice'
import executionsReducer from '@/store/slices/executionsSlice'
import toolsReducer from '@/store/slices/toolsSlice'
import workflowsReducer from '@/store/slices/workflowsSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    workflows: workflowsReducer,
    tools: toolsReducer,
    executions: executionsReducer,
    approvals: approvalsReducer,
  },
})

registerUnauthorizedHandler(() => {
  store.dispatch(forceLogout())
})
