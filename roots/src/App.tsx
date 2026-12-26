import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useLocation, useParams } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Home from './pages/Home';
import { useFolkloreVersion } from './services/folkloreService';
import { fetchCurrentUser } from './services/authService';

const Explore = lazy(() => import('./pages/Explore'));
const Libraries = lazy(() => import('./pages/Libraries'));
const Contribute = lazy(() => import('./pages/Contribute'));
const SignIn = lazy(() => import('./pages/SignIn'));
const SignUp = lazy(() => import('./pages/SignUp'));
const StoryEntry = lazy(() => import('./pages/StoryEntry'));
const NotFound = lazy(() => import('./pages/NotFound'));
const ForgotPassword = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.ForgotPassword })));
const PrivacyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.TermsPage })));

function lazyPage(node: ReactNode) {
  return <Suspense fallback={null}>{node}</Suspense>;
}

function InventoryRedirect() {
  const { categoryId } = useParams();
  const params = new URLSearchParams(useLocation().search);
  if (categoryId) params.set('category', categoryId);
  return <Navigate replace to={{ pathname: '/libraries', search: params.toString(), hash: '#lib-shelves' }} />;
}

function SearchRedirect() {
  const { search } = useLocation();
  return <Navigate replace to={{ pathname: '/explore', search }} />;
}

function CorroborateRedirect() {
  const params = new URLSearchParams(useLocation().search);
  const id = params.get('id');
  if (id && !params.get('story')) {
    params.set('story', id);
    params.delete('id');
  }
  const search = params.toString();
  return <Navigate replace to={{ pathname: '/explore', search: search ? `?${search}` : '' }} />;
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'explore', element: lazyPage(<Explore />) },
      { path: 'search', element: <SearchRedirect /> },
      { path: 'inventory', element: <InventoryRedirect /> },
      { path: 'inventory/:categoryId', element: <InventoryRedirect /> },
      { path: 'corroborate', element: <CorroborateRedirect /> },
      { path: 'libraries', element: lazyPage(<Libraries />) },
      { path: 'contribute', element: lazyPage(<Contribute />) },
      { path: 'sign-in', element: lazyPage(<SignIn />) },
      { path: 'sign-up', element: lazyPage(<SignUp />) },
      { path: 'story/:id', element: lazyPage(<StoryEntry />) },
      { path: 'forgot-password', element: lazyPage(<ForgotPassword />) },
      { path: 'terms', element: lazyPage(<TermsPage />) },
      { path: 'privacy', element: lazyPage(<PrivacyPage />) },
      { path: '*', element: lazyPage(<NotFound />) },
    ],
  },
]);

/** Application root: mounts the single-page router. */
export default function App() {
  // Data loading only (no visual effect): when a backend is configured,
  // swap the folklore facade to backend records and restore any session cookie.
  useFolkloreVersion();
  useEffect(() => {
    void fetchCurrentUser().catch(() => {});
  }, []);
  return <RouterProvider router={router} />;
}
