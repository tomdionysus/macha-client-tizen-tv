/**
 * Parenthesises the three functions the legacy bundle nests the whole
 * application in, so that Chromium 47 compiles each once.
 *
 * `@vitejs/plugin-legacy` emits one chunk: `!function(){ ... System.register(
 * [], function(){ return { execute: function(){ <everything> } } }) }()`.
 * V8 of that age pre-parses a function it does not expect to run and parses it
 * in full when it is called, so each of the three levels parsed all 700 KB
 * again: 18.2 s of a launch on the set, in three equal parts (measured,
 * 2026-12-02). A function that follows `(` is compiled at once, which brought
 * the launch to 6.9 s. Only parentheses are added: the code is unchanged.
 *
 * Throws when the bundle is not that shape, so a change in the plugin's output
 * fails the build instead of quietly bringing the 18 s back.
 */

/** The ESTree node fields read here; `parse` is Vite's `parseAst`, passed in. */
interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

type Parse = (code: string) => unknown;

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';
}

function children(node: Node): Node[] {
  const found: Node[] = [];
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) found.push(...value.filter(isNode));
    else if (isNode(value)) found.push(value);
  }
  return found;
}

function findAll(root: Node, match: (node: Node) => boolean): Node[] {
  const found: Node[] = [];
  const pending = [root];
  while (pending.length > 0) {
    const node = pending.pop() as Node;
    if (match(node)) found.push(node);
    pending.push(...children(node));
  }
  return found;
}

function isSystemRegister(node: Node): boolean {
  if (node.type !== 'CallExpression' || !isNode(node.callee) || node.callee.type !== 'MemberExpression') return false;
  const { object, property } = node.callee as Node & { object: Node; property: Node };
  return object.type === 'Identifier' && object.name === 'System' && property.type === 'Identifier' && property.name === 'register';
}

function shapeError(what: string): Error {
  return new Error(`eagerCompile: the legacy bundle is not the expected shape (${what}); see src/build/eagerCompile.ts`);
}

export function eagerCompile(code: string, parse: Parse): string {
  const program = parse(code);
  if (!isNode(program) || program.type !== 'Program') throw shapeError('no program');
  const body = (program.body as Node[]).filter((statement) => statement.type !== 'EmptyStatement');
  const statement = body[0];
  if (body.length !== 1 || statement?.type !== 'ExpressionStatement') throw shapeError('not one statement');

  // `!function(){...}()`: the `!` becomes `(`, closed after the function.
  const outer = statement.expression as Node & { operator?: string; argument?: Node };
  const call = outer.argument as (Node & { callee?: Node }) | undefined;
  if (outer.type !== 'UnaryExpression' || outer.operator !== '!' || call?.type !== 'CallExpression' || call.callee?.type !== 'FunctionExpression') {
    throw shapeError('no outer function');
  }

  const registers = findAll(program, isSystemRegister);
  if (registers.length !== 1) throw shapeError(`${registers.length} System.register calls`);
  const declare = (registers[0]?.arguments as Node[] | undefined)?.[1];
  if (declare?.type !== 'FunctionExpression') throw shapeError('no declare function');

  const executes = findAll(declare, (node) => {
    if (node.type !== 'Property' || !isNode(node.key) || !isNode(node.value)) return false;
    return node.key.type === 'Identifier' && node.key.name === 'execute' && node.value.type === 'FunctionExpression';
  });
  const execute = executes[0]?.value as Node | undefined;
  if (executes.length !== 1 || !execute) throw shapeError(`${executes.length} execute functions`);

  const edits: { at: number; remove: number; text: string }[] = [
    { at: outer.start, remove: 1, text: '(' },
    { at: call.callee.end, remove: 0, text: ')' },
    { at: declare.start, remove: 0, text: '(' },
    { at: declare.end, remove: 0, text: ')' },
    { at: execute.start, remove: 0, text: '(' },
    { at: execute.end, remove: 0, text: ')' },
  ];
  let result = code;
  for (const edit of edits.sort((a, b) => b.at - a.at)) {
    result = result.slice(0, edit.at) + edit.text + result.slice(edit.at + edit.remove);
  }
  return result;
}
