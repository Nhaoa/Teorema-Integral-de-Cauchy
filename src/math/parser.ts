import {
  Complex,
  I,
  add,
  sub,
  neg,
  mul,
  div,
  pow,
  sin,
  cos,
  tan,
  sinh,
  cosh,
  exp,
  log,
  sqrt,
  abs,
  conj,
  c,
} from './complex';

type TokenType = 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'eof';

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

export type ExprNode =
  | { kind: 'const'; value: Complex }
  | { kind: 'var' }
  | { kind: 'unary'; op: '+' | '-'; expr: ExprNode }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: string; arg: ExprNode };

export type ParseResult =
  | { ok: true; ast: ExprNode; evaluate: (z: Complex) => Complex }
  | { ok: false; error: string };

const FUNCTIONS = new Set([
  'sin',
  'sen',
  'cos',
  'tan',
  'tg',
  'sinh',
  'cosh',
  'exp',
  'ln',
  'log',
  'sqrt',
  'abs',
  'conj',
  're',
  'im',
]);

function tokenize(input: string): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const tokens: Token[] = [];
  const normalized = input
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi');

  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dots = 0;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        if (normalized[i] === '.') dots++;
        i++;
      }
      if (dots > 1) {
        return { ok: false, error: `Número inválido na posição ${start + 1}.` };
      }
      const raw = normalized.slice(start, i);
      if (raw === '.') {
        return { ok: false, error: `Ponto decimal isolado na posição ${start + 1}.` };
      }
      tokens.push({ type: 'number', value: raw, pos: start });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      const start = i;
      while (i < normalized.length && /[a-zA-Z]/.test(normalized[i])) {
        i++;
      }
      const word = normalized.slice(start, i).toLowerCase();
      tokens.push({ type: 'ident', value: word, pos: start });
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(', pos: i });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')', pos: i });
      i++;
      continue;
    }
    return { ok: false, error: `Caractere não reconhecido "${ch}" na posição ${i + 1}.` };
  }

  tokens.push({ type: 'eof', value: '', pos: normalized.length });
  return { ok: true, tokens };
}

function shouldInsertImplicitMul(prev: Token, next: Token): boolean {
  const prevCanEndValue =
    prev.type === 'number' ||
    prev.type === 'rparen' ||
    (prev.type === 'ident' && !FUNCTIONS.has(prev.value));

  const nextCanStartValue =
    next.type === 'lparen' || next.type === 'ident' || next.type === 'number';

  return prevCanEndValue && nextCanStartValue;
}

function insertImplicitMultiplication(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const curr = tokens[i];
    if (out.length > 0 && curr.type !== 'eof') {
      const prev = out[out.length - 1];
      if (shouldInsertImplicitMul(prev, curr)) {
        out.push({ type: 'op', value: '*', pos: curr.pos });
      }
    }
    out.push(curr);
  }
  return out;
}

export function evalAst(node: ExprNode, z: Complex): Complex {
  switch (node.kind) {
    case 'const':
      return node.value;
    case 'var':
      return z;
    case 'unary': {
      const v = evalAst(node.expr, z);
      return node.op === '-' ? neg(v) : v;
    }
    case 'binary': {
      const l = evalAst(node.left, z);
      const r = evalAst(node.right, z);
      switch (node.op) {
        case '+':
          return add(l, r);
        case '-':
          return sub(l, r);
        case '*':
          return mul(l, r);
        case '/':
          return div(l, r);
        case '^':
          return pow(l, r);
      }
    }
    case 'call': {
      const v = evalAst(node.arg, z);
      switch (node.fn) {
        case 'sin':
        case 'sen':
          return sin(v);
        case 'cos':
          return cos(v);
        case 'tan':
        case 'tg':
          return tan(v);
        case 'sinh':
          return sinh(v);
        case 'cosh':
          return cosh(v);
        case 'exp':
          return exp(v);
        case 'ln':
        case 'log':
          return log(v);
        case 'sqrt':
          return sqrt(v);
        case 'abs':
          return c(abs(v), 0);
        case 'conj':
          return conj(v);
        case 're':
          return c(v.re, 0);
        case 'im':
          return c(v.im, 0);
        default:
          return { re: Number.NaN, im: Number.NaN };
      }
    }
  }
}

export function parseComplexExpression(rawInput: string): ParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Digite uma expressão em z, como z^2 ou 1/(z - 1).' };
  }

  const tokRes = tokenize(trimmed);
  if (!tokRes.ok) return tokRes;

  const tokens = insertImplicitMultiplication(tokRes.tokens);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): ExprNode {
    let left = parseTerm();
    while (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      const right = parseTerm();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseTerm(): ExprNode {
    let left = parseUnary();
    while (peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value as '*' | '/';
      const right = parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseUnary(): ExprNode {
    if (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      // Unary applies to power so -z^2 parses as -(z^2)
      const expr = parseUnary();
      return { kind: 'unary', op, expr };
    }
    return parsePower();
  }

  function parsePower(): ExprNode {
    const base = parsePrimary();
    if (peek().type === 'op' && peek().value === '^') {
      consume();
      const exponent = parseUnary();
      return { kind: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  function parsePrimary(): ExprNode {
    const tok = peek();
    if (tok.type === 'number') {
      consume();
      return { kind: 'const', value: c(Number.parseFloat(tok.value), 0) };
    }
    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'z') {
        return { kind: 'var' };
      }
      if (tok.value === 'i') {
        return { kind: 'const', value: I };
      }
      if (tok.value === 'pi') {
        return { kind: 'const', value: c(Math.PI, 0) };
      }
      if (tok.value === 'e') {
        return { kind: 'const', value: c(Math.E, 0) };
      }
      if (FUNCTIONS.has(tok.value)) {
        if (peek().type !== 'lparen') {
          throw new Error(`Use parênteses após "${tok.value}", por exemplo ${tok.value}(z).`);
        }
        consume(); // '('
        const arg = parseExpression();
        if (peek().type !== 'rparen') {
          throw new Error(`Falta fechar o parêntese de "${tok.value}(...)".`);
        }
        consume(); // ')'
        return { kind: 'call', fn: tok.value, arg };
      }
      throw new Error(
        `Símbolo desconhecido "${tok.value}". Use a variável z, constantes (i, pi, e) ou funções como sin, cos, exp, ln, sqrt.`
      );
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpression();
      if (peek().type !== 'rparen') {
        throw new Error('Parêntese aberto "(" não foi fechado.');
      }
      consume();
      return inner;
    }
    if (tok.type === 'eof') {
      throw new Error('Expressão incompleta no final.');
    }
    throw new Error(`Token inesperado "${tok.value}".`);
  }

  try {
    const ast = parseExpression();
    if (peek().type !== 'eof') {
      return {
        ok: false,
        error: `Expressão inesperada a partir de "${peek().value}".`,
      };
    }
    return {
      ok: true,
      ast,
      evaluate: (z: Complex) => evalAst(ast, z),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro ao interpretar a função.',
    };
  }
}
