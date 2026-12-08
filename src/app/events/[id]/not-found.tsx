import Link from "next/link";

export default function EventNotFound() {
  return (
    <div className="notice">
      <h1>Подію не знайдено</h1>
      <p>Можливо, її видалили або в посиланні помилка.</p>
      <p>
        <Link href="/">← До всіх подій</Link>
      </p>
    </div>
  );
}
