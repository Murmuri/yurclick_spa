import { Route, Routes } from 'react-router-dom';

import { OrdersPage } from './pages/OrdersPage';

export function App() {
  return (
    <Routes>
      <Route path="*" element={<OrdersPage />} />
    </Routes>
  );
}
