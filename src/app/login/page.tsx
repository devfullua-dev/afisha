import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/policy";
import { getRefs } from "@/lib/data/queries";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = { title: "Вхід", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const next = safeRedirectPath(Array.isArray(params.next) ? params.next[0] : params.next);
  const [{ users }, current] = await Promise.all([getRefs(), getSessionUser()]);
  const groups = [
    { title: "Організатори", users: users.filter((u) => u.role === "organizer") },
    { title: "Користувачі", users: users.filter((u) => u.role === "user") },
  ];

  return (
    <div className="login">
      <h1>Вхід</h1>
      <p className="muted">Без реєстрації: оберіть користувача зі списку.</p>
      {params.error ? <p className="form-error">Користувача не знайдено.</p> : null}
      {current ? <p>Зараз ви увійшли як <strong>{current.name}</strong>.</p> : null}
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
                    {current?.id === u.id ? " (ви)" : ""}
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
