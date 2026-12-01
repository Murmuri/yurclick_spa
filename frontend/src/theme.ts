import { createTheme } from '@mui/material/styles';

/** Единая тема приложения: светлая, компактная, с заметным фокусом для клавиатуры. */
export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1f4fd8' },
    background: { default: '#f4f6fa', paper: '#ffffff' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none' },
  },
  components: {
    MuiButtonBase: {
      styleOverrides: {
        // Видимый фокус для клавиатурной навигации (мышь его не включает).
        root: {
          '&:focus-visible': {
            outline: '3px solid rgba(31, 79, 216, 0.55)',
            outlineOffset: 2,
          },
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: { '&:last-of-type td, &:last-of-type th': { borderBottom: 0 } },
      },
    },
  },
});

/** Ссылка «к содержимому»: скрыта, но доступна с клавиатуры. */
export const skipLinkSx = {
  position: 'absolute',
  left: 8,
  top: -48,
  zIndex: 1300,
  px: 2,
  py: 1,
  borderRadius: 1,
  bgcolor: 'background.paper',
  boxShadow: 2,
  fontWeight: 600,
  transition: 'top 120ms ease-in-out',
  '&:focus': { top: 8 },
} as const;
