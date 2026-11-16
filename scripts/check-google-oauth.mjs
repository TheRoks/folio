// Diagnostic only: this deliberately uses an invalid authorization code.
// It sends the configured client credentials to Google's token endpoint and
// prints only the HTTP status and a small allowlist of OAuth error codes.
const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const baseUrl = process.env.BETTER_AUTH_URL;
if (!clientId || !clientSecret || !baseUrl) {
  console.error('Missing Google or Better Auth configuration.');
  process.exit(1);
}
let redirect;
try {
  const url = new URL(baseUrl);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.protocol !== 'http:')
    throw new Error('not local');
  redirect = new URL('/api/auth/callback/google', url).href;
} catch {
  console.error('BETTER_AUTH_URL must be a local HTTP URL for this diagnostic.');
  process.exit(1);
}
const params = new URLSearchParams({
  client_id: clientId,
  client_secret: clientSecret,
  code: 'folio-intentionally-invalid-authorization-code',
  code_verifier: 'a'.repeat(64),
  grant_type: 'authorization_code',
  redirect_uri: redirect,
});
try {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json().catch(() => ({}));
  const allowed = [
    'invalid_client',
    'invalid_grant',
    'invalid_request',
    'unauthorized_client',
    'redirect_uri_mismatch',
  ];
  const code = allowed.includes(payload.error) ? payload.error : 'unclassified';
  console.log(`Google token endpoint: HTTP ${response.status}, ${code}`);
  // Categorize descriptions locally; never print Google's raw response.
  const description =
    typeof payload.error_description === 'string' ? payload.error_description : '';
  if (/client secret/i.test(description) && /incorrect|invalid/i.test(description))
    console.log('Google specifically reported an invalid client secret.');
  else if (/client.*(not found|does not exist|deleted)/i.test(description))
    console.log('Google reported that the OAuth client could not be found.');
  else if (/disabled/i.test(description))
    console.log('Google reported a disabled client or credential.');
  else if (/redirect.uri/i.test(description)) console.log('Google reported a redirect URI issue.');
  else if (description)
    console.log('Google returned an error description that did not match a known category.');
  if (code === 'invalid_client')
    console.log('Google rejected the OAuth client credentials or client configuration.');
  else if (code === 'invalid_grant')
    console.log(
      'Google rejected the intentionally invalid code; this does not by itself verify the real sign-in flow.',
    );
  else console.log('The response needs further investigation.');
} catch {
  console.error('Could not reach Google’s token endpoint. Check network connectivity.');
  process.exitCode = 1;
}
