import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import SheetPage from './pages/SheetPage';
import ReportPage from './pages/ReportPage';
import ComplaintPage from './pages/ComplaintPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<SheetPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/c/:id" element={<ComplaintPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
