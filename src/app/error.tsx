"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="notice">
      <h1>Что-то пошло не так</h1>
      <p>Попробуйте обновить страницу.</p>
      <button type="button" className="btn" onClick={reset}>
        Повторить
      </button>
    </div>
  );
}
