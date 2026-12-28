// Derivado de destinoteca (https://github.com/oierlauzi/destinoteca).
// Copyright (c) 2026 Oier Lauzirika Zarrabeitia and contributors.
// Licencia MIT; ver web/solari/LICENSE.

// Árbol SVG mínimo (de src/lib/hardware/svg.ts) y el plegado de mayúsculas de cp437.ts.











export function h(tag        , attrs        = {}, children                     = [], ref               )        {
  return { tag, attrs, children, ref };
}

export const SVG_NS = 'http://www.w3.org/2000/svg';

function escape(value        )         {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function num(value        )         {
  return String(Math.round(value * 1e5) / 1e5);
}

function attr(value                 )         {
  return typeof value === 'number' ? num(value) : escape(value);
}

export function toString(node                )         {
  if (typeof node === 'string') return escape(node);
  let out = `<${node.tag}`;
  for (const [name, value] of Object.entries(node.attrs)) {
    if (value !== undefined) out += ` ${name}="${attr(value)}"`;
  }
  if (node.children.length === 0) return `${out}/>`;
  return `${out}>${node.children.map(toString).join('')}</${node.tag}>`;
}

export function toDom(node       , doc          )             {
  const element = doc.createElementNS(SVG_NS, node.tag)              ;
  for (const [name, value] of Object.entries(node.attrs)) {
    if (value !== undefined) element.setAttribute(name, typeof value === 'number' ? num(value) : value);
  }
  for (const child of node.children) {
    element.appendChild(typeof child === 'string' ? doc.createTextNode(child) : toDom(child, doc));
  }
  node.ref?.(element);
  return element;
}

export function toDocument(root       , comment         )         {
  const withNs        = { ...root, attrs: { xmlns: SVG_NS, ...root.attrs } };
  const note = comment ? `<!-- ${comment.replace(/--/g, '- -')} -->\n` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n${note}${toString(withNs)}\n`;
}

export const cp437 = {
  // Upper case, accents dropped. The tilde (U+0303) is spared: Ñ is the one
  // accented capital these displays do have.
  fold(text        )         {
    return text
      .toUpperCase()
      .normalize('NFD')
      .replace(/[̀-̂̄-ͯ]/g, '')
      .normalize('NFC');
  },
};
