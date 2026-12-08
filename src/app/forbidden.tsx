import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="notice" data-testid="forbidden">
      <h1>Нет доступа</h1>
      <p>Кабинет доступен только организаторам.</p>
      <p>
        <Link href="/login?next=/studio">Войти как организатор</Link> · <Link href="/">На афишу</Link>
      </p>
    </div>
  );
}
