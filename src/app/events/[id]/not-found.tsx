import Link from "next/link";

export default function EventNotFound() {
  return (
    <div className="notice">
      <h1>Событие не найдено</h1>
      <p>Возможно, его удалили или в ссылке опечатка.</p>
      <p>
        <Link href="/">← Ко всем событиям</Link>
      </p>
    </div>
  );
}
