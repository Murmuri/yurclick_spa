import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { theme } from '../theme';
import { AppErrorBoundary } from './AppErrorBoundary';

function BrokenComponent(): ReactNode {
  throw new Error('Рендер упал');
}

function renderInBoundary(children: ReactNode) {
  return render(
    <ThemeProvider theme={theme}>
      <AppErrorBoundary>{children}</AppErrorBoundary>
    </ThemeProvider>,
  );
}

describe('AppErrorBoundary', () => {
  beforeEach(() => {
    // React и сам ErrorBoundary логируют ошибку — в тесте это ожидаемый шум.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('показывает сообщение вместо белого экрана, когда рендер падает', () => {
    renderInBoundary(<BrokenComponent />);

    expect(screen.getByRole('heading', { name: 'Интерфейс не смог отрисоваться' })).toBeInTheDocument();

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Что-то пошло не так');
    expect(alert).toHaveTextContent('Рендер упал');
    expect(screen.getByRole('button', { name: 'Перезагрузить' })).toBeInTheDocument();
  });

  it('не вмешивается в обычный рендер', () => {
    renderInBoundary(<p>Список заказов</p>);

    expect(screen.getByText('Список заказов')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
