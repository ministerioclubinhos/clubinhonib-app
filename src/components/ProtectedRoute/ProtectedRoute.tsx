import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { AppDispatch, RootState as RootStateType } from '@/store/slices';
import { signOut } from '@/store/slices/auth/authSlice';
import { Box, CircularProgress, Typography, Button } from '@mui/material';
import { UserRole } from '@/types/shared';

interface ProtectedRouteProps {
  requiredRole?: UserRole | UserRole[];
  redirectTo?: string;
  adminBypass?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  requiredRole,
  // Perfil sem acesso vai para a página que explica o motivo; mandar para a
  // home sem aviso parecia um link quebrado.
  redirectTo = '/acesso-negado',
  adminBypass = true,
}) => {
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, user, loadingUser, initialized } = useSelector(
    (state: RootStateType) => state.auth
  );

  const handleLogout = () => {
    dispatch(signOut());
    window.location.href = '/login';
  };

  if (!initialized || loadingUser) {
    return (
      <Box
        data-testid="protected-route"
        sx={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 3,
          px: 2,
        }}
      >
        <CircularProgress aria-label="Carregando autenticação" />
        <Typography variant="body2" color="text.secondary">
          Verificando autenticação...
        </Typography>
        <Button
          variant="outlined"
          color="error"
          onClick={handleLogout}
          sx={{
            mt: 2,
            borderWidth: 2,
            '&:hover': {
              borderWidth: 2,
              bgcolor: 'rgba(211, 47, 47, 0.04)',
            },
          }}
        >
          Sair
        </Button>
      </Box>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate data-testid="protected-route" to="/login" state={{ from: location }} replace />
    );
  }

  if (requiredRole) {
    const rolesArray = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    const userRole = user?.role as UserRole | undefined;

    if (adminBypass && userRole === UserRole.ADMIN) {
      return <Outlet data-testid="protected-route" />;
    }

    if (!userRole || !rolesArray.includes(userRole)) {
      return (
        <Navigate
          data-testid="protected-route"
          to={redirectTo}
          state={{ error: 'Acesso negado' }}
          replace
        />
      );
    }
  }

  return <Outlet data-testid="protected-route" />;
};

export default ProtectedRoute;
