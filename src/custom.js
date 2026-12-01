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

const setupBidirectionalScrollSync = () => {
    const preview = document.querySelector('#preview');
    const edit = document.querySelector('#edit');
    const checkbox = document.querySelector('#sync-scroll-checkbox');
    if (!preview || !checkbox) {
        return;
    }

    let syncingFromEditor = false;
    let editorSyncTimer = null;
    let previewSyncTimer = null;
    let editorListenerAttached = false;

    const clearEditorSyncFlag = () => {
        if (editorSyncTimer) {
            clearTimeout(editorSyncTimer);
            editorSyncTimer = null;
        }
        syncingFromEditor = false;
    };

    const clearPreviewSyncFlag = () => {
        if (previewSyncTimer) {
            clearTimeout(previewSyncTimer);
            previewSyncTimer = null;
        }
        window.__syncingFromPreview = false;
    };

    const attachEditorListener = () => {
        if (editorListenerAttached) {
            return;
        }
        const editor = monaco.editor.getEditors()[0];
        if (!editor) {
            return;
        }
        editorListenerAttached = true;
        editor.onDidScrollChange(() => {
            if (!checkbox.checked || window.__syncingFromPreview) {
                return;
            }
            syncingFromEditor = true;
            if (editorSyncTimer) {
                clearTimeout(editorSyncTimer);
            }
            editorSyncTimer = setTimeout(() => {
                syncingFromEditor = false;
                editorSyncTimer = null;
            }, 80);
        });
    };

    for (const evt of ['wheel', 'touchstart', 'pointerdown']) {
        preview.addEventListener(evt, clearEditorSyncFlag, { passive: true });
        if (edit) {
            edit.addEventListener(evt, clearPreviewSyncFlag, { passive: true });
        }
    }
    if (edit) {
        edit.addEventListener('keydown', clearPreviewSyncFlag);
    }

    preview.addEventListener('scroll', () => {
        if (!checkbox.checked || syncingFromEditor) {
            return;
        }

        attachEditorListener();
        const editor = monaco.editor.getEditors()[0];
        if (!editor) {
            return;
        }

        const previewMaxScroll = preview.scrollHeight - preview.clientHeight;
        const editorMaxScroll = editor.getScrollHeight() - editor.getLayoutInfo().height;
        if (previewMaxScroll <= 0 || editorMaxScroll <= 0) {
            return;
        }

        const scrollRatio = Math.min(1, Math.max(0, preview.scrollTop / previewMaxScroll));
        const targetScrollTop = editorMaxScroll * scrollRatio;

        window.__syncingFromPreview = true;
        if (previewSyncTimer) {
            clearTimeout(previewSyncTimer);
        }
        editor.setScrollTop(targetScrollTop);
        previewSyncTimer = setTimeout(() => {
            window.__syncingFromPreview = false;
            previewSyncTimer = null;
        }, 80);
    }, { passive: true });

    window.addEventListener('load', () => {
        setTimeout(attachEditorListener, 0);
    });
    attachEditorListener();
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
    setupBidirectionalScrollSync();
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCustomizations);
} else {
    initCustomizations();
}
