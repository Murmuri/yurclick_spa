import { Alert, AlertTitle, Box, Button, Stack, Typography } from '@mui/material';
import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

/**
 * Страховка от падения рендера: без него любое исключение в компоненте оставляет
 * оператора на белом экране без объяснения и без пути назад.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Ошибка не должна теряться: в консоли остаются стек и компонентный стек.
    console.error('Необработанная ошибка интерфейса', error, info.componentStack);
  }

  private readonly handleReload = () => {
    window.location.reload();
  };

  render() {
    const { error } = this.state;

    if (error === null) {
      return this.props.children;
    }

    return (
      <Box component="main" sx={{ maxWidth: 720, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 3, sm: 6 } }}>
        <Stack spacing={2}>
          <Typography variant="h5" component="h1">
            Интерфейс не смог отрисоваться
          </Typography>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={this.handleReload}>
                Перезагрузить
              </Button>
            }
          >
            <AlertTitle>Что-то пошло не так</AlertTitle>
            {error.message}
          </Alert>
          <Typography variant="body2" color="text.secondary">
            Данные на сервере не изменены. Перезагрузите страницу — состояние списка хранится в URL и восстановится.
          </Typography>
        </Stack>
      </Box>
    );
  }
}
