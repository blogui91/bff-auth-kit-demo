import Link from "next/link";
import type { ReactNode } from "react";

type AuthCardProps = {
  readonly title: string;
  readonly intro?: string;
  readonly links?: readonly { href: string; label: string }[];
  readonly children: ReactNode;
};

export function AuthCard({ title, intro, links, children }: AuthCardProps) {
  return (
    <main className="card">
      <h1>{title}</h1>
      {intro && <p>{intro}</p>}
      {children}
      {links && (
        <nav className="links">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false}>
              {label}
            </Link>
          ))}
        </nav>
      )}
    </main>
  );
}
