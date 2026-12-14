import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout.jsx';
import CustomerLayout from './layouts/CustomerLayout.jsx';
import ProtectedRoute from './components/admin/ProtectedRoute.jsx';
import AdminLogin from './pages/admin/AdminLogin.jsx';
import CoffeeAssistant from './pages/CoffeeAssistant.jsx';
import NotFound from './pages/NotFound.jsx';
import useConversations from './hooks/useConversations.js';
import { AdminAuthProvider } from './context/AuthContext.jsx';

const PerformanceLab = lazy(() => import('./pages/admin/PerformanceLab.jsx'));
const KnowledgeLibrary = lazy(() => import('./pages/admin/KnowledgeLibrary.jsx'));
const ChatbotPlayground = lazy(() => import('./pages/admin/ChatbotPlayground.jsx'));
const OrderManagement = lazy(() => import('./pages/admin/OrderManagement.jsx'));
const SupportTickets = lazy(() => import('./pages/admin/SupportTickets.jsx'));
const Alerts = lazy(() => import('./pages/admin/Alerts.jsx'));

export default function App() {
  // Keep browser-local chat alive during navigation. Only the customer layout receives it.
  const chat = useConversations();
  return (
    <Routes>
      <Route element={<CustomerLayout chat={chat} />}>
        <Route index element={<CoffeeAssistant />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/performance" element={<Navigate to="/admin/performance" replace />} />
      <Route path="/knowledge" element={<Navigate to="/admin/knowledge" replace />} />
      <Route path="admin" element={<AdminAuthProvider />}>
        <Route path="login" element={<AdminLogin />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="performance" replace />} />
            <Route path="performance" element={
              <Suspense fallback={<p role="status" className="text-coffee">Opening Performance Lab…</p>}>
                <PerformanceLab />
              </Suspense>
            } />
            <Route path="knowledge" element={
              <Suspense fallback={<p role="status" className="text-coffee">Opening Knowledge Library…</p>}>
                <KnowledgeLibrary />
              </Suspense>
            } />
            <Route path="chatbot-testing" element={
              <Suspense fallback={<p role="status" className="text-coffee">Opening Chatbot Playground…</p>}>
                <ChatbotPlayground />
              </Suspense>
            } />
            <Route path="orders" element={
              <Suspense fallback={<p role="status" className="text-coffee">Opening Order Management…</p>}>
                <OrderManagement />
              </Suspense>
            } />
            <Route path="tickets" element={
              <Suspense fallback={<p role="status" className="text-coffee">Opening Support Studio…</p>}>
                <SupportTickets />
              </Suspense>
            } />
            <Route path="alerts" element={
              <Suspense fallback={<p role="status" className="text-coffee">Opening Attention Center…</p>}>
                <Alerts />
              </Suspense>
            } />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
