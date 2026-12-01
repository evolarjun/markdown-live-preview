import { marked } from 'marked';

const JIRA_CODE_LANGUAGES = new Set([
    'actionscript',
    'ada',
    'applescript',
    'bash',
    'c',
    'c#',
    'c++',
    'css',
    'erlang',
    'go',
    'groovy',
    'haskell',
    'html',
    'java',
    'javascript',
    'js',
    'json',
    'lua',
    'none',
    'nyan',
    'objc',
    'perl',
    'php',
    'python',
    'r',
    'rainbow',
    'ruby',
    'scala',
    'sh',
    'sql',
    'swift',
    'visualbasic',
    'xml',
    'yaml',
]);

const LANGUAGE_ALIASES = {
    ts: 'javascript',
    typescript: 'javascript',
    jsx: 'javascript',
    tsx: 'javascript',
    py: 'python',
    rb: 'ruby',
    yml: 'yaml',
    shell: 'bash',
    zsh: 'bash',
    cs: 'c#',
    csharp: 'c#',
    cpp: 'c++',
    cc: 'c++',
    cxx: 'c++',
    vb: 'visualbasic',
    md: 'none',
    markdown: 'none',
    text: 'none',
    txt: 'none',
    plain: 'none',
};

const decodeHtmlEntities = (str) => {
    if (!str) return '';
    return str
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
};

const mapCodeLanguage = (rawLang) => {
    const lang = (rawLang || '').trim().split(/\s+/)[0].toLowerCase();
    if (!lang) return '';
    const mapped = LANGUAGE_ALIASES[lang] || lang;
    if (mapped === 'none') return '';
    return JIRA_CODE_LANGUAGES.has(mapped) ? mapped : '';
};

const renderInline = (tokens, { inTable = false } = {}) => {
    if (!tokens || tokens.length === 0) return '';

    return tokens.map((token) => {
        switch (token.type) {
            case 'text':
                return token.tokens
                    ? renderInline(token.tokens, { inTable })
                    : decodeHtmlEntities(token.text);

            case 'strong':
                return `*${renderInline(token.tokens, { inTable })}*`;

            case 'em':
                return `_${renderInline(token.tokens, { inTable })}_`;

            case 'del':
                return `-${renderInline(token.tokens, { inTable })}-`;

            case 'codespan': {
                const code = decodeHtmlEntities(token.text)
                    .replace(/\{/g, '\\{')
                    .replace(/\}/g, '\\}');
                return `{{${code}}}`;
            }

            case 'link': {
                const label = renderInline(token.tokens, { inTable }).trim();
                const href = token.href || '';
                if (!label || label === href) {
                    return `[${href}]`;
                }
                return `[${label}|${href}]`;
            }

            case 'image':
                return `!${token.href || ''}!`;

            case 'br':
                return inTable ? ' \\\\ ' : '\n';

            case 'escape':
                return decodeHtmlEntities(token.text);

            case 'html': {
                const raw = (token.text || '').trim();
                if (/^<br\s*\/?>$/i.test(raw)) {
                    return inTable ? ' \\\\ ' : '\n';
                }
                return raw;
            }

            default:
                return token.raw || '';
        }
    }).join('');
};

const renderList = (listToken, prefix = '') => {
    const marker = listToken.ordered ? '#' : '*';
    const nextPrefix = prefix + marker;
    const lines = [];

    for (const item of listToken.items) {
        const taskPrefix = item.task ? (item.checked ? '☑ ' : '☐ ') : '';
        const itemTokens = item.tokens || [];

        const firstParts = [];
        const nestedBlocks = [];
        let seenFirstBlock = false;

        for (const sub of itemTokens) {
            if (sub.type === 'space') {
                continue;
            }
            if (!seenFirstBlock && (sub.type === 'text' || sub.type === 'paragraph')) {
                seenFirstBlock = true;
                const rendered = sub.tokens
                    ? renderInline(sub.tokens)
                    : decodeHtmlEntities(sub.text || '');
                firstParts.push(rendered.trim());
            } else if (sub.type === 'list') {
                nestedBlocks.push(renderList(sub, nextPrefix));
            } else {
                const rendered = renderBlock(sub);
                if (rendered) {
                    nestedBlocks.push(rendered);
                }
            }
        }

        const headLine = `${nextPrefix} ${taskPrefix}${firstParts.join(' ')}`.trimEnd();
        lines.push(headLine);

        for (const nested of nestedBlocks) {
            lines.push(nested);
        }
    }

    return lines.join('\n');
};

const renderTable = (tableToken) => {
    const formatCell = (cell) => {
        const content = renderInline(cell.tokens, { inTable: true })
            .replace(/\r?\n/g, ' \\\\ ')
            .trim();
        return content || ' ';
    };

    const headerCells = tableToken.header.map(formatCell);
    const lines = [`|| ${headerCells.join(' || ')} ||`];

    for (const row of tableToken.rows) {
        const rowCells = row.map(formatCell);
        lines.push(`| ${rowCells.join(' | ')} |`);
    }

    return lines.join('\n');
};

const renderBlockquote = (token) => {
    const innerBlocks = (token.tokens || [])
        .map((sub) => renderBlock(sub))
        .filter(Boolean);

    if (innerBlocks.length === 0) {
        return '';
    }

    if (
        innerBlocks.length === 1 &&
        token.tokens.length === 1 &&
        token.tokens[0].type === 'paragraph' &&
        !innerBlocks[0].includes('\n')
    ) {
        return `bq. ${innerBlocks[0]}`;
    }

    return `{quote}\n${innerBlocks.join('\n\n')}\n{quote}`;
};

const renderCode = (token) => {
    const rawLang = (token.lang || '').trim().split(/\s+/)[0].toLowerCase();
    if (rawLang === 'mermaid') {
        return '[Mermaid diagram]';
    }

    const jiraLang = mapCodeLanguage(rawLang);
    const header = jiraLang ? `{code:${jiraLang}}` : '{code}';
    return `${header}\n${token.text}\n{code}`;
};

const renderBlock = (token) => {
    switch (token.type) {
        case 'space':
        case 'def':
            return '';

        case 'heading':
            return `h${token.depth}. ${renderInline(token.tokens).trim()}`;

        case 'paragraph':
            return renderInline(token.tokens).trim();

        case 'code':
            return renderCode(token);

        case 'blockquote':
            return renderBlockquote(token);

        case 'list':
            return renderList(token);

        case 'table':
            return renderTable(token);

        case 'hr':
            return '----';

        case 'html': {
            const cleaned = (token.text || '').replace(/<!--[\s\S]*?-->/g, '').trim();
            return cleaned;
        }

        case 'text':
            return token.tokens
                ? renderInline(token.tokens).trim()
                : decodeHtmlEntities(token.text || '').trim();

        default:
            return (token.raw || '').trim();
    }
};

export const markdownToJira = (markdown) => {
    const tokens = marked.lexer(markdown || '', { gfm: true, breaks: false });
    const blocks = tokens
        .map((token) => renderBlock(token))
        .filter((block) => block.length > 0);
    return blocks.join('\n\n');
};
