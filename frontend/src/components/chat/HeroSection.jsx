import CoffeeIllustration from './CoffeeIllustration.jsx';

export default function HeroSection() {
  return (
    <section className="coffee-hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow text-coffee">A little coffee. A lot of intelligence.</p>
        <h1 id="hero-title">Good days begin <em>with a better brew.</em></h1>
        <p className="hero-description">Ask me anything about your favourite cup.</p>
      </div>
      <CoffeeIllustration />
    </section>
  );
}
