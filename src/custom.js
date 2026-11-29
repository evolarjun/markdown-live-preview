const getSvgNaturalWidth = (svg) => {
    const inlineMaxWidth = parseFloat(svg.style.maxWidth);
    if (Number.isFinite(inlineMaxWidth) && inlineMaxWidth > 0) {
        return `${inlineMaxWidth}px`;
    }

    const viewBoxWidth = svg.viewBox?.baseVal?.width;
    if (Number.isFinite(viewBoxWidth) && viewBoxWidth > 0) {
        return `${viewBoxWidth}px`;
    }

    return null;
};

const syncMermaidPrintSizes = () => {
    const svgs = document.querySelectorAll('#output .mermaid svg');
    for (const svg of svgs) {
        const naturalWidth = getSvgNaturalWidth(svg);
        if (naturalWidth) {
            svg.style.setProperty('--mermaid-natural-width', naturalWidth);
        }
    }
};

const initCustomizations = () => {
    const output = document.querySelector('#output');
    if (output) {
        const observer = new MutationObserver(() => {
            syncMermaidPrintSizes();
        });
        observer.observe(output, { childList: true, subtree: true });
    }

    window.addEventListener('beforeprint', syncMermaidPrintSizes);
    syncMermaidPrintSizes();
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCustomizations);
} else {
    initCustomizations();
}
