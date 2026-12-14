export const ticketLabels = { open: 'Open', closed: 'Closed', whatsapp: 'WhatsApp', email: 'Email' };

export function ticketError(error) {
  const messages = {
    401: 'Your session has expired. Sign in to continue.',
    403: 'Your session could not verify this action. Reload and try again.',
    404: 'This support ticket could not be found.',
    409: 'Only open tickets can generate suggested replies. Refresh the ticket or reopen it.',
    422: 'Check the ticket information and try again.',
    503: 'The support database is temporarily unavailable. Try again shortly.',
  };
  return messages[error.status] ?? 'Could not reach the support service. Check your connection and try again.';
}

export function makeDraft(template) {
  return { text: template.suggested_reply, subject: template.suggested_subject ?? '' };
}

export function hasDraftEdits(template, draft) {
  if (!template) return false;
  return template.suggested_reply !== draft.text || (template.suggested_subject ?? '') !== draft.subject;
}
