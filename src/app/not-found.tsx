import Link from "next/link";

export default function NotFound() {
  return (
    <div className="notice">
      <h1>Страница не найдена</h1>
      <p>
        <Link href="/">← На афишу</Link>
      </p>
    </div>
  );
}
