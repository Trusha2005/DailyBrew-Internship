import { toCsv } from './analyticsExport.js';

export const ORIGINS = { original: 'Original assignment', additional: 'Assignment addition' };

export function entryTopics(entries) {
  const counts = new Map();
  for (const { topic } of entries) counts.set(topic, (counts.get(topic) ?? 0) + 1);
  return [...counts].sort(([left], [right]) => left.localeCompare(right))
    .map(([topic, count]) => ({ topic, count }));
}

export function browseEntries(entries, { search = '', topic = '', sort = 'id' } = {}) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    const content = `${entry.id} ${entry.topic} ${entry.text}`.toLowerCase();
    return (!topic || entry.topic === topic) && terms.every((term) => content.includes(term));
  }).sort((left, right) => left[sort].localeCompare(right[sort]) || left.id.localeCompare(right.id));
}

export function contextReduction(total, selected) {
  return Number.isInteger(total) && total > 0 && Number.isInteger(selected) && selected >= 0 && selected <= total
    ? (total - selected) / total * 100 : null;
}

export function readKnowledge(payload) {
  if (!Array.isArray(payload?.entries) || payload.count !== payload.entries.length
      || !payload.entries.every((entry) => ['id', 'topic', 'text'].every((key) => typeof entry?.[key] === 'string' && entry[key].trim()))
      || new Set(payload.entries.map((entry) => entry.id)).size !== payload.entries.length) {
    throw new Error('The backend returned invalid knowledge data.');
  }
  return payload;
}

export function knowledgeExport(entries, format) {
  const records = entries.map(({ id, topic, text }) => ({ id, topic, text }));
  return format === 'csv'
    ? { text: toCsv(records) || '"id","topic","text"\r\n', mime: 'text/csv;charset=utf-8', file: 'knowledge-base.csv' }
    : { text: JSON.stringify(records, null, 2) + '\n', mime: 'application/json', file: 'knowledge-base.json' };
}
