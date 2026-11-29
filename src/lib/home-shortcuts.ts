export type HomeShortcut = {
  href: string;
  label: string;
  emoji: string;
};

export const HOME_SHORTCUTS: HomeShortcut[] = [
  { href: "/chat", label: "Чат", emoji: "💬" },
  { href: "/diary", label: "Дневник", emoji: "📔" },
  { href: "/album", label: "Альбом", emoji: "🖼️" },
  { href: "/letters", label: "Письма", emoji: "💌" },
  { href: "/pings", label: "Сигналы", emoji: "💗" },
  { href: "/calendar", label: "Календарь", emoji: "📅" },
  { href: "/map", label: "Свидания", emoji: "📍" },
  { href: "/constellation", label: "Созвездие", emoji: "✨" },
  { href: "/games", label: "Игры", emoji: "🎮" },
];