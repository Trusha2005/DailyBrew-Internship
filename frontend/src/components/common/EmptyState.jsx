import Card from './Card.jsx';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <Card className="max-w-3xl px-6 py-9 sm:px-10 sm:py-12" aria-labelledby="page-title">
      {Icon && (
        <span className="mb-6 inline-grid size-12 place-items-center rounded-control bg-cream text-coffee">
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.7} />
        </span>
      )}
      <h1 id="page-title" className="text-4xl font-semibold tracking-tight text-espresso sm:text-5xl">{title}</h1>
      {description && <p className="mt-4 max-w-xl text-base text-muted sm:text-lg">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </Card>
  );
}
