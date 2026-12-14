export default function WelcomeMessage() {
  return (
    <section className="welcome-message" aria-label="Welcome message">
      <img src="/brew-buddy.svg" width="36" height="36" alt="" className="shrink-0" />
      <div className="welcome-bubble">
        <p className="text-sm font-semibold text-espresso">Brew Buddy</p>
        <p className="mt-1 text-sm text-muted">Hello, coffee lover! I'm here to make your coffee journey a little smoother. What are we brewing today?</p>
      </div>
    </section>
  );
}
