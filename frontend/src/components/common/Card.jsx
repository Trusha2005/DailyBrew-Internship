export default function Card({ children, className = '', ...props }) {
  return (
    <section className={`rounded-surface border border-border bg-vanilla ${className}`} {...props}>
      {children}
    </section>
  );
}
