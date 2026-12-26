import { useEffect } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useLocation, useParams } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Home from './pages/Home';
import Explore from './pages/Explore';
import Libraries from './pages/Libraries';
import Contribute from './pages/Contribute';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import StoryEntry from './pages/StoryEntry';
import NotFound from './pages/NotFound';
import { ForgotPassword, PrivacyPage, TermsPage } from './pages/InfoPages';
import { useFolkloreVersion } from './services/folkloreService';
import { fetchCurrentUser } from './services/authService';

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
      { path: 'explore', element: <Explore /> },
      { path: 'search', element: <SearchRedirect /> },
      { path: 'inventory', element: <InventoryRedirect /> },
      { path: 'inventory/:categoryId', element: <InventoryRedirect /> },
      { path: 'corroborate', element: <CorroborateRedirect /> },
      { path: 'libraries', element: <Libraries /> },
      { path: 'contribute', element: <Contribute /> },
      { path: 'sign-in', element: <SignIn /> },
      { path: 'sign-up', element: <SignUp /> },
      { path: 'story/:id', element: <StoryEntry /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: '*', element: <NotFound /> },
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
