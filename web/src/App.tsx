import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Campaigns from './pages/Campaigns';
import CampaignDetail from './pages/CampaignDetail';
import Redemptions from './pages/Redemptions';
import { getCurrentUser } from './lib/api';

function RequireAuth({ children }: { children: JSX.Element }) {
  return getCurrentUser() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<Overview />} />
          <Route path="campaigns" element={<Campaigns />} />
          <Route path="campaigns/:id" element={<CampaignDetail />} />
          <Route path="redemptions" element={<Redemptions />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
