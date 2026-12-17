import { useSelector } from 'react-redux'

export function useAuth() {
  const { user, organization, accessToken, loading, error } = useSelector((state) => state.auth)
  return {
    user,
    organization,
    accessToken,
    isAuthenticated: Boolean(user && accessToken),
    loading,
    error,
  }
}
