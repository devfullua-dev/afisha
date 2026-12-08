import Link from "next/link";

export default function NotFound() {
  return (
    <div className="notice">
      <h1>Сторінку не знайдено</h1>
      <p>
        <Link href="/">← На афішу</Link>
      </p>
    </div>
  );
}
