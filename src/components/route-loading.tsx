type RouteLoadingVariant = "default" | "chat" | "diary";

export function RouteLoading({ variant = "default" }: { variant?: RouteLoadingVariant }) {
  return (
    <div
      className={
        variant === "default" ? "route-loading" : `route-loading route-loading--${variant}`
      }
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="route-loading__dot" aria-hidden />
      <span className="route-loading__text">Загружаем…</span>
    </div>
  );
}