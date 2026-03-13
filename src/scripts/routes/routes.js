import RegisterPage from '../pages/auth/register/register-page';
import LoginPage from '../pages/auth/login/login-page';
import HomePage from '../pages/home/home-page';
import ReportsPage from '../pages/reports/reports-page';
import AdminPage from '../pages/admin/admin-page';
import BookmarkPage from '../pages/bookmark/bookmark-page';
import ReportDetailPage from '../pages/report-detail/report-detail-page';
import NewPage from '../pages/new/new-page';
import { checkAuthenticatedRoute, checkUnauthenticatedRouteOnly } from '../utils/auth';

export const routes = {
  '/login': () => checkUnauthenticatedRouteOnly(new LoginPage()),
  '/register': () => checkUnauthenticatedRouteOnly(new RegisterPage()),

  '/': () => checkAuthenticatedRoute(new HomePage()),
  '/reports': () => checkAuthenticatedRoute(new ReportsPage()),
  '/admin': () => checkAuthenticatedRoute(new AdminPage()),
  '/new': () => checkAuthenticatedRoute(new NewPage()),
  '/reports/:id': () => checkAuthenticatedRoute(new ReportDetailPage()),
  '/bookmark': () => checkAuthenticatedRoute(new BookmarkPage()),
};
