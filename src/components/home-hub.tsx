import Link from "next/link";
import { HOME_SHORTCUTS } from "@/lib/home-shortcuts";

export function HomeHub() {
  return (
    <section className="home-hub" aria-label="Разделы">
      <ul className="home-hub__grid">
        {HOME_SHORTCUTS.map((item) => (
          <li key={item.href}>
            <Link href={item.href} prefetch scroll={false} className="home-tile">
              <span className="home-tile__emoji" aria-hidden>
                {item.emoji}
              </span>
              <span className="home-tile__label">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}