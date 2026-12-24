import { Link, Route, Routes } from 'react-router';
import Layout from '../components/Layout';
import { AuthForm, Protected, Verify } from '../features/auth';
import { FarmPage, Home } from '../features/farms';
import { SchemeList, SchemePage, SchemeForm } from '../features/schemes';
import { AdvicePage, LeafPage, SchemesPage } from '../features/tools';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthForm key="login" />} />
      <Route path="/register" element={<AuthForm key="register" register />} />
      <Route path="/verify" element={<Verify />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Home />} />
        <Route path="farms" element={<Home />} />
        <Route path="farms/new" element={<FarmPage />} />
        <Route path="farms/:farmId" element={<FarmPage />} />
        <Route path="advisory" element={<AdvicePage />} />
        <Route path="schemes" element={<SchemesPage />} />
        <Route path="schemes/all" element={<SchemeList />} />
        <Route path="schemes/new" element={<SchemeForm />} />
        <Route path="schemes/:schemeId" element={<SchemePage />} />
        <Route path="leaf-analysis" element={<LeafPage />} />
        <Route path="*" element={<p>Page not found. <Link to="/" className="underline">Go home</Link></p>} />
      </Route>
    </Routes>
  );
}
