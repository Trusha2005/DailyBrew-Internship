import { ArrowUpRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';

export default function SuggestionCard({ category, title, question, onChoose }) {
  const reducedMotion = useReducedMotion();
  return (
    <motion.button type="button" className="suggestion-card" onClick={() => onChoose(question)}
      whileHover={reducedMotion ? undefined : { y: -2 }} transition={{ duration: 0.16 }}>
      <span className="min-w-0">
        <span className="eyebrow block text-coffee">{category}</span>
        <span className="suggestion-title">{title}</span>
        <span className="suggestion-question">{question}</span>
      </span>
      <span className="suggestion-arrow"><ArrowUpRight size={17} aria-hidden="true" /></span>
    </motion.button>
  );
}
