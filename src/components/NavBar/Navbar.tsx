import React from 'react';
import { AppBar, Toolbar, Typography, Box, useTheme, useMediaQuery } from '@mui/material';
import DesktopNavigation from './DesktopNavigation';
import MobileNavigation from './MobileNavigation';

const NavBar: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  return (
    <AppBar
      data-testid="nav-bar-navbar-nav-bar"
      position="fixed"
      sx={{ backgroundColor: '#81d742', zIndex: 1300 }}
    >
      <Toolbar sx={{ justifyContent: 'space-between' }}>
        <Typography
          variant="h6"
          component="a"
          data-testid="navbar-home-link"
          href="/"
          sx={{
            color: 'white',
            textDecoration: 'none',
            fontWeight: 'bold',
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: 44,
          }}
        >
          Clubinhos NIB
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          {isMobile ? <MobileNavigation /> : <DesktopNavigation />}
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default NavBar;
