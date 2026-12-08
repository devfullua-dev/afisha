import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/policy";
import { getRefs } from "@/lib/data/queries";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = { title: "Вход", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const next = safeRedirectPath(Array.isArray(params.next) ? params.next[0] : params.next);
  const [{ users }, current] = await Promise.all([getRefs(), getSessionUser()]);
  const groups = [
    { title: "Организаторы", users: users.filter((u) => u.role === "organizer") },
    { title: "Пользователи", users: users.filter((u) => u.role === "user") },
  ];

  return (
    <div className="login">
      <h1>Вход</h1>
      <p className="muted">Без регистрации: выберите пользователя из списка.</p>
      {params.error ? <p className="form-error">Пользователь не найден.</p> : null}
      {current ? <p>Сейчас вы вошли как <strong>{current.name}</strong>.</p> : null}
      {groups.map((g) => (
        <section key={g.title}>
          <h2>{g.title}</h2>
          <ul className="user-list">
            {g.users.map((u) => (
              <li key={u.id}>
                <form method="post" action="/api/session">
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="next" value={next} />
                  <button type="submit" className="btn btn-outline user-btn" data-testid={`login-${u.id}`}>
                    {u.name}
                    {current?.id === u.id ? " (вы)" : ""}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
