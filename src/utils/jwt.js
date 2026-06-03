export function decodeJwt(token) {
  try {
    const payload = token.split('.')[1];
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return decoded;
  } catch {
    return null;
  }
}

export function getUserIdFromToken(token) {
  const decoded = decodeJwt(token);
  if (!decoded) return null;
  // userId is stored as a separate claim; sub is the email (not numeric)
  return decoded.userId || decoded.id || null;
}
