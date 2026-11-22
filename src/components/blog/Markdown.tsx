import { Fragment, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Block, Inline } from '@/lib/blog/markdown';

/**
 * Renders the blog's markdown tree as React elements. Nothing here uses
 * dangerouslySetInnerHTML, so post text can never become live markup.
 */

const SIZES = '(min-width: 1024px) 46rem, calc(100vw - 2.5rem)';

function Img({ src, alt, w, h, priority }: { src: string; alt: string; w?: number; h?: number; priority?: boolean }) {
  if (w && h && !/^https?:/i.test(src)) {
    return <Image src={src} alt={alt} width={w} height={h} sizes={SIZES} priority={priority} className="bl-img" />;
  }
  // external or unmeasured image: plain tag, still lazy
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" className="bl-img" />;
}

function Link_({ href, title, children }: { href: string; title?: string; children: ReactNode }) {
  if (!href) return <>{children}</>;
  if (href.startsWith('/') && !href.startsWith('//')) return <Link href={href} title={title}>{children}</Link>;
  if (href.startsWith('#')) return <a href={href} title={title}>{children}</a>;
  if (/^(mailto|tel):/i.test(href)) return <a href={href} title={title}>{children}</a>;
  let own = false;
  try {
    const host = new URL(href).hostname;
    own = host === 'paolo.org.uk' || host.endsWith('.paolo.org.uk');
  } catch {}
  return own ? (
    <a href={href} title={title}>{children}</a>
  ) : (
    <a href={href} title={title} target="_blank" rel="noopener noreferrer">{children}</a>
  );
}

export function Inlines({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.t) {
          case 'text': return <Fragment key={i}>{n.v}</Fragment>;
          case 'code': return <code key={i}>{n.v}</code>;
          case 'em': return <em key={i}><Inlines nodes={n.c} /></em>;
          case 'strong': return <strong key={i}><Inlines nodes={n.c} /></strong>;
          case 'del': return <del key={i}><Inlines nodes={n.c} /></del>;
          case 'br': return <br key={i} />;
          case 'link': return <Link_ key={i} href={n.href} title={n.title}><Inlines nodes={n.c} /></Link_>;
          case 'img': return <Img key={i} src={n.src} alt={n.alt} w={n.w} h={n.h} />;
        }
      })}
    </>
  );
}

function Blocks({ blocks, tight = false }: { blocks: Block[]; tight?: boolean }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'p':
            return tight ? <Fragment key={i}><Inlines nodes={b.c} /></Fragment> : <p key={i}><Inlines nodes={b.c} /></p>;
          case 'h': {
            const H = `h${b.level}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            return (
              <H key={i} id={b.id}>
                <a href={`#${b.id}`} className="bl-anchor" aria-label="Link to this heading">#</a>
                <Inlines nodes={b.c} />
              </H>
            );
          }
          case 'figure':
            return (
              <figure key={i}>
                <Img src={b.src} alt={b.alt} w={b.w} h={b.h} />
                {b.title ? <figcaption>{b.title}</figcaption> : null}
              </figure>
            );
          case 'list': {
            const Tag = b.ordered ? 'ol' : 'ul';
            return (
              <Tag key={i} start={b.ordered && b.start !== 1 ? b.start : undefined}>
                {b.items.map((it, j) => (
                  <li key={j}><Blocks blocks={it} tight={b.tight} /></li>
                ))}
              </Tag>
            );
          }
          case 'quote': return <blockquote key={i}><Blocks blocks={b.c} /></blockquote>;
          case 'code': return <pre key={i} data-lang={b.lang || undefined} tabIndex={0}><code>{b.v}</code></pre>;
          case 'hr': return <hr key={i} />;
          case 'table':
            return (
              <div key={i} className="bl-table" role="region" tabIndex={0} aria-label="Table, scrolls sideways on small screens">
                <table>
                  <thead>
                    <tr>{b.head.map((c, j) => <th key={j} scope="col" style={b.align[j] ? { textAlign: b.align[j]! } : undefined}><Inlines nodes={c} /></th>)}</tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>{r.map((c, k) => <td key={k} style={b.align[k] ? { textAlign: b.align[k]! } : undefined}><Inlines nodes={c} /></td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </>
  );
}

export default function Markdown({ blocks }: { blocks: Block[] }) {
  return (
    <div className="bl-prose">
      <Blocks blocks={blocks} />
    </div>
  );
}

export { Img as BlogImage };
