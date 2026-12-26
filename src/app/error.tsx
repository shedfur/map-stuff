"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main style={{ padding: "3rem" }}>
      <h1>Unable to load the atlas</h1>
      <p>Check the database connection and try again.</p>
      <button onClick={reset}>Retry</button>
    </main>
  );
}
