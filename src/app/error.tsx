"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="notice">
      <h1>Щось пішло не так</h1>
      <p>Спробуйте оновити сторінку.</p>
      <button type="button" className="btn" onClick={reset}>
        Повторити
      </button>
    </div>
  );
}
