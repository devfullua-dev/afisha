import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="notice" data-testid="forbidden">
      <h1>Немає доступу</h1>
      <p>Кабінет доступний лише організаторам.</p>
      <p>
        <Link href="/login?next=/studio">Увійти як організатор</Link> · <Link href="/">На афішу</Link>
      </p>
    </div>
  );
}
