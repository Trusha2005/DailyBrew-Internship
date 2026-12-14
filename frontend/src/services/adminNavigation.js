const adminDestinations = new Set(['/admin/performance', '/admin/knowledge', '/admin/chatbot-testing', '/admin/orders', '/admin/tickets', '/admin/alerts']);

export function getAdminDestination(path) {
  return adminDestinations.has(path) ? path : '/admin/performance';
}
