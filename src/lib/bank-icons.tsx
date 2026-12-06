import type { ReactNode } from "react";

export type BankBrand =
  | "itau"
  | "atlas"
  | "gnb"
  | "sudameris"
  | "ueno"
  | "card"
  | "other";

export function detectBank(name: string): BankBrand {
  const n = name.trim().toLowerCase();
  if (n.includes("itau") || n.includes("itaú")) return "itau";
  if (n.includes("atlas")) return "atlas";
  if (n.includes("gnb")) return "gnb";
  if (n.includes("sudameris")) return "sudameris";
  if (n.includes("ueno")) return "ueno";
  if (n.includes("tc ") || n.startsWith("tc") || n.includes(" tarjeta") || n.includes("tarjeta")) {
    return "card";
  }
  return "other";
}

function Badge({
  bg,
  children,
  title,
}: {
  bg: string;
  children: ReactNode;
  title: string;
}) {
  return (
    <span
      title={title}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg shadow-sm ring-1 ring-white/15"
      style={{ background: bg }}
      aria-hidden
    >
      {children}
    </span>
  );
}

export function BankIcon({ name, className = "" }: { name: string; className?: string }) {
  const brand = detectBank(name);

  if (brand === "itau") {
    return (
      <Badge bg="#EC7000" title="Itaú">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <path
            d="M11.2 8.2c1.35-1.7 3.2-2.5 4.95-2.5 2.7 0 4.55 1.7 4.55 4.35 0 1.45-.55 2.7-1.85 4.55l-5.7 8.2h3.45l5.35-7.7c1.75-2.5 2.55-4.35 2.55-6.55C24.5 4.35 21.2 1.6 16.3 1.6c-3.15 0-5.85 1.4-7.7 3.85L11.2 8.2Zm1.05 17.6h3.35V28H12.25v-2.2Z"
            fill="#fff"
          />
        </svg>
      </Badge>
    );
  }

  if (brand === "atlas") {
    return (
      <Badge bg="#0B3D91" title="Banco Atlas">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <path d="M16 5.5 6.5 26h3.4l1.7-3.9h8.8L22.1 26H25.5L16 5.5Zm0 5.2 3.2 7.4h-6.4L16 10.7Z" fill="#fff" />
          <path d="M8 22.8h16" stroke="#F5C518" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </Badge>
    );
  }

  if (brand === "gnb") {
    return (
      <Badge bg="#0F6B3D" title="GNB">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <circle cx="16" cy="16" r="10.5" stroke="#fff" strokeWidth="2" />
          <path
            d="M11.2 16.2c0-2.7 1.9-4.6 4.7-4.6 1.9 0 3.2.8 4 2.1l-2.1 1.15c-.4-.7-1.05-1.15-1.95-1.15-1.35 0-2.25 1.05-2.25 2.5s.9 2.5 2.25 2.5c.95 0 1.6-.45 2.05-1.2l2.1 1.1c-.75 1.35-2.2 2.3-4.2 2.3-2.85 0-4.7-1.95-4.7-4.7Z"
            fill="#fff"
          />
        </svg>
      </Badge>
    );
  }

  if (brand === "sudameris") {
    return (
      <Badge bg="#C8102E" title="Sudameris">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <path
            d="M16 6c-4.2 0-7.2 2.4-7.2 5.8 0 2.5 1.5 4.1 4.4 5.1l2.1.7c1.7.55 2.4 1.1 2.4 2.1 0 1.2-1.1 2-2.9 2-1.7 0-3-.7-3.8-1.9l-2.3 1.5C9.8 23.4 12.2 25 16 25c4.3 0 7.3-2.3 7.3-5.9 0-2.6-1.6-4.2-4.8-5.3l-2.2-.75c-1.5-.5-2.1-1.05-2.1-1.95 0-1.1 1-1.85 2.6-1.85 1.5 0 2.7.6 3.5 1.6l2.2-1.5C21.6 7.4 19.2 6 16 6Z"
            fill="#fff"
          />
        </svg>
      </Badge>
    );
  }

  if (brand === "ueno") {
    return (
      <Badge bg="#111111" title="ueno">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <rect x="7" y="9" width="18" height="14" rx="3" stroke="#A8FF4A" strokeWidth="2" />
          <path d="M11 16.5h10" stroke="#A8FF4A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </Badge>
    );
  }

  if (brand === "card") {
    return (
      <Badge bg="#2A3D35" title="Tarjeta">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <rect x="5" y="9" width="22" height="14" rx="2.5" stroke="#9BB0A6" strokeWidth="1.8" />
          <path d="M5 14h22" stroke="#9BB0A6" strokeWidth="1.8" />
          <path d="M9 20h6" stroke="#5DCC9A" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </Badge>
    );
  }

  return (
    <Badge bg="#24352E" title="Deuda">
      <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
        <circle cx="16" cy="16" r="9" stroke="#9BB0A6" strokeWidth="1.8" />
        <path d="M16 11v6l3.5 2" stroke="#9BB0A6" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </Badge>
  );
}
