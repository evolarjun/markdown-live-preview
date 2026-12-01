import * as monaco from 'monaco-editor';
import { markdownToJira } from './jira.js';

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

const setupExportJiraButton = () => {
    const button = document.querySelector('#export-jira-button');
    const label = button?.querySelector('a');
    if (!button || !label) {
        return;
    }

    let resetTimer = null;

    button.addEventListener('click', (event) => {
        event.preventDefault();
        const model = monaco.editor.getModels()[0];
        const markdown = model ? model.getValue() : '';
        const jiraText = markdownToJira(markdown);

        navigator.clipboard.writeText(jiraText).then(() => {
            if (resetTimer) {
                clearTimeout(resetTimer);
            }
            label.textContent = 'Copied!';
            resetTimer = setTimeout(() => {
                label.textContent = 'Export Jira';
                resetTimer = null;
            }, 1000);
        }).catch(() => {
            window.alert('Unable to copy Jira markup to clipboard.');
        });
    });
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
    setupExportJiraButton();
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCustomizations);
} else {
    initCustomizations();
}
