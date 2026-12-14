export default function WorkspaceTabs({ tabs, active, onSelect, label, className, prefix = '' }) {
  function navigate(event, index) {
    const direction = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    let next;
    if (direction) next = (index + direction + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    onSelect(tabs[next][0]);
    event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next]?.focus();
  }

  return (
    <div className={className} role="tablist" aria-label={label}>
      {tabs.map(([id, name], index) => (
        <button type="button" role="tab" id={`${prefix}tab-${id}`} key={id} aria-selected={active === id}
          aria-controls={`${prefix}panel-${id}`} tabIndex={active === id ? 0 : -1}
          onClick={() => onSelect(id)} onKeyDown={(event) => navigate(event, index)}>{name}</button>
      ))}
    </div>
  );
}
