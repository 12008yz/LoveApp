import Link from "next/link";
import { HOME_SHORTCUTS } from "@/lib/home-shortcuts";

export function HomeHub() {
  return (
    <section className="home-hub" aria-label="Разделы">
      <ul className="home-hub__grid">
        {HOME_SHORTCUTS.map((item) => (
          <li key={item.href}>
            <Link href={item.href} prefetch scroll={false} className="home-tile">
              <img
                className="home-tile__icon"
                src={item.icon}
                alt=""
                width={48}
                height={48}
                decoding="async"
                draggable={false}
              />
              <span className="home-tile__label">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}