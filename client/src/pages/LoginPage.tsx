const ERROR_MESSAGES: Record<string, string> = {
  denied: "Access denied",
  state: "Too late, try again",
  failed: "Error, try again",
};

function LoginPage() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");

  return (
    <main>
      <h1>Wrapped</h1>
      {error && <p>{ERROR_MESSAGES[error] ?? ERROR_MESSAGES.failed}</p>}
      <a href="/api/auth/login">Connect Spotify</a>
    </main>
  );
}

export default LoginPage;
