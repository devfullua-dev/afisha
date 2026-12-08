import Link from "next/link";
import type { User } from "@/lib/types";

export function Header({ user }: { user: User | null }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="logo">
          Афиша
        </Link>
        <nav className="nav">
          <Link href="/">События</Link>
          {user ? <Link href="/me">Мои события</Link> : null}
          {user?.role === "organizer" ? <Link href="/studio">Кабинет</Link> : null}
        </nav>
        <div className="session">
          {user ? (
            <>
              <span className="muted" data-testid="current-user">
                {user.name}
              </span>
              <a href="/login" className="link">
                Сменить
              </a>
              <form method="post" action="/api/session/logout">
                <button type="submit" className="link">
                  Выйти
                </button>
              </form>
            </>
          ) : (
            <a href="/login" className="btn btn-small">
              Войти
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
