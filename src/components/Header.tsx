import Link from "next/link";
import type { User } from "@/lib/types";

export function Header({ user }: { user: User | null }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="logo">
          Афіша
        </Link>
        <nav className="nav">
          <Link href="/">Події</Link>
          {user ? <Link href="/me">Мої події</Link> : null}
          {user?.role === "organizer" ? <Link href="/studio">Кабінет</Link> : null}
        </nav>
        <div className="session">
          {user ? (
            <>
              <span className="muted" data-testid="current-user">
                {user.name}
              </span>
              <a href="/login" className="link">
                Змінити
              </a>
              <form method="post" action="/api/session/logout">
                <button type="submit" className="link">
                  Вийти
                </button>
              </form>
            </>
          ) : (
            <a href="/login" className="btn btn-small">
              Увійти
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
