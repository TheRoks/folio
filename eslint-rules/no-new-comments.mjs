import { readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const baselinePath = fileURLToPath(new URL('../eslint/comment-baseline.json', import.meta.url));
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));

function countsFor(file) {
  const values = baseline[file] ?? [];
  return values.reduce(
    (counts, value) => counts.set(value, (counts.get(value) ?? 0) + 1),
    new Map(),
  );
}

const noNewComments = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow new comments outside the checked-in legacy baseline' },
    schema: [],
    messages: {
      newComment:
        'New code comments are disallowed. Remove the comment or move the decision into an ADR.',
      staleBaseline: 'Remove this unused legacy comment from the comment baseline.',
    },
  },
  create(context) {
    const file = relative(process.cwd(), context.filename).split(sep).join('/');
    const allowed = countsFor(file);
    const encountered = new Map();
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const value = context.sourceCode.text.slice(comment.range[0], comment.range[1]).trim();
          const count = (encountered.get(value) ?? 0) + 1;
          encountered.set(value, count);
          if (count > (allowed.get(value) ?? 0)) {
            context.report({ loc: comment.loc, messageId: 'newComment' });
          }
        }
      },
      'Program:exit'(node) {
        for (const [value, count] of allowed) {
          if (count > (encountered.get(value) ?? 0)) {
            context.report({ node, messageId: 'staleBaseline' });
          }
        }
      },
    };
  },
};

export default noNewComments;
